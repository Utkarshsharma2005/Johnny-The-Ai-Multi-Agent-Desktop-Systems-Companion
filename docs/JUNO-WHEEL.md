# Juno Skill Wheel & Face — Fix Log

Branch: `fix-wheel-juno-only`
Backup: `legacy/wheel-backup-2026-11-30/` (`PetLayer.tsx`, `PetCanvas.tsx`, `SkillWheel.tsx`)

---

## Step 1 — Juno Store (`apps/desktop/src/store/junoStore.ts`)
- **Status:** Completed & typechecked (`npx tsc --noEmit`)
- **Dependency:** Installed `zustand` in `apps/desktop/package.json`
- **Details:** Created `useJunoStore` Zustand store managing:
  - `junoState`: `'IDLE' | 'THINKING' | 'WORKING' | 'TOOL_CALL' | 'SUCCESS' | 'ERROR' | 'DIZZY' | 'NAP' | 'CURIOUS' | 'WANDER' | 'PEEK'` (default: `'IDLE'`)
  - `currentPet`: `'juno' | 'spongebob'` (default: `'juno'`)
  - `appMode`: `'PET_IDLE' | 'WHEEL_OPEN' | 'CONSOLE_OPEN'` (default: `'PET_IDLE'`)
  - Actions: `setJunoState`, `setPet`, `setAppMode`

---

## Step 2 — Juno Face Component (`apps/desktop/src/components/Juno.tsx` & `Juno.css`)
- **Status:** Completed & typechecked (`npx tsc --noEmit`)
- **Details:**
  - Created `Juno` component reading `junoState` from `useJunoStore` and mapping all 11 states (`IDLE`, `WANDER`, `NAP`, `PEEK`, `CURIOUS`, `THINKING`, `WORKING`, `TOOL_CALL`, `SUCCESS`, `ERROR`, `DIZZY`) to the existing SVGs in `apps/desktop/public/juno/State=juno_*.svg` (without renaming any asset).
  - Supports `size` (default `120`) and `inWheel` (default `false`) props, plus `onError` fallback to `/juno/State=juno_idle.svg`.
  - Created `Juno.css` with state-specific animations (`juno-anim-*`) and `.juno-in-wheel` styling.

---

## Step 3 — Exact `Juno.css` Keyframe Animations (`apps/desktop/src/components/Juno.css`)
- **Status:** Completed & typechecked (`npx tsc --noEmit`)
- **Details:** Applied the exact `.juno-face`, `.juno-anim-*` classes, and `@keyframes` (`junoFloat`, `junoBob`, `junoWiggle`, `junoJump`, `junoDroop`, `junoSpin`, `junoBreathe`) for all 11 Juno states.

---

## Step 4 — Pet Component (`apps/desktop/src/components/Pet.tsx`)
- **Status:** Completed & typechecked (`npx tsc --noEmit`)
- **Details:**
  - Created `Pet.tsx` using `useJunoStore` (`currentPet`, `appMode`, `setAppMode`).
  - Renders `<Juno size={110} />` by default (`currentPet === 'juno'`) or `/pets/spongebob.png` when `'spongebob'` is selected.
  - Implements `handlePetClick`:
    - When `appMode === 'CONSOLE_OPEN'`, brings `#chat-console` to `zIndex = '100'`, focuses it, and flashes `.console-flash` for 500 ms instead of opening the wheel behind the console.
    - Otherwise toggles between `'PET_IDLE'` and `'WHEEL_OPEN'`.
  - Renders `<SkillWheel />` when `appMode === 'WHEEL_OPEN'`.
  - Added compatibility default export and optional prop defaults in `SkillWheel.tsx` so `Pet.tsx` typechecks without breaking existing `PetLayer.tsx`.

---

