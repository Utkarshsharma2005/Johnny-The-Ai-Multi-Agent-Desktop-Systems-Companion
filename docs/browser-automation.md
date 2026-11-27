# Johnny V1.6 - Production-Grade Browser Automation Architecture

## Overview
The **Browser Automation Subsystem** enables Johnny to interact with web pages, perform autonomous web research, scrape rendered content snippets, extract and click interactive web elements, and capture real high-resolution browser viewport screenshots while enforcing strict SSRF and network security sandboxing.

---

## Key Components

### 1. `BrowserAutomationController`
- **Location**: `backend/tools/browser_automation.py`
- **Native Chrome Engine**: Leverages `/usr/bin/google-chrome` in headless mode (`--headless=new`, `--window-size=1280,800`) to render JavaScript-heavy web applications, execute real DOM dumps, capture pixel-accurate screenshots saved to `.johnny/browser_screenshots/latest_view.png`, and extract base64 previews for instant desktop UI rendering.
- **URL Security Sandboxing**: Validates that all navigation targets strictly use `http://` or `https://` protocols. Requests targeting `file://`, `ftp://`, `javascript:`, or `data:` are blocked. Private IP ranges (`127.0.0.1`, `10.0.0.0/8`, `192.168.0.0/16`, AWS/GCP cloud metadata `169.254.169.254`) are strictly blocked against SSRF and DNS-rebinding attacks.
- **Resilient Fallback**: Gracefully falls back to `httpx` when running offline or in unit-test mock mode (`MODEL_PROVIDER=mock`).
- **Interactive Element Extraction**: Automatically parses `<a href="...">` and `<button>` elements, allowing subsequent `click_element` operations to follow real hyperlinks and navigate across domains.
- **Capabilities**:
  - `navigate(url: str)`: Executes real Chrome render, extracts title, body text, interactive links, and base64 rendered screenshot.
  - `click_element(selector: str)`: Evaluates matching links or selector and navigates to the target page.
  - `type_text(selector: str, text: str)`: Enters input data into form fields.
  - `take_screenshot(output_path: Optional[str])`: Returns real rendered PNG screenshot.
  - `get_status()`: Exposes connection status, active URL, page title, screenshot base64 data, and interactive elements.

### 2. Workspace Tools in `ToolRegistry`
- `browser_navigate` (`Level 0 - Safe Read`): Secure URL navigation and web page scraping.
- `browser_click` (`Level 1 - Low Risk Mod`): Interactive element clicking and link following.
- `browser_type` (`Level 1 - Low Risk Mod`): Form and search box text input.
- `browser_screenshot` (`Level 0 - Safe Read`): Visual web page screenshot capturing.

### 3. REST API Router
- **Router Prefix**: `/api/v1/browser`
- `POST /api/v1/browser/navigate`: Navigates browser to target URL with URL security scheme validation.
- `POST /api/v1/browser/action`: Triggers `click`, `type`, or `screenshot` actions.
- `GET /api/v1/browser/status`: Retrieves real-time state of the browser controller including base64 preview.

---

## Verification & Testing
- Unit and integration tests in `tests/test_browser_automation.py`.
- Run pytest suite:
  ```bash
  MODEL_PROVIDER=mock backend/venv/bin/pytest -v tests/test_browser_automation.py
  ```
