import { useCallback, useState } from "react";
import { Alert } from "react-native";
import { ApiError, sendChatMessage, type ChatResponse } from "@/lib/api/client";
import { useVoiceSpeak } from "@/hooks/useVoiceSpeak";
import { splitVoiceChunks } from "@/lib/voice/filler-engine";
import { isAutoLanguage, resolveVoiceLanguage } from "@aiboss/shared";
import type { ChatMessage } from "@/types/chat";
import { toChatHistory } from "@/types/chat";
import {
  clearConversationId,
  getActiveVoiceLanguage,
  getBusinessProfile,
  getConversationId,
  getLanguagePreference,
  setConversationId,
  setSessionActiveLanguage,
  updateInsightFromMessage,
  applyMetricsToSnapshot,
} from "@/lib/storage";

export function useAibossChat(options?: { speakReplies?: boolean }) {
  const [isSending, setIsSending] = useState(false);
  const { speak, speakStreaming } = useVoiceSpeak();
  const speakReplies = options?.speakReplies ?? true;

  const sendMessage = useCallback(
    async (
      message: string,
      priorMessages: ChatMessage[] = [],
    ): Promise<ChatResponse | null> => {
      const trimmed = message.trim();
      if (!trimmed) return null;

      const [profile, languagePreference, conversationId] = await Promise.all([
        getBusinessProfile(),
        getLanguagePreference(),
        getConversationId(),
      ]);

      if (!profile) {
        Alert.alert(
          "Business profile missing",
          "Complete onboarding to set your business name and phone number.",
        );
        return null;
      }

      setIsSending(true);
      try {
        const response = await sendChatMessage({
          businessId: profile.id,
          message: trimmed,
          language: languagePreference,
          detectedLanguage: isAutoLanguage(languagePreference)
            ? await getActiveVoiceLanguage()
            : undefined,
          conversationId,
          history: toChatHistory(priorMessages),
        });

        if (response.activeLanguage) {
          setSessionActiveLanguage(
            resolveVoiceLanguage(languagePreference, response.activeLanguage),
          );
        }

        if (response.type === "cancelled") {
          await clearConversationId();
        } else if (response.conversationId) {
          await setConversationId(response.conversationId);
        }

        if (response.endSession) {
          await clearConversationId();
        }

        await updateInsightFromMessage(response.message);

        if (response.metrics?.length) {
          await applyMetricsToSnapshot(response.metrics);
        }

        if (speakReplies) {
          try {
            for (const filler of response.fillers?.slice(0, 1) ?? []) {
              await speak(filler);
            }
            const chunks =
              response.voiceChunks && response.voiceChunks.length > 0
                ? response.voiceChunks
                : splitVoiceChunks(response.message);
            await speakStreaming(chunks);
          } catch (error) {
            const messageText =
              error instanceof Error ? error.message : "Speech playback failed.";
            Alert.alert("Speech playback failed", messageText);
          }
        }

        return response;
      } catch (error) {
        const messageText =
          error instanceof ApiError
            ? error.message
            : "Could not reach AI BOSS. Check that the API server is running.";
        Alert.alert("Message failed", messageText);
        return null;
      } finally {
        setIsSending(false);
      }
    },
    [speak, speakReplies, speakStreaming],
  );

  return { sendMessage, isSending };
}
