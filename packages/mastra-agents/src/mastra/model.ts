import { resolveOpenRouterModel } from "@aiboss/ai-gateway";
import type { MastraLanguageModel } from "@mastra/core/agent";
import { createOpenAI } from "@ai-sdk/openai";

export function createOpenRouterModel(
  tier: "intent" | "reasoning" | "fast" = "fast",
): MastraLanguageModel {
  const modelId = resolveOpenRouterModel(tier);
  const openrouter = createOpenAI({
    baseURL: process.env.OPENROUTER_BASE_URL ?? "https://openrouter.ai/api/v1",
    apiKey: process.env.OPENROUTER_API_KEY ?? "missing-openrouter-api-key",
    compatibility: "compatible",
  });

  return openrouter(modelId);
}
