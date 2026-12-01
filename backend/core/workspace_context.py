"""
workspace_context.py — Real Local Project Context Builder for Multi-Agent & Task Engines.

Reads the currently selected workspace (`workspace_manager.active_path`) so
every LLM agent can inspect actual files, git status, commits, and structure
before deliberating, auditing, or proposing code changes.
"""

import subprocess
from pathlib import Path
from typing import List

from backend.core.workspace import workspace_manager

_SKIP_DIRS = {
    ".git",
    "node_modules",
    "venv",
    ".venv",
    "__pycache__",
    "target",
    "dist",
    "build",
    ".pytest_cache",
    ".next",
}

_PRIORITY_FILES = [
    "README.md",
    "package.json",
    "pyproject.toml",
    "requirements.txt",
    "Cargo.toml",
    "go.mod",
    "backend/main.py",
    "backend/core/security.py",
    "backend/core/credential_vault.py",
    "backend/core/workspace.py",
    "apps/desktop/src/App.tsx",
]


def _safe_git(ws: Path, args: List[str]) -> str:
    try:
        res = subprocess.run(
            ["git", *args],
            cwd=str(ws),
            capture_output=True,
            text=True,
            timeout=3,
        )
        if res.returncode == 0:
            return res.stdout.strip()
    except Exception:
        pass
    return ""


def build_workspace_context(query: str = "", max_files: int = 45, max_chars: int = 7500) -> str:
    """
    Collects a bounded, real snapshot of the active workspace (file tree, git
    status/commits, and relevant manifest/source snippets).
    """
    ws = workspace_manager.active_path
    info = workspace_manager.get_info()

    sections: List[str] = [
        f"ACTIVE WORKSPACE: {ws}",
        f"PROJECT NAME: {info.get('name', ws.name)}",
        f"STACK: {', '.join(info.get('languages', ['General']))}",
    ]

    if info.get("is_git_repo"):
        sections.append(f"GIT BRANCH: {info.get('branch') or 'unknown'}")
        commits = _safe_git(ws, ["log", "-n", "5", "--oneline"])
        if commits:
            sections.append(f"RECENT COMMITS:\n{commits}")
        status = _safe_git(ws, ["status", "-s"])
        if status:
            sections.append(f"UNCOMMITTED CHANGES:\n{status[:800]}")

    # Walk up to depth 2 for a clean file tree
    tree_entries: List[str] = []
    try:
        for item in sorted(ws.iterdir(), key=lambda p: (not p.is_dir(), p.name.lower())):
            if item.name in _SKIP_DIRS:
                continue
            if item.is_dir():
                tree_entries.append(f"{item.name}/")
                try:
                    for sub in sorted(item.iterdir(), key=lambda p: (not p.is_dir(), p.name.lower()))[:10]:
                        if sub.name in _SKIP_DIRS:
                            continue
                        suffix = "/" if sub.is_dir() else ""
                        tree_entries.append(f"  {item.name}/{sub.name}{suffix}")
                except OSError:
                    pass
            else:
                tree_entries.append(item.name)
            if len(tree_entries) >= max_files:
                break
    except OSError:
        pass

    if tree_entries:
        sections.append("FILE TREE:\n" + "\n".join(tree_entries[:max_files]))

    # Include key manifests / entry files (plus any file explicitly mentioned in query)
    candidate_paths: List[str] = list(_PRIORITY_FILES)
    q_lower = (query or "").lower()
    if any(k in q_lower for k in ("security", "auth", "vault", "permission", "sandbox")):
        candidate_paths = [
            "backend/core/security.py",
            "backend/core/credential_vault.py",
            "backend/core/approvals.py",
            "backend/core/api_security.py",
            *candidate_paths,
        ]

    seen = set()
    budget = max_chars - sum(len(s) for s in sections)
    file_snippets: List[str] = []
    for rel in candidate_paths:
        if rel in seen or budget <= 300:
            continue
        seen.add(rel)
        fp = (ws / rel).resolve()
        try:
            fp.relative_to(ws)
        except ValueError:
            continue
        if not fp.is_file():
            continue
        try:
            text = fp.read_text(encoding="utf-8", errors="replace")
        except OSError:
            continue
        excerpt = text[: min(1400, budget - 120)].strip()
        if excerpt:
            block = f"--- {rel} ---\n{excerpt}"
            file_snippets.append(block)
            budget -= len(block)

    if file_snippets:
        sections.append("KEY FILE EXCERPTS:\n" + "\n\n".join(file_snippets))

    return "\n\n".join(sections)[:max_chars]
