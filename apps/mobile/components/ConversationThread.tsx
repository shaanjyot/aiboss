import { useEffect, useMemo, useRef, useState } from "react";
import { View, Text, ScrollView, ActivityIndicator } from "react-native";
import type { SupportedLanguage } from "@aiboss/shared";
import { LedgerEntryCard } from "@/components/LedgerEntryCard";
import { PendingApprovalCard } from "@/components/PendingApprovalCard";
import type { ChatMessage } from "@/types/chat";

interface ConversationThreadProps {
  messages: ChatMessage[];
  isTyping?: boolean;
  statusLabel?: string;
  processingStartedAt?: number | null;
  approvalLanguage?: SupportedLanguage;
  approvalBusy?: boolean;
  onApprovePending?: () => void;
  onRejectPending?: () => void;
  className?: string;
}

function formatElapsed(ms: number): string {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  if (seconds < 1) return "<1s";
  return `${seconds}s`;
}

export function ConversationThread({
  messages,
  isTyping = false,
  statusLabel = "Working on it…",
  processingStartedAt = null,
  approvalLanguage = "en",
  approvalBusy = false,
  onApprovePending,
  onRejectPending,
  className = "flex-1 px-6 py-4",
}: ConversationThreadProps) {
  const scrollRef = useRef<ScrollView>(null);
  const [elapsedMs, setElapsedMs] = useState(0);

  useEffect(() => {
    scrollRef.current?.scrollToEnd({ animated: true });
  }, [messages, isTyping, statusLabel, elapsedMs]);

  useEffect(() => {
    if (!isTyping || !processingStartedAt) {
      setElapsedMs(0);
      return;
    }

    const tick = () => setElapsedMs(Date.now() - processingStartedAt);
    tick();
    const interval = setInterval(tick, 500);
    return () => clearInterval(interval);
  }, [isTyping, processingStartedAt]);

  const streamingHint = useMemo(() => {
    if (!isTyping) return statusLabel;
    if (elapsedMs < 1200) return statusLabel;
    if (elapsedMs < 3500) return `${statusLabel} · ${formatElapsed(elapsedMs)}`;
    return `Almost there… · ${formatElapsed(elapsedMs)}`;
  }, [elapsedMs, isTyping, statusLabel]);

  const activePendingMessageId = useMemo(() => {
    for (let index = messages.length - 1; index >= 0; index -= 1) {
      const message = messages[index];
      if (message.pendingApproval && !message.pendingApproval.resolved) {
        return message.id;
      }
    }
    return null;
  }, [messages]);

  return (
    <ScrollView
      ref={scrollRef}
      className={className}
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
      onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}
    >
      {messages.map((msg) => (
        <View
          key={msg.id}
          className={`mb-4 max-w-[88%] ${msg.role === "user" ? "self-end" : "self-start"}`}
        >
          <Text
            className={`text-[11px] font-medium mb-1 ${
              msg.role === "user" ? "text-right text-primary" : "text-muted"
            }`}
          >
            {msg.role === "user" ? "You" : "AI BOSS"}
          </Text>
          <View
            className={`rounded-2xl px-4 py-3 ${
              msg.role === "user"
                ? "bg-primary rounded-br-md"
                : "bg-card border border-border rounded-bl-md"
            }`}
          >
            <Text
              className={`text-base leading-relaxed ${
                msg.role === "user" ? "text-white" : "text-foreground"
              }`}
            >
              {msg.content}
            </Text>

            {msg.pendingApproval ? (
              <PendingApprovalCard
                entry={msg.pendingApproval}
                language={approvalLanguage}
                resolved={msg.pendingApproval.resolved}
                busy={approvalBusy}
                showActions={msg.id === activePendingMessageId}
                onApprove={() => onApprovePending?.()}
                onReject={() => onRejectPending?.()}
              />
            ) : null}

            {msg.ledgerEntry && !msg.pendingApproval ? (
              <LedgerEntryCard entry={msg.ledgerEntry} variant="recorded" />
            ) : null}
          </View>
        </View>
      ))}

      {isTyping ? (
        <View className="self-start mb-4 max-w-[88%]">
          <Text className="text-[11px] font-medium mb-1 text-muted">AI BOSS</Text>
          <View className="bg-card border border-border rounded-2xl rounded-bl-md px-4 py-3">
            <View className="flex-row items-center gap-2">
              <ActivityIndicator size="small" color="#0d7a5f" />
              <Text className="text-sm text-foreground font-medium">{streamingHint}</Text>
            </View>
            <Text className="text-xs text-muted mt-2">
              Updating Cash, Receivables, Payables & Stock when ready…
            </Text>
          </View>
        </View>
      ) : null}
    </ScrollView>
  );
}
