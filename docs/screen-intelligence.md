# Johnny Screen Intelligence Architecture (V0.2)

## Overview
The **Screen Intelligence Subsystem** provides continuous, privacy-aware desktop observation for Johnny on Linux (Ubuntu Wayland / X11). 
Instead of sending every screen frame to an expensive LLM vision model, Johnny uses a **4-Tier Escalation Architecture** that ensures high token efficiency and user privacy.

---

## 🏗️ 4-Tier Escalation Architecture

```
[ Desktop Screen Capture ] (Level 0)
          │
          ▼
[ Change Detection Engine ] (Level 1) ──(No Change)──► Stop (0 LLM Cost)
          │
          ▼ (Change Detected >= Threshold)
[ Local Metadata & Layout ] (Level 2)
          │
          ▼ (Meaningful Change / Forced Escalation)
[ MiniMax M3 Vision Model ] (Level 3) ──► Compact Structured Text Summary
```

1. **Level 0 (Local Frame Capture)**: Captures screen using `ImageGrab`, `grim` (Wayland), or `scrot` (X11).
2. **Level 1 (Local Change Detection)**: Computes normalized pixel difference (Mean Absolute Difference) and visual dHash against the previous frame. If change < threshold, stops at Level 1.
3. **Level 2 (Local Metadata Extraction)**: Extracts resolution, color mode, visual hashes, and active window titles.
4. **Level 3 (Vision Model Escalation)**: Invokes MiniMax M3 via `ModelRouter` to summarize visual changes only when threshold is exceeded or when explicitly requested by the user.

---

## 🎛️ Observation Modes

* **AMBIENT** (Default): Passive background observation. Checks frame every 5.0 seconds with a high change threshold (`0.05`).
* **ATTENTIVE**: Active observation when the user asks Johnny to watch something. Checks frame every 1.5 seconds with a medium change threshold (`0.02`).
* **TASK**: Focused continuous monitoring during multi-step tasks. Checks frame every 1.0 second with a low threshold (`0.01`).
* **PAUSED**: Zero capture or processing. Fully respects user privacy.

---

## 🔒 Privacy & Exclusion

* **Global Pause Toggle**: User can instantly pause/resume screen intelligence at any time via UI or API.
* **Sensitive Window Filtering**: Automatically excludes windows containing keywords like `password`, `bitwarden`, `bank`, `vault`, `incognito`.

---

## 🔌 API Endpoints

* `GET /api/v1/screen/state`: Returns current state, active mode, last escalation level, and summary.
* `POST /api/v1/screen/capture`: Triggers immediate capture & escalation cycle.
* `POST /api/v1/screen/mode`: Sets observation mode (`AMBIENT`, `ATTENTIVE`, `TASK`, `PAUSED`).
* `POST /api/v1/screen/pause`: Instantly pauses observation.
* `POST /api/v1/screen/resume`: Resumes observation in AMBIENT mode.
