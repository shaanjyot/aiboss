import { getWelcomeMessage, type SupportedLanguage } from "@aiboss/shared";
import type { LedgerEntryPreview } from "@/components/LedgerEntryCard";

export type ChatRole = "user" | "assistant";

export interface ChatPendingApproval extends LedgerEntryPreview {
  resolved?: boolean;
}

export interface ChatMessage {
  id: string;
  role: ChatRole;
  content: string;
  ledgerEntry?: LedgerEntryPreview;
  pendingApproval?: ChatPendingApproval;
}

export function createWelcomeMessage(language: SupportedLanguage = "en"): ChatMessage {
  return {
    id: "welcome",
    role: "assistant",
    content: getWelcomeMessage(language),
  };
}

/** @deprecated Use createWelcomeMessage(language) for localized intro */
export const WELCOME_MESSAGE: ChatMessage = createWelcomeMessage("en");

export function createChatMessage(role: ChatRole, content: string): ChatMessage {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    role,
    content,
  };
}

export function createAssistantMessage(
  content: string,
  extras?: Pick<ChatMessage, "ledgerEntry" | "pendingApproval">,
): ChatMessage {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    role: "assistant",
    content,
    ...extras,
  };
}

export function toChatHistory(messages: ChatMessage[], maxTurns = 12) {
  return messages
    .filter((message) => message.id !== "welcome")
    .slice(-maxTurns)
    .map(({ role, content }) => ({ role, content }));
}

export function markPendingApprovalsResolved(messages: ChatMessage[]): ChatMessage[] {
  return messages.map((message) =>
    message.pendingApproval && !message.pendingApproval.resolved
      ? {
          ...message,
          pendingApproval: { ...message.pendingApproval, resolved: true },
        }
      : message,
  );
}

export function assistantMessageFromReply(reply: {
  message: string;
  type?: string;
  ledgerEntry?: ChatMessage["ledgerEntry"];
  pendingPreview?: ChatMessage["pendingApproval"];
}): ChatMessage {
  if (reply.type === "confirmation" && reply.pendingPreview) {
    return createAssistantMessage(reply.message, {
      pendingApproval: { ...reply.pendingPreview, resolved: false },
    });
  }

  if (reply.ledgerEntry) {
    return createAssistantMessage(reply.message, {
      ledgerEntry: reply.ledgerEntry,
    });
  }

  return createChatMessage("assistant", reply.message);
}
