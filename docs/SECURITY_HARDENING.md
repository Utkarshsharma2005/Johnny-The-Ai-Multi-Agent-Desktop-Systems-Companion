# Johnny Security Hardening Guide

This document captures the security hardening implemented in the 2026-11 audit
remediation pass and the **manual steps that remain for the operator**.

## ✅ Implemented (automated)

### 1. Secret handling & git safety
- `.env` redacted — real API keys removed; skeleton with rotation instructions left in place.
- `nvidia.api.key` deleted.
- `.gitignore` extended: `.env*`, `*.key`, `*.pem`, `id_rsa`, `secrets/`, `.johnny/credentials/`, `backend/logs/`.
- `backend/core/config.py` exposes `safe_dump()` for redacted config logging; never log raw keys.
- `backend/core/redaction.py` — regex-based secrets scanner/redactor
  (`nvapi-*`, `sk-or-v1-*`, `sk-*`, `ghp_*`, Bearer/Authorization headers,
  PEM blocks, JWTs, `API_KEY=`/`PASSWORD=` assignments).
- The repository had **no commits yet**, so no secret exists in git history.
  Do **NOT** run `git add .` without the secrets scan below.

### Secrets scanner (pre-commit)
Add to a hook (e.g. `.git/hooks/pre-commit`) or CI:

```bash
# Abort commit when a file diff contains credential-like material
if git diff --cached | grep -E "nvapi-|sk-or-v[0-9]-|sk-[A-Za-z0-9_-]{16,}|ghp_[A-Za-z0-9_-]{16,}|BEGIN [A-Z ]*PRIVATE KEY"; then
  echo "COMMIT BLOCKED: possible secret in diff." >&2
  exit 1
fi
```

### 2. Git history cleanup (only if secrets were ever committed/pushed)
This repo currently has zero commits, so this section applies only if you
copy the code elsewhere. If secrets ever land in pushed history:

1. Rotate every leaked key FIRST (history cleaning without rotation is useless).
2. Clean history (choose one):
   - `git filter-repo --path .env --path nvidia.api.key --invert-paths`
   - Or BFG: `bfg --delete-files nvidia.api.key`
3. `git reflog expire --expire=now --all && git gc --prune=now --aggressive`
4. Force-push **only after confirming with collaborators** — this rewrites history.

### 3. Credential rotation checklist (operator)
- [ ] NVIDIA NIM: revoke old key at https://build.nvidia.com/ (responses already
      returned `410 Gone`, suggesting revocation — confirm), create new key.
- [ ] Run **`python setup_keys.py`** — the first-run wizard stores the new key
      in `.johnny/credentials/api_keys.env` (0600, gitignored). This is the
      ONLY supported place for keys; `.env` should stay key-free when sharing.
- [ ] Rotate / remove `JOHNNY_API_TOKEN` via `setup_keys.py --status`.
- [ ] Consider OS secret manager (libsecret/gnome-keyring) for production.

### Key storage design (for shared/pushed projects)
- Repo ships with **zero keys**. `.env.example` has placeholders only.
- On first `./run_backend.sh`: the key wizard `setup_keys.py` runs automatically
  (skip with Ctrl+C → runs offline MOCK mode).
- Keys live in `.johnny/credentials/api_keys.env` — mode 0600, gitignored,
  loaded by `backend/core/secrets_loader.py` on server start (real OS env
  always wins over the file). Values are never logged or echoed in full.
- Show masked key status anytime: `python setup_keys.py --status`.
- Remove one stored key: `python setup_keys.py --remove NIM_API_KEY`.

## ✅ Implemented (code)

### 4. API authentication & rate limiting (`backend/core/api_security.py`)
- Token auth on all `/api/v1/*` except `/api/v1/health`, `/api/v1/auth/token` and preflight `OPTIONS`.
- Accepted headers: `X-Johnny-Token: <token>` or `Authorization: Bearer <token>`.
- Token from env `JOHNNY_API_TOKEN` or generated (stored `0600` at
  `.johnny/credentials/api_token`, gitignored).
