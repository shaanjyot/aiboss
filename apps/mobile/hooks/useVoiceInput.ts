import { useCallback, useState } from "react";
import { Alert, Linking, Platform } from "react-native";
import {
  RecordingPresets,
  getRecordingPermissionsAsync,
  requestRecordingPermissionsAsync,
  useAudioRecorder,
} from "expo-audio";

export type VoicePermissionState = "undetermined" | "granted" | "denied";

export function useVoiceInput() {
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const [permission, setPermission] = useState<VoicePermissionState>("undetermined");
  const [isRecording, setIsRecording] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);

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
        "Enable microphone permission in Settings to record transactions by voice.",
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
        "AI BOSS needs microphone access to transcribe your voice entries.",
      );
    }

    return granted;
  }, []);

  const startRecording = useCallback(async () => {
    const allowed = await ensurePermission();
    if (!allowed) return false;

    try {
      await recorder.prepareToRecordAsync();
      recorder.record();
      setIsRecording(true);
      return true;
    } catch {
      setIsRecording(false);
      return false;
    }
  }, [ensurePermission, recorder]);

  const stopRecording = useCallback(async (): Promise<string | null> => {
    if (!isRecording) return null;

    setIsProcessing(true);
    try {
      await recorder.stop();
      const uri = recorder.uri;
      return uri ?? null;
    } finally {
      setIsRecording(false);
      setIsProcessing(false);
    }
  }, [recorder, isRecording]);

  const toggleRecording = useCallback(
    async (onComplete: (uri: string) => Promise<void>) => {
      if (isProcessing) return;

      if (isRecording) {
        const uri = await stopRecording();
        if (uri) {
          await onComplete(uri);
        }
        return;
      }

      await startRecording();
    },
    [isProcessing, isRecording, startRecording, stopRecording],
  );

  return {
    permission,
    refreshPermission,
    ensurePermission,
    isRecording,
    isProcessing,
    durationMillis: 0,
    toggleRecording,
    startRecording,
    stopRecording,
  };
}
