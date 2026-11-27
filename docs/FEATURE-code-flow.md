# Feature: Phase 2 — Code Flow (Requirements → DAG → Execute → Verify)

**Phase:** 2  
**Status:** ✅ Complete, Build Passing  
**Branch:** `redesign-v2`

---

## Overview

The **Code** tab is now a unified flow panel that takes a natural-language goal from zero to verified output in one continuous view:

```
Goal Input
   ↓
[Compile DAG]  ← Requirement Compiler (FastAPI backend)
   ↓
Questionnaire  ← User answers env/stack questions
   ↓
[Lock Requirements & Run Plan]
   ↓
Live Execution DAG  ← Real tool calls, file writes, shell commands
   ↓
Closed-Loop Verification Suite  ← pytest/build, real logs
   ↓
PASS ✅ / FAIL ❌  ← with confidence score + per-check output
```

---

## Component: `CodeFlowPanel.tsx`

**Location:** `apps/desktop/src/components/CodeFlowPanel.tsx`  
**Lines:** ~705  

### Phase 1 — Requirement Compiler

- User types goal (e.g. "Build auth system")  
- Quick flow pills: "Build auth", "Run pytest suite", "Inspect file tree", "Verify repository status"  
- Click **Compile DAG** → calls `compileRequirements(goal)` → backend `POST /api/v1/requirements/compile`  
- Shows:
  - Status badge (UNCOMPILED / QUESTIONNAIRE_READY / LOCKED)
  - Known environment table (OS, Python, Node, etc.)  
  - Questionnaire: selectable option buttons per question  
- Click **Lock Requirements & Run Plan** → calls `lockRequirements(answers)` + `createTask(goal, locked)` + `executeTask(id)`  
- Reset button always visible to start over  

### Phase 2 — Live Execution DAG

- Shows each task step as a checklist row: `⏳ PENDING` / `▶ RUNNING` / `✅ DONE` / `❌ FAIL`
- Each step shows: step name, tool tag (e.g. `shell`, `fs`, `git`), latency badge once done  
- Click any done step → expands collapsible output panel (monospace terminal)  
- Loading spinner animation while `isRunningFlow`  

### Phase 3 — Closed-Loop Verification

- Shows once task has `is_verified` or `verification_summary`  
- Confidence score bar (0–100%)  
- Per-check pass/fail table with expandable output  
- Task Logs accordion — raw execution log lines  
- **Run Verification** button to re-trigger `runVerification()`  

---

## Backend Endpoints Used

| Endpoint | Method | Purpose |
|---|---|---|
| `/api/v1/requirements/compile` | POST | Parse goal → DAG + questionnaire |
| `/api/v1/requirements/lock` | POST | Lock answers, finalize requirements |
| `/api/v1/requirements/state` | GET | Poll current requirement state |
| `/api/v1/tasks` | POST | Create task from goal + locked requirements |
| `/api/v1/tasks/{id}/execute` | POST | Run all steps in DAG |
| `/api/v1/tasks` | GET | List all tasks |
| `/api/v1/verify` | POST | Run closed-loop verification suite |

---

## Real Flow — End-to-End Test

```bash
# Backend verified working (direct Python):
task = await task_engine.create_task("Build auth system")
# → 4 steps: scaffold, write_auth, write_tests, run_tests

result = await task_engine.execute_task(task.id)
# → all 4 COMPLETED, is_verified=True, confidence=1.0
```

---

## Design Tokens Used

All solid — no gradient, no glow:

| Token | Value |
|---|---|
| Background | `#0A0A0B` |
| Card | `#17171A` |
| Border | `1px solid #26262A` |
| Radius | 8–12px |
| Success | `#30D158` |
| Danger | `#FF453A` |
| Warning | `#FF9F0A` |
| Muted | `#6E6E73` |
| Font | Inter, monospace for output |

---

## Files

| File | Role |
|---|---|
| `apps/desktop/src/components/CodeFlowPanel.tsx` | Full Phase 2 UI |
| `apps/desktop/src/components/ChatConsole.tsx` | Renders CodeFlowPanel in `mode === 'code'` |
| `backend/api/requirements.py` | Requirement Compiler endpoints |
| `backend/core/task_engine.py` | DAG planner + step executor |
| `backend/api/verification.py` | Closed-loop verify endpoint |
| `apps/desktop/src/index.css` | `@keyframes spin` for loading state |

