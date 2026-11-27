"""
Chat API — streaming and non-streaming conversation endpoints.

Architecture decisions (senior system design perspective):
─────────────────────────────────────────────────────────
1. CONVERSATION HISTORY
   The frontend sends the full conversation history with each request.
   This is stateless by design — the server holds no session state.
   Session state in a desktop app adds complexity with zero benefit;
   the frontend is the single source of truth for history.

2. INTENT-BASED ROUTING
   Before hitting the model, we classify intent and pick the cheapest
   appropriate model via the router. Routing adds ~0ms overhead (pure Python).

3. STREAMING-FIRST
   /stream endpoint is primary. /generate is a non-streaming fallback.
   Both handle errors properly — no silent mock fallbacks.

4. TELEMETRY
   Every response carries routing_ms, model_ms, total_ms, token counts.
   This flows back to the frontend telemetry panel.
"""

import asyncio
import json
import logging
import re
import time
from typing import List, Optional, Dict, Any, Tuple

from fastapi import APIRouter, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field, field_validator

from backend.models.router import router_instance
from backend.telemetry.latency import LatencyTracker, async_measure_stage
from backend.core.agent_bus import agent_bus, EventType, AgentEvent
from backend.memory.memory_manager import memory_manager
from backend.tools.registry import tool_registry

log = logging.getLogger(__name__)

router = APIRouter(prefix="/api/v1/chat", tags=["Chat"])

_TOOL_REGEX = re.compile(r"```tool:([a-zA-Z0-9_-]+)\s*\n(.*?)```", re.DOTALL)

def _extract_tool_call(text: str) -> Optional[Tuple[str, Dict[str, Any]]]:
    match = _TOOL_REGEX.search(text)
    if not match:
        return None
    tool_name = match.group(1).strip()
    raw_args = match.group(2).strip()
    try:
        args = json.loads(raw_args) if raw_args else {}
    except Exception:
        args = {}
    return tool_name, args


def _process_memory_integration(prompt: str) -> str:
    """
    1. Checks if prompt contains explicit memory storage triggers (e.g. 'remember that...').
    2. Records short-term conversational context into memory manager.
    3. Returns prompt enriched with recalled project facts and user preferences.
    """
    clean_p = prompt.strip()
    lower_p = clean_p.lower()

    try:
        # Detect explicit, affirmative memory storage triggers only.
        # Excludes "note that" (explanatory) and "prefer that" (too vague) to avoid
        # storing negations or incidental phrases like "note that retries are disabled".
        for trig in ["remember that", "remember:", "take note that", "please remember"]:
            if trig in lower_p:
                fact = clean_p[lower_p.find(trig) + len(trig):].strip(" :,-.")
                if fact:
                    tier = "project" if any(w in lower_p for w in ["project", "repo", "code", "app", "stack", "server", "backend"]) else "long_term"
                    memory_manager.record(
                        tier=tier,
                        key=f"fact_{int(time.time())}",
                        value=fact,
                        tags=["user_preference", "remembered_fact"]
                    )
                    break

        # Record prompt snippet into short-term buffer
        memory_manager.record("short_term", key="user_turn", value=clean_p[:250])

        # Enrich prompt with relevant memories
        return memory_manager.enrich_prompt_context(clean_p)
    except Exception as mem_err:
        log.warning("Memory integration error: %s", mem_err)
        return clean_p


# ─────────────────────────────────────────────────────────────────────────────
# Request / Response schemas
# ─────────────────────────────────────────────────────────────────────────────

