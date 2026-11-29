# 📏 Johnny — Rules & Engineering Standards
> **Version**: 1.1.0 | **Last Updated**: 2026-10-18
> These rules are non-negotiable. Every contributor and every agent must follow them.

---

## 1. Core Principles (Non-Negotiable)

### RULE-01: Never Fake Functionality
If a feature is not fully implemented, mark it clearly with a `# TODO(vX.X):` comment. Do NOT create placeholder implementations that pretend to work. Do NOT return hardcoded success responses for unimplemented features.

### RULE-02: Never Claim a Task Complete Without Testing
Every new feature or bug fix requires a passing test. If `pytest` is not passing with the new code, the task is NOT complete.

### RULE-03: Never Hardcode Model Names in Business Logic
All model identifiers must come from `settings` (loaded from `.env`). Use `settings.LLAMA_MODEL_ID`, `settings.DEEPSEEK_MODEL_ID`, etc. Never write `"meta/llama-3.3-70b-instruct"` inline in business logic.

### RULE-04: Never Redesign Architecture Without Justification
Do not replace technologies because of personal preference. If a change is proposed that touches the fundamental architecture (Tauri, FastAPI, PixiJS, Python), a documented technical justification is required.

### RULE-05: Build Vertically, Not Horizontally
Every milestone must produce a working, testable feature. Do not create dozens of empty skeleton files. Each piece of code must have real behavior.

---

## 2. Security Rules

### RULE-S01: All User-Provided Paths Must Go Through SecuritySandbox
Never use `Path(user_input).resolve()` directly. Always call `SecuritySandbox.validate_file_path()` or `SecuritySandbox.validate_directory_path()` first.

### RULE-S02: Never Use `shell=True` With Model-Controlled Input
Terminal commands from models must use `shlex.split()` + `shell=False` unless shell metacharacters are detected, in which case they require Level 2 user approval. Pre-execution absolute denials (`rm -rf /`, `mkfs`, etc.) are checked BEFORE the approval gate — Level 2/3 approval cannot override absolute denials.

### RULE-S03: CORS Must Never Be Wildcarded
`allow_origins=["*"]` is permanently banned. Only explicit localhost origins for Tauri and Vite dev are allowed.

### RULE-S04: All External Paths Must Be Validated Before Vision Model Use
`image_path` fields passed to NIM vision models must be validated through `SecuritySandbox` first. Never forward raw user-supplied paths to external APIs.

### RULE-S05: Stack Traces Must Never Reach API Clients
All unhandled exceptions are caught by the global exception handler and return a generic 500. Full traces go to server logs only.

### RULE-S06: Write Operations Are Restricted to User Home
`WriteFileTool` may only write within `Path.home()`. Writes to `.ssh`, `.bashrc`, `.zshrc`, `.env`, `.profile` are additionally blocked by name.

### RULE-S07: Level 2+ Operations Always Require User Approval
`LEVEL_2_POTENTIALLY_DESTRUCTIVE` and `LEVEL_3_DANGEROUS_SYSTEM` tool operations must have `user_approved=True` from the API caller. Never auto-approve these.

---

## 3. Code Style Rules

### RULE-C01: All API Inputs Must Have Pydantic Validation
Every `BaseModel` field that accepts strings from outside must have appropriate `max_length`, `min_length`, or `field_validator` constraints.

### RULE-C02: All Imports at Top of Module
No imports inside functions, loops, or conditional blocks (except dynamic plugin loading with justification). The asyncio import-in-retry-loop pattern is a documented anti-example.

### RULE-C03: Log Errors, Never Print Them
Use `log = logging.getLogger(__name__)` at module level. Use `log.error()`, `log.warning()`, `log.info()` — never `print()` in production paths.

### RULE-C04: Async I/O for All Model and Network Calls
All external API calls (NIM, httpx) must be async. Never use synchronous `requests` library in async FastAPI route handlers.

### RULE-C05: Atomic Writes for All Disk Persistence
When writing to disk (memory files, task checkpoints), always write to a `.tmp` file then rename. Never write directly to the target file — a crash mid-write will corrupt data.

### RULE-C06: Output Caps for All External Tool Results
`stdout` from terminal commands: max 100KB. Memory values: max 1,000 chars (internal), max 4,000 chars (API input). Image files: max 10MB. Chat prompts: max 32K chars.

---

## 4. Architecture Rules

### RULE-A01: Model Router Is the Single Source of Truth for Provider Selection
Never instantiate `NimProvider` or `MockProvider` directly in API handlers. Always use `router_instance.get_provider()`.

### RULE-A02: Orchestrator History Must Be Bounded
`MultimodelOrchestrator.history` must use `collections.deque(maxlen=100)`. Never use an unbounded list.

### RULE-A03: Task State Must Be Checkpointed After Every Transition
Whenever a task state changes (PLANNING → EXECUTION → VERIFYING), a checkpoint must be written to disk immediately. Never hold state only in RAM.

### RULE-A04: Screen Vision Escalation Is Rate-Limited
Level 3 vision calls (MiniMax M3) must not exceed 1 call per 30 seconds across all modes (AMBIENT, ATTENTIVE, and TASK).

### RULE-A05: Memory is Selective, Not a Dump
Memory stores must only contain compact summaries, not raw code files, full response texts, or entire file contents. The 1,000-char value cap enforces this.

---

## 5. Documentation Rules

### RULE-D01: Update STATUS.md on Every Significant Change
Every merged PR that changes behavior, fixes a bug, or adds a feature must update `docs/STATUS.md` under "Recent Changes".

### RULE-D02: Update SCHEMA.md When API Contracts Change
Any change to Pydantic models in `api/*.py` must be reflected in `docs/SCHEMA.md`.

### RULE-D03: Update AGENT.md When Orchestration Logic Changes
Changes to model routing logic, orchestration strategies, or evidence merger behavior must be documented in `docs/AGENT.md`.

### RULE-D04: New Security Issues Must Be Added to SECURITY_AUDIT.md
Any security finding (found or fixed) must be recorded in `docs/SECURITY_AUDIT.md` with the standard format.

---

## 6. Testing Rules

### RULE-T01: Every New API Endpoint Requires an Integration Test
Use `AsyncClient(transport=ASGITransport(app=app))` — not a real HTTP server.

### RULE-T02: Every Security Fix Requires a Regression Test
If you fixed a path traversal bug, add a test that proves `../../etc/shadow` returns 400, not file contents.

### RULE-T03: Tests Must Pass in MODEL_PROVIDER=mock Mode
Tests that require a live NIM API key must be in `test_nim_live.py` and skip when `NIM_API_KEY` is not set. All other tests must work offline.

### RULE-T04: No Magic Sleep in Tests
Never use `asyncio.sleep(N)` in tests to wait for things. Use proper async patterns, event-driven assertions, or mock async generators.

---

## 7. What's Permanently Off-Limits

| Action | Reason |
|--------|--------|
| `allow_origins=["*"]` in CORS | CSRF vulnerability |
| `shell=True` with model-controlled strings | Shell injection |
| Writing outside `Path.home()` | Privilege escalation |
| Reading `/proc`, `/sys`, `/dev` | Kernel memory exposure |
| Storing raw large files in memory | RAM exhaustion / memory leak |
| Forwarding `image_path` without security validation | File exfiltration via vision API |
| Unbounded deque/list for session history | Memory leak |
| Global mutable state without bounds | Memory leak, race conditions |
| `print()` in production code | Log loss, no severity, no structured output |
| Synchronous I/O in async FastAPI routes | Worker starvation |
