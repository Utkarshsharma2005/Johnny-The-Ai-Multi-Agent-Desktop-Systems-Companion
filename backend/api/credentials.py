"""
api/credentials.py — Encrypted Credential Onboarding & Dynamic Model Discovery.

Endpoints:
  GET    /api/v1/credentials/status     -> Check if API keys are configured (never returns raw key)
  POST   /api/v1/credentials/configure  -> Validate API key, discover models, encrypt & store locally
  POST   /api/v1/credentials/skip       -> Explicitly run in offline mock/demo mode
  DELETE /api/v1/credentials/reset      -> Clear encrypted credential vault
"""

import logging
import os
from typing import Optional, List
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field
import httpx

from backend.core.config import settings
from backend.core.secrets_loader import (
    nim_api_key_configured,
    store_encrypted_keys,
    clear_vault,
    mask_status,
)
from backend.core.first_run import _has_decline_marker, _touch_marker, _marker_path
from backend.models.router import router_instance

log = logging.getLogger(__name__)
router = APIRouter(prefix="/api/v1/credentials", tags=["Credentials"])


class ConfigureCredentialsRequest(BaseModel):
    api_key: str = Field(..., min_length=5, description="Provider API Key")
    base_url: str = Field("https://integrate.api.nvidia.com/v1", description="OpenAI-compatible base URL")
    provider_name: str = Field("NVIDIA NIM", description="Human-readable provider name")


@router.get("/status")
async def get_credentials_status():
    """
    Returns whether a real API key is configured, masked key status,
    provider info, and whether first-run onboarding modal should be shown.
    """
    configured = nim_api_key_configured()
    declined = _has_decline_marker()
    is_mock = settings.MODEL_PROVIDER.lower() == "mock"
    needs_setup = (not configured) and (not declined) and (not is_mock)

    return {
        "configured": configured,
        "needs_setup": needs_setup,
        "provider_mode": settings.MODEL_PROVIDER,
        "provider_name": router_instance.provider_name,
        "base_url": settings.NIM_BASE_URL,
        "masked_keys": mask_status(),
        "models_count": len(router_instance.get_available_models()),
        "encryption": "PBKDF2-HMAC-SHA256 + SHA256-CTR + HMAC-SHA256 (0600)",
    }


@router.post("/configure")
async def configure_credentials(req: ConfigureCredentialsRequest):
    """
    1. Validates the API key & base URL by querying `/models` (with timeout).
    2. Encrypts and stores the API key & base URL locally in `vault.enc` (mode 0600).
    3. Dynamically updates Settings, ModelRouter, and available model list.
    """
    clean_key = req.api_key.strip()
    if clean_key.startswith("Bearer "):
        clean_key = clean_key[7:].strip()
    clean_url = req.base_url.strip().rstrip("/")

    if not clean_url.startswith(("http://", "https://")):
        raise HTTPException(status_code=400, detail="Base URL must start with http:// or https://")

    discovered_ids: List[str] = []
    validation_warning: Optional[str] = None

    # Validate key against provider /models endpoint
    try:
        async with httpx.AsyncClient(timeout=httpx.Timeout(12.0, connect=6.0)) as client:
            resp = await client.get(
                f"{clean_url}/models",
                headers={"Authorization": f"Bearer {clean_key}"},
            )
            if resp.status_code in (401, 403):
                raise HTTPException(
                    status_code=401,
                    detail="API key rejected by provider (401 Unauthorized). Please verify your key.",
                )
            if resp.status_code == 200:
                body = resp.json()
                raw_data = body.get("data", []) if isinstance(body, dict) else []
                discovered_ids = [
                    item["id"] for item in raw_data
                    if isinstance(item, dict) and isinstance(item.get("id"), str)
                ]
            else:
                validation_warning = f"Provider returned status {resp.status_code} on /models; key saved with default catalog."
    except HTTPException:
        raise
    except httpx.TimeoutException:
        raise HTTPException(
            status_code=504,
            detail="Connection to provider timed out while verifying key. Check your internet or base URL.",
        )
    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Could not reach provider endpoint ({clean_url}): {str(exc)}",
        )

    # Encrypt and store atomically in vault.enc
    store_encrypted_keys({
        "NIM_API_KEY": clean_key,
        "NIM_BASE_URL": clean_url,
        "PROVIDER_NAME": req.provider_name.strip() or "Custom Provider",
        "MODEL_PROVIDER": "nim",
    })

    # Clear decline marker if present
    marker = _marker_path()
    if marker.exists():
        try:
            marker.unlink()
        except OSError:
            pass

    # Live-update settings & router without restart
    settings.NIM_API_KEY = clean_key
    settings.NIM_BASE_URL = clean_url
    settings.MODEL_PROVIDER = "nim"
    os.environ["NIM_API_KEY"] = clean_key
    os.environ["NIM_BASE_URL"] = clean_url
    os.environ["MODEL_PROVIDER"] = "nim"
    os.environ["PROVIDER_NAME"] = req.provider_name.strip() or "Custom Provider"

    router_instance.refresh()
    if discovered_ids:
        catalog = router_instance.sync_discovered_models(discovered_ids, req.provider_name.strip())
    else:
        catalog = router_instance.get_available_models()

    log.info("Encrypted API credentials stored and %d models synced for %s", len(catalog), req.provider_name)

    return {
        "status": "configured",
        "provider_name": req.provider_name.strip(),
        "base_url": clean_url,
        "discovered_count": len(discovered_ids),
        "models": catalog,
        "warning": validation_warning,
        "encryption": "PBKDF2-HMAC-SHA256 + SHA256-CTR + HMAC-SHA256 (0600)",
    }


@router.post("/skip")
async def skip_credentials_setup():
    """Marks onboarding as deferred so user can explore in Offline Mock Mode."""
    _touch_marker()
    return {"status": "skipped", "provider_mode": settings.MODEL_PROVIDER}


@router.delete("/reset")
async def reset_credentials():
    """Clears encrypted credential vault so a new key can be entered."""
    clear_vault()
    settings.NIM_API_KEY = "nvapi-placeholder"
    marker = _marker_path()
    if marker.exists():
        try:
            marker.unlink()
        except OSError:
            pass
    router_instance._discovered_catalog = None
    router_instance._init_default_tiers()
    router_instance.refresh()
    return {"status": "reset", "needs_setup": True}
