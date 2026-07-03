/** Indian voice languages — Sarvam STT/TTS BCP-47 mapping and auto-detect. */

export const LANGUAGE_AUTO = "auto" as const;

export type LanguageAuto = typeof LANGUAGE_AUTO;

export const SUPPORTED_LANGUAGES = [
  { code: "auto", label: "Auto-detect", native: "Automatic" },
  { code: "en", label: "English", native: "English" },
  { code: "hi", label: "Hindi", native: "हिन्दी" },
  { code: "as", label: "Assamese", native: "অসমীয়া" },
  { code: "bn", label: "Bengali", native: "বাংলা" },
  { code: "ta", label: "Tamil", native: "தமிழ்" },
  { code: "te", label: "Telugu", native: "తెలుగు" },
  { code: "mr", label: "Marathi", native: "मराठी" },
  { code: "gu", label: "Gujarati", native: "ગુજરાતી" },
  { code: "kn", label: "Kannada", native: "ಕನ್ನಡ" },
  { code: "ml", label: "Malayalam", native: "മലയാളം" },
  { code: "pa", label: "Punjabi", native: "ਪੰਜਾਬੀ" },
  { code: "or", label: "Odia", native: "ଓଡ଼ିଆ" },
] as const;

export type SupportedLanguage = Exclude<
  (typeof SUPPORTED_LANGUAGES)[number]["code"],
  typeof LANGUAGE_AUTO
>;

export type VoiceLanguagePreference = SupportedLanguage | LanguageAuto;

/** ISO 639-1 (app) → Sarvam BCP-47. Odia uses `od-IN` on Sarvam. */
export const SARVAM_LANGUAGE_MAP: Record<SupportedLanguage, string> = {
  en: "en-IN",
  hi: "hi-IN",
  as: "as-IN",
  bn: "bn-IN",
  ta: "ta-IN",
  te: "te-IN",
  mr: "mr-IN",
  gu: "gu-IN",
  kn: "kn-IN",
  ml: "ml-IN",
  pa: "pa-IN",
  or: "od-IN",
};

const SARVAM_TO_ISO: Record<string, SupportedLanguage> = {
  "en-IN": "en",
  "en": "en",
  "hi-IN": "hi",
  "hi": "hi",
  "as-IN": "as",
  "as": "as",
  "bn-IN": "bn",
  "bn": "bn",
  "ta-IN": "ta",
  "ta": "ta",
  "te-IN": "te",
  "te": "te",
  "mr-IN": "mr",
  "mr": "mr",
  "gu-IN": "gu",
  "gu": "gu",
  "kn-IN": "kn",
  "kn": "kn",
  "ml-IN": "ml",
  "ml": "ml",
  "pa-IN": "pa",
  "pa": "pa",
  "od-IN": "or",
  "or-IN": "or",
  "or": "or",
  unknown: "hi",
};

export function isAutoLanguage(language: string | undefined | null): boolean {
  if (!language) return false;
  const normalized = language.trim().toLowerCase();
  return normalized === LANGUAGE_AUTO || normalized === "unknown";
}

export function isSupportedLanguage(code: string): code is SupportedLanguage {
  return code in SARVAM_LANGUAGE_MAP;
}

export function toSarvamSttLanguageCode(language: string): string {
  if (isAutoLanguage(language)) return "unknown";
  if (language.includes("-")) return language;
  if (isSupportedLanguage(language)) return SARVAM_LANGUAGE_MAP[language];
  return "unknown";
}

export function toSarvamTtsLanguageCode(
  language: string,
  fallback: SupportedLanguage = "hi",
): string {
  if (isAutoLanguage(language)) {
    return SARVAM_LANGUAGE_MAP[fallback];
  }
  if (language.includes("-")) return language;
  if (isSupportedLanguage(language)) return SARVAM_LANGUAGE_MAP[language];
  return SARVAM_LANGUAGE_MAP[fallback];
}

export function fromSarvamLanguageCode(code: string): SupportedLanguage {
  const normalized = code.trim();
  const direct = SARVAM_TO_ISO[normalized];
  if (direct) return direct;
  const base = normalized.split("-")[0]?.toLowerCase();
  if (base && SARVAM_TO_ISO[base]) return SARVAM_TO_ISO[base];
  return "hi";
}

export function toIsoLanguage(language: string): SupportedLanguage {
  if (isAutoLanguage(language)) return "hi";
  if (isSupportedLanguage(language)) return language;
  if (language.includes("-")) return fromSarvamLanguageCode(language);
  return "hi";
}

export function resolveVoiceLanguage(
  preference: string,
  detected?: string | null,
): SupportedLanguage {
  if (!isAutoLanguage(preference)) {
    if (isSupportedLanguage(preference)) return preference;
    if (preference.includes("-")) return fromSarvamLanguageCode(preference);
    return "hi";
  }
  if (detected?.trim()) return fromSarvamLanguageCode(detected);
  return "hi";
}

export function getLanguageLabel(code: string): string {
  const match = SUPPORTED_LANGUAGES.find((lang) => lang.code === code);
  if (match) return match.label;
  if (isSupportedLanguage(code)) {
    return SUPPORTED_LANGUAGES.find((lang) => lang.code === code)?.label ?? code;
  }
  return code;
}

export function getLanguageNativeLabel(code: string): string {
  const match = SUPPORTED_LANGUAGES.find((lang) => lang.code === code);
  return match?.native ?? code;
}
