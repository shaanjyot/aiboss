import { File } from "expo-file-system";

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
  return lower || "audio/mp4";
}

export function recordingMimeType(): string {
  return "audio/mp4";
}

export async function readRecordingBase64(uri: string): Promise<string> {
  const file = new File(uri);
  return file.base64();
}
