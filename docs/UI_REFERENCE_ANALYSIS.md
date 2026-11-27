# 🔬 UI Reference Analysis — AI Desktop Pet (AkshitIreddy)
> **Analyzed**: 2026-10-25 | **Repo**: https://github.com/AkshitIreddy/AI-Desktop-Pet
> **Location**: /home/anshu-04/Projects/ai-desktop-pet-reference

---

## What They Built (Accurate Technical Picture)

### Architecture: Dual-Window Tauri App
Two separate Tauri windows running simultaneously:
1. **`main` window** — Dashboard (1240×820, regular bordered window) — settings, character library, memory journal, etc.
2. **`overlay` window** — The pet itself (full-screen, transparent, decorations=false, alwaysOnTop, skipTaskbar) — this is the magic

The overlay window is literally a **full-screen transparent WebView** that sits on top of the desktop. The pet sprites are absolutely-positioned `<div>` elements inside it. No GPU canvas, no PixiJS — **pure CSS transforms on `<img>` tags**.

---

## 5 Technical Insights Worth Taking

### ✅ INSIGHT 1: rAF-Driven Imperative Position (not React state)
The pet position is NOT stored in React state. It uses a **`runtime.registerPetEl(name, el)`** pattern:
- Each pet div gets a `ref` registered with the runtime
- The rAF loop (running at 60fps in `BehaviorDirector`) writes `style.transform = translate3d(x, y, 0)` directly to the DOM element
- React only handles mount/unmount

**Why this matters**: Zero React re-renders per frame. The sprite moves at 60fps with zero garbage collection pressure. We should steal this pattern exactly for Johnny.

### ✅ INSIGHT 2: The Physics Engine (gravity=0.1, damping=0.98 per step)
The `PetEngine.ts` (1323 lines) implements a real physics system:
- `GRAVITY = 0.1` px/step² acceleration
- `DAMPING = 0.98` velocity decay per step
- Throw physics: drag release velocity → fall arc → bounces off walls
- Landing choreography: bounce frame (140ms) → settle frame (600ms)
- Multi-monitor floor detection (`floorAt(x)`)

The pet literally falls with gravity, bounces when thrown, and has momentum. This is what makes it feel alive.

### ✅ INSIGHT 3: Behavior Catalog (21 weighted behaviors with cooldowns)
`behaviors.ts` has 21 ambient behaviors with:
- `weight` (sampling probability)
- `cooldownMs` (minimum time between same behavior)
- `participants` (1 pet, 2 pet pairs, or 'all' parade)
- `eligible()` guard function
- `run()` async function with AbortSignal

Key behaviors:
- `wander-walk` (weight 3) — random floor walking
- `edge-climb` (weight 1.5) — climbs screen walls  
- `cursor-chase` (weight 0.7) — follows mouse
- `idle-nap` (event) — sleeps when user is idle
- `dizzy-tumble` (event) — after being thrown hard
- `taskbar-parade` (weight 0.2, 5-min cooldown) — all pets march in line
- `meet-and-greet` — two pets walk toward each other and play idle

**This is the soul of the pet. We should build an equivalent for Johnny.**

### ✅ INSIGHT 4: SkillWheel (radial context menu on click)
Click the pet → radial SVG menu appears centered on the pet with wedge segments for: Chat, Memory Journal, Notes, Reminders, Vision, etc. CSS glassmorphism on each wedge. This is cleaner than Johnny's current floating panel approach.

### ✅ INSIGHT 5: VisionBadge (cooldown ring UI)
A pill badge near the pet that shows a circular progress ring indicating when the next screen observation fires. Tapping it triggers immediate vision. Very clever UX for screen intelligence.

---

## What's WEAK in Their Implementation (Where Johnny Beats Them)

