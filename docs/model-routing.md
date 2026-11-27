# Model Routing Specification

Johnny uses a centralized Model Router architecture (`backend/models/router.py`) to decouple business logic from specific model providers.

## Routing Engine Logic

1. **Request Intent Analysis**:
   - `CHAT`: Simple conversation or general question $\rightarrow$ **Meta Llama 3.3 70B**
   - `VISION`: Image input provided or visual inspection $\rightarrow$ **MiniMax M3**
   - `CODING`: Source code execution or debugging $\rightarrow$ **DeepSeek V4 Pro**
   - `PLANNING`: Complex multi-step task breakdown $\rightarrow$ **Nemotron**

2. **Provider Abstraction (`ModelProvider`)**:
   - `generate(prompt, **kwargs)`
   - `stream(prompt, **kwargs)`
   - `analyze(image_path, prompt, **kwargs)`
   - `supports_tools()`
   - `supports_vision()`

3. **Fallback & Mock Support**:
   Setting `MODEL_PROVIDER=mock` routes requests to `MockProvider` which generates deterministic synthetic responses for fast local testing.
