"""
code_reviewer.py — Real CodeRabbit-style Static + AI Code Review, Commit History & Auto-Fixer.

Operates on `workspace_manager.active_path`:
  1. Reads real `git log`, `git status`, `git diff`, and `git show <commit>`.
  2. Runs real static/security scanners (AST/syntax, secrets, unsafe calls).
  3. Sends real diff/code to the active LLM provider to find bugs, logic flaws, and fixes.
  4. Applies verified patches directly to files in the target project.
"""

import json
import os
import re
import shutil
import subprocess
import uuid
from pathlib import Path
from typing import Any, Dict, List, Optional

from backend.core.security import SecuritySandbox
from backend.core.workspace import workspace_manager
from backend.models.router import router_instance

_STATIC_RULES = [
    ("critical", "Hardcoded Secret / API Key", re.compile(r"(nvapi-|sk-[a-zA-Z0-9]{16,}|ghp_[a-zA-Z0-9]{20,})"), "Avoid committing hardcoded credentials; load from environment or encrypted vault."),
    ("high", "Unsafe Shell Execution (shell=True)", re.compile(r"subprocess\.\w+\([^)]*shell\s*=\s*True"), "Use argument lists without shell=True to prevent command injection."),
    ("high", "Dynamic Code Execution (eval/exec)", re.compile(r"\b(eval|exec)\s*\("), "Avoid eval/exec on untrusted input; use safe parsers such as ast.literal_eval or json.loads."),
    ("medium", "Bare Except Clause", re.compile(r"^\s*except\s*:\s*$"), "Catch specific exceptions instead of bare except: so KeyboardInterrupt and SystemExit are not swallowed."),
    ("medium", "Unsafe HTML Injection (dangerouslySetInnerHTML)", re.compile(r"dangerouslySetInnerHTML"), "Sanitize HTML or render structured JSX to prevent XSS."),
    ("low", "Unresolved TODO / FIXME", re.compile(r"\b(TODO|FIXME|HACK)\b"), "Resolve or track technical debt marker before release."),
]


def _run_git(args: List[str], cwd: Path) -> subprocess.CompletedProcess:
    return subprocess.run(
        ["git", *args],
        cwd=str(cwd),
        capture_output=True,
        text=True,
        timeout=8,
    )


def get_commit_history(limit: int = 15) -> Dict[str, Any]:
    ws = workspace_manager.active_path
    is_git = (ws / ".git").exists()
    if not is_git:
        return {"is_git_repo": False, "commits": [], "uncommitted_files": []}

    log_res = _run_git(
        ["log", f"-n{min(limit, 50)}", "--pretty=format:%H|%h|%an|%ar|%s"],
        ws,
    )
    commits = []
    if log_res.returncode == 0 and log_res.stdout.strip():
        for line in log_res.stdout.strip().splitlines():
            parts = line.split("|", 4)
            if len(parts) == 5:
                commits.append({
                    "hash": parts[0],
                    "short_hash": parts[1],
                    "author": parts[2],
                    "relative_date": parts[3],
                    "message": parts[4],
                })

    status_res = _run_git(["status", "--short"], ws)
    uncommitted = []
    if status_res.returncode == 0 and status_res.stdout.strip():
        for line in status_res.stdout.splitlines():
            if len(line) >= 4:
                uncommitted.append({"status": line[:2].strip(), "file": line[3:].strip()})

    return {
        "is_git_repo": True,
        "workspace": str(ws),
        "commits": commits,
        "uncommitted_files": uncommitted,
    }


def _scan_file_static(file_path: Path, ws: Path) -> List[Dict[str, Any]]:
    issues: List[Dict[str, Any]] = []
    if not file_path.is_file() or file_path.stat().st_size > 300_000:
        return issues

    try:
        rel = str(file_path.relative_to(ws))
    except ValueError:
        rel = str(file_path)

    # Python syntax check
    if file_path.suffix == ".py":
        try:
            # Compile in memory to avoid writing .pyc bytecode caches
            with open(file_path, "rb") as _f:
                _src = _f.read()
            compile(_src, str(file_path), "exec")
        except SyntaxError as err:
            issues.append({
                "id": f"issue-{uuid.uuid4().hex[:8]}",
                "severity": "critical",
                "file": rel,
                "line": 1,
                "title": "Python Syntax Error",
                "description": str(err.msg),
                "original_snippet": "",
                "fixed_snippet": "",
                "source": "static",
            })

    try:
        lines = file_path.read_text(encoding="utf-8", errors="replace").splitlines()
    except OSError:
        return issues

    for idx, line_text in enumerate(lines, start=1):
        for sev, title, pattern, desc in _STATIC_RULES:
            if pattern.search(line_text):
                issues.append({
                    "id": f"issue-{uuid.uuid4().hex[:8]}",
                    "severity": sev,
                    "file": rel,
                    "line": idx,
                    "title": title,
                    "description": desc,
                    "original_snippet": line_text.strip(),
                    "fixed_snippet": "",
                    "source": "static",
                })
    return issues


