// Pure, dependency-free helpers for the Tavus echo video flow.
// Kept in plain JS so the Node self-check (tavus-echo.check.mjs) runs the SAME
// code the app ships, without a TS runner.

/**
 * Builds the Daily app-message payload that makes a Tavus replica speak `text`
 * (the "echo" interaction). Returns null when there is nothing to say.
 */
export function buildTavusEcho(conversationId, text) {
  const trimmed = typeof text === "string" ? text.trim() : "";
  if (!conversationId || !trimmed) return null;
  return {
    message_type: "conversation",
    event_type: "conversation.echo",
    conversation_id: conversationId,
    properties: { text: trimmed },
  };
}

function playableTrack(track) {
  if (!track) return null;
  if (track.state && track.state !== "playable") return null;
  return track.persistentTrack ?? track.track ?? null;
}

/**
 * Picks the first remote (non-local) participant's playable tracks — the Tavus
 * replica. Local participant and not-yet-playable tracks are ignored.
 */
export function pickReplicaTracks(participants) {
  const list = Object.values(participants ?? {});
  const replica = list.find((participant) => participant && !participant.local);
  return {
    video: playableTrack(replica?.tracks?.video),
    audio: playableTrack(replica?.tracks?.audio),
  };
}
