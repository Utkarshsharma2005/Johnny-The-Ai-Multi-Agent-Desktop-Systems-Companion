# 🐶 JOHNNY V1.1 ➔ V2.0 MASTER ROADMAP
> **The Ultimate Linux Native AI Pet & Proactive Desktop Companion**

---

## 🎯 Vision Statement
Johnny is evolving from a baseline desktop agent (V1.0) into the most productive, responsive, and aesthetically stunning native Linux desktop AI pet ever built. 

In this phase (**V1.1 to V2.0**), development will focus **exclusively on the Native Tauri/Ubuntu Linux Desktop Experience**, refining UI/UX aesthetics, visual screen observation intelligence, real-time pet responsiveness, and autonomous productivity workflows.

---

## 🗺️ Release Roadmap Overview

```mermaid
graph TD
    V1_0["V1.0 Baseline Agent (Completed)"] --> V1_1["V1.1 Frameless & Floating Pet UI"]
    V1_1 --> V1_2["V1.2 LLM-Responsive Expressions & Dialogue"]
    V1_2 --> V1_3["V1.3 Continuous Ambient Screen & Browser Vision"]
    V1_3 --> V1_4["V1.4 Autonomous Desktop Co-Pilot & Workflows"]
    V1_4 --> V2_0["V2.0 The Ultimate Productive Linux AI Pet"]
```

---

## 📌 Detailed Phase Specifications

### 🎨 Phase 1: V1.1 — Frameless & Premium Floating Pet UX
* **Frameless Native Windowing**: Remove standard GNOME title bars and OS window borders for a true borderless floating desktop pet experience (`decorations: false`, transparent background).
* **Native Desktop Dragging & Positioning**: Intuitive click-and-drag movement across monitors, snap-to-edge anchoring, and saved desktop coordinates.
* **Custom Pixel Art Sprite System**: Extensible sprite loader to easily integrate user-provided pixel dog spritesheets, custom animations, and AI-generated sprite prompts.
* **Compact / Expanded Toggle**: Minimize to a tiny floating pet on the desktop corner; click or hit hotkey (`Super+J`) to expand the glassmorphic console smoothly.

---

### 💬 Phase 2: V1.2 — Dynamic LLM-Responsive Pet Expressions & Dialogue
* **Live Pet Reactivity**: Johnny visually reacts to every user message, model state, and backend event with custom eye colors, ear bounces, tail wags, and animated aura glows (`THINKING`, `ANALYZING`, `WORKING`, `BROWSING`, `SUCCESS`, `ERROR`).
* **Floating Speech Bubble Overlays**: Pixel-styled floating speech bubbles directly over the dog on the desktop, showing real-time streaming tokens and ambient status updates.
* **Voice & Ambient Commentary**: Optional push-to-talk voice interface and smart ambient desktop comments (e.g. *"I noticed you're editing Python code, want me to run pytest?"*).

---

### 👁️ Phase 3: V1.3 — Continuous Screen & Browser Vision Intelligence
* **Smart Ambient Screen Vision**: High-efficiency, low-latency background observation of active desktop windows (Browser, VS Code, Terminal, PDFs).
* **Escalation Vision Engine**: Uses local change detection + MiniMax M3 vision model to understand what the user is looking at without incurring unnecessary token costs.
* **Context-Aware Assistance**: Ask Johnny questions like *"Summarize this article on my browser"* or *"Fix the syntax error in my open terminal"*, and Johnny immediately understands the screen context.

---

### ⚡ Phase 4: V1.4 — Autonomous Desktop Co-Pilot & Hands-Free Workflows
* **Unified Tool & Requirement Execution**: Johnny compiles complex multi-step user tasks into a single requirement check, then executes terminal commands, git ops, docker workflows, and browser automation autonomously.
* **Safety Sandbox & One-Click Approvals**: Floating desktop approval prompts for high-privilege operations with transparent audit logs.
* **Closed-Loop Self-Verification**: Automatic write-run-verify loop to ensure generated code or executed tasks succeed before marking as complete.

---

### 🚀 Phase 5: V2.0 — The Ultimate Hyper-Productive Linux Desktop Companion
* **Multi-Tier Memory & Context Retention**: Cross-session memory keeping track of your active projects, user preferences, and past instructions.
* **System Tray & Hotkey Integration**: Global shortcut (`Super+J`), system tray icon with quick actions (Pause Screen Observation, Quick Chat, Task Status).
* **Performance Telemetry Overlay**: Minimalist HUD displaying live latency breakdown (`routing_ms`, `model_ms`, `total_ms`) and token efficiency metrics.

---

## 🛠 Target Tech Stack & Architecture (Native Only)

* **Desktop Wrapper**: Tauri 2 (Rust) — native Linux GTK/Wayland transparent window layer
* **Pet & UI Renderer**: React 18, TypeScript, Canvas / PixiJS pixel sprite renderer, Tailwind CSS, Lucide icons
* **Backend Core**: FastAPI, Python 3.14, Asyncio, Playwright, PipeWire / X11 screen capture
* **AI Model Router**: Meta Llama 3.3 70B (Chat), MiniMax M3 (Vision), DeepSeek R1 (Code/Logic), Nemotron (Planning)
