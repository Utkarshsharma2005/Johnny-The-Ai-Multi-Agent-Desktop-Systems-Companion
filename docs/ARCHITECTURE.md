# 🏗️ Johnny — System Architecture
> **Version**: 1.1.0 | **Last Updated**: 2026-10-18

---

## 1. High-Level System Diagram

```
╔══════════════════════════════════════════════════════════════════╗
║                    TAURI DESKTOP APP                             ║
║  ┌────────────────────────────────────────────────────────────┐  ║
║  │              REACT + TypeScript UI                          │  ║
║  │  PetCanvas │ ChatConsole │ ToolsPanel │ TaskPanel │ Memory  │  ║
║  └────────────────────────┬───────────────────────────────────┘  ║
║                           │ fetch / SSE / WebSocket              ║
║  ┌────────────────────────▼───────────────────────────────────┐  ║
║  │               RUST TAURI CORE                               │  ║
║  │  Window management │ Global shortcuts │ System tray         │  ║
║  │  IPC bridge │ Drag │ PipeWire/XDG portal                    │  ║
║  └────────────────────────┬───────────────────────────────────┘  ║
╚═══════════════════════════╪══════════════════════════════════════╝
                            │ HTTP 127.0.0.1:8000
╔═══════════════════════════▼══════════════════════════════════════╗
║                    PYTHON BACKEND                                ║
║                    FastAPI + Uvicorn                             ║
║                                                                  ║
║  ┌──────────┐ ┌────────┐ ┌───────────┐ ┌────────┐ ┌──────────┐  ║
║  │   Chat   │ │ Image  │ │Orchestra. │ │ Tasks  │ │  Memory  │  ║
║  │ /chat/*  │ │/image/*│ │  /orch/*  │ │/tasks/*│ │/memory/* │  ║
║  └────┬─────┘ └───┬────┘ └─────┬─────┘ └───┬────┘ └──────────┘  ║
║       │           │            │            │                     ║
║  ┌────▼───────────▼────────────▼────────────▼──────────────────┐ ║
║  │              CORE ENGINE LAYER                               │ ║
║  │  ModelRouter │ MultimodelOrchestrator │ EvidenceMerger       │ ║
║  │  TaskEngine  │ VerificationEngine     │ MemoryManager        │ ║
║  │  SecuritySandbox │ PermissionManager  │ TaskStore            │ ║
║  └─────────────────────────────┬────────────────────────────────┘ ║
║                                │                                  ║
║  ┌─────────────────────────────▼────────────────────────────────┐ ║
║  │              TOOL LAYER                                      │ ║
║  │  ReadFile │ WriteFile │ ListDir │ DeleteFile                  │ ║
║  │  RunTerminal │ GitStatus│ GitCommit │ DockerPs                │ ║
║  │  BrowserNavigate │ BrowserClick │ BrowserScreenshot          │ ║
║  └─────────────────────────────┬────────────────────────────────┘ ║
╚═══════════════════════════════╪══════════════════════════════════╝
                                │ HTTPS
╔═══════════════════════════════▼══════════════════════════════════╗
║                 NVIDIA NIM API (External)                        ║
║  Llama 3.3 70B │ MiniMax M3 │ DeepSeek R1 │ Nemotron 340B       ║
╚══════════════════════════════════════════════════════════════════╝
```

---

## 2. Technology Stack

