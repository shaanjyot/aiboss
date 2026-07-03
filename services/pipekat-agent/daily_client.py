from __future__ import annotations

import time
from dataclasses import dataclass

import aiohttp

DAILY_API_BASE = "https://api.daily.co/v1"


@dataclass(frozen=True)
class DailyCredentials:
    room_name: str
    room_url: str
    user_token: str
    bot_token: str


class DailyClientError(Exception):
    pass


async def create_daily_session(
    *,
    api_key: str,
    ttl_seconds: int = 3600,
) -> DailyCredentials:
    if not api_key:
        raise DailyClientError("DAILY_API_KEY is not configured")

    expires = int(time.time()) + ttl_seconds
    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json",
    }

    async with aiohttp.ClientSession() as session:
        async with session.post(
            f"{DAILY_API_BASE}/rooms",
            headers=headers,
            json={
                "properties": {
                    "exp": expires,
                    "enable_chat": False,
                    "start_audio_off": False,
                    "start_video_off": True,
                    "enable_screenshare": False,
                },
            },
        ) as response:
            if response.status >= 400:
                detail = await response.text()
                raise DailyClientError(
                    f"Daily room creation failed ({response.status}): {detail}",
                )
            room = await response.json()

        room_name = room["name"]
        room_url = room["url"]

        user_token = await _create_meeting_token(
            session,
            headers=headers,
            room_name=room_name,
            expires=expires,
            is_owner=False,
        )
        bot_token = await _create_meeting_token(
            session,
            headers=headers,
            room_name=room_name,
            expires=expires,
            is_owner=True,
        )

    return DailyCredentials(
        room_name=room_name,
        room_url=room_url,
        user_token=user_token,
        bot_token=bot_token,
    )


async def _create_meeting_token(
    session: aiohttp.ClientSession,
    *,
    headers: dict[str, str],
    room_name: str,
    expires: int,
    is_owner: bool,
) -> str:
    async with session.post(
        f"{DAILY_API_BASE}/meeting-tokens",
        headers=headers,
        json={
            "properties": {
                "room_name": room_name,
                "exp": expires,
                "is_owner": is_owner,
                "start_audio_off": False,
                "start_video_off": True,
                "enable_screenshare": False,
            },
        },
    ) as response:
        if response.status >= 400:
            detail = await response.text()
            raise DailyClientError(
                f"Daily token creation failed ({response.status}): {detail}",
            )
        payload = await response.json()
        token = payload.get("token")
        if not token:
            raise DailyClientError("Daily token response missing token field")
        return token
