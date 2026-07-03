import type { AiGateway } from "@aiboss/ai-gateway";
import { resolveOpenRouterModel } from "@aiboss/ai-gateway";
import type { AgentExecutionContext, StructuredTransaction } from "@aiboss/shared";
import { CFO_SYSTEM_PROMPT, TRANSACTION_SYSTEM_PROMPT } from "./prompts";

export async function parseTransaction(
  gateway: AiGateway,
  input: string,
  context: AgentExecutionContext,
): Promise<StructuredTransaction> {
  const response = await gateway.generateTextWithFallback({
    model: resolveOpenRouterModel("intent"),
    messages: [
      { role: "system", content: TRANSACTION_SYSTEM_PROMPT },
      {
        role: "user",
        content: `Business ID: ${context.businessId}\nLanguage: ${context.language}\nChannel: ${context.channel}\n\nInput: ${input}`,
      },
    ],
    responseFormat: "json",
    temperature: 0.1,
  });

  const parsed = JSON.parse(response.text) as StructuredTransaction;
  return parsed;
}

export async function getCfoInsights(
  gateway: AiGateway,
  businessData: Record<string, unknown>,
  language: string,
): Promise<string> {
  const response = await gateway.generateTextWithFallback({
    model: resolveOpenRouterModel("reasoning"),
    messages: [
      { role: "system", content: CFO_SYSTEM_PROMPT },
      {
        role: "user",
        content: `Language: ${language}\n\nBusiness data:\n${JSON.stringify(businessData, null, 2)}`,
      },
    ],
    temperature: 0.4,
  });

  return response.text;
}
