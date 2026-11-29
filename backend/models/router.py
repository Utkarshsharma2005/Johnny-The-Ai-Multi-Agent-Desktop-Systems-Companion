import os
import re
from typing import Optional, List, Dict, Any
from backend.models.base import ModelProvider
from backend.models.nim_provider import NimProvider
from backend.models.mock_provider import MockProvider
from backend.core.config import settings

_CODE_KEYWORDS = {
    "code", "script", "python", "javascript", "typescript", "rust", "c++",
    "bash", "shell", "terminal", "command", "git", "file", "files", "folder",
    "directory", "path", "read_file", "write_file", "ls", "grep", "cat",
    "function", "class", "method", "bug", "implement", "refactor", "test",
    "pytest", "compile", "syntax", "import", "npm", "cargo", "pip"
}

_DEEP_REASONING_KEYWORDS = {
    "architect", "architecture", "tradeoff", "trade-off", "tradeoffs",
    "compare and contrast", "system design", "distributed", "scalability",
    "security audit", "proof", "mathematical", "concurrency", "race condition",
    "consensus", "deadlock", "algorithm complexity", "formal verification",
    "deep analysis", "breakdown in detail", "step-by-step reasoning"
}

_VISION_KEYWORDS = {
    "image", "screenshot", "screen", "picture", "photo", "visual", "ui", "look at my screen"
}

_GREETINGS = {
    "hi", "hello", "hey", "sup", "yo", "good morning", "good evening",
    "howdy", "thanks", "thank you", "ok", "okay", "who are you", "what can you do"
}


