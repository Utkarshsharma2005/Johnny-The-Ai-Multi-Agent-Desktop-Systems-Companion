# 📐 Johnny — Data Models & Schema Reference
> **Version**: 1.1.0 | **Last Updated**: 2026-10-18

---

## 1. Chat API Schemas

### `ChatRequest` — `POST /api/v1/chat/generate` | `POST /api/v1/chat/stream`
```json
{
  "prompt": "string (required, max 32,000 chars)",
  "model_id": "string | null (optional, override auto-routing)",
  "history": [
    {
      "role": "user | assistant (required, no 'system' allowed)",
      "content": "string (max 16,000 chars)"
    }
  ],
  "stream": "boolean (default: true)"
}
```

**Constraints**:
- `prompt`: 1–32,000 characters
- `history`: max 50 turns
- `history[].role`: only `"user"` or `"assistant"` accepted
- `history[].content`: max 16,000 chars per message

### `ChatResponse` — non-streaming only
```json
{
  "response": "string",
  "reply": "string (alias for frontend compat)",
  "model_used": "string (model ID that responded)",
  "telemetry": {
    "routing_ms": 0.5,
    "model_ms": 820.0,
    "total_ms": 820.5
  }
}
```

### SSE Stream Event Types
```json
// Token event (emitted for each token)
{ "type": "token", "token": "Hello" }

// Error event (emitted if stream fails mid-way)
{ "type": "error", "token": "\\n\\n❌ Stream error: ..." }

// Telemetry event (emitted after last token)
{
  "type": "telemetry",
  "model_used": "meta/llama-3.3-70b-instruct",
  "intent": "chat",
  "tokens_yielded": 142,
  "telemetry": { "routing_ms": 0.5, "model_ms": 1200.0, "total_ms": 1200.5 }
}

// End sentinel
"[DONE]"
```

---

## 2. Image Analysis Schemas

### `ImageAnalyzeRequest` — `POST /api/v1/image/analyze`
```json
{
  "image_path": "string (absolute path to local image file)",
  "prompt": "string | null (optional, default: 'Describe what you see...')"
}
```

### `ImageAnalyzeResponse`
```json
{
  "status": "success",
  "image_metadata": {
    "file_name": "screenshot.png",
    "absolute_path": "/home/user/screenshot.png",
    "extension": ".png",
    "file_size_bytes": 204800,
    "width": 1920,
    "height": 1080,
    "format": "PNG",
    "color_mode": "RGBA"
  },
  "vision_result": {
    "status": "success",
    "model_used": "minimax/minimax-m3",
    "image_path": "/home/user/screenshot.png",
    "analysis_raw": "The screenshot shows...",
    "latency_ms": 1420.5
  },
  "telemetry": { "tool_ms": 5.2, "routing_ms": 0.3, "model_ms": 1420.5, "total_ms": 1426.0 }
}
```

---

## 3. Orchestration Schemas

### `DeliberateRequest` — `POST /api/v1/orchestration/deliberate`
```json
{
  "query": "string (required, max 8,000 chars)",
  "strategy": "ensemble | cascade | multimodal_fusion (default: ensemble)",
  "models": ["model-id-1", "model-id-2"] ,
  "image_path": "string | null (validated through SecuritySandbox)"
}
```

**Constraints**:
- `query`: max 8,000 characters
- `strategy`: must be one of `ensemble`, `cascade`, `multimodal_fusion`
- `models`: max 5 model IDs
- `image_path`: validated through SecuritySandbox; /proc, /sys, traversal blocked

### `MergedEvidenceReport` (Response)
```json
{
  "session_id": "uuid-string",
  "query": "original user prompt",
  "strategy_used": "ensemble",
  "opinions": [
    {
      "model_id": "meta/llama-3.3-70b-instruct",
      "raw_output": "Full model response text...",
      "confidence": 0.85,
      "key_assertions": ["Assertion 1", "Assertion 2"],
      "execution_time_ms": 820.5
    }
  ],
  "evidence_items": [
    {
      "claim": "The code has a memory leak",
      "supported_by": ["model-a", "model-b"],
      "opposed_by": [],
      "status": "CONSENSUS | PARTIAL_AGREEMENT | CONFLICT",
      "score": 1.0
    }
  ],
  "consensus_ratio": 0.87,
  "conflict_detected": false,
  "synthesized_recommendation": "Combined recommendation text...",
  "timestamp": "2026-10-18T14:30:00.000Z"
}
```

---

## 4. Memory Schemas

### `RecordMemoryRequest` — `POST /api/v1/memory/record`
```json
{
  "tier": "short_term | project | long_term",
  "key": "string (max 256 chars)",
  "value": "string | object | array (max 4,000 chars serialized)",
  "tags": ["tag1", "tag2"] 
}
```

