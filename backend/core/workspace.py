"""
workspace.py — Centralized Active Project Workspace Manager.

Allows Johnny to point at ANY local project repository on the user's machine
and run all file, git, terminal, DAG, and code-review tools against that target
instead of being locked to Johnny's own backend directory.
"""

import json
import subprocess
from pathlib import Path
from typing import Dict, Any, List, Optional

from backend.core.security import SecuritySandbox


class WorkspaceManager:
    def __init__(self):
        self._config_path = (
            Path(__file__).resolve().parent.parent / ".johnny" / "workspace.json"
        )
        self._active_workspace: Path = Path.cwd().resolve()
        self._recent: List[str] = []
        self._load()

    def _load(self) -> None:
        if self._config_path.exists():
            try:
                data = json.loads(self._config_path.read_text(encoding="utf-8"))
                saved = data.get("active_workspace")
                if saved and Path(saved).is_dir():
                    self._active_workspace = Path(saved).resolve()
                recent = data.get("recent", [])
                if isinstance(recent, list):
                    self._recent = [p for p in recent if isinstance(p, str) and Path(p).is_dir()][:8]
            except Exception:
                pass

    def _save(self) -> None:
        self._config_path.parent.mkdir(parents=True, exist_ok=True)
        self._config_path.write_text(
            json.dumps(
                {
                    "active_workspace": str(self._active_workspace),
                    "recent": self._recent[:8],
                },
                indent=2,
            ),
            encoding="utf-8",
        )

    @property
    def active_path(self) -> Path:
        return self._active_workspace

    def resolve_path(self, raw_path: Optional[str]) -> str:
        """Resolves relative paths against the active project workspace."""
        if not raw_path or raw_path.strip() == ".":
            return str(self._active_workspace)
        p = Path(raw_path).expanduser()
        if not p.is_absolute():
            return str((self._active_workspace / p).resolve())
        return str(p.resolve())

    def set_workspace(self, path_str: str) -> Dict[str, Any]:
        valid, msg, resolved = SecuritySandbox.validate_directory_path(path_str)
        if not valid:
            raise ValueError(msg)
        resolved = resolved.resolve()
        prev_workspace = self._active_workspace
        prev_recent = list(self._recent)
        self._active_workspace = resolved
        s = str(resolved)
        self._recent = [s] + [r for r in self._recent if r != s]
        self._recent = self._recent[:8]
        try:
            self._save()
        except Exception as e:
            self._active_workspace = prev_workspace
            self._recent = prev_recent
            raise ValueError(f"Failed to persist workspace selection: {e}") from e
        return self.get_info()

    def get_info(self) -> Dict[str, Any]:
        ws = self._active_workspace
        is_git = (ws / ".git").exists()
        branch = ""
        if is_git:
            try:
                res = subprocess.run(
                    ["git", "rev-parse", "--abbrev-ref", "HEAD"],
                    cwd=str(ws),
                    capture_output=True,
                    text=True,
                    timeout=3,
                )
                if res.returncode == 0:
                    branch = res.stdout.strip()
            except Exception:
                pass

        # Detect stack
        languages: List[str] = []
        if (ws / "package.json").exists():
            languages.append("JavaScript/TypeScript")
        if (ws / "pyproject.toml").exists() or (ws / "requirements.txt").exists() or list(ws.glob("*.py")):
            languages.append("Python")
        if (ws / "Cargo.toml").exists():
            languages.append("Rust")
        if (ws / "go.mod").exists():
            languages.append("Go")

        return {
            "active_workspace": str(ws),
            "name": ws.name,
            "is_git_repo": is_git,
            "branch": branch,
            "languages": languages or ["General"],
            "recent": self._recent,
        }


workspace_manager = WorkspaceManager()
