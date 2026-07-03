from __future__ import annotations

import logging

import httpx

logger = logging.getLogger(__name__)


class MastraClientError(Exception):
    pass


async def query_mastra_chat(
    *,
    api_base_url: str,
    business_id: str,
    message: str,
    language: str,
    access_token: str | None = None,
    conversation_id: str | None = None,
    detected_language: str | None = None,
) -> dict:
    url = f"{api_base_url.rstrip('/')}/chat"
    headers: dict[str, str] = {"Content-Type": "application/json"}
    if access_token:
        headers["Authorization"] = f"Bearer {access_token}"

    payload: dict[str, str] = {
        "businessId": business_id,
        "message": message,
        "language": language,
        "channel": "voice",
    }
    if conversation_id:
        payload["conversationId"] = conversation_id
    if detected_language:
        payload["detectedLanguage"] = detected_language

    try:
        async with httpx.AsyncClient(timeout=60.0) as client:
            response = await client.post(url, headers=headers, json=payload)
    except httpx.HTTPError as error:
        raise MastraClientError(f"Mastra API unreachable: {error}") from error

    if response.status_code >= 400:
        raise MastraClientError(
            f"Mastra API error ({response.status_code}): {response.text}",
        )

    data = response.json()
    if not isinstance(data, dict):
        raise MastraClientError("Mastra API returned an invalid response")
    return data
