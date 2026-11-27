# API Security Reference

How the Johnny backend API is protected after the 2026-11 hardening.

## Authentication

All `/api/v1/*` endpoints require a token **except**:

- `GET /api/v1/health` — liveness probe (no secrets returned)
- `GET /api/v1/auth/token` — frontend bootstrap (origin-checked, see below)
- `OPTIONS` preflight requests

Accept both forms:

```
X-Johnny-Token: <token>
Authorization: Bearer <token>
```

### Token lifecycle
1. If `JOHNNY_API_TOKEN` is set in the **OS environment**, that value is used.
2. Otherwise a 32-byte URL-safe token is generated on first backend start and
   persisted to `.johnny/credentials/api_token` with `0600` permissions
   (path is gitignored).
3. Frontend (Tauri) obtains it via `GET /api/v1/auth/token`, which only
   responds to requests carrying an `Origin` header from the Tauri/Vite
   allowlist (CORS origins). Cross-origin web pages cannot read the response.
   CLI users read the credential file directly.
4. Disable the bootstrap endpoint by setting `JOHNNY_DISABLE_TOKEN_BOOTSTRAP=1`.
5. **Dev/test only:** auth can be disabled with `JOHNNY_DISABLE_API_AUTH=1`
   in the real environment — `.env` cannot disable it.

## Rate limiting

Sliding-window limiter keyed by client IP + endpoint class.
`429 Too Many Requests` responses include a `Retry-After` header.

| Endpoint class           | Requests/min |
|--------------------------|--------------|
| orchestration/deliberate | 5            |
| agent-bus/*              | 5            |
| chat/*, browser/*, tasks/* | 10         |
| tools/*                  | 15           |
| any other /api/v1/*      | 120          |

## Request limits

- Body size cap: 2 MB → `413`
- Prompt length caps: chat 32 K chars, orchestration query 8 K chars
- Terminal output truncated at 100 KB; task writes capped at 1 MB

## Agent bus

- `POST /agent-bus/publish` was **removed** — external event injection would
  allow forged permission approvals.
- Published events are redacted (API keys, tokens, PEM blocks) before
  broadcast; SSE stream remains auth-protected and rate-limited.

## Audit log

`backend/logs/audit.log` — one JSON object per line:

```json
{"ts": "2026-11-03T19:22:31Z", "action": "tool_execute", "target": "delete_file({'file_path': 'x'})",
 "result": "failed", "severity": "warn", "token_hash": "0e199a2789c0", "client": "127.0.0.1"}
```

Only the **hash** of the API token is ever recorded.

## Error semantics

- Unhandled exceptions return a generic 500 — no tracebacks leak.
- Deliberate/tool failures return domain errors with bounded messages.
- Browser navigation that cannot fetch reports `success: false`
  (+ `simulated: true`) rather than pretending to succeed.
