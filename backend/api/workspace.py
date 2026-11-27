"""
api/workspace.py — Active Project Workspace selection & inspection endpoints.
"""

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from backend.core.workspace import workspace_manager

router = APIRouter(prefix="/api/v1/workspace", tags=["Workspace"])


class SelectWorkspaceRequest(BaseModel):
    path: str = Field(..., min_length=1, description="Absolute path to target local project directory")


@router.get("/current")
async def get_current_workspace():
    """Returns the currently selected project directory, git info, and recent projects."""
    return workspace_manager.get_info()


@router.post("/select")
async def select_workspace(req: SelectWorkspaceRequest):
    """Switches Johnny's active project root to the specified local folder."""
    try:
        return workspace_manager.set_workspace(req.path)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
