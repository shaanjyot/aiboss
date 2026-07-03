// Runnable self-check for the Tavus echo helpers. No framework.
//   node apps/mobile/lib/voice/tavus-echo.check.mjs
import assert from "node:assert/strict";
import { buildTavusEcho, pickReplicaTracks } from "./tavus-echo.mjs";

// echo: needs both a conversation id and non-empty text; trims text.
assert.equal(buildTavusEcho("c1", "   "), null, "blank text -> null");
assert.equal(buildTavusEcho(null, "hi"), null, "no conversation id -> null");
assert.deepEqual(
  buildTavusEcho("c1", "  hello  "),
  {
    message_type: "conversation",
    event_type: "conversation.echo",
    conversation_id: "c1",
    properties: { text: "hello" },
  },
  "valid echo payload",
);

// track picker: ignore local participant, ignore not-yet-playable tracks.
const videoTrack = { id: "v" };
const audioTrack = { id: "a" };
const picked = pickReplicaTracks({
  me: { local: true, tracks: { video: { state: "playable", persistentTrack: { id: "x" } } } },
  replica: {
    local: false,
    tracks: {
      video: { state: "playable", persistentTrack: videoTrack },
      audio: { state: "loading", persistentTrack: audioTrack },
    },
  },
});
assert.equal(picked.video, videoTrack, "replica playable video selected");
assert.equal(picked.audio, null, "non-playable audio skipped");
assert.deepEqual(pickReplicaTracks(null), { video: null, audio: null }, "empty -> nulls");

console.log("tavus-echo self-check passed");