- Rate limits (sliding window, per-IP + per-endpoint-class), 429 + `Retry-After`:
  | Endpoint class | Limit |
  |---|---|
  | `/api/v1/orchestration/*` | 5/min |
  | `/api/v1/agent-bus/*` | 5/min |
  | `/api/v1/chat/*` | 10/min |
  | `/api/v1/browser/*` | 10/min |
  | `/api/v1/tools/*` | 15/min |
  | `/api/v1/tasks/*` | 10/min |
  | all other `/api/v1/*` | 120/min |
- Request body cap 2 MB (413), timeouts via uvicorn (`timeout_keep_alive`).
- Security headers on every response: `X-Content-Type-Options`,
  `X-Frame-Options`, `Referrer-Policy`, `Content-Security-Policy`.

### 5. Sandbox hardening
- `backend/tools/terminal.py`: **removed `shell=True` completely.** Shell
  meta-features (pipes) require explicit user approval, every pipe segment's
  binary must be in an allowlist, cwd must be inside `$HOME`, environment is
  sanitized (no `LD_PRELOAD`/`PYTHONPATH`), timeout hard cap 120 s, output
  truncated at 100 KB.
- `backend/security/permissions.py`: forbidden-pattern set expanded
  (`curl|sh`, `base64 -d`, netcat/reverse shells, `eval` obfuscation), plus a
  **safe-command allowlist** — unlisted binaries require explicit user approval.
- `backend/tools/filesystem.py` + `backend/core/security.py`: symlink-aware
  boundary checks (`Path.resolve()`), read *and* write blocking of
  `.env`, `.ssh`, `.bashrc`, `.profile`, `.zshrc`, `id_rsa`, `*.pem`, `*.key`,
  `.git-credentials`, `.netrc`.
- `backend/agents/task_engine.py`: **no auto-approval of Level 2/3** anymore —
  those steps pause, publish a `PERMISSION_REQUEST` on the agent bus, and only
  run when the task was created with `user_approved: true`.

### 6. SSRF / egress (`backend/tools/browser_automation.py`)
- Private/reserved/link-local/loopback ranges blocked (::1, 127/8, 10/8,
  172.16/12, 192.168/16, 169.254/16, fc00::/7, fe80::/10), plus
  metadata endpoints (`169.254.169.254`, `metadata.google.internal`, …).
- DNS resolved and **all** A/AAAA records validated (DNS-rebinding defense).
- Optional egress allowlist via `JOHNNY_EGRESS_ALLOWLIST` (comma-separated
  hosts, `*.domain.com` patterns supported). Unset = public hosts allowed.
- Timeouts (10 s), redirect cap (5), response size cap (2 MB).
- Navigation fallback no longer returns `success: true`; failures carry
  `success: false` + `simulated: true` + `error`.

### 7. Multi-agent data safety
- `backend/core/redaction.py` applied at: agent-bus publish (content +
  metadata), task-store checkpoints (with warning log), audit log entries.
- Agent-bus debug `/publish` endpoint **removed** (prevented forged events /
  fake permission approvals).
- Deliberation: cascade escalation now passes conversation history;
  confidence is calibrated from response quality signals instead of the
  hardcoded 0.85.

### 8. Evidence merger fix
- Cross-checking previously flagged any single-model claim (out of N models)
  as `CONFLICT` — that conflated "not corroborated" with "disputed".
  Now: no-opposition claims become `UNVERIFIED` with a discounted score;
  `conflict_detected` only triggers on genuine opposition.

### 9. Observability & audit
- `backend/core/api_security.audit_log()` writes structured JSON lines to
  `backend/logs/audit.log` (gitignored) with timestamp, action, target,
  result, severity and a SHA-256 token *hash* (never the token).
- Audited actions: `tool_execute`, `browser_navigate`, `browser_action`,
  `task_execute`, `orchestration_deliberate`, `agent_bus_permission_resolve`,
  `auth_token_bootstrap_denied`.

### 10. httpx pooling
- `nim_provider` now shares one pooled `AsyncClient` (TCP/TLS reuse) with
  configurable `NIM_CONNECT_TIMEOUT` / `NIM_REQUEST_TIMEOUT`.
