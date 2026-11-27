# JOHNNY HARDENING PROMPT FOR ANTIGRAVITY

Copy and paste this entire prompt into Antigravity. It is designed to be executed against `/home/anshu-04/Projects/johnny` with zero assumptions.

## PROMPT START

```
You are an expert security-focused engineer tasked with hardening the "Johnny" desktop AI pet project.

Project root: /home/anshu-04/Projects/johnny
Goal: Fix all critical/high/medium issues found in the security audit WITHOUT breaking existing functionality. Make minimal, targeted changes. Do not refactor unrelated code.

CONTEXT:
- Backend: FastAPI (Python) in backend/
- Frontend/Desktop: Tauri 2 + React + TypeScript in apps/desktop
- Tools/sandbox exist but have bypasses
- API keys are currently committed in .env and nvidia.api.key (MUST be handled)
- Multi-model orchestration, agent bus, task engine present

OBJECTIVES (in order of priority):
1) SECRET HANDLING & GIT SAFETY
2) AUTHN/Z + RATE LIMITING
3) SHELL/TOOL SANDBOX HARDENING
4) SSRF/NETWORK EGRESS
5) MULTI-AGENT DATA SAFETY (redaction, bus hardening)
6) ORCHESTRATOR/BUG FIXES
7) OBSERVABILITY/AUDIT
8) VALIDATION & TESTS

DETAILED REQUIREMENTS:

### 1) SECRET HANDLING & GIT SAFETY
- [ ] REMOVE secrets from tracked files: delete or redact .env and nvidia.api.key from working tree. Replace with .env.example containing placeholders only.
- [ ] Update .gitignore to include .env, *.key, secrets/, .johnny/credentials*, *.pem
- [ ] Add a secrets scanner check (simple regex) in docs/SECURITY_HARDENING.md
- [ ] Ensure backend/core/config.py never logs keys. Add redaction helper.
- [ ] DO NOT commit real keys. If git history needs cleaning, document steps in docs/SECURITY_HARDENING.md (do NOT force-push without explicit instruction)

### 2) AUTHN/Z + RATE LIMITING
- [ ] Add local API auth: simple token-based auth for non-health endpoints. Bind to 127.0.0.1 only (already). Generate token on first run or read from env JOHNNY_API_TOKEN. Require header X-Johnny-Token or Authorization: Bearer for all /api/v1/* except /health and OPTIONS.
- [ ] Add rate limiting middleware (slowapi or in-house). Limits: chat/stream 10 req/min, orchestration/deliberate 5 req/min, tools/execute 15 req/min, browser/* 10 req/min, agent-bus/publish BLOCKED or very strict.
- [ ] Add per-IP and per-endpoint limits. Return 429 with Retry-After.
- [ ] Add request size limits (already partial) and timeout enforcement.

### 3) SHELL/TOOL SANDBOX HARDENING
- [ ] Eliminate or strictly gate shell=True in backend/tools/terminal.py. Prefer shlex.split always. If shell features absolutely required, require LEVEL_3 + explicit user approval + allowlist of shell builtins/pipes with strict validation.
- [ ] In backend/agents/task_engine.py: DO NOT auto-approve Level 2/3. For autonomous execution, require user_approved only for Level 0/1, or pause and request approval via agent bus for >=LEVEL_2. Change execute_task to respect permissions properly.
- [ ] Strengthen PermissionManager: add command allowlist for common safe commands, expand forbidden patterns, block obfuscation (base64|eval|curl|wget piping to shell).
- [ ] Filesystem: in WriteFileTool/DeleteFileTool, resolve symlinks (Path.resolve()) and verify realpath is within allowed boundaries. Block writing to .env, .ssh, .bashrc, .profile, .zshrc, id_rsa, *.pem. Add same checks to read paths.
- [ ] Terminal: enforce cwd within workspace/home, env sanitization (remove LD_PRELOAD, PYTHONPATH overrides), timeout hard cap, output truncation.

### 4) SSRF/NETWORK EGRESS
- [ ] Harden browser/navigation: block private/reserved ranges (127.0.0.0/8, 10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16, 169.254.0.0/16, ::1, fc00::/7, fe80::/7), metadata endpoints (169.254.169.254, metadata.google.internal), localhost domains. Resolve DNS and check IPs.
- [ ] Add egress allowlist for browser (configurable). Block by default for non-allowed hosts.
- [ ] Add timeouts, max redirects, size limits for httpx.
- [ ] Don't return success=True on navigation fallback - return proper error or clearly mark simulated with separate flag.

### 5) MULTI-AGENT DATA SAFETY
- [ ] Redaction: create backend/core/redaction.py to redact API keys, tokens, emails, paths with secrets, PEM blocks before logging/broadcasting/sending to models.
- [ ] Agent bus: require auth for /publish, disable or protect debug endpoints. Add event filtering/redaction. Consider read-only stream for untrusted clients.
- [ ] Orchestration: redact query/history before cross-model calls where possible. Don't log full raw outputs with secrets. Truncate large outputs in logs.
- [ ] Task store: redact logs/outputs before checkpointing. Warn if sensitive data detected.
- [ ] Evidence merger: fix consensus logic - don't mark unopposed-but-absent as CONFLICT. Add confidence calibration.

### 6) BUG FIXES
- [ ] Fix cascade to pass history to escalation call
- [ ] Fix orchestrator confidence (remove hardcoded 0.85 everywhere or make configurable)
- [ ] Fix browser navigate error handling
- [ ] Fix evidence merger conflict detection
- [ ] Add httpx connection pooling (shared AsyncClient)

### 7) OBSERVABILITY/AUDIT
- [ ] Add audit log for sensitive actions: tool_execute, file_write, file_delete, browser_navigate, orchestration_deliberate, agent_bus_publish
- [ ] Log to backend/logs/audit.log with structured JSON, include user/token hash, action, target, result
- [ ] Add security headers middleware

### 8) TESTS & DOCS
- [ ] Add tests for auth, rate limiting, SSRF blocking, shell injection prevention
- [ ] Create docs/SECURITY_HARDENING.md with manual steps
- [ ] Create docs/API_SECURITY.md
- [ ] Update README with security warnings

IMPLEMENTATION RULES:
- Edit files in place, minimal diffs
- Preserve existing APIs where possible
- Add dependencies to backend/requirements.txt if needed (slowapi, python-multipart not needed, just standard libs + httpx)
- Test with pytest after changes
- Do NOT add telemetry to external services

START NOW. Analyze current codebase, implement all fixes, run tests, report summary.
```

## PROMPT END
