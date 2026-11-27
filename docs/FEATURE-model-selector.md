# Feature: Model Selector + Tool Execution Cards

**Phase:** 1 (extension) — model switching + tool output rendering  
**Status:** ✅ Complete, Build Passing  
**Branch:** `redesign-v2`

---

## What Was Built

### 1. Model Selector Dropdown (Chat Sidebar)

A live model-switcher button lives in the **left sidebar under "Active Session"**, visible whenever the sidebar is open in Chat mode.

**Location in code:** `apps/desktop/src/components/ChatConsole.tsx` — sidebar section `mode === 'chat'`

**How it works:**
- State: `selectedModel` (default `'auto'`), `showModelDropdown` (boolean)
- A `<button>` shows current model name + a coloured dot (orange = auto, green = specific model)
- Clicking opens an absolute-positioned dropdown with all 7 options
- Click-outside listener (`useEffect` + `modelDropdownRef`) closes the dropdown
- Selecting a model calls `setSelectedModel(id)` and closes
- `handleSubmit` passes `selectedModel` as the third argument to `onSendMessage(prompt, image, modelId)`
- The header model badge in the top bar dynamically reflects the selected model name

**Models available:**

| ID | Display Name | Tag |
|---|---|---|
| `auto` | Auto (Adaptive Routing) | SMART |
| `nvidia/nemotron-3-ultra-550b-a55b` | Nemotron Ultra 550B | REASONING |
| `nvidia/nemotron-3.5-lightning-30b-a3b` | Lightning 30B | FAST |
| `poolside/laguna-xs-2.1` | Laguna XS 2.1 | CODE |
| `mistralai/mistral-large-4-1t-a52b` | Mistral Large | PRO |
| `minimaxai/minimax-m3.1-flash` | MiniMax Flash | FLASH |
| `nvidia/nemotron-3.5-super-vl-120b-a12b` | Nemotron VL 120B | VISION |

**Backend flow:**  
`onSendMessage` → `useJohnnyApi.sendMessage(prompt, image, modelId)` → POST `/api/v1/chat/generate` with `{ model_id: "..." }` or SSE `/api/v1/chat/stream` with same body → `backend/api/chat.py` strips the `"auto"` prefix and routes to `nim_provider` with the specified model.

---

### 2. Tool Execution Cards in Chat Bubbles

When Johnny calls a tool (e.g. `run_terminal_command`, `read_file`), the response message now shows a **collapsible ToolExecutionCard** below the reply text.

**Location in code:** `apps/desktop/src/components/ChatConsole.tsx` — inline `ToolExecutionCard` component + render inside message bubble

**Card layout:**
```
┌─────────────────────────────────────────────────┐  ← green/red border
│ 🖥  run_terminal_command   [OK]   142ms   [▼]   │  ← header row
├─────────────────────────────────────────────────┤  (click to expand)
│ $ command="ls -la /home/anshu-04/Projects/johnny"│
│ total 128                                        │
│ drwxr-xr-x  12 ...                              │
└─────────────────────────────────────────────────┘
```

- **Green border** = `success: true`, **Red border** = `success: false`
- Header: tool name (monospace), status badge (OK/FAIL), latency in ms
- Collapsed by default; click header to expand/collapse
- Output panel: `font-family: monospace`, `#0A0A0B` background, max 200px scrollable
- Args row shows as `$ key=value ...` above the output

**Data flow:**  
`stream_chat()` in `backend/api/chat.py` accumulates full response → detects ` ```tool:...``` ` blocks via regex → executes via `tool_registry.execute_tool()` → emits `data: {"type":"tool_execution", ...}` SSE frame → `useJohnnyApi.ts` SSE parser appends to `toolExecutionsList` → stored on the message as `msg.toolExecutions` → rendered in ChatConsole message bubble.

---

## Files Changed

| File | Change |
|---|---|
| `apps/desktop/src/components/ChatConsole.tsx` | +selectedModel state, +showModelDropdown, +modelDropdownRef, +ToolExecutionCard component, +model selector sidebar UI, header badge dynamic, handleSubmit passes modelId, CodeFlowPanel in code mode, createTask/onSendMessage prop types updated |
| `apps/desktop/src/components/CodeFlowPanel.tsx` | **New file** — Phase 2 Code Flow UI (see FEATURE-code-flow.md) |
| `apps/desktop/src/hooks/useJohnnyApi.ts` | sendMessage accepts modelId, SSE parser handles tool_execution frames, ToolExecutionItem interface |
| `apps/desktop/src/index.css` | Added `@keyframes spin` for CodeFlowPanel spinner |
| `backend/api/chat.py` | /models endpoint, tool detection + execution in stream_chat + generate_chat |
| `backend/core/agent_bus.py` | Fixed publish_thought positional arg crash |
| `backend/tools/filesystem.py` | path alias for read_file and list_dir |

---

## How to Test

1. **Restart app** (`npm run tauri dev` in `apps/desktop/`)
2. **Model Selector:**
   - Open Chat Console → see sidebar "MODEL" section below "Active Session"
   - Click the selector button → 7 model options appear
   - Select "Laguna XS 2.1" → button updates, header badge updates
   - Type "hi" → message routes to Laguna XS (check `modelUsed` label on response)
   - Switch back to "Auto" → adaptive routing resumes
3. **Tool Execution Card:**
   - Type: `can you list my project files?` or `run ls -la in /home/anshu-04/Projects/johnny`
   - Johnny should respond AND show a green ToolExecutionCard below
   - Click the card header to collapse/expand the terminal output
4. **Code Tab:**
   - Switch to Code mode → see Phase 2 CodeFlowPanel (not old Task/Verify panels)
   - Type a goal like "Build auth system" → click "Compile DAG"

