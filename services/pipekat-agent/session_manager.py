from __future__ import annotations

import asyncio
import logging
import uuid
from dataclasses import dataclass, field
from datetime import datetime, timezone

from agent.bot import run_voice_bot
from config import Settings
from daily_client import DailyClientError, create_daily_session

logger = logging.getLogger(__name__)


@dataclass
class AgentSession:
    session_id: str
    room_url: str
    user_token: str
    business_id: str
    language: str
    created_at: datetime = field(default_factory=lambda: datetime.now(timezone.utc))
    task: asyncio.Task[None] | None = None


class SessionManager:
    def __init__(self, settings: Settings) -> None:
        self._settings = settings
        self._sessions: dict[str, AgentSession] = {}
        self._lock = asyncio.Lock()

    @property
    def active_count(self) -> int:
        return len(self._sessions)

    async def start_session(
        self,
        *,
        business_id: str,
        language: str,
        access_token: str | None = None,
    ) -> AgentSession:
        credentials = await create_daily_session(
            api_key=self._settings.daily_api_key,
            ttl_seconds=self._settings.session_ttl_seconds,
        )

        session_id = str(uuid.uuid4())
        session = AgentSession(
            session_id=session_id,
            room_url=credentials.room_url,
            user_token=credentials.user_token,
            business_id=business_id,
            language=language,
        )

        async with self._lock:
            self._sessions[session_id] = session

        session.task = asyncio.create_task(
            run_voice_bot(
                settings=self._settings,
                room_url=credentials.room_url,
                bot_token=credentials.bot_token,
                session_id=session_id,
                business_id=business_id,
                language=language,
                access_token=access_token,
            ),
            name=f"pipekat-bot-{session_id}",
        )

        def _cleanup(task: asyncio.Task[None]) -> None:
            if task.cancelled():
                logger.info("Session task cancelled session=%s", session_id)
            elif task.exception():
                logger.exception(
                    "Session task failed session=%s",
                    session_id,
                    exc_info=task.exception(),
                )
            asyncio.create_task(self._remove_session(session_id))

        session.task.add_done_callback(_cleanup)
        return session

    async def stop_session(self, session_id: str) -> bool:
        async with self._lock:
            session = self._sessions.get(session_id)
            if not session:
                return False

        if session.task and not session.task.done():
            session.task.cancel()
            try:
                await session.task
            except asyncio.CancelledError:
                pass

        await self._remove_session(session_id)
        return True

    async def _remove_session(self, session_id: str) -> None:
        async with self._lock:
            self._sessions.pop(session_id, None)

    async def shutdown(self) -> None:
        session_ids = list(self._sessions.keys())
        for session_id in session_ids:
            await self.stop_session(session_id)


def validate_runtime_config(settings: Settings) -> list[str]:
    missing: list[str] = []
    if not settings.daily_api_key:
        missing.append("DAILY_API_KEY")
    if not settings.sarvam_api_key:
        missing.append("SARVAM_API_KEY")
    if not settings.openrouter_api_key:
        missing.append("OPENROUTER_API_KEY")
    return missing
