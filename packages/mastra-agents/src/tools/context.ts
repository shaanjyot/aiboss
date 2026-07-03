import type { RuntimeContext } from "@mastra/core/runtime-context";

export interface AgentRuntimeContext {
  tenantId: string;
  businessId: string;
  language: string;
  channel: string;
  conversationId?: string;
}

export function readAgentContext(runtimeContext: RuntimeContext): AgentRuntimeContext {
  return {
    tenantId: String(runtimeContext.get("tenantId") ?? ""),
    businessId: String(runtimeContext.get("businessId") ?? ""),
    language: String(runtimeContext.get("language") ?? "en"),
    channel: String(runtimeContext.get("channel") ?? "chat"),
    conversationId: runtimeContext.get("conversationId")
      ? String(runtimeContext.get("conversationId"))
      : undefined,
  };
}
