"""
api/review.py — CodeRabbit-style Code Review, Commit History & Auto-Fix API.
"""

from typing import Optional
from fastapi import APIRouter, HTTPException
from fastapi.concurrency import run_in_threadpool
from pydantic import BaseModel, Field

from backend.agents.code_reviewer import (
    get_commit_history,
    analyze_workspace_changes,
    apply_code_fix,
)
from backend.core.workspace import workspace_manager

router = APIRouter(prefix="/api/v1/review", tags=["CodeReview"])


class AnalyzeReviewRequest(BaseModel):
    commit_hash: Optional[str] = Field(None, description="Optional git commit hash to review")
    target_file: Optional[str] = Field(None, description="Optional relative file path to review")


class ApplyFixRequest(BaseModel):
    file_path: str = Field(..., description="Target file path inside active workspace")
    original_snippet: str = Field(..., description="Exact code snippet to replace")
    fixed_snippet: str = Field(..., description="Replacement code snippet")
    workspace: Optional[str] = Field(None, description="Expected workspace path snapshot")


@router.get("/commits")
async def list_commits(limit: int = 15):
    """Returns real git commit history and uncommitted changes for the active workspace."""
    return await run_in_threadpool(get_commit_history, limit=limit)


@router.post("/analyze")
async def analyze_review(req: Optional[AnalyzeReviewRequest] = None):
    """Runs real static + AI code review on the active workspace or specific commit."""
    commit_hash = req.commit_hash if req else None
    target_file = req.target_file if req else None
    return await analyze_workspace_changes(commit_hash=commit_hash, target_file=target_file)


@router.post("/fix")
async def fix_issue(req: ApplyFixRequest):
    """Applies a suggested fix directly to the file in the active workspace."""
    if req.workspace and str(workspace_manager.active_path) != req.workspace:
        raise HTTPException(
            status_code=409,
            detail="Active workspace changed since review ran. Please re-run the review before applying fixes.",
        )
    try:
        return await run_in_threadpool(
            apply_code_fix, req.file_path, req.original_snippet, req.fixed_snippet
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