async def analyze_workspace_changes(
    commit_hash: Optional[str] = None,
    target_file: Optional[str] = None,
) -> Dict[str, Any]:
    ws = workspace_manager.active_path
    is_git = (ws / ".git").exists()
    diff_text = ""
    changed_files: List[str] = []

    if target_file:
        resolved = Path(workspace_manager.resolve_path(target_file))
        if resolved.is_file():
            changed_files = [str(resolved.relative_to(ws)) if resolved.is_relative_to(ws) else str(resolved)]
            diff_text = resolved.read_text(encoding="utf-8", errors="replace")[:8000]
    elif is_git and commit_hash:
        # Validate commit_hash: resolve to a canonical 40-char SHA to block option-injection
        verify_res = _run_git(["rev-parse", "--verify", f"{commit_hash}^{{commit}}"], ws)
        if verify_res.returncode != 0 or not verify_res.stdout.strip():
            return {"error": f"Cannot resolve commit '{commit_hash}' in this repository."}
        safe_hash = verify_res.stdout.strip()
        show_res = _run_git(["show", "--stat", "--patch", safe_hash], ws)
        diff_text = show_res.stdout[:10000]
        names_res = _run_git(["diff-tree", "--no-commit-id", "-z", "--name-only", "-r", safe_hash], ws)
        changed_files = [f for f in names_res.stdout.split("\x00") if f.strip()]
    elif is_git:
        d1 = _run_git(["diff", "--cached"], ws).stdout
        d2 = _run_git(["diff"], ws).stdout
        diff_text = (d1 + "\n" + d2).strip()[:10000]
        # Use -z (NUL-delimited) + --untracked-files=all for complete, unquoted paths
        st = _run_git(["status", "-z", "--untracked-files=all"], ws).stdout
        # Porcelain -z: each record is "XY path\0" (renamed: "XY path\0orig\0")
        raw_entries = [e for e in st.split("\x00") if e]
        changed_files = []
        skip_next = False
        for entry in raw_entries:
            if skip_next:
                skip_next = False
                continue
            if len(entry) < 4:
                continue
            xy = entry[:2]
            path = entry[3:]
            changed_files.append(path)
            # Rename records (R or C in either XY position) have an extra NUL-sep orig path
            if "R" in xy or "C" in xy:
                skip_next = True

    # If no uncommitted diff, scan top source files in project
    if not changed_files:
        for ext in ("*.py", "*.ts", "*.tsx", "*.js", "*.rs", "*.go"):
            for p in ws.rglob(ext):
                if any(skip in p.parts for skip in ("node_modules", "venv", ".git", "target", "dist", "__pycache__")):
                    continue
                changed_files.append(str(p.relative_to(ws)))
                if len(changed_files) >= 15:
                    break
            if len(changed_files) >= 15:
                break

    static_issues: List[Dict[str, Any]] = []
    for rel in changed_files[:20]:
        fp = (ws / rel).resolve()
        static_issues.extend(_scan_file_static(fp, ws))

    # Real AI review if diff or file snippet is available
    ai_issues: List[Dict[str, Any]] = []
    ai_summary = ""
    code_context = diff_text
    if not code_context and changed_files:
        snippets = []
        for rel in changed_files[:4]:
            fp = (ws / rel).resolve()
            if fp.is_file() and fp.stat().st_size < 60_000:
                snippets.append(f"=== {rel} ===\n" + fp.read_text(encoding="utf-8", errors="replace")[:2500])
        code_context = "\n\n".join(snippets)

    if code_context.strip():
        prompt = (
            "You are a senior principal engineer performing a CodeRabbit-style code review.\n"
            "Analyze the following project changes/code and return ONLY valid JSON with this exact schema:\n"
            '{"summary": "short 2-sentence review summary", "issues": [{"severity": "critical|high|medium|low", '
            '"file": "relative/path", "line": 1, "title": "short title", "description": "why it is a bug/risk", '
            '"original_snippet": "exact single/multi-line code to replace (optional)", '
            '"fixed_snippet": "exact replacement code (optional)"}]}\n\n'
            f"Code / Diff:\n{code_context[:7000]}"
        )
        try:
            provider = router_instance.get_provider()
            model_id = router_instance._tier_models.get("CODE", {}).get("model_id")
            raw = await provider.generate(prompt, model_id=model_id, max_tokens=1400, temperature=0.2)
            # Extract JSON block if wrapped in markdown
            json_match = re.search(r"\{[\s\S]*\}", raw)
            if json_match:
                parsed = json.loads(json_match.group(0))
                ai_summary = str(parsed.get("summary", ""))
                for item in parsed.get("issues", []):
                    if isinstance(item, dict) and item.get("title"):
                        ai_issues.append({
                            "id": f"ai-{uuid.uuid4().hex[:8]}",
                            "severity": item.get("severity", "medium"),
                            "file": item.get("file", changed_files[0] if changed_files else ""),
                            "line": item.get("line", 1),
                            "title": item.get("title", "Code Issue"),
                            "description": item.get("description", ""),
                            "original_snippet": item.get("original_snippet", ""),
                            "fixed_snippet": item.get("fixed_snippet", ""),
                            "source": "ai",
                        })
        except Exception as e:
            ai_summary = f"Static analysis completed. AI deep review note: {str(e)}"

    all_issues = static_issues + ai_issues
    severities = {i["severity"] for i in all_issues}
    risk_level = "critical" if "critical" in severities else "high" if "high" in severities else "medium" if "medium" in severities else "low"

    return {
        "workspace": str(ws),
        "commit_hash": commit_hash,
        "files_analyzed": changed_files[:20],
        "risk_level": risk_level if all_issues else "clean",
        "summary": ai_summary or (f"Analyzed {len(changed_files[:20])} files; found {len(all_issues)} issues." if all_issues else "No issues detected across inspected files."),
        "issues": all_issues,
        "diff_preview": diff_text[:3000],
    }


