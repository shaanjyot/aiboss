import { useCallback, useRef, useState } from "react";
import { Alert, Linking, Platform } from "react-native";
import {
  RecordingPresets,
  getRecordingPermissionsAsync,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
} from "expo-audio";

const LISTENING_OPTIONS = {
  ...RecordingPresets.HIGH_QUALITY,
  isMeteringEnabled: true,
};

const SPEECH_LEVEL_DB = -45;
const SILENCE_MS = 500;
const MIN_SPEECH_MS = 300;
const MAX_UTTERANCE_MS = 18_000;

export type VoicePermissionState = "undetermined" | "granted" | "denied";

export function useHandsFreeRecorder() {
  const recorder = useAudioRecorder(LISTENING_OPTIONS);
  const [permission, setPermission] = useState<VoicePermissionState>("undetermined");
  const listeningRef = useRef(false);

  const refreshPermission = useCallback(async () => {
    const result = await getRecordingPermissionsAsync();
    setPermission(result.granted ? "granted" : result.canAskAgain ? "undetermined" : "denied");
    return result.granted;
  }, []);

  const ensurePermission = useCallback(async (): Promise<boolean> => {
    const current = await getRecordingPermissionsAsync();
    if (current.granted) {
      setPermission("granted");
      return true;
    }

    if (!current.canAskAgain) {
      setPermission("denied");
      Alert.alert(
        "Microphone access needed",
        "Enable microphone permission in Settings for hands-free voice with AI BOSS.",
        [
          { text: "Cancel", style: "cancel" },
          {
            text: "Open Settings",
            onPress: () => {
              if (Platform.OS === "ios") {
                void Linking.openURL("app-settings:");
              } else {
                void Linking.openSettings();
              }
            },
          },
        ],
      );
      return false;
    }

    const requested = await requestRecordingPermissionsAsync();
    const granted = requested.granted;
    setPermission(granted ? "granted" : "denied");
    if (!granted) {
      Alert.alert(
        "Microphone permission denied",
        "AI BOSS needs microphone access for automatic speech recognition.",
      );
    }
    return granted;
  }, []);

  const stopListening = useCallback(async () => {
    listeningRef.current = false;
    const status = recorder.getStatus();
    if (status.isRecording) {
      await recorder.stop();
    }
  }, [recorder]);

  const captureUtterance = useCallback(async (): Promise<string | null> => {
    await setAudioModeAsync({
      allowsRecording: true,
      playsInSilentMode: true,
    });

    await recorder.prepareToRecordAsync(LISTENING_OPTIONS);
    recorder.record();
    listeningRef.current = true;

    const startedAt = Date.now();
    let speechDetected = false;
    let lastSpeechAt = startedAt;

    return new Promise((resolve) => {
      const poll = setInterval(async () => {
        if (!listeningRef.current) {
          clearInterval(poll);
          const status = recorder.getStatus();
          if (status.isRecording) {
            await recorder.stop();
          }
          resolve(null);
          return;
        }

        const status = recorder.getStatus();
        const metering = status.metering ?? -160;
        const now = Date.now();

        if (metering > SPEECH_LEVEL_DB) {
          speechDetected = true;
          lastSpeechAt = now;
        }

        const elapsed = now - startedAt;
        const silentAfterSpeech =
          speechDetected &&
          now - lastSpeechAt >= SILENCE_MS &&
          elapsed >= MIN_SPEECH_MS;
        const timedOut = elapsed >= MAX_UTTERANCE_MS;

        if (silentAfterSpeech || timedOut) {
          clearInterval(poll);
          if (status.isRecording) {
            await recorder.stop();
          }
          if (!speechDetected && !timedOut) {
            resolve(null);
            return;
          }
          resolve(recorder.uri ?? null);
        }
      }, 120);
    });
  }, [recorder]);

  return {
    permission,
    refreshPermission,
    ensurePermission,
    captureUtterance,
    stopListening,
    listeningRef,
  };
}
