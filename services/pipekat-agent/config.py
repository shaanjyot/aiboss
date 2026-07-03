from functools import lru_cache

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    pipekat_host: str = Field(default="0.0.0.0", alias="PIPEKAT_HOST")
    pipekat_port: int = Field(default=9000, alias="PIPEKAT_PORT")

    daily_api_key: str = Field(default="", alias="DAILY_API_KEY")
    daily_domain: str = Field(default="", alias="DAILY_DOMAIN")

    sarvam_api_key: str = Field(default="", alias="SARVAM_API_KEY")
    sarvam_stt_model: str = Field(default="saaras:v3", alias="SARVAM_STT_MODEL")
    sarvam_tts_model: str = Field(default="bulbul:v3", alias="SARVAM_TTS_MODEL")
    sarvam_tts_speaker: str = Field(default="priya", alias="SARVAM_TTS_SPEAKER")

    openrouter_api_key: str = Field(default="", alias="OPENROUTER_API_KEY")
    openrouter_base_url: str = Field(
        default="https://openrouter.ai/api/v1",
        alias="OPENROUTER_BASE_URL",
    )
    openrouter_model: str = Field(
        default="google/gemini-2.0-flash-exp:free",
        alias="OPENROUTER_MODEL",
    )

    mastra_api_url: str = Field(
        default="http://localhost:3000/api/v1",
        alias="MASTRA_API_URL",
    )

    supabase_url: str = Field(default="", alias="SUPABASE_URL")
    supabase_service_role_key: str = Field(
        default="",
        alias="SUPABASE_SERVICE_ROLE_KEY",
    )

    session_ttl_seconds: int = Field(default=3600, alias="SESSION_TTL_SECONDS")
    log_level: str = Field(default="INFO", alias="LOG_LEVEL")


@lru_cache
def get_settings() -> Settings:
    return Settings()