def apply_code_fix(file_path: str, original_snippet: str, fixed_snippet: str) -> Dict[str, Any]:
    resolved_str = workspace_manager.resolve_path(file_path)
    valid, msg, target = SecuritySandbox.validate_file_path(resolved_str, allowed_base=str(workspace_manager.active_path))
    if not valid:
        raise ValueError(msg)
    if not target.is_file():
        raise ValueError(f"Target file not found: {target}")
    if not original_snippet or not fixed_snippet:
        raise ValueError("Both original_snippet and fixed_snippet are required to apply a patch.")

    content = target.read_text(encoding="utf-8", errors="replace")
    if original_snippet not in content:
        raise ValueError("Original snippet no longer matches file contents; re-run review to refresh.")

    # Reject ambiguous matches — multiple occurrences could patch the wrong one
    if content.count(original_snippet) > 1:
        raise ValueError(
            "Original snippet appears more than once in this file; cannot safely patch without line context. "
            "Re-run review with a narrower target_file and line range."
        )

    updated = content.replace(original_snippet, fixed_snippet, 1)

    # Atomic write via temp file in same directory to protect against partial writes
    import tempfile
    tmp_fd, tmp_path_str = tempfile.mkstemp(dir=target.parent, prefix=".patch_tmp_")
    try:
        with os.fdopen(tmp_fd, "w", encoding="utf-8") as tf:
            tf.write(updated)
    except Exception:
        try:
            os.unlink(tmp_path_str)
        except OSError:
            pass
        raise

    shutil.move(tmp_path_str, str(target))

    # Verify syntax after patching
    syntax_ok = True
    syntax_msg = "Applied cleanly."
    if target.suffix == ".py":
        try:
            with open(target, "rb") as _vf:
                _vsrc = _vf.read()
            compile(_vsrc, str(target), "exec")
            syntax_msg = "Patch applied and Python syntax verified."
        except SyntaxError as err:
            # Rollback broken patch
            target.write_text(content, encoding="utf-8")
            syntax_ok = False
            syntax_msg = f"Patch reverted due to syntax error: {err.msg}"

    return {"success": syntax_ok, "file": file_path, "message": syntax_msg}