| Layer | Technology | Version | Rationale |
|-------|-----------|---------|-----------|
| Desktop Shell | Tauri | v2.x | Rust-native, 10x less RAM than Electron, Wayland support |
| UI Framework | React | v19.x | Ecosystem maturity, PixiJS integration |
| UI Language | TypeScript | 5.x | Type safety on complex API contracts |
| UI Styling | Custom CSS + PixiJS | — | Pixel art requires canvas control, not Tailwind |
| Backend | FastAPI | 0.115.x | Async, auto OpenAPI, streaming SSE |
| Backend Language | Python | 3.14 | Fastest iteration for ML/AI tooling |
| Model Interface | NVIDIA NIM | REST | Enterprise-grade GPU inference, no local GPU needed |
| HTTP Client | httpx | 0.28.x | Async-native, better streaming than aiohttp |
| Validation | Pydantic v2 | 2.9.x | Fast, strict, Python-native |
| System Tray | tauri-plugin-system-tray | v2 | (V2.0) |
| Global Shortcuts | tauri-plugin-global-shortcut | v2 | (V2.0) |
| Screen Capture | PipeWire / XDG Desktop Portal | — | Wayland-compatible, no root required |
| OCR (Level 2) | Tesseract / EasyOCR | — | Runs fully local, no API cost |
| Data Persistence | JSON files (→ SQLite V2.0) | — | Sufficient for current scale |

---

## 3. Directory Structure

```
johnny/
├── apps/
│   └── desktop/                 # Tauri application
│       ├── src/                 # React + TypeScript frontend
│       │   ├── components/      # UI components (PetCanvas, ChatConsole, etc.)
│       │   ├── hooks/           # Custom React hooks (useChat, useTask, etc.)
│       │   ├── api/             # API client functions
│       │   └── App.tsx
│       ├── src-tauri/           # Rust Tauri core
│       │   ├── src/
│       │   │   └── main.rs
│       │   └── tauri.conf.json
│       └── package.json
│
├── backend/                     # Python FastAPI backend
│   ├── api/                     # FastAPI routers (one per feature domain)
│   │   ├── chat.py
│   │   ├── image.py
│   │   ├── orchestration.py
│   │   ├── memory.py
│   │   ├── tasks.py
│   │   ├── persistence.py
│   │   ├── tools.py
│   │   ├── screen.py
│   │   ├── verification.py
│   │   ├── browser.py
│   │   ├── requirements.py
│   │   └── health.py
│   ├── agents/                  # Agentic subsystems
│   │   ├── task_engine.py
│   │   └── resumption_engine.py
│   ├── core/                    # Core utilities and shared services
│   │   ├── config.py            # Pydantic settings
│   │   ├── security.py          # Path security sandbox
│   │   ├── evidence_merger.py   # Multi-model consensus
│   │   ├── requirement_compiler.py
│   │   ├── task_store.py        # Atomic task persistence
│   │   └── verification_engine.py
│   ├── memory/
│   │   └── memory_manager.py   # Multi-tier memory subsystem
│   ├── models/                  # LLM provider abstractions
│   │   ├── base.py              # ModelProvider ABC
│   │   ├── nim_provider.py      # NVIDIA NIM API client
│   │   ├── mock_provider.py     # Offline test provider
│   │   ├── orchestrator.py      # Multi-model deliberation engine
│   │   └── router.py            # Intent classifier + provider router
│   ├── perception/              # Screen intelligence subsystem
│   │   ├── screen_capture.py
│   │   ├── change_detector.py
│   │   ├── privacy_manager.py
│   │   └── escalation_engine.py
│   ├── security/                # Permission management
│   │   └── permissions.py
│   ├── telemetry/               # Latency instrumentation
│   │   └── latency.py
│   ├── tools/                   # Tool implementations
│   │   ├── base.py              # BaseTool ABC
│   │   ├── filesystem.py
│   │   ├── terminal.py
│   │   ├── git.py
│   │   ├── docker.py
│   │   └── browser_automation.py
│   ├── main.py                  # FastAPI app + CORS + exception handler
│   └── requirements.txt
│
├── docs/                        # All project documentation
│   ├── PRD.md
│   ├── ARCHITECTURE.md          # This file
│   ├── AGENT.md
│   ├── SECURITY_AUDIT.md
│   ├── TEST_STRATEGY.md
│   ├── STATUS.md
│   ├── RULES.md
│   ├── PLANNING.md
│   └── SCHEMA.md
│
└── tests/                       # pytest test suite
    ├── test_*.py
    └── conftest.py
```

---