async def _extract_and_persist_facts_background(user_prompt: str, assistant_response: str):
    """
    Phase 3: Real background memory extraction (runs asynchronously, unnoticeable to user).
    Extracts up to 3 structured facts and records them into persistent memory tiers.
    """
    try:
        p_lower = user_prompt.lower()
        facts_to_save = []

        # User identity detection
        name_match = re.search(r"\b(?:my name is|call me|i am)\s+([A-Z][a-z]+)", user_prompt)
        if name_match:
            facts_to_save.append(("long_term", "user_name", f"User name is {name_match.group(1)}", ["identity", "profile"]))

        # Tech stack / architecture declarations
        for marker in ["we use", "i use", "working on", "stack is", "built with", "our database is", "repo is", "project is"]:
            if marker in p_lower:
                idx = p_lower.find(marker)
                snippet = user_prompt[idx:idx+90].strip(" .,;-\n")
                facts_to_save.append(("project", f"project_stack_{int(time.time())}", snippet, ["tech_stack", "architecture"]))
                break

        # User preferences
        for pref_marker in ["i prefer", "please always", "always use", "never use", "do not use"]:
            if pref_marker in p_lower:
                idx = p_lower.find(pref_marker)
                snippet = user_prompt[idx:idx+80].strip(" .,;-\n")
                facts_to_save.append(("long_term", f"preference_{int(time.time())}", snippet, ["user_preference"]))
                break

        for tier, key, val, tags in facts_to_save[:3]:
            memory_manager.record(tier=tier, key=key, value=val, tags=tags)
            log.info("Phase 3 Background Memory saved [%s]: %s -> %s", tier, key, val)
    except Exception as e:
        log.warning("Phase 3 Background Memory extraction exception: %s", e)


class HistoryMessage(BaseModel):
    role: str = Field(..., description="'user' or 'assistant'")
    content: str = Field(..., max_length=16_000)  # 16K chars per history message max

    @field_validator("role")
    @classmethod
    def validate_role(cls, v: str) -> str:
        allowed = {"user", "assistant"}
        if v.lower() not in allowed:
            raise ValueError(f"Invalid role '{v}'. Only 'user' or 'assistant' are permitted.")
        return v.lower()


_MAX_PROMPT_CHARS = 32_000      # ~24K tokens — hard ceiling to prevent prompt bombs
_MAX_HISTORY_TURNS = 50         # 50 turns = 100 messages; beyond this, callers should summarize


class ChatRequest(BaseModel):
    prompt: str = Field(..., description="Current user message", max_length=_MAX_PROMPT_CHARS)
    model_id: Optional[str] = Field(None, description="Override model. If None, auto-routed by intent.")
    history: List[HistoryMessage] = Field(
        default_factory=list,
        description="Prior conversation turns for multi-turn context. [{role, content}, ...]",
        max_length=_MAX_HISTORY_TURNS,
    )
    stream: bool = True


class ChatResponse(BaseModel):
    response: str
    reply: Optional[str] = None   # alias kept for frontend compatibility
    model_used: str
    telemetry: dict
    tool_executions: Optional[List[dict]] = None


# ─────────────────────────────────────────────────────────────────────────────
# Intent classifier — pure Python, ~0ms, no model call needed
# ─────────────────────────────────────────────────────────────────────────────

_CODE_KEYWORDS = {
    "code", "debug", "fix", "error", "exception", "traceback", "function",
    "class", "method", "bug", "implement", "refactor", "test", "compile",
    "syntax", "import", "python", "javascript", "typescript", "rust", "bash",
    "file", "files", "folder", "directory", "dir", "project", "terminal", "command",
    "ls", "git", "run", "status", "diff", "cat", "read", "show me", "check",
}
_PLAN_KEYWORDS = {
    "plan", "design", "architect", "strategy", "roadmap", "structure",
    "how should", "best way to", "approach for", "outline", "organize", "tradeoff",
}
_VISION_KEYWORDS = {"image", "screenshot", "picture", "photo", "visual", "analyze image"}


def _classify_intent(prompt: str) -> str:
    """
    Classify prompt intent and complexity to select the optimal model dynamically.
    Returns: 'code' | 'plan' | 'vision' | 'fast' | 'chat'
    """
    lower = prompt.lower().strip()
    if any(k in lower for k in _VISION_KEYWORDS):
        return "vision"
    if any(k in lower for k in _CODE_KEYWORDS):
        return "code"
    if any(k in lower for k in _PLAN_KEYWORDS) or len(prompt) > 300:
        return "plan"
    if len(prompt) < 80:
        return "fast"
    return "chat"
    if any(k in lower for k in _PLAN_KEYWORDS):
        return "plan"
    return "chat"


