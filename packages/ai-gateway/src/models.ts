/** OpenRouter model tiers — free models used when paid models fail or key is missing. */

/** Free models for fallback — small/fast only (exclude ultra; it can hang 60s+). */
export const OPENROUTER_FALLBACK_MODELS = [
  "meta-llama/llama-3.2-3b-instruct:free",
  "mistralai/mistral-7b-instruct:free",
  "qwen/qwen-2.5-7b-instruct:free",
] as const;

export const OPENROUTER_FREE_MODELS = [
  "nvidia/nemotron-3-super-120b-a12b:free",
  ...OPENROUTER_FALLBACK_MODELS,
  "nvidia/nemotron-3-ultra-550b-a55b:free",
] as const;

export function resolveOpenRouterModel(
  tier: "intent" | "reasoning" | "fast",
): string {
  const envKey =
    tier === "intent"
      ? process.env.OPENROUTER_INTENT_MODEL
      : tier === "reasoning"
        ? process.env.OPENROUTER_REASONING_MODEL
        : process.env.OPENROUTER_FAST_MODEL;

  if (envKey?.trim()) return envKey;

  switch (tier) {
    case "intent":
      return "meta-llama/llama-3.2-3b-instruct:free";
    case "reasoning":
      return "openai/gpt-4.1";
    case "fast":
      return "meta-llama/llama-3.2-3b-instruct:free";
    default: {
      const _exhaustive: never = tier;
      return _exhaustive;
    }
  }
}

export function resolveOpenRouterFallbackModel(primary: string): string {
  if (primary.includes(":free")) return primary;
  return OPENROUTER_FREE_MODELS[0];
}