## 4. API Surface (All Endpoints)

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/health` | Liveness check |
| POST | `/api/v1/chat/generate` | Single-turn non-streaming chat |
| POST | `/api/v1/chat/stream` | Multi-turn streaming chat (SSE) |
| POST | `/api/v1/image/analyze` | Analyze local image with vision model |
| POST | `/api/v1/orchestration/deliberate` | Multi-model consensus deliberation |
| GET | `/api/v1/orchestration/history` | Get orchestration session history |
| GET | `/api/v1/memory/query` | Query memory by term and tier |
| POST | `/api/v1/memory/record` | Record new memory item |
| DELETE | `/api/v1/memory/clear/{tier}` | Clear memory tier |
| GET | `/api/v1/tasks` | List all tasks |
| POST | `/api/v1/tasks/create` | Create autonomous task |
| GET | `/api/v1/tasks/{task_id}` | Get task details |
| POST | `/api/v1/tasks/{task_id}/execute` | Execute task steps |
| GET | `/api/v1/persistence/interrupted` | List recoverable tasks |
| POST | `/api/v1/persistence/resume/{task_id}` | Resume interrupted task |
| DELETE | `/api/v1/persistence/checkpoints/{task_id}` | Delete task checkpoint |
| POST | `/api/v1/tools/execute` | Execute a workspace tool |
| GET | `/api/v1/tools/registry` | List all available tools |
| GET | `/api/v1/screen/state` | Get current screen observation state |
| POST | `/api/v1/screen/capture` | Trigger manual screen capture |
| POST | `/api/v1/screen/privacy/pause` | Pause screen observation |
| POST | `/api/v1/screen/privacy/resume` | Resume screen observation |
| POST | `/api/v1/verification/run` | Run verification checks |
| GET | `/api/v1/browser/state` | Get browser automation state |
| POST | `/api/v1/browser/navigate` | Navigate browser to URL |
| POST | `/api/v1/browser/action` | Execute browser action |
| POST | `/api/v1/requirements/compile` | Compile and lock requirements |

---

## 5. Network Architecture

```
User's Machine (localhost only)
    │
    ├─ Tauri UI → http://127.0.0.1:8000  (local HTTP)
    ├─ Backend → https://integrate.api.nvidia.com  (NIM API, outbound only)
    └─ Browser automation → https://* (Playwright-controlled browser)

No inbound ports open to external network.
No public IP listening.
No cloud sync.
```

---

## 6. Data Flow: Chat Request (Streaming)

```
1. User types message → React ChatConsole
2. Frontend POST /api/v1/chat/stream {prompt, history, model_id}
3. FastAPI validates request (Pydantic: size limits, role validation)
4. ModelRouter classifies intent → selects model_id
5. MemoryManager enriches prompt with relevant past context
6. NimProvider opens SSE stream to NVIDIA NIM API
7. Tokens stream back through FastAPI SSE response
8. Frontend renders tokens in real-time → dog animation updates
9. Final token: telemetry event emitted
10. Frontend appends {role: "assistant", content: full_response} to history
```

---

## 7. Data Flow: Autonomous Task Execution

```
1. POST /api/v1/tasks/create {goal}
2. TaskEngine.create_task() → decompose goal into steps
3. TaskStore.save_checkpoint() → persist state to disk
4. POST /api/v1/tasks/{id}/execute
5. TaskEngine evaluates current step
6. If needs deliberation → MultimodelOrchestrator.deliberate()
7. Orchestrator → NIM API → MergedEvidenceReport
8. Tool selection from report → PermissionManager.validate_tool_call()
9. If Level 2+: pause, return "awaiting_approval" to frontend
10. On approval: BaseTool.execute(arguments, user_approved=True)
11. Tool result → VerificationEngine.run_verification_checks()
12. PASS → next step / FAIL → recovery attempt
13. TaskStore.save_checkpoint() after every transition
14. COMPLETED → final checkpoint + cleanup
```

---

## 8. Security Perimeter

```
EXTERNAL THREAT SURFACE:
╔══════════════════════════════════════════════════════════════════╗
║  Only 127.0.0.1:8000 is exposed (no external interface)         ║
║  CORS restricted to tauri://localhost and localhost:1420/5173    ║
║  No auth tokens (local-only, single user)                       ║
╚══════════════════════════════════════════════════════════════════╝

