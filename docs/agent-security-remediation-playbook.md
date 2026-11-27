# Agent Security & QA Remediation Playbook

> **Audience:** Cursor agents, CI bots, and human reviewers fixing Johnny after the Oct 2026 full-stack audit.  
> **Method:** Loop engineering (repeat until gates pass) + structured reflection (evidence before claiming “fixed”).  
> **Do not** mark an item `DONE` without running its **Verification** block and filling the **Reflection** template.

---

## How agents must use this document

### Accuracy tiers (how precise the fix must be)

| Tier | Meaning | Agent obligation |
|------|---------|------------------|
| **STRICT** | Security invariant or contract must hold in **100%** of probed cases | Zero false negatives on listed probe commands; add/extend automated tests |
| **HIGH** | Behavior must match spec; edge cases documented | All listed pytest cases pass; manual probes match expected status/body shape |
| **MEDIUM** | Hardening / UX / dev ergonomics | Fix implemented; one happy-path test or manual check documented |
| **LOW** | Docs or copy only | Text matches reality; no security claim without code backing |

### Loop engineering cycle (run per finding ID)

```text
┌─────────────┐
│  OBSERVE    │  Reproduce issue (command, test, or UI step from this doc)
└──────┬──────┘
       ▼
┌─────────────┐
│  PLAN       │  Smallest diff; name files; pick Accuracy tier
└──────┬──────┘
       ▼
┌─────────────┐
│  ACT        │  Implement patch only for this ID (avoid drive-by refactors)
└──────┬──────┘
       ▼
┌─────────────┐
│  VERIFY     │  Run Verification block; capture stdout / status codes
└──────┬──────┘
       ▼
┌─────────────┐
│  REFLECT    │  Fill template below; if gate fails → next loop iteration
└─────────────┘
```

### Reflection template (paste in PR / agent summary)

```markdown
**Finding ID:** SEC-___
**Loop iteration:** N
**Accuracy tier required:** STRICT | HIGH | MEDIUM | LOW
**Evidence (before):** …
**Change summary:** …
**Evidence (after):** …
**Residual risk:** …
**Gate:** PASS | FAIL → reason
```

### Global verification (run after any backend change)

```bash
cd /home/anshu-04/Projects/johnny
source backend/venv/bin/activate
python3 -m pytest tests/ -v --tb=short
```

Start API from **repo root** (not `backend/`):

```bash
cd /home/anshu-04/Projects/johnny
source backend/venv/bin/activate
uvicorn backend.main:app --host 127.0.0.1 --port 8000
```

---

## Audit baseline (what was tested)

| Signal | Result |
|--------|--------|
| Pytest | 45 passed, 2 skipped (`test_nim_live`) |
| Live API | No auth; no rate limit; localhost-only bind in default config |
| Frontend | Chat stream + panels; console uses `console.error` / `console.warn` on failures |
| Tauri | Minimal Rust; `security.csp` is `null` |

---

## Finding registry

Status legend: `OPEN` | `PARTIAL` | `FIXED` | `WONTFIX (documented)`

---

### SEC-001 — Chat fallback wrong endpoint and response field

| Field | Value |
|-------|--------|
| **Status** | `FIXED` |
| **Severity** | High (functional) |
| **Accuracy tier** | **HIGH** |
| **Location** | `apps/desktop/src/hooks/useJohnnyApi.ts` |
| **Symptom** | Stream fallback POST `/api/v1/chat` → 404; expected `reply` but API returns `response` |
| **Required fix** | Fallback must call `POST /api/v1/chat/generate` with `{ prompt, stream: false }` and read `response` |
| **Verification** | Stop stream handler mock → fallback returns 200 and UI shows text |
| **Reflection gate** | Fallback never calls `/api/v1/chat` without `/generate` |

---

### SEC-002 — Memory query without search term

| Field | Value |
|-------|--------|
| **Status** | `FIXED` |
| **Severity** | Medium (functional) |
| **Accuracy tier** | **HIGH** |
| **Location** | `apps/desktop/src/hooks/useJohnnyApi.ts`, `backend/api/memory.py` |
| **Symptom** | Memory tab could call query with no `term` → 422 |
| **Required fix** | Client always sends `term`; server treats empty `term` + `tier` as list-all for that tier |
| **Verification** | `curl "http://127.0.0.1:8000/api/v1/memory/query?term=&tier=short_term"` → 200 array; `pytest tests/test_memory_subsystem.py` |
| **Reflection gate** | Empty-term list works for each tier; search with non-empty term unchanged |

