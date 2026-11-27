# Memory Subsystem Specification (V0.8)

Johnny V0.8 introduces a 3-tiered memory architecture to provide short-term conversation context, project-specific knowledge, and long-term user preferences across sessions.

---

## 🧠 Memory Tiers

1. **Short-Term Memory (`ShortTermMemory`)**:
   - In-memory bounded sliding window queue (capacity: 20 entries).
   - Stores active conversation turns and transient tool execution scratchpad data.
   - Automatically evicts oldest entries (FIFO).

2. **Project Memory (`ProjectMemory`)**:
   - Saved locally to `.johnny/memory/project.json` inside the project workspace directory.
   - Stores project architecture, code conventions, dependencies, locked requirements, and git commit summaries.

3. **Long-Term User Memory (`LongTermMemory`)**:
   - Saved globally to `~/.johnny/memory/global.json` in the user's home directory.
   - Stores user preferences, UI dark/light mode habits, preferred tools, and cross-session learned facts.

---

## ⚙️ Memory Manager (`MemoryManager`)

* **Facade Interface**: [backend/memory/memory_manager.py](file:///home/anshu-04/Projects/johnny/backend/memory/memory_manager.py)
  * `record(tier, key, value, tags)`: Stores a new memory payload.
  * `query(term, tier)`: Searches across memory items using substring matching on keys, values, and tags.
  * `clear(tier)`: Clears items in a specified tier or all tiers.
  * `enrich_prompt_context(prompt)`: Dynamically injects relevant project context and user preferences into system prompts before sending to LLM/NIM providers.

---

## 📡 REST API Endpoints

### `GET /api/v1/memory/query`
Query parameters:
- `term`: Search keyword or tag.
- `tier` *(optional)*: `short_term` | `project` | `long_term`.

### `POST /api/v1/memory/record`
Body:
```json
{
  "tier": "project",
  "key": "tech_stack",
  "value": "FastAPI + React Vite + Tauri v2",
  "tags": ["stack", "architecture"]
}
```

### `DELETE /api/v1/memory/clear/{tier}`
Clears memory entries for a tier (`short_term`, `project`, `long_term`, or `all`).
