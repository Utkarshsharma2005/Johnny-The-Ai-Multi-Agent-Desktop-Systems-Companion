# 🤖 Johnny — Agent Architecture Document
> **Version**: 1.1.0 | **Last Updated**: 2026-10-18

---

## 1. Overview

Johnny is a **multi-agent system** where specialized sub-agents and model providers collaborate to process user requests, observe the desktop environment, execute tasks, and verify results — all within a strict security sandbox.

The system is NOT a single monolithic LLM. It is a **model router + orchestrator + tool engine** working together.

---

## 2. Agent Topology

```
┌─────────────────────────────────────────────────────────────────────┐
│                        USER INTERFACE                               │
│        (Tauri Desktop Window / Chat Console / Pet Canvas)           │
└──────────────────────────┬──────────────────────────────────────────┘
                           │ HTTP / SSE / WebSocket
                           ▼
┌─────────────────────────────────────────────────────────────────────┐
│                     FASTAPI GATEWAY LAYER                           │
│   /chat  /image  /orchestration  /tasks  /memory  /screen  /tools  │
└──────────┬────────────────────────────┬────────────────────────────┘
           │                            │
           ▼                            ▼
┌──────────────────────┐   ┌────────────────────────────────────────┐
│   INTENT CLASSIFIER  │   │         MODEL ROUTER                   │
│   (Pure Python,      │   │   chat→Llama  code→DeepSeek            │
│    ~0ms overhead)    │   │   plan→Nemotron  vision→MiniMax        │
└──────────┬───────────┘   └───────────────┬────────────────────────┘
           │                               │
           ▼                               ▼
┌──────────────────────────────────────────────────────────────────┐
│                  MULTIMODEL ORCHESTRATOR                         │
│                                                                  │
│  ┌─────────────┐  ┌─────────────┐  ┌──────────────────────────┐ │
│  │  ENSEMBLE   │  │   CASCADE   │  │  MULTIMODAL FUSION       │ │
│  │ (parallel)  │  │ (escalate)  │  │  (vision → text chain)   │ │
│  └─────────────┘  └─────────────┘  └──────────────────────────┘ │
│                                                                  │
│                    EVIDENCE MERGER / JUDGE                       │
│  (Consensus ratio, conflict detection, synthesized recommendation)│
└────────────────────────┬─────────────────────────────────────────┘
                         │
           ┌─────────────┼──────────────┐
           ▼             ▼              ▼
┌──────────────┐ ┌──────────────┐ ┌─────────────────┐
│  TASK ENGINE │ │  TOOL ENGINE │ │VERIFICATION ENG.│
│  (Plan/Track)│ │  (Filesystem │ │(Lint/Test/Health)│
│              │ │   Terminal   │ │                 │
│              │ │   Git/Docker │ │                 │
│              │ │   Browser)   │ │                 │
└──────┬───────┘ └──────┬───────┘ └────────┬────────┘
       │                │                   │
       └────────────────┴───────────────────┘
                        │
                        ▼
┌─────────────────────────────────────────────────────────────────┐
│                     MEMORY SUBSYSTEM                            │
│   Short-Term (RAM)  │  Project (disk/.johnny/)  │  Long-Term   │
│   [20 items max]    │  [50 items max, SQLite]   │  [50 global] │
└─────────────────────────────────────────────────────────────────┘
                        │
                        ▼
┌─────────────────────────────────────────────────────────────────┐
│                 SCREEN INTELLIGENCE SUBSYSTEM                   │
│   L0: PipeWire/X11 capture  →  L1: Frame diff (perceptual hash)│
│   L2: OCR/local classify   →  L3: MiniMax M3 (only if needed)  │
└─────────────────────────────────────────────────────────────────┘
```

---

## 3. Model Roles

| Model | Role | When Used | Provider |
|-------|------|-----------|----------|
| `meta/llama-3.3-70b-instruct` | General chat, fast text generation | Most conversations | NVIDIA NIM |
| `minimax/minimax-m3` | Vision analysis, screenshot understanding | Level 3 screen escalation, explicit image analysis | NVIDIA NIM |
| `deepseek-ai/deepseek-r1` | Code generation, debugging, formal verification | Code intent, cascade escalation | NVIDIA NIM |
| `nvidia/nemotron-4-340b-instruct` | Planning, agentic task decomposition | Complex multi-step task planning | NVIDIA NIM |
| `mock` | Deterministic test responses | All unit/integration tests, offline dev | Local |

---

## 4. Intent Classification

Intent classification is a **pure Python function** (~0ms, no model call):

```python
def _classify_intent(prompt: str) -> str:
    # Returns: 'code' | 'plan' | 'vision' | 'chat'
```

| Keyword Group | Intent | Model Selected |
|--------------|--------|----------------|
| code, debug, fix, python, javascript, rust... | `code` | DeepSeek R1 |
| plan, design, architect, roadmap, approach... | `plan` | Nemotron |
| image, screenshot, visual, analyze image... | `vision` | MiniMax M3 |
| (default) | `chat` | Llama 3.3 70B |

---

## 5. Orchestration Strategies

### 5.1 Ensemble
- Dispatches query **concurrently** to all target models via `asyncio.gather()`
- All opinions collected and merged by `EvidenceMerger`
- Used when: high-confidence consensus matters more than speed
- Cost: 3x token usage vs single model

