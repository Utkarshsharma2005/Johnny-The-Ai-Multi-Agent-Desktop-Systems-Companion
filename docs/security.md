# Security & Permission Sandbox

Johnny enforces strict execution sandboxing to protect host system integrity.

## Permission Matrix

| Level | Classification | Examples | Approval Requirement |
| :--- | :--- | :--- | :--- |
| **Level 0** | Safe Read | Read file, list dir, git status, read logs | Autonomous |
| **Level 1** | Low-Risk Mod | Create/edit file, run pytest, install npm pkg | Autonomous in workspace |
| **Level 2** | Destructive Ops | Delete files, git reset --hard, docker cleanup | Requires User Confirmation |
| **Level 3** | System Ops | sudo commands, firewall change | Explicit Interactive Approval (`mkfs` / disk format is absolutely denied regardless of approval) |

## Path Security Rules (Level 0/1)

- Symlinks outside the target workspace are blocked.
- Path traversal attempts (`../..`) targeting system paths (`/etc`, `/usr`, `/var`) are forbidden.
- Sensitive files (`.env`, SSH keys `~/.ssh`) cannot be read by automated tools without explicit authorization.