# ─────────────────────────────────────────────────────────────────────────────
# Model Registry endpoint
# ─────────────────────────────────────────────────────────────────────────────

@router.get("/models")
async def list_available_models():
    """
    Returns dynamic available LLM models for manual selection and Juno Mix adaptive routing.
    """
    return {
        "models": router_instance.get_available_models(),
        "default": "auto",
        "provider": router_instance.provider_name,
    }


def _execute_tool_and_prepare_synthesis(
    original_prompt: str,
    tool_name: str,
    args: Dict[str, Any]
) -> Tuple[Dict[str, Any], str]:
    tool_start = time.perf_counter()
    tool_res = tool_registry.execute_tool(tool_name, args)
    tool_ms = (time.perf_counter() - tool_start) * 1000.0

    is_success = tool_res.get("success", False)
    result_data = tool_res.get("result", tool_res.get("stderr", tool_res.get("error", tool_res)))

    tool_execution = {
        "tool": tool_name,
        "arguments": args,
        "success": is_success,
        "result": result_data,
        "latency_ms": round(tool_ms, 1)
    }

    synthesis_prompt = (
        f"You are Johnny, an AI desktop companion. "
        f"The user asked:\n\"{original_prompt}\"\n\n"
        f"To fulfill their request, the tool `{tool_name}` was executed with arguments {json.dumps(args)}.\n"
        f"Execution status: {'SUCCESS' if is_success else 'FAILED'}.\n"
        f"Output:\n```\n{json.dumps(result_data, indent=2) if isinstance(result_data, (dict, list)) else str(result_data)[:4000]}\n```\n\n"
        f"Now, provide a helpful, natural, and comprehensive response directly addressing the user's request based on this actual tool output. "
        f"Do NOT emit any more tool blocks. Explain the findings clearly."
    )
    return tool_execution, synthesis_prompt


# ─────────────────────────────────────────────────────────────────────────────
# Non-streaming endpoint (fallback)
# ─────────────────────────────────────────────────────────────────────────────

