import { NextRequest, NextResponse } from "next/server";
import {
  chatMessageSchema,
  buildRecordedReply,
  extractAmount,
  getConversationEndedMessage,
  getLanguageNativeLabel,
  getSessionEndedNoConfirmMessage,
  isActionableTransaction,
  isApprovalMessage,
  isRejectionMessage,
  resolveVoiceLanguage,
  type StructuredTransaction,
  type SupportedLanguage,
} from "@aiboss/shared";
import {
  applyStructuredTransaction,
  metricsToLabels,
  runVoiceAgentResponse,
  runVoiceTurn,
} from "@aiboss/mastra-agents";
import { getAiGateway } from "@/lib/ai/gateway";
import {
  createFillerEngineState,
  fillersForTransactionType,
  pickFiller,
  splitVoiceChunks,
} from "@/lib/voice/filler-engine";
import { requireUserWithBusiness } from "@/lib/auth/require-user";

const CANCEL_PATTERNS =
  /^(stop|cancel|never mind|nevermind|end conversation|that's all|thank you|thanks|bye|goodbye|रुको|बंद|रद्द)/i;

const pendingConfirmations = new Map<
  string,
  { transaction: StructuredTransaction; language: SupportedLanguage }
>();

function isCancelMessage(message: string): boolean {
  return CANCEL_PATTERNS.test(message.trim());
}

function needsConfirmation(transaction: StructuredTransaction): boolean {
  return isActionableTransaction(transaction);
}

function previewFromTransaction(
  transaction: StructuredTransaction,
  description: string,
) {
  return {
    type: transaction.type,
    amount: extractAmount(transaction.data),
    description,
    account:
      transaction.type === "purchase" || transaction.type === "inventory"
        ? "Payables / Stock"
        : transaction.type === "sale"
          ? "Receivables"
          : "Cash",
  };
}

export async function POST(request: NextRequest) {
  const startedAt = Date.now();

  try {
    const body = await request.json();
    const parsed = chatMessageSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid request", details: parsed.error.flatten() },
        { status: 400 },
      );
    }

    const {
      businessId,
      message,
      language: languagePreference,
      detectedLanguage,
      conversationId: incomingConversationId,
      history,
      channel,
    } = parsed.data;

    const activeLanguage = resolveVoiceLanguage(languagePreference, detectedLanguage);
    const languageLabel = getLanguageNativeLabel(activeLanguage);

    const auth = await requireUserWithBusiness(request, businessId);
    if ("error" in auth) {
      return auth.error;
    }

    const conversationId = incomingConversationId ?? crypto.randomUUID();

    if (isCancelMessage(message)) {
      pendingConfirmations.delete(conversationId);
      const fillerState = createFillerEngineState();
      const ack = pickFiller("short", fillerState);
      return NextResponse.json({
        type: "cancelled",
        conversationId,
        agentState: "completed",
        message: getConversationEndedMessage(activeLanguage),
        voiceChunks: splitVoiceChunks(getConversationEndedMessage(activeLanguage)),
        fillers: [ack.text],
        processingMs: Date.now() - startedAt,
        activeLanguage,
      });
    }

    const pending = pendingConfirmations.get(conversationId);
    if (pending) {
      pendingConfirmations.delete(conversationId);

      if (isRejectionMessage(message, activeLanguage)) {
        const endMessage = getSessionEndedNoConfirmMessage(activeLanguage);
        return NextResponse.json({
          type: "cancelled",
          conversationId,
          agentState: "completed",
          message: endMessage,
          voiceChunks: splitVoiceChunks(endMessage),
          fillers: [],
          processingMs: Date.now() - startedAt,
          activeLanguage,
          endSession: true,
        });
      }

      if (isApprovalMessage(message, activeLanguage)) {
        const applied = await applyStructuredTransaction({
          tenantId: auth.access.tenant_id,
          businessId,
          transaction: pending.transaction,
          description: message,
        });
        const metrics = metricsToLabels(applied.metrics);
        const responseText = buildRecordedReply(activeLanguage, pending.transaction);
        const voiceChunks = splitVoiceChunks(responseText);

        return NextResponse.json({
          type: "transaction",
          conversationId,
          message: responseText,
          voiceChunks,
          fillers: [],
          agentState: "completed",
          activeLanguage,
          metrics,
          ledgerEntry: applied.entry,
          processingMs: Date.now() - startedAt,
        });
      }

      const endMessage = getSessionEndedNoConfirmMessage(activeLanguage);
      return NextResponse.json({
        type: "cancelled",
        conversationId,
        agentState: "completed",
        message: endMessage,
        voiceChunks: splitVoiceChunks(endMessage),
        fillers: [],
        processingMs: Date.now() - startedAt,
        activeLanguage,
        endSession: true,
      });
    }

    const gateway = getAiGateway();
    let fillerState = createFillerEngineState();
    const shortAck = pickFiller("short", fillerState);
    fillerState = shortAck.state;
    const fillers: string[] = [shortAck.text];

    const executionContext = {
      tenantId: auth.access.tenant_id,
      businessId,
      language: activeLanguage,
      channel: channel ?? "chat",
      conversationId,
    };

    const turn = await runVoiceTurn({
      gateway,
      message,
      language: languageLabel,
      context: executionContext,
      history,
    });

    if (turn.metrics) {
      const txFillers = fillersForTransactionType(turn.transaction.type, fillerState);
      fillers.push(...txFillers.fillers);
      fillerState = txFillers.state;
    }

    if (needsConfirmation(turn.transaction) && !turn.metrics) {
      pendingConfirmations.set(conversationId, {
        transaction: turn.transaction,
        language: activeLanguage,
      });
    }

    const responseText = await runVoiceAgentResponse({
      gateway,
      message,
      language: languageLabel,
      languageCode: activeLanguage,
      context: executionContext,
      history,
      transaction: turn.transaction,
      recorded: Boolean(turn.metrics),
    });

    const successFiller = turn.metrics ? pickFiller("success", fillerState) : null;
    if (successFiller) {
      fillers.push(successFiller.text);
    }

    const voiceChunks = splitVoiceChunks(responseText);
    if (voiceChunks.length === 0) {
      voiceChunks.push(responseText);
    }

    const responseType = turn.metrics
      ? "transaction"
      : needsConfirmation(turn.transaction)
        ? "confirmation"
        : "conversation";

    const pendingPreview = needsConfirmation(turn.transaction)
      ? previewFromTransaction(turn.transaction, message)
      : undefined;

    return NextResponse.json({
      type: responseType,
      conversationId,
      message: responseText,
      voiceChunks,
      fillers,
      agentState: turn.metrics
        ? "completed"
        : needsConfirmation(turn.transaction)
          ? "awaiting_confirmation"
          : "speaking",
      activeLanguage,
      transaction: needsConfirmation(turn.transaction) ? turn.transaction : undefined,
      pendingPreview,
      metrics: turn.metrics,
      ledgerEntry: turn.ledgerEntry,
      processingMs: Date.now() - startedAt,
    });
  } catch (error) {
    console.error("Chat API error:", error);
    const message = error instanceof Error ? error.message : "Internal server error";
    const isProviderError =
      message.includes("No LLM provider") ||
      message.includes("OpenRouter error") ||
      message.includes("NVIDIA error");

    return NextResponse.json(
      {
        error: isProviderError ? "LLM provider unavailable" : "Internal server error",
        message: isProviderError
          ? "Chat is unavailable until a valid OPENROUTER_API_KEY or NVIDIA_API_KEY is configured."
          : message,
        agentState: "error",
        processingMs: Date.now() - startedAt,
      },
      { status: isProviderError ? 503 : 500 },
    );
  }
}