### 5.2 Cascade
- Runs **primary model first** (Llama 3.3 70B)
- If query contains code/debug/verify keywords → escalates to secondary (DeepSeek R1) with primary output as context
- Used when: code or technical accuracy is critical
- Cost: 1x-2x token usage (conditional)

### 5.3 Multimodal Fusion
- **Vision first**: MiniMax M3 analyzes image → structured description output
- **Text second**: Description passed to reasoning model as context
- Vision output is converted to compact text summary to avoid re-sending raw images
- Used when: `image_path` is provided or explicit vision request

---

## 6. Evidence Merger / Judge

The `EvidenceMerger` implements structured multi-model consensus logic:

```
1. Parse assertions from each model's raw output
2. Build evidence map: claim → {supported_by: [...], opposed_by: [...]}
3. Classify each claim: CONSENSUS | PARTIAL_AGREEMENT | CONFLICT
4. Calculate consensus_ratio = (consensus_count / total_claims)
5. Select highest-confidence model's output as primary recommendation
6. Append conflict warning if any contradictions detected
```

**Key Design Principle**: Model majority voting alone does NOT determine truth. Tool output and verified evidence rank higher than model assertions.

---

## 7. Task Engine Lifecycle

```
CREATE_TASK
    │
    ▼
UNDERSTANDING → REQUIREMENTS → PLANNING
    │
    ▼
DELIBERATION (if complex: invoke Orchestrator)
    │
    ▼
EXECUTION (Tool Engine: filesystem/terminal/git/docker/browser)
    │
    ▼
VERIFYING (VerificationEngine: lint → unit tests → health check)
    │
    ├── PASS → COMPLETED
    └── FAIL → RECOVERING → [retry EXECUTION up to N times] → FAILED
```

State is persisted atomically to `.johnny/tasks/{task_id}.json` after every state transition.

---

## 8. Screen Intelligence Escalation

```
PASSIVE CAPTURE (PipeWire/X11, low FPS)
    │
    ▼ Level 1: Perceptual hash diff
    │  → No change detected? → Sleep & repeat
    │  → Significant change?
    ▼
Level 2: OCR extraction (local, tesseract/easyocr)
    │  → Text extracted? → Compare with last known
    │  → Incomprehensible change?
    ▼
Level 3: MiniMax M3 vision call (only ~1/30s max in ambient mode)
    │  → Structured JSON description produced
    │  → Stored as compact text summary
    ▼
Agent notified with compact screen context (not raw image)
```

**Privacy gate**: All escalation is paused if `PrivacyManager.paused == True`.

---

## 9. Security Sandbox (4 Levels)

| Level | Operations Allowed | Approval Required |
|-------|-------------------|-------------------|
| **0** — Safe Read | `read_file`, `list_dir`, `git_status`, `docker_ps`, `get_screen` | None (auto-approved) |
| **1** — Low-Risk Mod | `write_file`, `run_tests`, `git_commit`, `npm_install` | None (auto-approved) |
| **2** — Potentially Destructive | `delete_file`, `git_reset_hard`, `docker_prune` | User confirmation required |
| **3** — Dangerous System | `sudo`, `fdisk`, `iptables`, firewall changes | Explicit confirmation always |

**Additional absolute denials** (regardless of level):
- Fork bomb patterns
- `rm -rf /` or `rm -rf *`
- `mkfs`, `dd if=`
- `shutdown`, `reboot`, `init 0`
- `chmod -R 777 /`

---

## 10. Memory Architecture

```
MemoryManager
├── ShortTermMemory    [RAM, deque, 20 items max]
│   └── Sliding window FIFO eviction
│   └── Used for: current conversation context
│
├── ProjectMemory      [disk, .johnny/memory/project.json, 50 items max]
│   └── Atomic write (tmp → rename)
│   └── Used for: project architecture, file decisions, task history
│
└── LongTermMemory     [disk, ~/.johnny/memory/global.json, 50 items max]
    └── Atomic write (tmp → rename)
    └── Used for: user preferences, past interaction patterns
```

All values are capped at 1,000 chars. No raw code or large files stored in memory — only summaries.

---

## 11. Agent Recovery Protocol

On restart after a crash:
1. `CrashResumptionEngine.detect_interrupted_tasks()` scans `.johnny/tasks/`
2. For each interrupted task: load checkpoint state
3. Inspect actual filesystem/git/process state
4. Compare actual vs recorded state
5. Determine what was completed vs pending
6. Report findings and resume from correct point

Johnny never blindly restarts a task from scratch.

---

## 12. Token Efficiency Rules

| Rule | Implementation |
|------|---------------|
| Never send same image twice | Vision results cached as text summaries |
| No full repo in context | Only relevant file snippets passed to models |
| History capped at 50 turns | `max_length=50` in `ChatRequest.history` |
| Memory values capped at 1K chars | `_sanitize_value()` in `MemoryManager` |
| Screen frames not all sent to LLM | Level 0-2 is local-only; Level 3 throttled to ≤1/30s |
| Prompt capped at 32K chars | `max_length=32_000` in `ChatRequest.prompt` |
