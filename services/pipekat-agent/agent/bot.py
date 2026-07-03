"""Pipecat voice bot pipeline for AI BOSS."""

from __future__ import annotations

import logging

from config import Settings

logger = logging.getLogger(__name__)


def build_system_prompt(*, business_id: str, language: str) -> str:
    return (
        "You are AI BOSS, a voice-first business assistant for Indian SMEs. "
        f"Business ID: {business_id}. Respond in the user's language ({language}). "
        "Support Hindi, English, Tamil, Telugu, Bengali, Marathi, Gujarati, Kannada, "
        "Malayalam, Punjabi, Odia, and Assamese. "
        "Keep replies concise and conversational for spoken audio."
    )


async def run_voice_bot(
    *,
    settings: Settings,
    room_url: str,
    bot_token: str,
    session_id: str,
    business_id: str,
    language: str,
    access_token: str | None = None,
) -> None:
    from pipecat.audio.vad.silero import SileroVADAnalyzer
    from pipecat.audio.vad.vad_analyzer import VADParams
    from pipecat.pipeline.pipeline import Pipeline
    from pipecat.pipeline.runner import PipelineRunner
    from pipecat.pipeline.task import PipelineTask
    from pipecat.processors.aggregators.llm_context import LLMContext
    from pipecat.processors.aggregators.llm_response_universal import (
        LLMContextAggregatorPair,
        LLMUserAggregatorParams,
    )
    from pipecat.services.sarvam.stt import SarvamSTTService
    from pipecat.services.sarvam.tts import SarvamTTSService
    from pipecat.transports.daily.transport import DailyParams, DailyTransport

    from agent.languages import (
        pause_seconds_for_language,
        resolve_voice_language,
        to_sarvam_stt_language,
        to_sarvam_tts_language,
    )
    from agent.mastra_bridge import MastraBridgeProcessor

    initial_language = resolve_voice_language(language)
    stop_secs = pause_seconds_for_language(language)
    language_code = to_sarvam_tts_language(initial_language)
    system_prompt = build_system_prompt(business_id=business_id, language=initial_language)

    transport = DailyTransport(
        room_url,
        bot_token,
        "AI BOSS",
        DailyParams(
            audio_in_enabled=True,
            audio_out_enabled=True,
            transcription_enabled=False,
        ),
    )

    stt_settings = SarvamSTTService.Settings(
        model=settings.sarvam_stt_model,
        language=to_sarvam_stt_language(language),
        mode="transcribe",
    )
    stt = SarvamSTTService(
        api_key=settings.sarvam_api_key,
        settings=stt_settings,
    )

    tts = SarvamTTSService(
        api_key=settings.sarvam_api_key,
        voice_id=settings.sarvam_tts_speaker.lower(),
        settings=SarvamTTSService.Settings(
            model=settings.sarvam_tts_model,
            language=language_code,
        ),
    )

    mastra_llm = MastraBridgeProcessor(
        api_base_url=settings.mastra_api_url,
        business_id=business_id,
        language=language,
        access_token=access_token,
    )

    context = LLMContext(
        messages=[{"role": "system", "content": system_prompt}],
    )
    user_aggregator, assistant_aggregator = LLMContextAggregatorPair(
        context,
        user_params=LLMUserAggregatorParams(
            vad_analyzer=SileroVADAnalyzer(
                params=VADParams(stop_secs=stop_secs, start_secs=0.2),
            ),
        ),
    )

    pipeline = Pipeline(
        [
            transport.input(),
            stt,
            user_aggregator,
            mastra_llm,
            tts,
            transport.output(),
            assistant_aggregator,
        ],
    )

    task = PipelineTask(pipeline)
    runner = PipelineRunner(handle_sigint=False, handle_sigterm=False)

    logger.info(
        "Starting Pipecat+Mastra bot session=%s business=%s language=%s stop_secs=%.1f",
        session_id,
        business_id,
        language_code,
        stop_secs,
    )

    try:
        await runner.run(task)
    finally:
        logger.info("Pipecat bot session ended session=%s", session_id)
