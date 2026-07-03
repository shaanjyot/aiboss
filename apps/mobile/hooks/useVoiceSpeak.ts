import { useCallback, useRef } from "react";
import { createAudioPlayer, setAudioModeAsync } from "expo-audio";
import { File, Paths } from "expo-file-system";
import { getActiveVoiceLanguage } from "@/lib/storage";
import { ApiError, streamSpeech } from "@/lib/api/client";

function waitForPlaybackEnd(
  player: ReturnType<typeof createAudioPlayer>,
): Promise<void> {
  return new Promise((resolve) => {
    const timeout = setTimeout(() => {
      subscription.remove();
      resolve();
    }, 120_000);

    const subscription = player.addListener("playbackStatusUpdate", (status) => {
      if (status.didJustFinish) {
        clearTimeout(timeout);
        subscription.remove();
        resolve();
      }
    });
  });
}

export function useVoiceSpeak() {
  const playerRef = useRef<ReturnType<typeof createAudioPlayer> | null>(null);
  const speakingRef = useRef(false);
  const abortRef = useRef(false);

  const stop = useCallback(() => {
    abortRef.current = true;
    playerRef.current?.pause();
    speakingRef.current = false;
  }, []);

  const speak = useCallback(async (text: string): Promise<void> => {
    const trimmed = text.trim();
    if (!trimmed || speakingRef.current) return;

    abortRef.current = false;
    speakingRef.current = true;
    try {
      await setAudioModeAsync({
        playsInSilentMode: true,
        allowsRecording: true,
      });

      const language = await getActiveVoiceLanguage();
      const response = await streamSpeech({ text: trimmed, language });
      if (abortRef.current) return;

      const bytes = new Uint8Array(await response.arrayBuffer());
      const file = new File(Paths.cache, `aiboss-speak-${Date.now()}.mp3`);
      file.write(bytes);

      playerRef.current?.remove();
      const player = createAudioPlayer(file.uri);
      playerRef.current = player;
      player.play();
      await waitForPlaybackEnd(player);
    } catch (error) {
      if (abortRef.current) return;
      const message =
        error instanceof ApiError
          ? error.message
          : error instanceof Error
            ? error.message
            : "Speech playback failed.";
      throw new Error(message);
    } finally {
      speakingRef.current = false;
    }
  }, []);

  const speakStreaming = useCallback(
    async (
      chunks: string[],
      options?: { onChunkStart?: (chunk: string, index: number) => void },
    ): Promise<void> => {
      abortRef.current = false;
      for (let index = 0; index < chunks.length; index += 1) {
        if (abortRef.current) break;
        const chunk = chunks[index]?.trim();
        if (!chunk) continue;
        options?.onChunkStart?.(chunk, index);
        await speak(chunk);
      }
    },
    [speak],
  );

  return { speak, speakStreaming, stop, isSpeaking: () => speakingRef.current };
}
