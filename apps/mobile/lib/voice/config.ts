export type VoiceMode = "rest" | "realtime";

export const VOICE_MODE: VoiceMode =
  process.env.EXPO_PUBLIC_VOICE_MODE === "realtime" ? "realtime" : "rest";

export const DAILY_DOMAIN = process.env.EXPO_PUBLIC_DAILY_DOMAIN?.trim() || undefined;

export const VIDEO_MODE_ENABLED = process.env.EXPO_PUBLIC_VIDEO_MODE === "on";
