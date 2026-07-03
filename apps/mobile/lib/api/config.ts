import Constants from "expo-constants";
import { Platform } from "react-native";

const DEFAULT_API_BASE = "http://localhost:3000/api/v1";

function normalizeBaseUrl(url: string): string {
  return url.replace(/\/$/, "");
}

function getMetroHost(): string | null {
  const hostUri =
    Constants.expoGoConfig?.debuggerHost ??
    Constants.expoConfig?.hostUri ??
    Constants.manifest2?.extra?.expoGo?.debuggerHost;

  if (!hostUri) {
    return null;
  }

  return hostUri.split(":")[0] ?? null;
}

/**
 * Resolve the backend API base URL for the current runtime.
 *
 * - Physical device + Expo Go: derive host from Metro (e.g. 192.168.x.x:3000)
 * - Android emulator: 10.0.2.2 maps to the dev machine
 * - iOS simulator: localhost works when the web server is running locally
 */
export function resolveApiBaseUrl(): string {
  const configured = process.env.EXPO_PUBLIC_API_URL?.trim();
  const metroHost = getMetroHost();

  if (
    configured &&
    !configured.includes("localhost") &&
    !configured.includes("127.0.0.1")
  ) {
    return normalizeBaseUrl(configured);
  }

  if (__DEV__ && metroHost && metroHost !== "localhost" && metroHost !== "127.0.0.1") {
    return normalizeBaseUrl(`http://${metroHost}:3000/api/v1`);
  }

  if (__DEV__ && Platform.OS === "android") {
    return normalizeBaseUrl("http://10.0.2.2:3000/api/v1");
  }

  return normalizeBaseUrl(configured ?? DEFAULT_API_BASE);
}

export function describeApiConnectivityHint(): string {
  const base = resolveApiBaseUrl();
  return [
    "Could not reach the AI BOSS API server.",
    `Tried: ${base}`,
    "Start the web API with `pnpm dev` (or `pnpm dev:web`).",
    "On a physical phone, set EXPO_PUBLIC_API_URL to your Mac's LAN IP, e.g. http://192.168.1.4:3000/api/v1",
  ].join("\n");
}
