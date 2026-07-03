export const APP_NAME = "AI BOSS";
export const APP_TAGLINE = "Help us to help you.";
export const APP_VOICE_GREETING = "Welcome to AI BOSS. Help us to help you.";

export {
  LANGUAGE_AUTO,
  SUPPORTED_LANGUAGES,
  SARVAM_LANGUAGE_MAP,
  fromSarvamLanguageCode,
  getLanguageLabel,
  getLanguageNativeLabel,
  isAutoLanguage,
  isSupportedLanguage,
  resolveVoiceLanguage,
  toIsoLanguage,
  toSarvamSttLanguageCode,
  toSarvamTtsLanguageCode,
  type LanguageAuto,
  type SupportedLanguage,
  type VoiceLanguagePreference,
} from "./languages";

export const BUSINESS_TYPES = [
  { value: "retail", label: "Retail" },
  { value: "dealer", label: "Dealer" },
  { value: "distributor", label: "Distributor" },
  { value: "manufacturer", label: "Manufacturer" },
  { value: "construction_materials", label: "Construction Materials" },
  { value: "fmcg", label: "FMCG" },
  { value: "hardware", label: "Hardware" },
  { value: "service", label: "Service" },
  { value: "contractor", label: "Contractor" },
  { value: "other", label: "Other" },
] as const;

export const PRODUCT_UNITS = [
  "kg", "mt", "ton", "bag", "carton", "box", "piece", "meter", "feet", "liter",
] as const;

export const USER_ROLES = [
  "owner", "manager", "accountant", "sales", "warehouse", "viewer",
] as const;

export const SUBSCRIPTION_PLANS = {
  starter: { price: 999, label: "Starter" },
  growth: { price: 2999, label: "Growth" },
  enterprise: { price: 9999, label: "Enterprise" },
} as const;

export const AI_AGENTS = [
  "business-context",
  "transaction-understanding",
  "inventory",
  "accounting",
  "vendor-intelligence",
  "customer-intelligence",
  "finance",
  "ai-cfo",
  "hidden-cost",
  "communication",
  "ocr",
  "voice",
  "human-escalation",
] as const;

export type BusinessType = (typeof BUSINESS_TYPES)[number]["value"];
export type UserRole = (typeof USER_ROLES)[number];
export type AiAgentName = (typeof AI_AGENTS)[number];