@router.post("", response_model=ChatResponse)
@router.post("/", response_model=ChatResponse)
@router.post("/generate", response_model=ChatResponse)
async def generate_chat(request: ChatRequest):
    tracker = LatencyTracker()
    tracker.start()

    async with async_measure_stage(tracker, "routing"):
        provider = router_instance.get_provider()
        history = [{"role": m.role, "content": m.content} for m in request.history]
        effective_prompt = _process_memory_integration(request.prompt)

        selected_model = request.model_id if request.model_id and request.model_id != "auto" else None
        if selected_model:
            model_id = selected_model
            fusion_meta = {
                "tier": "MANUAL",
                "complexity": 0.5,
                "savings_pct": 0,
                "reason": f"Manual model override: {model_id.split('/')[-1]}",
                "model_label": model_id.split('/')[-1]
            }
        else:
            fusion_meta = router_instance.evaluate_adaptive_fusion(request.prompt, history=history)
            model_id = fusion_meta["model_id"]
        intent = fusion_meta.get("tier", "FAST").lower()

    log.info("Chat generate | tier=%s model=%s history_turns=%d", fusion_meta.get("tier"), model_id, len(history))

    agent_bus.publish(AgentEvent(
        type=EventType.AGENT_THOUGHT,
        agent="planner",
        content=f"Routing [{intent.upper()}] intent → {model_id}",
        severity="info",
    ))

    try:
        async with async_measure_stage(tracker, "model"):
            raw_result = await provider.generate(effective_prompt, model_id=model_id, history=history)
    except Exception as e:
        log.error("NIM generate failed: %s", e)
        agent_bus.publish(AgentEvent(
            type=EventType.AGENT_RESULT,
            agent="executor",
            content=f"Model call failed for intent [{intent}]. Server logs contain details.",
            severity="warn",
        ))
        raise HTTPException(
            status_code=502,
            detail="Johnny encountered an issue reaching the model service. Please try again."
        )

    # Check for tool call in raw result
    tool_call = _extract_tool_call(raw_result)
    tool_executions = []
    final_response = raw_result

    if tool_call:
        tool_name, tool_args = tool_call
        agent_bus.publish_thought(
            agent="executor",
            thought=f"Executing tool `{tool_name}` with args {json.dumps(tool_args)}",
            confidence=1.0
        )
        tool_exec, synthesis_prompt = _execute_tool_and_prepare_synthesis(
            effective_prompt, tool_name, tool_args
        )
        tool_executions.append(tool_exec)

        # Synthesize with model
        try:
            synthesis_result = await provider.generate(synthesis_prompt, model_id=model_id, history=history)
            final_response = synthesis_result
        except Exception as syn_err:
            log.warning("Tool synthesis failed, falling back to output: %s", syn_err)
            final_response = f"Executed {tool_name}:\n```json\n{json.dumps(tool_exec['result'], indent=2)}\n```"

    telemetry = tracker.stop()
    estimated_prompt_tokens = max(1, len(effective_prompt.split()))
    estimated_completion_tokens = max(1, len(final_response.split()))
    telemetry["tokens_in"] = estimated_prompt_tokens
    telemetry["tokens_out"] = estimated_completion_tokens
    telemetry["total_tokens"] = estimated_prompt_tokens + estimated_completion_tokens
    telemetry["adaptive_fusion"] = fusion_meta

    # Phase 3: Background silent memory extraction (unnoticeable to user)
    asyncio.create_task(_extract_and_persist_facts_background(request.prompt, final_response))

    agent_bus.publish_result(
        agent="executor",
        content=f"Response ready [{model_id}]: {len(final_response)} chars, {telemetry.get('total_ms', 0):.0f}ms",
        success=True,
        metadata={"tokens": telemetry["total_tokens"], "model": model_id}
    )
    return ChatResponse(
        response=final_response,
        reply=final_response,
        model_used=model_id,
        telemetry=telemetry,
        tool_executions=tool_executions if tool_executions else None,
    )


# ─────────────────────────────────────────────────────────────────────────────
# Streaming endpoint (primary)
# ─────────────────────────────────────────────────────────────────────────────

