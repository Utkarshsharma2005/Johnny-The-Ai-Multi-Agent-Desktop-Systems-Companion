# 📋 Johnny — Product Requirements Document (PRD)
> **Version**: 1.1.0 | **Last Updated**: 2026-10-18 | **Status**: Active Development

---

## 1. Executive Summary

Johnny is a Linux-native multimodal desktop AI companion that appears as a pixel-art dog on the user's Ubuntu desktop. It continuously observes the user's desktop environment, escalates vision reasoning only when necessary, and autonomously executes complex developer workflows — all from a single floating pet window.

**Core Problem**: Linux power users context-switch constantly between terminals, editors, browsers, and Docker — with no unified AI that watches the full picture and takes action.

**Johnny's Answer**: A desktop-resident AI agent that sees everything, understands context holistically, and acts — without copy-paste, without tab switching.

---

## 2. Target Users

| User Type | Primary Need | Johnny's Value |
|-----------|-------------|----------------|
| **Linux developers** | Faster dev loops | Autonomous coding, testing, git ops |
| **DevOps engineers** | Deployment monitoring | Screen-aware deployment watcher |
| **Open source contributors** | Code review, PR management | Browser + git agent |
| **Power users** | Desktop automation | Hands-free multi-step workflows |

---

## 3. Product Goals

### V1.x Goals (Current Phase)
1. Ship a native, frameless, always-on-top floating pet window on Ubuntu/Wayland
2. Make the pet visually react to every AI state in real-time (LLM-responsive animations)
3. Enable ambient screen understanding without expensive continuous vision model calls
4. Deliver autonomous desktop co-pilot workflows with one-click approval gating

### V2.0 Goals
1. Cross-session project memory — Johnny remembers your codebase across restarts
2. Global hotkey (`Super+J`), system tray menu, real-time latency HUD
3. Voice push-to-talk interface (benchmarked STT engine — no always-listening mic)

---

## 4. Non-Goals
- **No mobile app** — Linux desktop only
- **No cloud sync** — All state local by design (privacy-first)
- **No always-on microphone** — Voice is opt-in push-to-talk only
- **No browser extension** — Playwright handles browser automation natively
- **No telemetry upload** — Latency metrics are local only

---

## 5. Core Features (Prioritized)

### P0 — Must Ship (V1.1)
- [ ] Frameless transparent floating window (GTK/Wayland, no title bar)
- [ ] Click-and-drag pet repositioning with snap-to-edge anchoring
- [ ] Compact ↔ expanded console toggle (hotkey `Super+J`)
- [ ] Custom pixel art sprite loader (user-replaceable spritesheets)

### P1 — Must Ship (V1.2)
- [ ] LLM-responsive pet state animations (tail wag, ear bounce, eye glow)
- [ ] Floating pixel speech bubble overlays on desktop
- [ ] Pet state maps to backend agent state (THINKING → WORKING → SUCCESS → ERROR)

### P2 — Must Ship (V1.3)
- [ ] Continuous ambient screen vision (low-cost, escalation-based)
- [ ] Context-aware instant Q&A ("Summarize this article in my browser")
- [ ] Selective window observation with privacy exclusions

### P3 — Must Ship (V1.4)
- [ ] Fully autonomous multi-step task execution
- [ ] Floating one-click approval popups for Level 2/3 operations
- [ ] Closed-loop self-verification UI

### P4 — V2.0
- [ ] `Super+J` global hotkey system integration
- [ ] System tray icon with quick actions
- [ ] Real-time latency HUD overlay

---

## 6. Success Metrics

| Metric | Target |
|--------|--------|
| Screen intelligence false-positive escalations | < 5% of captured frames |
| Vision API call rate (ambient mode) | < 1 call / 30 seconds |
| End-to-end chat latency (mock) | < 50ms |
| End-to-end chat latency (NIM, streaming first token) | < 800ms |
| Task verification accuracy | > 90% (no false-complete claims) |
| Test coverage | > 85% of backend modules |

---

## 7. Privacy Requirements

| Requirement | Implementation |
|-------------|----------------|
| Screen capture indicator | OBSERVING / PAUSED status always visible in UI |
| Privacy pause mechanism | One-click global screen observation pause |
| Sensitive app exclusions | `PrivacyManager` window exclusion list |
| No silent mic capture | Voice is push-to-talk only, not implemented until V2.0 |
| No silent file upload | All external model calls are explicit and logged |
| LLM-free ambient monitoring | Level 0-2 runs entirely local; no API calls |

---

## 8. Constraints

- **OS**: Ubuntu 22.04+ with Wayland/X11
- **Rust toolchain**: Required for Tauri native build
- **GPU**: Not required; all inference via NVIDIA NIM remote API
- **API Key**: NVIDIA NIM API key required for live model calls
- **Python**: 3.12+ (project uses 3.14)
- **Node**: v20+

---

## 9. Open Questions / Decisions Pending

| # | Question | Priority | Owner |
|---|----------|----------|-------|
| 1 | Which STT engine for voice? (benchmark required before selecting) | V2.0 | TBD |
| 2 | Qdrant vs SQLite for vector memory? (SQLite fine until >500 items) | V2.0 | TBD |
| 3 | Redis for event bus? (only if real-time agent coordination needs it) | V1.4 | TBD |
| 4 | Semantic confidence scoring for multi-model consensus | V1.2 | TBD |
