# Persistent Task State & Crash Resumption Specification

Johnny V0.7 introduces atomic task state checkpointing and automatic crash resumption.

---

## 💾 Task Persistence Store (`TaskPersistenceStore`)

* **Location**: `.johnny/tasks/<task_id>.json` in workspace directory.
* **Atomic Writes**: Uses temporary file swap (`<task_id>.json.tmp` $\rightarrow$ `<task_id>.json`) to prevent corrupted state files during power outages or unexpected process termination.
* **Checkpoint Triggers**: Automatically records state on:
  1. Task creation
  2. Start of each plan step
  3. Completion of each plan step
  4. Closed-loop verification check
  5. Recovery loop attempts
  6. Task completion / failure

---

## ⚡ Crash Resumption Engine (`CrashResumptionEngine`)

* **Interrupted Task Detection**: Scans `.johnny/tasks/` for checkpoints whose status is not `COMPLETED` or `FAILED`.
* **State Restoration**: Re-hydrates `Task` objects, preserving completed steps and execution logs.
* **Seamless Resumption**: Continues step execution starting from the first non-completed step.

---

## 📡 REST API Endpoints

### `GET /api/v1/persistence/interrupted`
Returns list of interrupted or uncompleted task checkpoints available for recovery.

### `POST /api/v1/persistence/resume/{task_id}`
Triggers crash resumption for a specific task ID, re-hydrating state from disk checkpoint and resuming step execution.

### `DELETE /api/v1/persistence/checkpoints/{task_id}`
Deletes a saved checkpoint file for a task ID.
