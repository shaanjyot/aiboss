import type { AiGateway } from "@aiboss/ai-gateway";
import { resolveOpenRouterModel } from "@aiboss/ai-gateway";
import type { AgentExecutionContext, StructuredTransaction, SupportedLanguage } from "@aiboss/shared";
import {
  buildConfirmationPrompt,
  buildRecordedReply,
  isActionableTransaction,
  toIsoLanguage,
} from "@aiboss/shared";
import { RuntimeContext } from "@mastra/core/runtime-context";
import {
  metricsToLabels,
  type LedgerEntry,
} from "./ledger/metrics-store";
import { voiceAgent } from "./mastra/agents/voice-agent";
import { parseTransaction } from "./runtime";

export interface VoiceTurnResult {
  message: string;
  transaction?: StructuredTransaction;
  metrics?: ReturnType<typeof metricsToLabels>;
  ledgerEntry?: LedgerEntry;
  agentState: string;
}

const CONVERSATION_SYSTEM = `You are AI BOSS — a calm, fast Indian business assistant for Indian SMB owners.
Reply in the same language the user uses (Hindi, English, Tamil, Telugu, etc.) — never switch to English unless they did.
Keep replies short and spoken (1–3 sentences). Use ₹ for rupee amounts. Be warm and direct.`;

const TOOL_INTENT_PATTERN =
  /\b(report|ledger|inventory|stock|balance|entries|list|show my|generate)\b/i;

function extractJsonObject(text: string): StructuredTransaction {
  try {
    return JSON.parse(text) as StructuredTransaction;
  } catch {
    const match = text.match(/\{[\s\S]*\}/);
    if (!match) {
      throw new Error("Model did not return valid JSON for transaction parsing");
    }
    return JSON.parse(match[0]) as StructuredTransaction;
  }
}

function needsAgentTools(message: string): boolean {
  return TOOL_INTENT_PATTERN.test(message);
}

export async function runVoiceTurn(params: {
  gateway: AiGateway;
  message: string;
  language: string;
  context: AgentExecutionContext;
  history?: Array<{ role: "user" | "assistant"; content: string }>;
}): Promise<{
  transaction: StructuredTransaction;
  metrics?: ReturnType<typeof metricsToLabels>;
  ledgerEntry?: LedgerEntry;
  agentState: string;
}> {
  const response = await params.gateway.generateTextWithFallback({
    model: resolveOpenRouterModel("intent"),
    messages: [
      {
        role: "system",
        content:
          "Parse business speech into JSON. Fields: type (purchase|sale|expense|payment|inventory|unknown), confidence (0-1), requiresConfirmation (bool), data (amount/totalAmount/items). Return JSON only.",
      },
      {
        role: "user",
        content: `Language: ${params.language}\nInput: ${params.message}`,
      },
    ],
    responseFormat: "json",
    temperature: 0.1,
    maxTokens: 256,
  });

  const transaction = extractJsonObject(response.text);
  const agentState = isActionableTransaction(transaction)
    ? "awaiting_confirmation"
    : "understanding";

  return { transaction, metrics: undefined, ledgerEntry: undefined, agentState };
}

async function runLightweightConversationReply(params: {
  gateway: AiGateway;
  message: string;
  language: string;
  history?: Array<{ role: "user" | "assistant"; content: string }>;
}): Promise<string> {
  const messages: Array<{ role: "system" | "user" | "assistant"; content: string }> = [
    {
      role: "system",
      content: `${CONVERSATION_SYSTEM}\nActive language context: ${params.language}.`,
    },
  ];

  for (const turn of params.history?.slice(-6) ?? []) {
    messages.push({ role: turn.role, content: turn.content });
  }
  messages.push({ role: "user", content: params.message });

  const response = await params.gateway.generateTextWithFallback({
    model: resolveOpenRouterModel("fast"),
    messages,
    temperature: 0.4,
    maxTokens: 200,
  });

  return response.text.trim();
}

export async function runVoiceAgentResponse(params: {
  gateway: AiGateway;
  message: string;
  language: string;
  context: AgentExecutionContext;
  history?: Array<{ role: "user" | "assistant"; content: string }>;
  transaction?: StructuredTransaction;
  recorded?: boolean;
  languageCode?: SupportedLanguage;
}): Promise<string> {
  const isoLanguage = params.languageCode ?? toIsoLanguage(params.language);

  if (params.recorded && params.transaction) {
    return buildRecordedReply(isoLanguage, params.transaction);
  }

  if (params.transaction && isActionableTransaction(params.transaction) && !params.recorded) {
    return buildConfirmationPrompt(isoLanguage, params.transaction);
  }

  if (!needsAgentTools(params.message)) {
    return runLightweightConversationReply({
      gateway: params.gateway,
      message: params.message,
      language: params.language,
      history: params.history,
    });
  }

  const runtimeContext = new RuntimeContext<{
    tenantId: string;
    businessId: string;
    language: string;
    channel: string;
    conversationId?: string;
  }>();
  runtimeContext.set("tenantId", params.context.tenantId);
  runtimeContext.set("businessId", params.context.businessId);
  runtimeContext.set("language", params.language);
  runtimeContext.set("channel", params.context.channel);
  if (params.context.conversationId) {
    runtimeContext.set("conversationId", params.context.conversationId);
  }

  const promptParts: string[] = [];
  for (const turn of params.history?.slice(-4) ?? []) {
    promptParts.push(`${turn.role}: ${turn.content}`);
  }
  promptParts.push(`user: ${params.message}`);

  const result = await voiceAgent.generate(promptParts.join("\n"), {
    runtimeContext,
    maxSteps: 2,
    toolChoice: "auto",
  });

  return result.text;
}

export { parseTransaction, getCfoInsights } from "./runtime";
