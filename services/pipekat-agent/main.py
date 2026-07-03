from __future__ import annotations

import logging
from contextlib import asynccontextmanager
from typing import Any

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field

from config import Settings, get_settings
from session_manager import SessionManager, validate_runtime_config

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s [%(name)s] %(message)s",
)
logger = logging.getLogger("pipekat-agent")

settings = get_settings()
session_manager = SessionManager(settings)


class AgentStartRequest(BaseModel):
    business_id: str = Field(alias="businessId")
    language: str = "hi"
    user_id: str | None = Field(default=None, alias="userId")
    access_token: str | None = Field(default=None, alias="accessToken")

    model_config = {"populate_by_name": True}


class AgentStartResponse(BaseModel):
    session_id: str = Field(alias="sessionId")
    room_url: str = Field(alias="roomUrl")
    token: str

    model_config = {"populate_by_name": True}


class AgentStopRequest(BaseModel):
    session_id: str = Field(alias="sessionId")

    model_config = {"populate_by_name": True}


class HealthResponse(BaseModel):
    status: str
    active_sessions: int = Field(alias="activeSessions")
    configured: dict[str, bool]

    model_config = {"populate_by_name": True}


class ErrorResponse(BaseModel):
    success: bool = False
    message: str
    details: str | None = None


@asynccontextmanager
async def lifespan(_: FastAPI):
    logger.info(
        "Pipekat agent service starting host=%s port=%s",
        settings.pipekat_host,
        settings.pipekat_port,
    )
    missing = validate_runtime_config(settings)
    if missing:
        logger.warning("Missing configuration: %s", ", ".join(missing))
    yield
    logger.info("Pipekat agent service shutting down")
    await session_manager.shutdown()


app = FastAPI(
    title="AI BOSS Pipekat Agent",
    version="1.0.0",
    lifespan=lifespan,
)


@app.get("/health", response_model=HealthResponse)
async def health() -> dict[str, Any]:
    missing = validate_runtime_config(settings)
    return {
        "status": "ok" if not missing else "degraded",
        "activeSessions": session_manager.active_count,
        "configured": {
            "daily": bool(settings.daily_api_key),
            "sarvam": bool(settings.sarvam_api_key),
            "openrouter": bool(settings.openrouter_api_key),
            "mastra": bool(settings.mastra_api_url),
        },
    }


@app.post("/agent/start", response_model=AgentStartResponse)
async def start_agent(request: AgentStartRequest) -> AgentStartResponse:
    missing = validate_runtime_config(settings)
    if missing:
        raise HTTPException(
            status_code=503,
            detail={
                "success": False,
                "message": "Pipekat agent service misconfigured",
                "details": f"Missing: {', '.join(missing)}",
            },
        )

    try:
        session = await session_manager.start_session(
            business_id=request.business_id,
            language=request.language,
            access_token=request.access_token,
        )
    except Exception as error:
        logger.exception("Failed to start agent session")
        raise HTTPException(
            status_code=502,
            detail={
                "success": False,
                "message": "Failed to start Pipekat agent session",
                "details": str(error),
            },
        ) from error

    return AgentStartResponse(
        sessionId=session.session_id,
        roomUrl=session.room_url,
        token=session.user_token,
    )


@app.post("/agent/stop")
async def stop_agent(request: AgentStopRequest) -> dict[str, Any]:
    stopped = await session_manager.stop_session(request.session_id)
    if not stopped:
        raise HTTPException(
            status_code=404,
            detail={
                "success": False,
                "message": "Session not found",
                "details": request.session_id,
            },
        )
    return {"success": True, "sessionId": request.session_id}


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(
        "main:app",
        host=settings.pipekat_host,
        port=settings.pipekat_port,
        reload=False,
        log_level=settings.log_level.lower(),
    )
