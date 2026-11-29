# 🗺️ Johnny — Master Planning & Architecture Roadmap
> **Version**: 1.2.0 | **Last Updated**: 2026-11-01
> Living roadmap for FAANG/MAANG-tier production readiness, multi-model collaboration, security, and desktop intelligence.

---

## Architecture Vision & Real-World Industry Problem

Johnny addresses the fundamental friction modern software engineers, researchers, and technical leaders face in enterprise environments:
1. **Context Fragmentation**: Engineers constantly switch between terminal, IDE, browser, documentation, CI/CD dashboards, and chat apps. Johnny acts as an autonomous co-pilot with continuous screen perception and short/long-term workspace memory.
2. **Safe Autonomous Execution**: Unlike simplistic AI assistants that hallucinate or execute unvalidated shell commands, Johnny implements:
   - Multi-model consensus and adversarial critique.
   - Formal requirement locking before task initiation.
   - User permission gating for sensitive operations.
   - Closed-loop verification (lint, build, unit test) before reporting completion.
3. **Delightful, Low-Overhead Presence**: Shimeji-style physics engine with < 5% idle CPU consumption, non-blocking window management, and instant radial action access.

---

## Immediate Completed Milestones (V1.2.0)

- [x] **Shimeji Physics Engine**: Authentic multi-frame sprite animation cycles (`walk`, `fall`, `drag`, `idle`, `special`), throw velocity physics, landing impact bounce choreography.
- [x] **Character Roster Switcher**: Full asset packs for Spongebob, Deadpool, Klee, Albedo, Cartman, Ayaka, Hu Tao, etc., with persistent choice storage.
- [x] **Low-Overhead Throttling**:
  - WebKitGTK transparent surface recomposition minimized via coordinate caching (`_lastWrittenX`/`_lastWrittenY`).
  - Throttled simulation loop in `Director.ts` to ~100ms when `isVisuallyIdle`.
  - Screen intelligence polling relaxed to 10s.
  - Overall system load verified under target threshold (< 30% active, < 5% idle).
- [x] **Windowing & Non-Blocking Navigation**:
  - Full window controls in console header: Minimize (`Minus`), Maximize/Restore (`Maximize2`/`Minimize2`), Close (`X`).
  - Reclicking pet toggles console visibility without aborting background task execution.
  - Attached character action wheel (`SkillWheel`) with 6 core slices and avatar center hub.
  - Magic Quick Action button (`✨`) attached directly to the character sprite.
  - Floating magic HUD trigger pill when console is minimized.
  - Click-through transparency via `pointer-events: none` on transparent canvas + `set_ignore_cursor_events` Tauri command.

---

## Active & Upcoming Roadmap

### 🔴 Phase 1: Multi-Model Agent Collaboration & Critical Thinking Mode (P0)

**Goal**: Elevate problem solving from single-model prompting to a multi-agent debate and consensus protocol.

1. **Dual-Model Council (Strategy & Critical Thinking)**:
   - **DeepSeek R1**: Deep chain-of-thought reasoner analyzing problem decomposition, identifying hidden edge cases, failure modes, and security risks.
   - **Llama 3.3 70B**: Fast strategic planner translating reasoning into structured requirement schemas and atomic tool calls.
   - **MiniMax / Vision**: Visual perception ground truth for UI and screen state.
2. **Background Debate Loop**:
   - Agent 1 proposes an execution plan.
   - Agent 2 acts as an adversarial critic (checking safety, file boundaries, reversibility).
   - If consensus score > 0.85, the plan proceeds to requirement lock; otherwise, it iterates (capped at 3 rounds).
3. **Interactive Critical Thinking Mode UI**:
   - A dedicated "Brainstorm / Debate" view in `ChatConsole` showing the real-time dialogue and critique between the models before execution begins.

---

### 🟠 Phase 2: Enterprise Permission Gating & Security Sandboxing (P1)

**Goal**: Guarantee zero unauthorized system mutations, protecting user environments with fine-grained approval gates.

