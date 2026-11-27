# 🧪 Johnny — Test Strategy
> **Version**: 1.1.0 | **Last Updated**: 2026-10-18

---

## 1. Philosophy

> **Never claim a feature is complete unless it has been tested.**

Johnny's test strategy follows the principle of **vertical testing** — every merged feature must have a test that proves it works end-to-end before being marked complete. No placeholder tests. No mocks that pretend real behavior.

---

## 2. Test Pyramid

```
        ┌─────────────────────────────┐
        │   E2E / Integration Tests   │  ← API endpoint tests (ASGI TestClient)
        │       (Highest Value)       │     Full request→response cycles
        ├─────────────────────────────┤
        │     Component Tests         │  ← Module-level logic tests
        │   (Unit + Integration)      │     Tool execution, memory manager,
        │                             │     orchestrator, task engine
        ├─────────────────────────────┤
        │     Unit Tests              │  ← Pure function tests
        │   (Fast, No I/O)            │     Intent classifier, security sandbox,
        │                             │     evidence merger, latency tracker
        └─────────────────────────────┘
```

---

## 3. Test Structure

```
tests/
├── test_browser_automation.py      # Browser tool: URL validation, navigation, actions
├── test_chat_stream.py             # Chat endpoints: generate, stream, intent routing
├── test_config.py                  # Settings loader, env var resolution
├── test_image_analysis.py          # Image inspector: security, format, size checks
├── test_memory_subsystem.py        # Memory tiers: sliding window, persistence, API
├── test_model_router.py            # Model routing: intent→model resolution
├── test_multimodel_orchestrator.py # Orchestrator: ensemble, cascade, fusion strategies
├── test_nim_live.py                # Live NIM API tests (skipped without API key)
├── test_persistence_resumption.py  # Task persistence: save/load/resume/crash recovery
├── test_requirement_compiler.py    # Requirement compiler: gather, lock, API
├── test_screen_intelligence.py     # Screen: capture, change detection, privacy, escalation
├── test_task_engine.py             # Task lifecycle: create→execute→verify states
├── test_telemetry.py               # Latency tracker: stage measurement, totals
├── test_verification_engine.py     # Verification: lint, unit test, health check
└── test_workspace_tools.py         # Tools: filesystem, terminal, git, permissions
```

---

## 4. Testing Modes

### 4.1 Offline / CI Mode (Default)
```bash
MODEL_PROVIDER=mock python -m pytest tests/ --ignore=tests/test_nim_live.py -v
```
- Uses `MockModelProvider` for all model calls
- Zero network requests
- All 43 tests pass in ~2.5 seconds
- Safe for CI/CD

### 4.2 Live NIM Integration Mode
```bash
# Requires NIM_API_KEY in .env
MODEL_PROVIDER=nim python -m pytest tests/test_nim_live.py -v -s
```
- Hits real NVIDIA NIM API
- Validates actual streaming, model switching, vision analysis
- Run manually before releases

### 4.3 Verbose Debug Mode
```bash
MODEL_PROVIDER=mock python -m pytest tests/ -v -s --tb=short
```

---

## 5. Test Coverage Requirements

| Module | Required Coverage | Current Status |
|--------|-------------------|----------------|
| `backend/api/*.py` | ≥ 90% | ✅ All endpoints tested |
| `backend/core/*.py` | ≥ 85% | ✅ Core logic tested |
| `backend/models/*.py` | ≥ 80% | ✅ Router + orchestrator tested |
| `backend/tools/*.py` | ≥ 85% | ✅ All tools tested |
| `backend/memory/` | ≥ 90% | ✅ All tiers tested |
| `backend/perception/` | ≥ 75% | ✅ Capture + escalation tested |
| `backend/security/` | ≥ 95% | ✅ Permission levels tested |
| Frontend components | ≥ 0% (TODO) | ❌ Not yet set up |

---

## 6. Security Test Cases (Must Have)

These are non-negotiable security regression tests that must pass on every PR:

| Test ID | Description | Module |
|---------|-------------|--------|
| SEC-T01 | Path traversal `../../etc/shadow` returns 400, not file contents | `test_workspace_tools.py` |
| SEC-T02 | `/proc/self/environ` read returns 400 | `test_workspace_tools.py` |
| SEC-T03 | Write outside home dir returns PermissionError | `test_workspace_tools.py` |
| SEC-T04 | Fork bomb pattern blocked by PermissionManager | `test_workspace_tools.py` |
| SEC-T05 | `role: "system"` in chat history returns 422 | `test_chat_stream.py` |
| SEC-T06 | Prompt >32K chars returns 422 | `test_chat_stream.py` |
| SEC-T07 | Memory value >4K chars returns 400 | `test_memory_subsystem.py` |
| SEC-T08 | Invalid `image_path` in orchestration returns 400 | `test_multimodel_orchestrator.py` |
| SEC-T09 | Invalid memory tier in DELETE returns 400 | `test_memory_subsystem.py` |
| SEC-T10 | Task ID with path traversal chars sanitized correctly | `test_persistence_resumption.py` |

---

## 7. Adding New Tests

### Naming Convention
```
test_{module_name}.py
test_{feature_area}_{specific_behavior}()
```

### Required Structure for API Endpoint Tests
```python
@pytest.mark.asyncio
async def test_{endpoint_name}_{expected_behavior}():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        response = await ac.post("/api/v1/...", json={...})
    assert response.status_code == 200
    data = response.json()
    assert "expected_key" in data
```

### Required Structure for Security Tests
```python
def test_security_{attack_name}_rejected():
    valid, msg, _ = SecuritySandbox.validate_file_path("../../etc/shadow")
    assert valid is False
    assert "traversal" in msg.lower() or "denied" in msg.lower()
```

---

## 8. CI Integration (Recommended Setup)

```yaml
# .github/workflows/test.yml (to be created)
- name: Run Johnny backend tests
  run: |
    cd backend && pip install -r requirements.txt
    cd ..
    MODEL_PROVIDER=mock python -m pytest tests/ --ignore=tests/test_nim_live.py -v
  env:
    MODEL_PROVIDER: mock
```

---

## 9. Test Data / Fixtures

All test fixtures are inline in test files. No external fixture files needed.

Key patterns:
- Temp directories: use `tmp_path` pytest fixture for disk I/O tests
- ASGI client: use `httpx.AsyncClient(transport=ASGITransport(app=app))`
- Mock provider: set `MODEL_PROVIDER=mock` env var or `os.environ["MODEL_PROVIDER"] = "mock"` in test setup
- Image tests: use `PIL.Image.new()` to create test images in memory

---

## 10. When Tests Are Required

| Situation | Required? |
|-----------|-----------|
| New API endpoint | ✅ Yes — endpoint test required |
| New tool | ✅ Yes — tool execute test + permission test |
| Security fix | ✅ Yes — regression test for the attack vector |
| Bug fix | ✅ Yes — test that reproduces the bug |
| New model provider | ✅ Yes — mock + live test |
| UI component | 🟡 Recommended — visual snapshot test |
| Docs update only | ❌ No |
| Config change | 🟡 If it affects behavior |
