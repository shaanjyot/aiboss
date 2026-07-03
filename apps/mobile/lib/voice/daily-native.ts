import type React from "react";
import Constants from "expo-constants";
import { NativeModules } from "react-native";

/**
 * Daily + react-native-webrtc require a custom dev build (expo prebuild / run:ios).
 * Importing @daily-co/react-native-daily-js in Expo Go crashes on module load.
 */
export function isDailyNativeAvailable(): boolean {
  if (Constants.appOwnership === "expo") {
    return false;
  }

  return Boolean(NativeModules.WebRTCModule && NativeModules.DailyNativeUtils);
}

export function dailyUnavailableMessage(): string {
  return "Daily WebRTC needs a dev build (expo run:ios / run:android). Using voice REST mode.";
}

export async function createDailyCallObject(options: {
  audioSource: boolean;
  videoSource: boolean;
}) {
  if (!isDailyNativeAvailable()) {
    throw new Error(dailyUnavailableMessage());
  }

  const DailyModule = await import("@daily-co/react-native-daily-js");
  const Daily = DailyModule.default;

  if (!Daily?.createCallObject) {
    throw new Error("Daily SDK loaded but createCallObject is unavailable.");
  }

  return Daily.createCallObject(options);
}

/**
 * DailyMediaView renders remote audio/video tracks. Native-only, so we load it
 * lazily the same way as the SDK to avoid crashing Expo Go on import.
 */
export async function loadDailyMediaView() {
  if (!isDailyNativeAvailable()) {
    throw new Error(dailyUnavailableMessage());
  }
  const DailyModule = await import("@daily-co/react-native-daily-js");
  const MediaView = (DailyModule as { DailyMediaView?: unknown }).DailyMediaView;
  if (!MediaView) {
    throw new Error("DailyMediaView is unavailable in this build.");
  }
  return MediaView as React.ComponentType<{
    videoTrack: unknown;
    audioTrack: unknown;
    mirror?: boolean;
    objectFit?: "contain" | "cover";
    style?: unknown;
  }>;
}
