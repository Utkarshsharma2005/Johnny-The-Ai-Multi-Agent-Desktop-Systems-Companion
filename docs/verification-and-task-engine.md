# Verification Engine & Autonomous Task Architecture (V0.5)

## Overview
This document describes the design of **Milestone V0.5: Verification Engine & Autonomous Task Execution** for Johnny.

---

## 🔄 Closed-Loop Verification Pipeline

Johnny adheres to the strict core principle: **Never claim a task is completed merely because code was generated**.

```
  [ Task Step Execution ] (Workspace Tools)
             │
             ▼
  [ Verification Pipeline ]
     ├── LINT         (py_compile / syntax checks)
     ├── HEALTH_CHECK (Service health & provider check)
     └── UNIT_TEST    (Pytest automated test runner)
             │
      ┌──────┴──────┐
   PASSED        FAILED
      │             │
      ▼             ▼
[ COMPLETED ]   [ RECOVERING ] ──► Apply Patch via Tools ──► Re-Verify
```

---

## 🤖 Autonomous Task Engine State Machine

Tasks transition through a formal state machine:
* `PLANNING`: Goal prompt decomposed into plan execution steps (`TaskStep`).
* `EXECUTION`: Sequential tool execution via `ToolRegistry`.
* `VERIFYING`: Automated verification checks via `VerificationEngine`.
* `RECOVERING`: Automated failure log analysis, code patching, and re-verification (up to 2 retries).
* `COMPLETED`: Verification PASSED with confidence score.
* `FAILED`: Exhausted recovery retries; requires user inspection.

---

## 🔌 API Endpoints

### Verification Router (`/api/v1/verification`)
* `POST /api/v1/verification/verify`: Triggers linting, health check, and test verification suite.

### Tasks Router (`/api/v1/tasks`)
* `GET /api/v1/tasks`: Returns list of all autonomous tasks.
* `POST /api/v1/tasks/create`: Initializes a new autonomous task.
* `GET /api/v1/tasks/{task_id}`: Returns detailed task state, plan steps, and verification report.
* `POST /api/v1/tasks/{task_id}/execute`: Triggers autonomous step execution & verification loop.
