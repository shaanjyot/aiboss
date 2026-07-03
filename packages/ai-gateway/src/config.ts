export function isUsableOpenRouterKey(key: string | undefined): boolean {
  if (!key?.trim()) return false;
  if (key.includes("1234567890abcdef")) return false;
  return key.startsWith("sk-or-v1-") || key.startsWith("sk-or-");
}

export function isUsableNvidiaKey(key: string | undefined): boolean {
  return Boolean(key?.trim());
}

export function resolveTextModelForProvider(
  model: string | undefined,
  provider: "openrouter" | "nvidia",
): string | undefined {
  if (provider === "openrouter") {
    return model;
  }

  // NVIDIA NIM only accepts its own model catalog — never pass OpenRouter slugs through.
  return "meta/llama-3.1-8b-instruct";
}
