import AsyncStorage from "@react-native-async-storage/async-storage";
import type { SupportedLanguage, VoiceLanguagePreference } from "@aiboss/shared";
import { resolveVoiceLanguage } from "@aiboss/shared";

const KEYS = {
  language: "aiboss_language",
  businessType: "aiboss_business_type",
  business: "aiboss_business",
  onboarded: "aiboss_onboarded",
  businessId: "aiboss_business_id",
  dashboard: "aiboss_dashboard",
  insight: "aiboss_insight",
  conversationId: "aiboss_conversation_id",
} as const;

export interface StoredBusiness {
  id: string;
  name: string;
  gst?: string;
  phone: string;
}

export interface DashboardMetric {
  label: string;
  value: string;
}

export interface DashboardInsight {
  title: string;
  body: string;
}

export interface DashboardSnapshot {
  metrics: DashboardMetric[];
  insight: DashboardInsight;
  updatedAt: string;
}

/** Dashboard cache TTL — avoid LLM fetch on every tab focus. */
export const DASHBOARD_TTL_MS = 5 * 60 * 1000;

export function isDashboardSnapshotStale(
  snapshot: DashboardSnapshot | null,
  ttlMs: number = DASHBOARD_TTL_MS,
): boolean {
  if (!snapshot?.updatedAt) return true;
  const age = Date.now() - new Date(snapshot.updatedAt).getTime();
  return age > ttlMs;
}

const DEFAULT_METRICS: DashboardMetric[] = [
  { label: "Cash", value: "—" },
  { label: "Receivables", value: "—" },
  { label: "Payables", value: "—" },
  { label: "Stock", value: "—" },
];

const DEFAULT_INSIGHT: DashboardInsight = {
  title: "Ready when you are",
  body: "Record a purchase, sale, or expense by voice or text. Your dashboard will update as transactions come in.",
};

function createBusinessId(): string {
  if (typeof globalThis.crypto?.randomUUID === "function") {
    return globalThis.crypto.randomUUID();
  }

  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (char) => {
    const rand = (Math.random() * 16) | 0;
    const value = char === "x" ? rand : (rand & 0x3) | 0x8;
    return value.toString(16);
  });
}

export async function getLanguagePreference(): Promise<VoiceLanguagePreference> {
  const stored = await AsyncStorage.getItem(KEYS.language);
  return (stored as VoiceLanguagePreference | null) ?? "auto";
}

/** @deprecated Use getLanguagePreference — kept for existing call sites. */
export async function getLanguage(): Promise<VoiceLanguagePreference> {
  return getLanguagePreference();
}

export async function setLanguagePreference(
  language: VoiceLanguagePreference,
): Promise<void> {
  await AsyncStorage.setItem(KEYS.language, language);
}

let sessionActiveLanguage: SupportedLanguage | null = null;

export function setSessionActiveLanguage(language: SupportedLanguage): void {
  sessionActiveLanguage = language;
}

export async function getActiveVoiceLanguage(): Promise<SupportedLanguage> {
  const preference = await getLanguagePreference();
  return resolveVoiceLanguage(preference, sessionActiveLanguage);
}

export async function getBusinessProfile(): Promise<StoredBusiness | null> {
  const raw = await AsyncStorage.getItem(KEYS.business);
  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw) as Partial<StoredBusiness>;
    if (!parsed.name || !parsed.phone) return null;

    let id = parsed.id ?? (await AsyncStorage.getItem(KEYS.businessId));
    if (!id) {
      id = createBusinessId();
      await AsyncStorage.setItem(KEYS.businessId, id);
    }

    const profile: StoredBusiness = {
      id,
      name: parsed.name,
      gst: parsed.gst,
      phone: parsed.phone,
    };

    if (!parsed.id) {
      await AsyncStorage.setItem(KEYS.business, JSON.stringify(profile));
    }

    return profile;
  } catch {
    return null;
  }
}

export async function saveBusinessProfile(input: {
  id?: string;
  name: string;
  gst?: string;
  phone: string;
}): Promise<StoredBusiness> {
  const existingId = input.id ?? (await AsyncStorage.getItem(KEYS.businessId));
  const profile: StoredBusiness = {
    id: existingId ?? createBusinessId(),
    name: input.name,
    gst: input.gst,
    phone: input.phone,
  };

  await AsyncStorage.multiSet([
    [KEYS.businessId, profile.id],
    [KEYS.business, JSON.stringify(profile)],
  ]);

  return profile;
}

export async function getConversationId(): Promise<string | undefined> {
  return (await AsyncStorage.getItem(KEYS.conversationId)) ?? undefined;
}

export async function setConversationId(id: string): Promise<void> {
  await AsyncStorage.setItem(KEYS.conversationId, id);
}

export async function clearConversationId(): Promise<void> {
  await AsyncStorage.removeItem(KEYS.conversationId);
}

export async function getDashboardSnapshot(): Promise<DashboardSnapshot> {
  const raw = await AsyncStorage.getItem(KEYS.dashboard);
  if (!raw) {
    const insightRaw = await AsyncStorage.getItem(KEYS.insight);
    const insight = insightRaw
      ? (JSON.parse(insightRaw) as DashboardInsight)
      : DEFAULT_INSIGHT;

    return {
      metrics: DEFAULT_METRICS,
      insight,
      updatedAt: new Date().toISOString(),
    };
  }

  return JSON.parse(raw) as DashboardSnapshot;
}

export async function saveDashboardSnapshot(snapshot: DashboardSnapshot): Promise<void> {
  await AsyncStorage.multiSet([
    [KEYS.dashboard, JSON.stringify(snapshot)],
    [KEYS.insight, JSON.stringify(snapshot.insight)],
  ]);
}

export async function applyMetricsToSnapshot(
  metrics: Array<{ label: string; value: string }>,
): Promise<DashboardSnapshot> {
  const snapshot = await getDashboardSnapshot();
  snapshot.metrics = metrics;
  snapshot.updatedAt = new Date().toISOString();
  await saveDashboardSnapshot(snapshot);
  return snapshot;
}

export async function updateInsightFromMessage(message: string): Promise<void> {
  const snapshot = await getDashboardSnapshot();
  const lines = message.split("\n").filter(Boolean);
  snapshot.insight = {
    title: lines[0]?.slice(0, 80) ?? "Latest from AI BOSS",
    body: lines.slice(1).join(" ") || message,
  };
  snapshot.updatedAt = new Date().toISOString();
  await saveDashboardSnapshot(snapshot);
}

export function formatInr(amount: number): string {
  if (amount >= 100000) {
    return `₹${(amount / 100000).toFixed(1)}L`;
  }
  if (amount >= 1000) {
    return `₹${(amount / 1000).toFixed(1)}K`;
  }
  return `₹${amount.toFixed(0)}`;
}