1. **Risk-Tiered Tool Classification**:
   - **Tier 1 (Safe / Read-Only)**: `fs.read_file`, `git.status`, `git.diff`, `memory.query`, `screen.capture` ➔ Auto-approved.
   - **Tier 2 (Mutating / Reversible)**: `fs.write_file` (within workspace), `git.commit`, `browser.navigate` ➔ Soft confirmation / batch approval.
   - **Tier 3 (High-Risk / Non-Reversible)**: `terminal.execute` (shell scripts, `rm`, package installs, network calls) ➔ Hard approval modal with human-readable diff and risk scorecard (note: catastrophic commands such as `rm -rf /` and `rm -rf *` are absolutely denied before the approval gate).
2. **Interactive Approval Overlay**:
   - When Tier 3 action is proposed:
     - Floating HUD prompt surfaces: *"Johnny wants to run: `npm install lodash`. Allow once / Deny?"*
     - Full parameter transparency: working directory, command string, estimated impact.
3. **Hardened Filesystem & Process Jail**:
   - Enforce workspace path normalization with symlink resolution check (`realpath`).
   - Block traversal outside workspace root and blacklist sensitive directories (`~/.ssh`, `~/.gnupg`, `/etc`, `/proc`, `/sys`).

---

### 🟡 Phase 3: Continuous Ambient Screen Intelligence & OCR (P2)

**Goal**: Ambient desktop understanding with zero unnecessary token expenditure.

1. **Tiered Perception Pipeline**:
   - **L1 (Local Hash / Pixel Delta)**: Detect whether screen content actually changed (< 1ms CPU).
   - **L2 (Local OCR)**: Fast OCR (Tesseract / rapid-ocr) for terminal outputs and active window titles.
   - **L3 (VLM Escalation)**: Only invoke multimodal vision model when user asks a question, an error occurs, or high visual semantic change is flagged.
2. **Privacy Exclusion Zones**:
   - Automatic blacklisting of windows matching patterns: `*password*`, `*bitwarden*`, `*keepass*`, `*private*`.

---

### 🔵 Phase 4: Long-Term Memory Subsystem & Semantic Retrieval (P3)

**Goal**: Johnny remembers project architecture, user preferences, past bug fixes, and conventions across sessions.

1. **Three-Tier Memory Architecture**:
   - **Working Memory**: In-memory ring buffer of the active task trajectory.
   - **Project Memory**: Local SQLite / JSON storage under `.johnny/memory/` per repository.
   - **Global Memory**: Persistent cross-project knowledge stored at `~/.johnny/memory/global.json`.
2. **Semantic Search**:
   - Local embedding model (e.g. `nomic-embed-text` or `all-MiniLM-L6-v2`) for fast, offline similarity lookups before tool dispatch.

---
PHASE 4.1 - SCREEN CAPTURE - FIX REAL:
- Wayland: Use XDG Desktop Portal + grim/slurp, X11: scrot. Ask permission once, show system dialog.
- Store last capture locally, show thumbnail, feed to 4-tier perception: Frame Diff -> OCR -> State Change -> VLM only if needed.
- Acceptance: Screen tab shows 1 real screenshot of my desktop.

PHASE 5 - AGENTS - MULTI-AGENT:
- Merge Multi-Agent into Agents view with cards: Name, Task, Status, Budget, Deliverable folder.
- Each agent has own persona + budget + permission tier. Fix all tracebacks.
- Acceptance: 2 agents debate without error, deliver file to folder.

PHASE 6 - BROWSER + TOOLS + TELEMETRY:
- Browser tool appears as card in Chat, not tab. Real browser_navigate, click, type, screenshot.
- Tools: read_file, write_file, run_terminal_command, git_status - all with AST validation + Level 1/2/3 permission card in Chat, not popup modal.
- Telemetry: Real CPU/GPU, latency, token count.
- Acceptance: Johnny opens browser, does action, shows screenshot.

