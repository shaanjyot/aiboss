const DAILY_API_BASE = "https://api.daily.co/v1";

export interface DailyRoom {
  name: string;
  url: string;
}

export async function createDailyRoom(): Promise<DailyRoom | null> {
  const dailyApiKey = process.env.DAILY_API_KEY;
  if (!dailyApiKey) {
    return null;
  }

  const response = await fetch(`${DAILY_API_BASE}/rooms`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${dailyApiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      properties: {
        exp: Math.floor(Date.now() / 1000) + 3600,
        enable_chat: false,
        start_audio_off: false,
        start_video_off: true,
        enable_screenshare: false,
      },
    }),
  });

  if (!response.ok) {
    throw new Error(`Daily API error: ${response.status}`);
  }

  return response.json() as Promise<DailyRoom>;
}

export async function createDailyMeetingToken(roomName: string): Promise<string | null> {
  const dailyApiKey = process.env.DAILY_API_KEY;
  if (!dailyApiKey) {
    return null;
  }

  const response = await fetch(`${DAILY_API_BASE}/meeting-tokens`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${dailyApiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      properties: {
        room_name: roomName,
        exp: Math.floor(Date.now() / 1000) + 3600,
        is_owner: false,
        start_audio_off: false,
        start_video_off: true,
        enable_screenshare: false,
      },
    }),
  });

  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`Daily meeting token error: ${response.status} ${detail}`);
  }

  const data = await response.json() as { token?: string };
  return data.token ?? null;
}