| Weakness | Their Approach | Johnny's Advantage |
|----------|---------------|-------------------|
| AI Backend | Convai API (3rd party voice/chat, locked vendor) | NVIDIA NIM multi-model, fully ours |
| No local AI reasoning | Simple chatbot responses only | Multi-model orchestration, task execution |
| No autonomous task execution | Pet just talks | Johnny can run terminal, write files, execute plans |
| No memory | Memory journal is manual notes only | Johnny has 3-tier automatic memory subsystem |
| No screen intelligence | VisionBadge is just a scheduled screenshot | Johnny has 4-level escalation (OCR → LLM only when needed) |
| No crash recovery | If app crashes, context lost | Johnny has atomic task persistence + resumption |
| Single pet | Can have multiple pets but they don't DO anything | Johnny is a single pet but with real agentic capability |
| Voice is Convai-only | No local STT option | Johnny will support local push-to-talk (V2.0) |

**Their pet is a cute chatbot with good physics. Johnny is an actual AI agent with a cute pet wrapper.**

---

## UI Elements to Adopt for Johnny (Ideas, Not Copy)

### 🎯 ADOPT 1: Dual-Window Tauri Pattern
**What**: Separate `overlay` window (transparent, full-screen) from the `console/dashboard` window
**Johnny adaptation**: 
- `overlay` window → pet sprite + speech bubble only (minimal, always visible)
- `console` window → chat, tasks, memory panels (shown/hidden with Super+J)
- This is cleaner than Johnny's current single-window approach

### 🎯 ADOPT 2: rAF Imperative Position Pattern
**What**: `registerPetEl(name, el)` — direct DOM manipulation for pet position
**Johnny adaptation**:
```typescript
// In PetCanvas.tsx
const petRef = useRef<HTMLDivElement>(null);
useEffect(() => {
  petEngine.registerElement(petRef.current);
}, []);
// PetEngine writes: el.style.transform = `translate3d(${x}px, ${y}px, 0)`;
```

### 🎯 ADOPT 3: Physics-Based Pet Movement
**What**: gravity=0.1, damping=0.98, landing bounce choreography
**Johnny adaptation**: Implement the same physics for Johnny's pixel dog. The dog should:
- Fall from top on startup
- Walk with natural deceleration
- Bounce when thrown
- Have a proper landing animation

### 🎯 ADOPT 4: Behavior Catalog Architecture
**What**: Array of `{weight, cooldownMs, eligible(), run()}` BehaviorDef objects
**Johnny adaptation**: `JohnnyBehaviorCatalog` with Johnny-specific behaviors:
```typescript
{id: 'cursor-watch', weight: 1.0, ...}
{id: 'idle-sleep', weight: 0.8, ...}  
{id: 'ai-thinking-wiggle', weight: 0, eligible: () => false} // triggered by API calls
{id: 'task-success-jump', weight: 0, eligible: () => false}  // triggered by task completion
{id: 'error-ear-droop', weight: 0, eligible: () => false}    // triggered by errors
```

### 🎯 ADOPT 5: `sleeping` state with z z z CSS animation
**What**: `::after` pseudo-element on `[data-state='sleeping']` that animates "z z z"
**Johnny adaptation**: Same pattern, add Johnny-specific state CSS:
```css
.pet[data-state='thinking']::before { /* thought bubble ... */ }
.pet[data-state='working']::after   { /* animated gear ⚙ */  }
.pet[data-state='success']::after   { /* sparkle burst */     }
```

### 🎯 ADOPT 6: Speech Bubble CSS (glass/solid/retro variants)
**What**: `data-bubble` attribute on `:root` for bubble style variants
**Johnny adaptation**: Keep 3 styles, add Johnny-specific token colors

### 🎯 ADOPT 7: VisionBadge (cooldown ring indicator)
**What**: Pill badge with circular SVG stroke-dashoffset animation showing next vision trigger
**Johnny adaptation**: Show Johnny's screen intelligence cooldown state in a badge near the pet

### 🎯 ADOPT 8: SkillWheel concept (radial menu)
**What**: Click pet → SVG radial menu with wedge options
**Johnny adaptation**: Johnny's wheel wedges:
- 💬 Chat (open console)
- 📋 Tasks (show active tasks)
- 🧠 Memory (query memory)
- 👁️ Screen (trigger vision)
- ⚙️ Settings
- ✅ Approve (Level 2 approval)