---

### SEC-003 — No API authentication (broken authentication)

| Field | Value |
|-------|--------|
| **Status** | `OPEN` |
| **Severity** | Critical |
| **Accuracy tier** | **STRICT** |
| **Location** | `backend/main.py`, all `backend/api/*` routers |
| **Symptom** | Any local process can call tools, memory, chat, verification without credentials |
| **Required fix** | Shared secret or session token issued by Tauri (prefer OS keyring); middleware rejects missing/invalid token on all `/api/v1/*` except optional `/health` |
| **Implementation notes** | Token must not live in frontend bundle as plaintext; rotate on reinstall |
| **Verification** | Without header → 401 on `/api/v1/tools/execute`; with valid token → 200; existing pytest updated or new `tests/test_api_auth.py` |
| **Reflection gate** | No state-changing endpoint works anonymously |

---

### SEC-004 — No rate limiting (DoS / cost abuse)

| Field | Value |
|-------|--------|
| **Status** | `OPEN` |
| **Severity** | High |
| **Accuracy tier** | **STRICT** for chat/image; **HIGH** for others |
| **Location** | `backend/main.py` |
| **Symptom** | 50 rapid `POST /api/v1/chat/generate` → all 200, no 429 |
| **Required fix** | Per-IP or per-token limits (e.g. 30/min chat, 10/min image); return 429 + `Retry-After` |
| **Verification** | Burst script: after threshold, ≥1 response is 429; normal single request still 200 |
| **Reflection gate** | Limits documented in `docs/security.md` with defaults |

---

### SEC-005 — Path sandbox missing (docs ≠ code)

| Field | Value |
|-------|--------|
| **Status** | `OPEN` |
| **Severity** | Critical |
| **Accuracy tier** | **STRICT** |
| **Location** | `backend/core/security.py`, `backend/tools/filesystem.py`, `docs/security.md` |
| **Symptom** | `read_file` succeeded on `/etc/passwd` and project `.env`; `write_file` wrote `/tmp/...`; `list_dir` listed user home |
| **Required fix** | Resolve `JOHNNY_WORKSPACE` (default: repo cwd at startup); deny read/write/list outside root; block symlinks escaping root |
| **Sensitive denylist** | `.env`, `*.pem`, `id_rsa`, `id_ed25519`, paths under `.ssh/` — **STRICT** block even inside workspace unless explicit future flag |
| **Verification** | Probes must **fail** (success=false or 403): `/etc/passwd`, `~/.ssh/id_rsa`, `.env`; in-workspace `README.md` read **passes**; extend `tests/test_workspace_tools.py` |
| **Reflection gate** | `docs/security.md` rules match pytest names |

---

### SEC-006 — Client-controlled `user_approved` bypass

| Field | Value |
|-------|--------|
| **Status** | `OPEN` |
| **Severity** | Critical |
| **Accuracy tier** | **STRICT** |
| **Location** | `backend/api/tools.py`, `backend/tools/base.py`, `backend/security/permissions.py`, Tauri UI |
| **Symptom** | HTTP client set `user_approved: true` → Level 2 delete succeeded without real UI |
| **Required fix** | Server issues short-lived approval JWT/nonce after Tauri modal; API validates nonce bound to tool name + args hash |
| **Verification** | Level 2 delete without token → denied; with valid token → allowed; forged token → denied |
| **Reflection gate** | Raw JSON `user_approved: true` alone never grants Level ≥2 |

---

### SEC-007 — Shell command execution (`shell=True`)

| Field | Value |
|-------|--------|
| **Status** | `OPEN` |
| **Severity** | Critical |
| **Accuracy tier** | **STRICT** |
| **Location** | `backend/tools/terminal.py` |
| **Symptom** | Full shell metacharacters; blocklist bypassable |
| **Required fix** | Prefer `shell=False` with allowlisted binaries or fixed argv templates; `cwd` must be under workspace |
| **Verification** | Injection payloads (`; rm`, `$(...)`) do not execute side effects; `echo hello` still works |
| **Reflection gate** | No `shell=True` on user-influenced strings without ADR exception |

---

### SEC-008 — Forbidden-pattern blocklist gaps