**Constraints**:
- `tier`: must be `short_term`, `project`, or `long_term`
- `key`: max 256 characters, cannot be empty
- `value`: max 4,000 serialized characters
- `tags`: max 10 tags

### `MemoryItem` (Response)
```json
{
  "id": "mem-a1b2c3d4",
  "tier": "project",
  "key": "project_architecture",
  "value": "FastAPI + Tauri + React...",
  "tags": ["architecture", "tech-stack"],
  "timestamp": "2026-10-18T14:30:00.000Z"
}
```

---

## 5. Task Schemas

### `TaskCreateRequest` — `POST /api/v1/tasks/create`
```json
{
  "goal": "string (required, describes the autonomous task goal)",
  "locked_requirements": {
    "key": "value"
  }
}
```

### Task State Object (Checkpoint Format — `.johnny/tasks/{task_id}.json`)
```json
{
  "id": "task-abc123",
  "goal": "Build authentication for the application",
  "status": "EXECUTION | PLANNING | VERIFYING | COMPLETED | FAILED | PAUSED | RECOVERING",
  "locked_requirements": {},
  "steps": [
    {
      "step_number": 1,
      "description": "Create user model",
      "tool_name": "write_file",
      "tool_args": { "file_path": "...", "content": "..." },
      "status": "COMPLETED | PENDING | FAILED",
      "output": {},
      "latency_ms": 45.2
    }
  ],
  "logs": ["Log entry 1", "Log entry 2"],
  "task_id": "task-abc123",
  "last_updated_at": "2026-10-18T14:30:00.000Z"
}
```

---

## 6. Tool Schemas

### Tool Call Request — `POST /api/v1/tools/execute`
```json
{
  "tool_name": "read_file | write_file | list_dir | delete_file | run_terminal_command | git_status | docker_ps | browser_navigate | ...",
  "arguments": {
    "file_path": "/home/user/project/main.py"
  },
  "user_approved": false
}
```

### Tool Call Response
```json
{
  "success": true,
  "tool_name": "read_file",
  "result": {
    "file_path": "/home/user/project/main.py",
    "content": "...",
    "size_bytes": 4096
  },
  "security_level": 0,
  "latency_ms": 1.5
}
```

---

## 7. Screen Intelligence Schemas

### `ScreenStateResponse` — `GET /api/v1/screen/state`
```json
{
  "mode": "AMBIENT | ATTENTIVE | TASK",
  "paused": false,
  "last_capture_at": "2026-10-18T14:30:00.000Z",
  "escalation_level": 0,
  "frame_diff_score": 0.03,
  "current_context_text": "User is editing Python code in VS Code. File: main.py"
}
```

---

## 8. Security Level Reference

| Level | Value | Name | Auto-Approved |
|-------|-------|------|---------------|
| `LEVEL_0_SAFE_READ` | 0 | Safe Read | ✅ Yes |
| `LEVEL_1_LOW_RISK_MOD` | 1 | Low-Risk Modification | ✅ Yes |
| `LEVEL_2_POTENTIALLY_DESTRUCTIVE` | 2 | Potentially Destructive | ❌ Requires user confirm |
| `LEVEL_3_DANGEROUS_SYSTEM` | 3 | Dangerous System | ❌ Always explicit confirm |

---

## 9. Telemetry Schema

All API responses include a `telemetry` object where applicable:
```json
{
  "routing_ms": 0.5,
  "model_ms": 820.0,
  "tool_ms": 12.3,
  "verification_ms": 450.0,
  "total_ms": 1282.8,
  "stages": {
    "routing": 0.5,
    "model": 820.0
  }
}
```

---

## 10. Config Environment Variables (`.env`)

| Variable | Default | Description |
|----------|---------|-------------|
| `NIM_API_KEY` | `nvapi-placeholder` | NVIDIA NIM API key |
| `NIM_BASE_URL` | `https://integrate.api.nvidia.com/v1` | NIM API base URL |
| `MODEL_PROVIDER` | `mock` | `nim` (live) or `mock` (offline) |
| `LLAMA_MODEL_ID` | `meta/llama-3.3-70b-instruct` | Chat model |
| `MINIMAX_MODEL_ID` | `minimax/minimax-m3` | Vision model |
| `DEEPSEEK_MODEL_ID` | `deepseek-ai/deepseek-r1` | Code/reasoning model |
| `NEMOTRON_MODEL_ID` | `nvidia/nemotron-4-340b-instruct` | Planning model |
| `HOST` | `127.0.0.1` | Backend listen address |
| `PORT` | `8000` | Backend listen port |
| `LOG_LEVEL` | `info` | Uvicorn log level |
