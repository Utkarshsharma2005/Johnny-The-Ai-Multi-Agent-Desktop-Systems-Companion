# Multimodel Orchestration & Evidence Merging Specification

Johnny V0.6 introduces multi-model deliberation strategies and a structured evidence merging engine.

---

## 🏛️ Orchestration Strategies

1. **`ensemble`**:
   - Dispatches a prompt concurrently (`asyncio.gather`) across a panel of model specialists (e.g., Llama 3.3 70B, DeepSeek R1, Nemotron 4 340B).
   - Collects all model outputs and normalizes key assertions.

2. **`cascade`**:
   - Queries a primary model first.
   - If the task requires deep verification or complex reasoning, escalates to a secondary model with context from the primary response.

3. **`multimodal_fusion`**:
   - Dispatches MiniMax M3 visual analysis on input screenshot/image paths concurrently with text reasoning models.
   - Fuses visual elements, detected text, and reasoning claims into a single evidence report.

---

## 🔍 Evidence Merging Engine

* **`EvidenceMerger`** ([backend/core/evidence_merger.py](file:///home/anshu-04/Projects/johnny/backend/core/evidence_merger.py)):
  * `ModelOpinion`: Captures individual model output, confidence score, and assertions.
  * `EvidenceItem`: Normalizes claims and flags agreement status (`CONSENSUS`, `PARTIAL_AGREEMENT`, `CONFLICT`).
  * `MergedEvidenceReport`: Computes overall consensus ratio ($0.0$ to $1.0$), highlights points of contradiction, and provides a unified recommendation.

---

## 📡 REST API Endpoints

### `POST /api/v1/orchestration/deliberate`
Body:
```json
{
  "query": "Review system architecture and identify memory bottlenecks",
  "strategy": "ensemble",
  "models": ["meta/llama-3.3-70b-instruct", "deepseek-ai/deepseek-r1"],
  "image_path": null
}
```

Response: Returns `MergedEvidenceReport` containing opinions, evidence items, consensus ratio, and synthesized recommendation.

### `GET /api/v1/orchestration/history`
Returns history of deliberation sessions in the current session.