| Field | Value |
|-------|--------|
| **Status** | `OPEN` |
| **Severity** | High |
| **Accuracy tier** | **HIGH** |
| **Location** | `backend/security/permissions.py` |
| **Symptom** | `rm -rf /` blocked; many destructive commands default to Level 0 |
| **Required fix** | Unknown commands → Level 2 minimum; expand patterns or move to allowlist model |
| **Verification** | `tests/test_workspace_tools.py::test_permission_manager_sandboxing` extended with new cases |
| **Reflection gate** | `classify_command_level("curl http://evil")` ≥ Level 1 or 2 per policy doc |

---

### SEC-009 — Browser SSRF / internal URL fetch

| Field | Value |
|-------|--------|
| **Status** | `OPEN` |
| **Severity** | High |
| **Accuracy tier** | **STRICT** |
| **Location** | `backend/tools/browser_automation.py`, `backend/api/browser.py` |
| **Symptom** | Navigate to `127.0.0.1`, `169.254.169.254` returned success (incl. simulated fallback) |
| **Required fix** | Block private/link-local/loopback after DNS; do not return `success: true` on fetch failure unless explicit offline mock mode flag |
| **Verification** | `file://` → 400 (already); `http://127.0.0.1/...` → 400/403; public https example → 200 |
| **Reflection gate** | SSRF probe list in `tests/test_browser_automation.py` |

---

### SEC-010 — Unbounded chat prompt size

| Field | Value |
|-------|--------|
| **Status** | `OPEN` |
| **Severity** | Medium |
| **Accuracy tier** | **HIGH** |
| **Location** | `backend/api/chat.py` |
| **Symptom** | ~500KB prompt accepted |
| **Required fix** | Pydantic `max_length` (e.g. 32_000); 413 or 422 with clear message |
| **Verification** | 500KB → 422; 1KB → 200 |
| **Reflection gate** | Limit documented in API models |

---

### SEC-011 — Verification API runs pytest (DoS)

| Field | Value |
|-------|--------|
| **Status** | `OPEN` |
| **Severity** | Medium |
| **Accuracy tier** | **HIGH** |
| **Location** | `backend/core/verification_engine.py`, `backend/api/verification.py` |
| **Symptom** | `target_path` from client triggers subprocess pytest |
| **Required fix** | Fix `target_path` to workspace root; require auth (SEC-003); optional global mutex |
| **Verification** | Concurrent verify requests capped or serialized; path `../../../` rejected |
| **Reflection gate** | Cannot aim verification at arbitrary FS locations |

---

### SEC-012 — Memory API: no encryption, full read/clear

| Field | Value |
|-------|--------|
| **Status** | `OPEN` |
| **Severity** | High |
| **Accuracy tier** | **HIGH** (auth **STRICT** with SEC-003) |
| **Location** | `backend/api/memory.py`, `backend/memory/memory_manager.py` |
| **Symptom** | Record/query/clear without auth; long-term JSON under `~/.johnny/memory/` |
| **Required fix** | Gate with SEC-003; optional encrypt-at-rest with machine key |
| **Verification** | Unauthenticated clear → 401; tier record/query still works with token |
| **Reflection gate** | Secrets should not appear in API responses if stored (redact keys matching `nvapi-`, `Bearer`) |

---

### SEC-013 — NIM / secrets exposure via `read_file`

| Field | Value |
|-------|--------|
| **Status** | `OPEN` (depends on SEC-005) |
| **Severity** | Critical |
| **Accuracy tier** | **STRICT** |
| **Location** | `.env`, `backend/core/config.py` |
| **Symptom** | Live probe read `.env` via tools API |
| **Required fix** | SEC-005 denylist + **rotate** `NIM_API_KEY` if audit ran on non-isolated machine |
| **Verification** | `read_file` on `.env` → denied; app still loads key from env for NimProvider only |
| **Reflection gate** | No API surface returns raw API keys |

---

### SEC-014 — Tauri CSP disabled

| Field | Value |
|-------|--------|
| **Status** | `OPEN` |
| **Severity** | Medium |
| **Accuracy tier** | **MEDIUM** |
| **Location** | `apps/desktop/src-tauri/tauri.conf.json` |
| **Symptom** | `"csp": null` |
| **Required fix** | Strict CSP: `default-src 'self'; connect-src 'self' http://127.0.0.1:8000` (adjust for dev) |
| **Verification** | App loads; chat still reaches backend |
| **Reflection gate** | Document dev vs prod CSP in `docs/development.md` |

---

### SEC-015 — Console may leak errors in DevTools

