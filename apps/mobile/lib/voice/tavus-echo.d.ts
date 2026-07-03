export interface TavusEchoMessage {
  message_type: "conversation";
  event_type: "conversation.echo";
  conversation_id: string;
  properties: { text: string };
}

export function buildTavusEcho(
  conversationId: string | null,
  text: string,
): TavusEchoMessage | null;

export interface DailyTrackState {
  state?: string;
  persistentTrack?: unknown;
  track?: unknown;
}

export interface DailyParticipantLike {
  local: boolean;
  tracks?: { video?: DailyTrackState; audio?: DailyTrackState };
}

export function pickReplicaTracks(
  participants: Record<string, DailyParticipantLike> | null | undefined,
): { video: unknown; audio: unknown };