PHASE 7 - POLISH + DOCS:
- Remove all blue gradients, fix empty states, add onboarding, add token budget bar "Today: 42k / 100k", add soul.md persona file.
- Update README.md with new screenshots, architecture.md, docs/.

PHASE 8 - UI ENANCE MENT AND UPGRADE THING
----------------------------------
- Juno assets: `apps/desktop/public/juno/` - I have ALREADY pasted SVGs there. DO NOT regenerate them, DO NOT rename them.

JUNO ASSETS - EXACT FILE NAMES - DO NOT CONFUSE:
In `apps/desktop/public/juno/` these files exist, named BY EMOTION:
- juno_idle.svg = idle sit, calm, eyes centered, orange dot
- juno_wander.svg = wander walk, eyes look left, tilt -3deg
- juno_nap.svg = short nap, eyes closed, Zzz, dim dot
- juno_peek.svg = edge peek, eyes look off-screen right
- juno_curious.svg = curious wiggle, tilt 8deg, eyes wide
- juno_thinking.svg = thinking, pupils UP to top of eyes, eyebrows up, blue dot - TRIGGERED ONLY when agent state = THINKING
- juno_working.svg = working, pupils forward focused, lime dot - TRIGGERED ONLY when agent state = TOOL_CALL / WORKING
- juno_success.svg = task success, jump + sparkle + confetti, lime dot - TRIGGERED ONLY when Verify = PASS
- juno_error.svg = error ear-droop, eyes half-closed down, body tilt down, red dot - TRIGGERED ONLY when agent state = ERROR / Verify = FAIL. For orb, droop means eyes droop, NOT ears.
- juno_dizzy.svg = dizzy tumble, eyes X X spirals, red dot, stars - TRIGGERED ONLY after hard throw / crash

IMPORT RULE: In code, import like this, never hardcode path differently:
`import junoThinking from '/juno/juno_thinking.svg'` or `<img src={`/juno/juno_${state}.svg`} />`
Map exactly: `const faceMap = { IDLE: 'idle', THINKING: 'thinking', TOOL_CALL: 'working', SUCCESS: 'success', ERROR: 'error', DIZZY: 'dizzy', NAP: 'nap', CURIOUS: 'curious', WANDER: 'wander', PEEK: 'peek' }`
If file not found, show juno_idle.svg as fallback, never show broken image icon.

JUNO IN WHEEL - MIDDLE OF WHEEL TO ENHANCE:
Build new Wheel UI 280px diameter, centered on desktop:
- CENTER: Juno face 120x120, transparent background, floats with CSS float animation. Click center = Open Console. Juno face in center MUST change with agent state in real time.
- INNER RING: 4 big buttons around Juno, each 64px circle, with icon + text label below: Chat, Code, Agents, Console. Each button has hover tooltip, keyboard: Arrow keys to navigate, Enter to select, Esc to close, Ctrl+Space to open wheel anywhere.
- OUTER RING: On hover of inner button, show sub-actions. Example hover Code -> New Task, Verify, Open Diff. Hover Agents -> New Agent, View Fleet.
- Wheel background: #17171A, 1px border #26262A, radius 50% circle, shadow, NO gradient, NO blue glow.
- Juno in wheel must animate with CSS: idle = float 3s, thinking = bob 0.8s, working = wiggle 0.4s, success = jump 0.6s x2, error = droop, dizzy = spin 1s x2, nap = breathe 2.5s.

CHAT CONSOLE - FULL PREMIUM MAKEOVER, NO BLUE GRADIENT:
DELETE all blue gradient. Old UI had blue gradient header + blue bubbles + blue pills - this is AI slop, remove 100%.
--------------------------------------------------
## Verification & Quality Gates

All contributions to Johnny must pass the complete three-tier verification suite:
1. **Python Backend**: `MODEL_PROVIDER=mock backend/venv/bin/python -m pytest tests/` (100% pass required).
2. **Desktop Frontend**: `npm run build` in `apps/desktop` (zero TypeScript warnings or errors).
3. **Native Tauri**: `cargo check` in `apps/desktop/src-tauri` (clean compilation).
