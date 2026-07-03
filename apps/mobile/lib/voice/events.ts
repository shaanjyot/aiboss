export type VoiceAgentEvent =
  | { type: "session_started"; sessionId: string }
  | { type: "speech_detected" }
  | { type: "transcription_started" }
  | { type: "transcription_completed"; text: string }
  | { type: "agent_processing" }
  | { type: "inventory_creating" }
  | { type: "inventory_created"; itemId?: string }
  | { type: "report_updated" }
  | { type: "tts_started" }
  | { type: "tts_completed" }
  | { type: "error"; message: string };

export type TimelineEntry =
  | { id: string; kind: "user_transcript"; text: string }
  | { id: string; kind: "agent_thinking" }
  | { id: string; kind: "agent_status"; text: string }
  | { id: string; kind: "db_action"; action: string; entity: string }
  | { id: string; kind: "agent_reply"; text: string }
  | { id: string; kind: "error"; text: string };

export function voiceEventToTimeline(
  event: VoiceAgentEvent,
  id: string,
): TimelineEntry | null {
  switch (event.type) {
    case "transcription_completed":
      return { id, kind: "user_transcript", text: event.text };
    case "agent_processing":
      return { id, kind: "agent_thinking" };
    case "inventory_creating":
      return {
        id,
        kind: "agent_status",
        text: "Creating purchase entry…",
      };
    case "inventory_created":
      return {
        id,
        kind: "db_action",
        action: "created",
        entity: "inventory",
      };
    case "report_updated":
      return {
        id,
        kind: "db_action",
        action: "updated",
        entity: "report",
      };
    case "tts_started":
      return { id, kind: "agent_status", text: "Speaking…" };
    case "error":
      return { id, kind: "error", text: event.message };
    default:
      return null;
  }
}