class ModelRouter:
    """
    Centralized Model Router with Juno Mix:
    Dynamically routes queries based on semantic complexity, code specialization,
    and token cost optimization to achieve maximum output quality with minimal cost.
    """

    def __init__(self, provider_type: Optional[str] = None):
        self.provider_name: str = os.environ.get("PROVIDER_NAME", "NVIDIA NIM")
        self._discovered_catalog: Optional[List[Dict[str, Any]]] = None
        self._tier_models: Dict[str, Dict[str, str]] = {}
        self._build(provider_type)

    def _init_default_tiers(self):
        self._tier_models = {
            "FAST": {"model_id": settings.LIGHTNING_MODEL_ID, "label": settings.LIGHTNING_MODEL_ID.split("/")[-1]},
            "CODE": {"model_id": settings.LAGUNA_MODEL_ID, "label": settings.LAGUNA_MODEL_ID.split("/")[-1]},
            "BALANCED": {"model_id": settings.MISTRAL_MODEL_ID, "label": settings.MISTRAL_MODEL_ID.split("/")[-1]},
            "DEEP_REASONING": {"model_id": settings.NEMOTRON_MODEL_ID, "label": settings.NEMOTRON_MODEL_ID.split("/")[-1]},
            "VISION": {"model_id": settings.NEMOTRON_VL_MODEL_ID, "label": settings.NEMOTRON_VL_MODEL_ID.split("/")[-1]},
        }

    def _build(self, provider_type: Optional[str] = None):
        self.provider_type = (provider_type or settings.MODEL_PROVIDER).lower()
        self.provider_name = os.environ.get("PROVIDER_NAME", "NVIDIA NIM" if self.provider_type == "nim" else "Mock Offline")
        if not self._tier_models:
            self._init_default_tiers()
        if self.provider_type == "nim":
            self.provider: ModelProvider = NimProvider()
        else:
            self.provider: ModelProvider = MockProvider()

    def refresh(self):
        """Rebuild provider from current settings (used after live key setup)."""
        # Clear cached catalog and tier assignments so _build starts fresh
        self._tier_models = {}
        self._discovered_catalog = None
        self._build()

    def sync_discovered_models(self, model_ids: List[str], provider_name: str = "Custom Provider") -> List[Dict[str, Any]]:
        """
        Dynamically classifies models discovered from the user's API provider
        into Juno Mix tiers (FAST, CODE, BALANCED, DEEP_REASONING, VISION) and
        builds a live catalog for the frontend model selector.
        """
        self.provider_name = provider_name
        clean_ids = [m.strip() for m in model_ids if m and m.strip()]
        if not clean_ids:
            return self.get_available_models()

        def _classify(mid: str) -> Dict[str, Any]:
            ml = mid.lower()
            short = mid.split("/")[-1]
            if any(k in ml for k in ("vl", "vision", "gpt-4o", "gemini-1.5", "gemini-2", "pixtral", "llava")):
                return {"id": mid, "name": short, "shortLabel": short, "fullLabel": mid, "tag": "VISION", "tagColor": "#FF9F0A", "group": "manual", "hint": "Multimodal vision & screen reasoning", "costTier": 2}
            if any(k in ml for k in ("coder", "codestral", "laguna", "deepseek-coder", "starcoder", "qwen-2.5-coder", "devstral")):
                return {"id": mid, "name": short, "shortLabel": short, "fullLabel": mid, "tag": "CODE", "tagColor": "#30D158", "group": "manual", "hint": "Code generation, AST & shell commands", "costTier": 2}
            if any(k in ml for k in ("flash", "mini", "nano", "haiku", "lightning", "8b", "7b", "3b", "30b", "instant")):
                return {"id": mid, "name": short, "shortLabel": short, "fullLabel": mid, "tag": "FAST", "tagColor": "#30D158", "group": "manual", "hint": "Ultra-fast low-cost responses", "costTier": 1}
            if any(k in ml for k in ("ultra", "550b", "405b", "1t", "opus", "r1", "o1", "o3", "pro", "large")):
                return {"id": mid, "name": short, "shortLabel": short, "fullLabel": mid, "tag": "550B" if "550b" in ml else "REASONING", "tagColor": "#FFFFFF", "group": "manual", "hint": "Deep reasoning & complex architecture", "costTier": 3}
            return {"id": mid, "name": short, "shortLabel": short, "fullLabel": mid, "tag": "BALANCED", "tagColor": "#A1A1AA", "group": "manual", "hint": "General purpose reasoning", "costTier": 2}

        classified = [_classify(mid) for mid in clean_ids[:30]]
        self._discovered_catalog = [
            {
                "id": "auto",
                "name": "Auto (Juno Mix)",
                "shortLabel": "Auto (Juno Mix)",
                "fullLabel": f"Juno Mix — Adaptive {provider_name} Router",
                "tag": "MIX",
                "tagColor": "#FF9F0A",
                "group": "routing",
                "hint": "Routes by complexity to save tokens & latency",
                "costTier": 1,
            },
            *classified,
        ]

        # Assign dynamic tiers from discovered models
        def _pick(tags: tuple[str, ...], fallback: str) -> Dict[str, str]:
            for tag in tags:
                for item in classified:
                    if item["tag"] == tag:
                        return {"model_id": item["id"], "label": item["shortLabel"]}
            return {"model_id": fallback, "label": fallback.split("/")[-1]}

        primary_fallback = clean_ids[0]
        self._tier_models = {
            "FAST": _pick(("FAST",), primary_fallback),
            "CODE": _pick(("CODE", "BALANCED", "REASONING", "550B"), primary_fallback),
            "BALANCED": _pick(("BALANCED", "CODE", "REASONING", "550B"), primary_fallback),
            "DEEP_REASONING": _pick(("REASONING", "550B", "BALANCED"), primary_fallback),
            "VISION": _pick(("VISION", "BALANCED"), primary_fallback),
        }
        return self._discovered_catalog

    def get_available_models(self) -> List[Dict[str, Any]]:
        """Returns dynamic discovered models if available, else curated defaults."""
        if self._discovered_catalog:
            return self._discovered_catalog
        return [
            {
                "id": "auto",
                "name": "Auto (Juno Mix)",
                "shortLabel": "Auto (Juno Mix)",
                "fullLabel": "Juno Mix — Adaptive Router",
                "tag": "MIX",
                "tagColor": "#FF9F0A",
                "group": "routing",
                "hint": "Routes by complexity: fast/code/plan/research",
                "costTier": 1,
            },
            {
                "id": settings.NEMOTRON_MODEL_ID,
                "name": "Nemotron Ultra 550B",
                "shortLabel": "Nemotron Ultra 550B",
                "fullLabel": "NVIDIA Nemotron Ultra (550B)",
                "tag": "550B",
                "tagColor": "#30D158",
                "group": "manual",
                "hint": "Deep reasoning, architecture, multi-step synthesis",
                "costTier": 3,
            },
            {
                "id": settings.LIGHTNING_MODEL_ID,
                "name": "Lightning 30B",
                "shortLabel": "Lightning 30B",
                "fullLabel": "NVIDIA Nemotron Lightning (30B)",
                "tag": "FAST",
                "tagColor": "#30D158",
                "group": "manual",
                "hint": "Sub-600ms, quick chat, triage, greetings",
                "costTier": 1,
            },
            {
                "id": settings.LAGUNA_MODEL_ID,
                "name": "Laguna XS (Code)",
                "shortLabel": "Laguna XS (Code)",
                "fullLabel": "Poolside Laguna XS 2.1",
                "tag": "CODE",
                "tagColor": "#30D158",
                "group": "manual",
                "hint": "AST code specialist, file & terminal ops",
                "costTier": 2,
            },
            {
                "id": settings.MISTRAL_MODEL_ID,
                "name": "Mistral Large",
                "shortLabel": "Mistral Large",
                "fullLabel": "Mistral Large 1T MoE",
                "tag": "MOE",
                "tagColor": "#A1A1AA",
                "group": "manual",
                "hint": "Balanced general reasoning & synthesis",
                "costTier": 2,
            },
            {
                "id": settings.MINIMAX_FLASH_MODEL_ID,
                "name": "MiniMax Flash",
                "shortLabel": "MiniMax Flash",
                "fullLabel": "MiniMax M3.1 Flash",
                "tag": "FLASH",
                "tagColor": "#30D158",
                "group": "manual",
                "hint": "Ultra-lightweight instant response",
                "costTier": 1,
            },
            {
                "id": settings.NEMOTRON_VL_MODEL_ID,
                "name": "Nemotron VL 120B",
                "shortLabel": "Nemotron VL 120B",
                "fullLabel": "NVIDIA Nemotron VL (120B)",
                "tag": "VISION",
                "tagColor": "#FF9F0A",
                "group": "manual",
                "hint": "Multimodal vision & screen perception",
                "costTier": 2,
            },
        ]

    def get_provider(self) -> ModelProvider:
        return self.provider

    def evaluate_adaptive_fusion(
        self,
        prompt: str,
        history: Optional[List[dict]] = None
    ) -> Dict[str, Any]:
        """
        Juno Mix evaluation:
        Scores task complexity (0.0 to 1.0) and selects optimal model for cost efficiency.
        """
        p_clean = prompt.strip()
        p_lower = p_clean.lower()
        words = p_clean.split()
        word_count = len(words)

        # 1. Vision check
        if any(re.search(r'\b' + k + r'\b', p_lower) for k in _VISION_KEYWORDS):
            t = self._tier_models.get("VISION", {"model_id": settings.NEMOTRON_VL_MODEL_ID, "label": "Vision"})
            return {
                "model_id": t["model_id"],
                "tier": "VISION",
                "complexity": 0.75,
                "savings_pct": 20,
                "reason": f"Multimodal / screen understanding task → {t['label']}",
                "model_label": t["label"],
            }

        # 2. Greeting / Trivial check (Fast Tier)
        clean_no_punct = p_lower.strip("!.,? ")
        if clean_no_punct in _GREETINGS or (word_count <= 4 and any(g in p_lower for g in _GREETINGS)):
            t = self._tier_models.get("FAST", {"model_id": settings.LIGHTNING_MODEL_ID, "label": "Fast"})
            return {
                "model_id": t["model_id"],
                "tier": "FAST",
                "complexity": 0.08,
                "savings_pct": 88,
                "reason": f"Low-complexity greeting → {t['label']} (<500ms, 88% cost savings)",
                "model_label": t["label"],
            }

        # 3. Code & Tool check (Code Specialist Tier)
        code_hits = sum(1 for k in _CODE_KEYWORDS if k in p_lower)
        if code_hits >= 2 or any(p_lower.startswith(k) for k in ["run ", "cat ", "git ", "ls ", "grep ", "read "]):
            t = self._tier_models.get("CODE", {"model_id": settings.LAGUNA_MODEL_ID, "label": "Code"})
            return {
                "model_id": t["model_id"],
                "tier": "CODE",
                "complexity": round(min(0.85, 0.35 + code_hits * 0.05), 2),
                "savings_pct": 65,
                "reason": f"Code & shell operation ({code_hits} signals) → {t['label']} (65% cost savings)",
                "model_label": t["label"],
            }

        # 4. Complexity Scoring
        complexity = 0.20  # Base standard conversational question
        if word_count > 120:
            complexity += 0.25
        elif word_count > 60:
            complexity += 0.15

        reasoning_hits = sum(1 for k in _DEEP_REASONING_KEYWORDS if k in p_lower)
        complexity += min(0.40, reasoning_hits * 0.15)

        if any(marker in p_lower for marker in ["first", "then", "step 1", "also check", "requirements:"]):
            complexity += 0.15

        if history and len(history) >= 4:
            complexity += 0.10

        complexity = round(min(0.98, max(0.05, complexity)), 2)

        # 5. Tier assignment based on complexity score
        if complexity >= 0.70:
            t = self._tier_models.get("DEEP_REASONING", {"model_id": settings.NEMOTRON_MODEL_ID, "label": "Reasoning"})
            return {
                "model_id": t["model_id"],
                "tier": "DEEP_REASONING",
                "complexity": complexity,
                "savings_pct": 0,
                "reason": f"High complexity ({complexity}) architecture & deep reasoning → {t['label']}",
                "model_label": t["label"],
            }
        elif complexity >= 0.30:
            t = self._tier_models.get("BALANCED", {"model_id": settings.MISTRAL_MODEL_ID, "label": "Balanced"})
            return {
                "model_id": t["model_id"],
                "tier": "BALANCED",
                "complexity": complexity,
                "savings_pct": 45,
                "reason": f"Balanced general reasoning ({complexity}) → {t['label']} (45% cost savings)",
                "model_label": t["label"],
            }
        else:
            t = self._tier_models.get("FAST", {"model_id": settings.LIGHTNING_MODEL_ID, "label": "Fast"})
            return {
                "model_id": t["model_id"],
                "tier": "FAST",
                "complexity": complexity,
                "savings_pct": 85,
                "reason": f"Standard query ({complexity}) → {t['label']} (<500ms, 85% cost savings)",
                "model_label": t["label"],
            }

    def resolve_model_id(self, task_type: str) -> str:
        t = task_type.lower().strip()
        if t == "chat":
            return settings.LLAMA_MODEL_ID
        elif t == "vision":
            return settings.MINIMAX_MODEL_ID
        elif t == "code":
            return settings.DEEPSEEK_MODEL_ID
        elif t == "planning":
            return settings.NEMOTRON_MODEL_ID
        decision = self.evaluate_adaptive_fusion(task_type)
        return decision["model_id"]

# Global router instance
router_instance = ModelRouter()