### 🎯 ADOPT 9: Activity Dots Pattern
**What**: Colored pulse-animated dots showing connection state (connecting/listening/thinking/speaking)
**Johnny adaptation**: Map to Johnny's agent states:
- 🟡 ROUTING (intent classification)
- 🟣 THINKING (model generating)
- 🟢 WORKING (tool execution)
- 🔵 VERIFYING (verification engine)
- 🔴 ERROR

### 🎯 ADOPT 10: `visibleOnAllWorkspaces: true` in Tauri config
**What**: Pet overlay visible on every virtual desktop/workspace
**Johnny adaptation**: Add this to Johnny's `tauri.conf.json` — critical for Linux workspace switching

---

## What Johnny Does NOT Need From This Repo

| Element | Reason to Skip |
|---------|----------------|
| `convai/` voice integration | We'll use our own STT in V2.0 |
| `MemoryJournal.tsx` | Johnny's memory is automatic, not a manual journal |
| `NotesBoard.tsx` | Out of scope for Johnny |
| `ReminderComposer.tsx` | Out of scope for V1.x |
| Multi-pet spawning | Johnny is a single pet companion |
| Character library / marketplace | Not needed yet |
| Dashboard app (main window) | Johnny's console is the equivalent |

---

## Implementation Plan for Johnny's UI Engine

### Phase A: PetEngine Core (the physics)
1. Create `apps/desktop/src/engine/PetEngine.ts` — port the physics loop
2. Create `apps/desktop/src/engine/behaviors.ts` — Johnny behavior catalog
3. Create `apps/desktop/src/engine/BehaviorDirector.ts` — rAF loop + behavior scheduler

### Phase B: Overlay Window Setup  
4. Add `overlay` window to `src-tauri/tauri.conf.json` (transparent, full-screen, decorations=false)
5. Create `overlay.html` entry point
6. Create `apps/desktop/src/overlay/` directory with pet overlay

### Phase C: Pet Rendering
7. Create `PetLayer.tsx` — rAF imperative, pointer handling for drag/click
8. Create `SpeechBubble.tsx` — follows pet position, framer-motion enter/exit
9. Create `SkillWheel.tsx` — radial SVG menu on pet click
10. Create `VisionBadge.tsx` — screen intelligence cooldown display

### Phase D: State Integration
11. Wire Johnny's backend `agent_state` websocket → pet behavior events
12. Map `THINKING` → `ai-thinking-wiggle` behavior trigger
13. Map `COMPLETED` → `task-success-jump` behavior trigger
14. Map `ERROR` → `error-ear-droop` behavior trigger

### Phase E: Pixel Art
15. Design Johnny's pixel dog spritesheet:
    - `walk1.png`, `walk2.png`, `walk3.png`, `walk4.png`
    - `climb1.png`, `climb2.png`
    - `fall1.png`, `fall2.png` (land bounce)
    - `drag1.png` (being held)
    - `id1_1.png` through `id3_3.png` (idle actions: sit, yawn, stretch)
    - `sp1_1.png` through `sp2_4.png` (special: tail wag, ear wiggle)

---

## Summary

Their repo is the best public reference for **how to make a shimeji-style desktop pet with Tauri**. The PetEngine physics, behavior catalog architecture, dual-window approach, and CSS patterns are all production-quality and deeply considered. 

**We should adopt the UI engine ideas (patterns, architecture, CSS), not copy the code.** Write our own `PetEngine.ts` implementing the same gravity/damping constants and behavior architecture, but built for Johnny's agent-state-reactive behaviors rather than their Convai voice chatbot.

The repo can be deleted after this analysis. The key numbers to remember:
- `GRAVITY = 0.1`, `DAMPING = 0.98` per move step
- `BASE_FRAME_MS = 100ms`, `BASE_MOVE_MS = 30ms` (animation tick vs position tick)  
- Landing: bounce 140ms → settle 600ms
- Throw threshold: speed > 25 → dizzy tumble
- Behavior weights sum ≈ 15; wander-walk=3 dominates (20% of ambient time)
