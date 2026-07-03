"""Pipecat processor that routes user speech through the Mastra-backed web chat API."""

from __future__ import annotations

import logging

from pipecat.frames.frames import (
    Frame,
    LLMContextFrame,
    LLMFullResponseEndFrame,
    LLMFullResponseStartFrame,
    LLMTextFrame,
    TranscriptionFrame,
    TTSUpdateSettingsFrame,
)
from pipecat.processors.frame_processor import FrameDirection, FrameProcessor

from agent.languages import from_sarvam_language, resolve_voice_language, to_sarvam_tts_language
from agent.mastra_client import MastraClientError, query_mastra_chat

logger = logging.getLogger(__name__)


class MastraBridgeProcessor(FrameProcessor):
    """Calls AI BOSS /chat (Mastra agents + tools) and streams the reply to TTS."""

    def __init__(
        self,
        *,
        api_base_url: str,
        business_id: str,
        language: str,
        access_token: str | None = None,
    ) -> None:
        super().__init__()
        self._api_base_url = api_base_url
        self._business_id = business_id
        self._language_preference = language
        self._active_language = resolve_voice_language(language)
        self._access_token = access_token
        self._conversation_id: str | None = None
        self._last_detected_language: str | None = None

    async def process_frame(self, frame: Frame, direction: FrameDirection):
        await super().process_frame(frame, direction)

        if isinstance(frame, TranscriptionFrame) and frame.language is not None:
            language_value = getattr(frame.language, "value", str(frame.language))
            self._last_detected_language = from_sarvam_language(language_value)

        if isinstance(frame, LLMContextFrame):
            messages = frame.context.get_messages()
            last_message = messages[-1] if messages else None
            if isinstance(last_message, dict):
                content = last_message.get("content")
                if isinstance(content, str) and content.strip():
                    await self._invoke(content.strip())
                    return

        await self.push_frame(frame, direction)

    async def _invoke(self, text: str) -> None:
        self._active_language = resolve_voice_language(
            self._language_preference,
            self._last_detected_language,
        )
        tts_language = to_sarvam_tts_language(self._active_language)
        logger.info(
            "Mastra bridge invoking chat business=%s language=%s",
            self._business_id,
            self._active_language,
        )

        await self.push_frame(TTSUpdateSettingsFrame({"language": tts_language}))

        await self.push_frame(LLMFullResponseStartFrame())
        try:
            data = await query_mastra_chat(
                api_base_url=self._api_base_url,
                business_id=self._business_id,
                message=text,
                language=self._language_preference,
                detected_language=self._last_detected_language,
                access_token=self._access_token,
                conversation_id=self._conversation_id,
            )

            conversation_id = data.get("conversationId")
            if isinstance(conversation_id, str):
                self._conversation_id = conversation_id

            active_language = data.get("activeLanguage")
            if isinstance(active_language, str):
                self._active_language = active_language

            voice_chunks = data.get("voiceChunks")
            if isinstance(voice_chunks, list) and voice_chunks:
                for chunk in voice_chunks:
                    if isinstance(chunk, str) and chunk.strip():
                        await self.push_frame(LLMTextFrame(chunk.strip()))
            else:
                message = data.get("message") or "Got it."
                await self.push_frame(LLMTextFrame(str(message)))
        except MastraClientError as error:
            logger.error("Mastra bridge failed: %s", error)
            await self.push_frame(
                LLMTextFrame("Sorry, I couldn't reach the business assistant right now."),
            )
        finally:
            await self.push_frame(LLMFullResponseEndFrame())