## Step 5 — Skill Wheel (`apps/desktop/src/components/SkillWheel.tsx`)
- **Status:** Completed & typechecked (`npx tsc --noEmit`)
- **Details:**
  - Replaced `SkillWheel.tsx` with the 320x320 radial wheel (`#17171A`, `1px solid #26262A`) and center `<Juno size={120} inWheel={true} />`.
  - Added `150ms` hover-intent open timer (`handleEnterButton`) and `300ms` close timer (`handleLeaveWheel`) cancelled when entering either `.skill-wheel-wrapper` or `.wheel-submenu` (`handleEnterWheel`), preventing submenus from closing while moving the mouse to click them.
  - Added 4 cardinal buttons (`Chat`, `Console`, `Code`, `Agents`) and `180px` `.wheel-submenu` (`#111113`, `1px solid #26262A`) dispatching `open-console-tab` custom events and setting `appMode` to `'CONSOLE_OPEN'`.
  - Preserved `WheelAction` type and named `SkillWheel` export for compatibility with existing `PetLayer.tsx`.

---

## Step 6 — Agent State Hook (`apps/desktop/src/hooks/useAgentState.ts`)
- **Status:** Completed & typechecked (`npx tsc --noEmit`)
- **Details:**
  - Created `useAgentState()` hook listening for `agent_state_changed` window events.
  - Extracts `e.detail?.state || e.detail || e` and updates `useJunoStore.setJunoState(state)` when the state is one of `'IDLE'`, `'THINKING'`, `'WORKING'`, `'TOOL_CALL'`, `'SUCCESS'`, `'ERROR'`, or `'DIZZY'`.

---

## Step 7 — Concentric Glass Skill Wheel & Full Wiring (`SkillWheel.tsx`, `SkillWheel.css`, `App.tsx`, `ChatConsole.tsx`)
- **Status:** Completed & verified
- **Details:**
  - Replaced `SkillWheel.tsx` + created `SkillWheel.css` with the concentric glassmorphic SVG annular wheel:
    - Core orb (`60px` idle / `64px` open) with forehead optical status LED, cursor-tracking expressive eyes (`NAP` lids, `DIZZY` `X / O`), and `2px` SVG task progress ring.
    - 4 annular SVG donut quadrants (`176px` outer / `84px` inner cutout): `Chat`, `Code`, `Agents`, `System`.
    - Orbital sub-action arc (`268px` outer diameter) with progressive disclosure pills and `180ms` hover-intent bridge so moving between quadrant and pill never flickers/closes.
    - Edge-safe bottom-right anchoring (`bottom: 28px`, `right: 28px`, shifting inward to `64px` when open).
  - Wired `SkillWheel` directly in `App.tsx` (replacing `PetLayer.tsx` / SpongeBob default), connected `useAgentState()`, `useJunoStore`, `Ctrl+Space` toggle, `#chat-console` focus guard when console is open, and live backend metadata (`/api/v1/workspace/current`, `/api/v1/persistence/interrupted`, `/api/v1/agent-bus/permissions`). Kept `set_ignore_cursor_events(false)` so OS-level click-through does not swallow clicks on the Juno orb.
  - Hid `SkillWheel` whenever `isConsoleOpen` is `true`, and automatically unhide it when the console is closed/minimized.
  - Polished `SkillWheel.tsx` & `SkillWheel.css`: expanded primary ring to `192px` diameter (`r=96`, `labelR=69`, `9.5px` / `0.06em` tracking so `SYSTEM` has clean breathing room), upgraded frosted glass (`rgba(12,15,22,0.88)` + `blur(20px)`) and active rim glow (`drop-shadow(0 0 10px var(--juno-glow))`), expanded orbital arc to `outerRadius: 146` (`subR: 123`) with a `120ms` hover-intent bridge and inward screen-edge shift (`84px`).
  - Wired real task severity & complexity (`taskSeverity`: `'low' | 'medium' | 'high' | 'critical'`) from `adaptive_fusion.complexity`, `adaptive_fusion.tier`, `activeTask.status`, `recovery_attempts`, `interruptedTasksCount`, `pendingApproval`, and `browserStatus` to Juno's face expressions (`SUCCESS` happy arcs, `ERROR` angled eyes, `DIZZY` `X / O`, `NAP` lids, and focused narrowed eyes + pulsing LED on `high`/`critical` complexity/severity).
  - Updated `ChatConsole.tsx` `mapTabToMode` and `codeSubTab` to route `'tools'`, `'browser'`, `'review'`, `'verify'`, and `'memory'` to their real panels, added `id="chat-console"`, and added a Companion UI switcher in System settings.
