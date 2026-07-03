"""Indian language codes for Sarvam STT/TTS and Mastra voice."""

from __future__ import annotations

SARVAM_LANGUAGE_MAP: dict[str, str] = {
    "en": "en-IN",
    "hi": "hi-IN",
    "as": "as-IN",
    "bn": "bn-IN",
    "ta": "ta-IN",
    "te": "te-IN",
    "mr": "mr-IN",
    "gu": "gu-IN",
    "kn": "kn-IN",
    "ml": "ml-IN",
    "pa": "pa-IN",
    "or": "od-IN",
}

SARVAM_TO_ISO: dict[str, str] = {
    "en-IN": "en",
    "hi-IN": "hi",
    "as-IN": "as",
    "bn-IN": "bn",
    "ta-IN": "ta",
    "te-IN": "te",
    "mr-IN": "mr",
    "gu-IN": "gu",
    "kn-IN": "kn",
    "ml-IN": "ml",
    "pa-IN": "pa",
    "od-IN": "or",
    "unknown": "hi",
}


def is_auto_language(language: str | None) -> bool:
    if not language:
        return False
    normalized = language.strip().lower()
    return normalized in {"auto", "unknown"}


def to_sarvam_stt_language(language: str) -> str:
    if is_auto_language(language):
        return "unknown"
    if "-" in language:
        return language
    return SARVAM_LANGUAGE_MAP.get(language, "unknown")


def to_sarvam_tts_language(language: str, fallback: str = "hi") -> str:
    if is_auto_language(language):
        return SARVAM_LANGUAGE_MAP.get(fallback, "hi-IN")
    if "-" in language:
        return language
    return SARVAM_LANGUAGE_MAP.get(language, SARVAM_LANGUAGE_MAP.get(fallback, "hi-IN"))


def from_sarvam_language(code: str | None) -> str:
    if not code:
        return "hi"
    normalized = code.strip()
    if normalized in SARVAM_TO_ISO:
        return SARVAM_TO_ISO[normalized]
    base = normalized.split("-", maxsplit=1)[0].lower()
    return SARVAM_TO_ISO.get(base, "hi")


def resolve_voice_language(preference: str, detected: str | None = None) -> str:
    if not is_auto_language(preference):
        if preference in SARVAM_LANGUAGE_MAP:
            return preference
        if "-" in preference:
            return from_sarvam_language(preference)
        return "hi"
    if detected:
        return from_sarvam_language(detected)
    return "hi"


# End-of-turn silence (seconds) before the bot treats the user as done speaking.
# Indian languages differ in natural mid-sentence pause length; agglutinative /
# slower-cadence languages get a longer window so speakers are not cut off.
# ponytail: hand-tuned heuristic, not measured per-speaker. Ceiling: a fixed map.
# Upgrade path: adapt stop_secs from observed inter-word gaps per session.
_DEFAULT_PAUSE_SECONDS = 1.0
_AUTO_PAUSE_SECONDS = 1.2  # generous until the language is detected
_PAUSE_SECONDS: dict[str, float] = {
    "en": 0.8,
    "hi": 1.0,
    "bn": 1.0,
    "mr": 1.0,
    "gu": 1.0,
    "pa": 1.0,
    "or": 1.0,
    "as": 1.0,
    "ta": 1.2,
    "te": 1.2,
    "kn": 1.2,
    "ml": 1.3,
}


def pause_seconds_for_language(language: str | None) -> float:
    if is_auto_language(language):
        return _AUTO_PAUSE_SECONDS
    iso = from_sarvam_language(language) if language and "-" in language else (language or "")
    return _PAUSE_SECONDS.get(iso, _DEFAULT_PAUSE_SECONDS)
