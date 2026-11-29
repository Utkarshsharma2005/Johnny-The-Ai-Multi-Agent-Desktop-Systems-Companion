# Requirement Compiler & Workspace Tools Architecture (V0.3 & V0.4)

## Overview
This document details the design and security architecture for **Milestone V0.3 (Requirement Compiler)** and **Milestone V0.4 (Workspace Tools & Security Sandbox)**.

---

## 📋 V0.3 Requirement Compiler

### Purpose
To prevent Johnny from repeatedly interrupting the user during complex tasks, Johnny compiles all open technical decisions into a single consolidated questionnaire before starting execution.

### Lifecycle
```
[ User Task Prompt ]
        │
        ▼
[ Local Environment Inspection ] ──► Auto-resolves known parameters (Git, Python, Node, Database)
        │
        ▼
[ Consolidated Questionnaire ] ──► Generates open questions with recommended defaults
        │
        ▼
[ Requirement Locking ] ─────────► RequirementLock state (Johnny executes autonomously)
```

### API Endpoints
* `POST /api/v1/requirements/compile`: Inspects environment & returns questionnaire.
* `POST /api/v1/requirements/lock`: Locks user decisions into `RequirementLock`.
* `GET /api/v1/requirements/state`: Returns active requirement state.

---

## 🛠️ V0.4 Workspace Tools & Security Sandbox

### 🔒 4-Tier Security Sandbox
All LLM tool calls pass through a strict permission validator before execution:

| Tier | Level Name | Examples | User Approval Required? |
| :--- | :--- | :--- | :--- |
| **Level 0** | **Safe Read** | Read File, List Directory, Git Status/Diff/Branch, Docker Ps/Logs | Automated (No) |
| **Level 1** | **Low-Risk Mod** | Write Source Code File, Run Pytest/NPM Test, Git Commit | Automated (No) |
| **Level 2** | **Potentially Destructive** | Delete File/Directory, `git reset --hard`, Docker Prune | **YES (User Approval)** |
| **Level 3** | **Dangerous System** | `sudo`, Firewall Rules | **YES (Explicit Approval)** |

> **Absolute Denials**: Commands such as `mkfs`, disk partitioning, and `rm -rf /` are **absolutely denied** before the approval gate and cannot be overridden by any approval level.

### Registered Controlled Tools
1. **Filesystem Tools**: `read_file`, `list_dir`, `write_file`, `delete_file`
2. **Terminal Command Tool**: `run_terminal_command` (dynamic command security classification, execution timeouts, stdout/stderr capture)
3. **Git Tools**: `git_status`, `git_diff`, `git_commit`, `git_branch`
4. **Docker Tools**: `docker_ps`, `docker_logs`

### API Endpoints
* `GET /api/v1/tools`: Returns list of all registered tools, descriptions, and permission levels.
* `POST /api/v1/tools/execute`: Validates permissions and executes tool call safely with latency telemetry.
