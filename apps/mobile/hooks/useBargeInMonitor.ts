import { useCallback, useRef } from "react";
import {
  RecordingPresets,
  getRecordingPermissionsAsync,
  useAudioRecorder,
  setAudioModeAsync,
} from "expo-audio";

const SPEECH_LEVEL_DB = -42;
const POLL_MS = 100;

export function useBargeInMonitor(onSpeechDetected: () => void) {
  const recorder = useAudioRecorder({
    ...RecordingPresets.HIGH_QUALITY,
    isMeteringEnabled: true,
  });
  const monitoringRef = useRef(false);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const stopMonitoring = useCallback(async () => {
    monitoringRef.current = false;
    if (pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
    const status = recorder.getStatus();
    if (status.isRecording) {
      await recorder.stop();
    }
  }, [recorder]);

  const startMonitoring = useCallback(async () => {
    const permission = await getRecordingPermissionsAsync();
    if (!permission.granted) return;

    await stopMonitoring();
    await setAudioModeAsync({
      allowsRecording: true,
      playsInSilentMode: true,
    });

    await recorder.prepareToRecordAsync({
      ...RecordingPresets.HIGH_QUALITY,
      isMeteringEnabled: true,
    });
    recorder.record();
    monitoringRef.current = true;

    pollRef.current = setInterval(() => {
      if (!monitoringRef.current) return;
      const status = recorder.getStatus();
      const metering = status.metering ?? -160;
      if (metering > SPEECH_LEVEL_DB) {
        onSpeechDetected();
      }
    }, POLL_MS);
  }, [onSpeechDetected, recorder, stopMonitoring]);

  return { startMonitoring, stopMonitoring };
}
