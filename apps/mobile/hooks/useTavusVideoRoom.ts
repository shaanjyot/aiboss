import { useCallback, useEffect, useRef, useState } from "react";
import {
  createDailyCallObject,
  dailyUnavailableMessage,
  isDailyNativeAvailable,
} from "@/lib/voice/daily-native";
import {
  buildTavusEcho,
  pickReplicaTracks,
  type DailyParticipantLike,
} from "@/lib/voice/tavus-echo";

type DailyCall = {
  join: (props: { url: string; token?: string | null }) => Promise<void>;
  leave: () => Promise<void>;
  setLocalAudio: (enabled: boolean) => Promise<void>;
  sendAppMessage: (message: unknown, to?: string) => void;
  participants: () => Record<string, DailyParticipantLike>;
  destroy: () => void;
  on: (event: string, handler: (...args: unknown[]) => void) => void;
  off: (event: string, handler: (...args: unknown[]) => void) => void;
};

export type VideoConnectionState =
  | "idle"
  | "connecting"
  | "connected"
  | "disconnected"
  | "error";

export function useTavusVideoRoom() {
  const callRef = useRef<DailyCall | null>(null);
  const conversationIdRef = useRef<string | null>(null);
  const [connectionState, setConnectionState] = useState<VideoConnectionState>("idle");
  const [error, setError] = useState<string | null>(null);
  const [videoTrack, setVideoTrack] = useState<unknown>(null);
  const [audioTrack, setAudioTrack] = useState<unknown>(null);
  const [micEnabled, setMicEnabled] = useState(false);

  const refreshTracks = useCallback(() => {
    const call = callRef.current;
    if (!call) return;
    const { video, audio } = pickReplicaTracks(call.participants());
    setVideoTrack(video);
    setAudioTrack(audio);
  }, []);

  const leaveRoom = useCallback(async () => {
    const call = callRef.current;
    callRef.current = null;
    setVideoTrack(null);
    setAudioTrack(null);
    if (!call) {
      setConnectionState("idle");
      return;
    }
    try {
      await call.setLocalAudio(false);
      await call.leave();
    } catch {
      // Best-effort teardown
    } finally {
      call.destroy();
      setConnectionState("disconnected");
    }
  }, []);

  const joinRoom = useCallback(
    async (params: { conversationUrl: string; conversationId: string }) => {
      await leaveRoom();
      setError(null);
      setConnectionState("connecting");
      conversationIdRef.current = params.conversationId;

      if (!isDailyNativeAvailable()) {
        const message = dailyUnavailableMessage();
        setError(message);
        setConnectionState("error");
        throw new Error(message);
      }

      try {
        const call = (await createDailyCallObject({
          audioSource: true,
          videoSource: false,
        })) as unknown as DailyCall;
        callRef.current = call;

        call.on("joined-meeting", () => setConnectionState("connected"));
        call.on("left-meeting", () => setConnectionState("disconnected"));
        call.on("participant-joined", refreshTracks);
        call.on("participant-updated", refreshTracks);
        call.on("participant-left", refreshTracks);
        call.on("track-started", refreshTracks);
        call.on("track-stopped", refreshTracks);
        call.on("error", (event) => {
          const payload = event as { errorMsg?: string; error?: { msg?: string } };
          setError(payload.errorMsg ?? payload.error?.msg ?? "Video connection failed");
          setConnectionState("error");
        });

        await call.join({ url: params.conversationUrl });
        // Start muted; user holds the mic to speak (push-to-talk drives our own STT).
        await call.setLocalAudio(false);
        setMicEnabled(false);
        refreshTracks();
      } catch (joinError) {
        const message =
          joinError instanceof Error ? joinError.message : "Could not join the video room.";
        setError(message);
        setConnectionState("error");
        throw new Error(message);
      }
    },
    [leaveRoom, refreshTracks],
  );

  /** Make the replica speak the given text (Tavus echo interaction over Daily). */
  const echo = useCallback((text: string) => {
    const call = callRef.current;
    const message = buildTavusEcho(conversationIdRef.current, text);
    if (!call || !message) return;
    call.sendAppMessage(message, "*");
  }, []);

  const setMic = useCallback(async (enabled: boolean) => {
    const call = callRef.current;
    if (!call) return;
    await call.setLocalAudio(enabled);
    setMicEnabled(enabled);
  }, []);

  useEffect(() => {
    return () => {
      void leaveRoom();
    };
  }, [leaveRoom]);

  return {
    connectionState,
    isConnected: connectionState === "connected",
    error,
    videoTrack,
    audioTrack,
    micEnabled,
    joinRoom,
    leaveRoom,
    echo,
    setMic,
  };
}
