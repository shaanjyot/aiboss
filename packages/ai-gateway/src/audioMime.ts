/** Sarvam STT accepts audio/mp4 and audio/x-m4a — not audio/m4a. */
export function normalizeSttMimeType(mimeType?: string): string {
  const lower = (mimeType ?? "audio/mp4").toLowerCase().trim();
  if (
    lower === "audio/m4a" ||
    lower === "audio/x-m4a" ||
    lower.includes("mp4") ||
    lower.includes("m4a")
  ) {
    return "audio/mp4";
  }
  if (lower.includes("mpeg") || lower.includes("mp3")) return "audio/mpeg";
  if (lower.includes("wav")) return "audio/wav";
  if (lower.includes("aac")) return "audio/aac";
  if (lower.includes("webm")) return "audio/webm";
  if (lower.includes("ogg")) return "audio/ogg";
  return lower || "audio/mp4";
}

export function sttFileNameForMime(mimeType: string): string {
  if (mimeType.includes("mpeg") || mimeType.includes("mp3")) return "recording.mp3";
  if (mimeType.includes("wav")) return "recording.wav";
  return "recording.m4a";
}