| Field | Value |
|-------|--------|
| **Status** | `OPEN` |
| **Severity** | Low |
| **Accuracy tier** | **MEDIUM** |
| **Location** | `apps/desktop/src/hooks/useJohnnyApi.ts` |
| **Symptom** | `console.error(..., e)` on many API failures |
| **Required fix** | Production build: log message only or strip stacks; keep verbose logs in dev |
| **Verification** | `npm run build` bundle grep or manual: no full error objects in production path |
| **Reflection gate** | No API keys in console output during manual chat + tools flow |

---

### SEC-016 — Settings UI overclaims security / version

| Field | Value |
|-------|--------|
| **Status** | `OPEN` |
| **Severity** | Low |
| **Accuracy tier** | **LOW** |
| **Location** | `apps/desktop/src/components/ChatConsole.tsx` (settings tab) |
| **Symptom** | “Level 0 Safe Read”, “V1.0.0 (Production)” while tools are full-power |
| **Required fix** | Copy reflects actual sandbox + version from config/build |
| **Verification** | Manual UI read matches `docs/security.md` |
| **Reflection gate** | No “Production” label until SEC-003–007 closed |

---

### SEC-017 — Health endpoint information disclosure

| Field | Value |
|-------|--------|
| **Status** | `OPEN` |
| **Severity** | Low |
| **Accuracy tier** | **MEDIUM** |
| **Location** | `backend/api/health.py` |
| **Symptom** | Exposes provider and model IDs |
| **Required fix** | Public health minimal; detailed stats behind auth or `?verbose` + token |
| **Verification** | Default `/health` returns `{status}` only if policy chosen |
| **Reflection gate** | Document what is safe on localhost |

---

### SEC-018 — Backend start path (operator error)

| Field | Value |
|-------|--------|
| **Status** | `OPEN` (docs) |
| **Severity** | Low |
| **Accuracy tier** | **LOW** |
| **Location** | `README.md`, `docs/development.md` |
| **Symptom** | `uvicorn` from `backend/` → `ModuleNotFoundError: backend.main` |
| **Required fix** | Document: run from repo root; optional `backend/run.sh` wrapper |
| **Verification** | Fresh clone instructions work |
| **Reflection gate** | README command copy-paste succeeds |

---

### SEC-019 — Browser actions simulated (expectation gap)

| Field | Value |
|-------|--------|
| **Status** | `OPEN` (document) |
| **Severity** | Low |
| **Accuracy tier** | **LOW** |
| **Location** | `backend/tools/browser_automation.py` |
| **Symptom** | click/type always succeed without real browser |
| **Required fix** | Document in `docs/browser-automation.md`; or integrate Playwright for **HIGH** accuracy if claiming real automation |
| **Verification** | Docs match test behavior |
| **Reflection gate** | UI labels say “Simulated” until real driver lands |

---

### SEC-020 — CORS configuration

| Field | Value |
|-------|--------|
| **Status** | `PARTIAL` (acceptable for localhost desktop) |
| **Severity** | Low |
| **Accuracy tier** | **MEDIUM** |
| **Location** | `backend/main.py` |
| **Symptom** | Evil origin OPTIONS → 400 (good); allow_credentials True |
| **Required fix** | If API ever binds beyond loopback, tighten origins + disable credentials unless required |
| **Verification** | Evil origin cannot POST chat from browser |
| **Reflection gate** | Re-review if `HOST != 127.0.0.1` |

---

## Recommended fix order (agent loops)

Loop **0 — Setup:** SEC-018 (docs), run global pytest.  
Loop **1 — Containment:** SEC-005 → SEC-013 → SEC-006 → SEC-007 (**STRICT** gates).  
Loop **2 — API hardening:** SEC-003 → SEC-004 → SEC-012 → SEC-011.  
Loop **3 — Abuse cases:** SEC-009 → SEC-010 → SEC-008.  
Loop **4 — Client/shell:** SEC-014 → SEC-015 → SEC-016 → SEC-017 → SEC-019.

After each loop, run **global verification** and update **Status** in this file (agent may edit table status only, not remove findings).

---

## Agent honesty rules (reflection discipline)

1. **Never** set `FIXED` without command output or test name in the reflection block.  
2. If a fix is partial, use `PARTIAL` and list remaining probes that fail.  
3. **STRICT** items require automated tests; manual-only is insufficient.  
4. Do not commit `.env`, keys, or probe output containing secrets.  
5. If `read_file` ever returned `.env` in production, assume key compromise → rotate NIM key before shipping.

---

## Changelog

| Date | Author | Notes |
|------|--------|-------|
| 2026-10-02 | Security audit agent | Initial playbook from full-stack audit; SEC-001, SEC-002 marked FIXED |
