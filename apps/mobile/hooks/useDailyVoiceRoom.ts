import { useCallback, useEffect, useRef, useState } from "react";
import {
  createDailyCallObject,
  dailyUnavailableMessage,
  isDailyNativeAvailable,
} from "@/lib/voice/daily-native";
import { supabase } from "@/lib/supabase";

type DailyCall = {
  join: (props: { url: string; token?: string | null }) => Promise<void>;
  leave: () => Promise<void>;
  setLocalAudio: (enabled: boolean) => Promise<void>;
  destroy: () => void;
  on: (event: string, handler: (...args: unknown[]) => void) => void;
  off: (event: string, handler: (...args: unknown[]) => void) => void;
};

export type DailyConnectionState =
  | "idle"
  | "connecting"
  | "connected"
  | "disconnected"
  | "error";

export function useDailyVoiceRoom() {
  const callRef = useRef<DailyCall | null>(null);
  const [connectionState, setConnectionState] =
    useState<DailyConnectionState>("idle");
  const [error, setError] = useState<string | null>(null);

  const leaveRoom = useCallback(async () => {
    const call = callRef.current;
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
      callRef.current = null;
      setConnectionState("disconnected");
    }
  }, []);

  const joinRoom = useCallback(
    async (params: { roomUrl: string; token: string | null; sessionId: string }) => {
      await leaveRoom();
      setError(null);
      setConnectionState("connecting");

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

        call.on("joined-meeting", () => {
          setConnectionState("connected");
        });
        call.on("left-meeting", () => {
          setConnectionState("disconnected");
        });
        call.on("error", (event) => {
          const payload = event as { errorMsg?: string; error?: { msg?: string } };
          setError(payload.errorMsg ?? payload.error?.msg ?? "Daily connection failed");
          setConnectionState("error");
        });

        await call.join({
          url: params.roomUrl,
          token: params.token ?? undefined,
        });
        await call.setLocalAudio(true);

        return params.sessionId;
      } catch (joinError) {
        const message =
          joinError instanceof Error
            ? joinError.message
            : "Daily native module unavailable — use a dev build with @daily-co/react-native-daily-js";
        setError(message);
        setConnectionState("error");
        throw new Error(message);
      }
    },
    [leaveRoom],
  );

  useEffect(() => {
    return () => {
      void leaveRoom();
    };
  }, [leaveRoom]);

  return {
    connectionState,
    error,
    joinRoom,
    leaveRoom,
    isConnected: connectionState === "connected",
  };
}

export async function getAccessToken(): Promise<string | null> {
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? null;
}