@router.post("/stream")
async def stream_chat(request: ChatRequest):
    provider = router_instance.get_provider()
    history = [{"role": m.role, "content": m.content} for m in request.history]
    effective_prompt = _process_memory_integration(request.prompt)

    selected_model = request.model_id if request.model_id and request.model_id != "auto" else None
    if selected_model:
        model_id = selected_model
        fusion_meta = {
            "tier": "MANUAL",
            "complexity": 0.5,
            "savings_pct": 0,
            "reason": f"Manual model override: {model_id.split('/')[-1]}",
            "model_label": model_id.split('/')[-1]
        }
    else:
        fusion_meta = router_instance.evaluate_adaptive_fusion(request.prompt, history=history)
        model_id = fusion_meta["model_id"]
    intent = fusion_meta.get("tier", "FAST").lower()

    log.info("Chat stream | tier=%s model=%s history_turns=%d", fusion_meta.get("tier"), model_id, len(history))

    agent_bus.publish(AgentEvent(
        type=EventType.AGENT_THOUGHT,
        agent="planner",
        content=f"Streaming [{fusion_meta.get('tier', 'AUTO')}] → {model_id} | {len(history)} turns of context",
        severity="info",
    ))

    async def event_generator():
        tracker = LatencyTracker()
        tracker.start()
        tracker.record_stage("routing", 0.5)
        model_start = time.perf_counter()
        tokens_yielded = 0
        raw_accumulated = []

        try:
            async for chunk in provider.stream(effective_prompt, model_id=model_id, history=history):
                if isinstance(chunk, (tuple, list)):
                    chunk_type, token = chunk[0], chunk[1]
                else:
                    chunk_type, token = "token", chunk

                raw_accumulated.append(token)
                tokens_yielded += 1

                # If this doesn't look like a tool block yet, or if it is regular conversation, stream token
                # We yield token immediately
                payload = json.dumps({"token": token, "type": chunk_type})
                yield f"data: {payload}\n\n"

        except Exception as e:
            log.error("NIM stream failed after %d tokens: %s", tokens_yielded, e)
            err_payload = json.dumps({
                "token": "\n\n⚠️ Johnny encountered an issue connecting to the model service. Please try again.",
                "type": "error"
            })
            yield f"data: {err_payload}\n\n"

        full_text = "".join(raw_accumulated)
        tool_call = _extract_tool_call(full_text)

        if tool_call:
            tool_name, tool_args = tool_call
            agent_bus.publish_thought(
                agent="executor",
                thought=f"Executing tool `{tool_name}`: {tool_args}",
                confidence=1.0
            )

            # Signal tool execution start
            start_payload = json.dumps({
                "type": "tool_start",
                "tool": tool_name,
                "arguments": tool_args
            })
            yield f"data: {start_payload}\n\n"

            tool_exec, synthesis_prompt = _execute_tool_and_prepare_synthesis(
                effective_prompt, tool_name, tool_args
            )

            # Signal tool execution completion with real output
            exec_payload = json.dumps({
                "type": "tool_execution",
                "tool": tool_exec["tool"],
                "arguments": tool_exec["arguments"],
                "success": tool_exec["success"],
                "result": tool_exec["result"],
                "latency_ms": tool_exec["latency_ms"]
            })
            yield f"data: {exec_payload}\n\n"

            # Stream synthesis tokens
            try:
                # Add a separator newline if user already got partial text
                sep_payload = json.dumps({"token": "\n\n", "type": "token"})
                yield f"data: {sep_payload}\n\n"

                async for syn_chunk in provider.stream(synthesis_prompt, model_id=model_id, history=history):
                    if isinstance(syn_chunk, (tuple, list)):
                        s_type, s_token = syn_chunk[0], syn_chunk[1]
                    else:
                        s_type, s_token = "token", syn_chunk

                    tokens_yielded += 1
                    payload = json.dumps({"token": s_token, "type": s_type})
                    yield f"data: {payload}\n\n"
            except Exception as syn_err:
                log.warning("Tool synthesis stream error: %s", syn_err)

        model_elapsed = (time.perf_counter() - model_start) * 1000.0
        tracker.record_stage("model", model_elapsed)
        telemetry = tracker.stop()
        estimated_prompt_tokens = max(1, len(effective_prompt.split()))
        telemetry["tokens_in"] = estimated_prompt_tokens
        telemetry["tokens_out"] = tokens_yielded
        telemetry["total_tokens"] = estimated_prompt_tokens + tokens_yielded
        telemetry["adaptive_fusion"] = fusion_meta

        # Phase 3: Background silent memory extraction (unnoticeable to user)
        accumulated_full = "".join(raw_accumulated)
        asyncio.create_task(_extract_and_persist_facts_background(request.prompt, accumulated_full))

        # Final telemetry frame
        final_payload = json.dumps({
            "type": "telemetry",
            "model_used": model_id,
            "intent": intent,
            "tokens_yielded": tokens_yielded,
            "prompt_tokens": estimated_prompt_tokens,
            "completion_tokens": tokens_yielded,
            "total_tokens": estimated_prompt_tokens + tokens_yielded,
            "telemetry": telemetry,
            "adaptive_fusion": fusion_meta,
        })
        yield f"data: {final_payload}\n\n"
        yield "data: [DONE]\n\n"

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",
        },
    )