INTERNAL THREAT SURFACE (prompt injection via model output):
╔══════════════════════════════════════════════════════════════════╗
║  ALL model-controlled paths → SecuritySandbox                   ║
║  ALL model-controlled commands → PermissionManager              ║
║  Level 2/3 always requires user_approved=True                   ║
║  Writes restricted to Path.home()                               ║
║  Reads restricted: no /proc /sys /dev /etc/shadow               ║
╚══════════════════════════════════════════════════════════════════╝
```

---

## 9. Performance Characteristics

| Operation | Target P50 | Target P99 |
|-----------|-----------|-----------|
| Health check | < 1ms | < 5ms |
| Intent classification | < 1ms | < 2ms |
| Memory query | < 5ms | < 20ms |
| Tool execution (read_file) | < 10ms | < 50ms |
| Tool execution (terminal) | < 100ms | < 5s |
| Chat (mock provider) | < 10ms | < 30ms |
| Chat (NIM, first token) | < 800ms | < 2000ms |
| Vision analysis (MiniMax) | < 2000ms | < 5000ms |
| Ensemble deliberation (3 models) | < 3000ms | < 8000ms |
| Screen frame diff check | < 5ms | < 20ms |

---

## 10. Failure Modes & Recovery

| Failure | Detection | Recovery |
|---------|-----------|----------|
| NIM API down | HTTP 5xx / timeout | Retry with exponential backoff (3 attempts: 1s, 2s, 4s) |
| NIM API rate limited | HTTP 429 | Same retry logic |
| Task crashed mid-execution | Process restart | CrashResumptionEngine scans .johnny/tasks/ on startup |
| Memory file corrupted | JSONDecodeError | Start fresh with empty memory tier, log warning |
| Model produces invalid tool call | JSON parse failure | Return structured error to task engine, mark step FAILED |
| Browser automation lost | Playwright exception | BrowserController.reset() closes and reopens browser |
| Out of memory (short-term) | deque auto-evicts | Sliding window eviction transparent to callers |

---

## 11. Redesign V2 Frontend Architecture (Phase 1)

```
┌────────────────────────────────────────────────────────────────────────┐
│                   JOHNNY DESKTOP CONSOLE (REDESIGN V2)                 │
├─────────────────┬───────────────────────────────┬──────────────────────┤
│  LEFT SIDEBAR   │       CENTER CHAT CANVAS      │     RIGHT PANEL      │
│  (240px wide)   │       (max-width 760px)       │     (320px wide)     │
│                 │                               │                      │
│ - Chat Mode     │ - First-Time Onboarding UX    │ - Live Token Budget  │
│ - Code Mode     │ - Real Nemotron-3 550B Stream │   (Today: X / 100k)  │
│ - Agents Mode   │ - "Johnny is thinking..."     │ - Active Model Card  │
│ - System Mode   │ - Native Reasoning Thoughts   │ - Telemetry Breakdown│
│ - Session Info  │ - Solid User/Johnny Messages  │   (Model / Router ms)│
│ - Collapse Btn  │ - Solid White Action Send Btn │ - Collapse Trigger   │
└─────────────────┴───────────────────────────────┴──────────────────────┘
```

- **Strict Design Tokens**: No gradients, no glassmorphism, no neon. Dark solid foundation: `#0A0A0B` (main), `#111113` (sidebar), `#17171A` (card), `#26262A` (border).
- **Typography & Grid**: 8pt spacing grid (`8`, `16`, `24`, `32`px), Inter font exclusively.
- **Event Bus Contract**: Fully accepts `metadata: Optional[Dict[str, Any]] = None` across all event publishing routines to preserve multi-agent deliberation integrity.

