import { useCallback, useEffect, useRef, useState } from "react";
import { useFocusEffect, useRouter } from "expo-router";
import {
  View,
  Text,
  Pressable,
  TextInput,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { ConversationThread } from "@/components/ConversationThread";
import { VideoChat } from "@/components/VideoChat";
import { useVoiceInput } from "@/hooks/useVoiceInput";
import { useRealtimeVoice } from "@/hooks/useRealtimeVoice";
import { useAibossChat } from "@/hooks/useAibossChat";
import { ApiError, fetchDashboard, transcribeAudio } from "@/lib/api/client";
import { recordingMimeType } from "@/lib/voice/audio";
import { VOICE_MODE, VIDEO_MODE_ENABLED } from "@/lib/voice/config";
import { isDailyNativeAvailable } from "@/lib/voice/daily-native";
import {
  createChatMessage,
  createWelcomeMessage,
  assistantMessageFromReply,
  markPendingApprovalsResolved,
  type ChatMessage,
} from "@/types/chat";
import type { ChatResponse } from "@/lib/api/client";
import {
  applyMetricsToSnapshot,
  getBusinessProfile,
  getDashboardSnapshot,
  getLanguagePreference,
  isDashboardSnapshotStale,
  saveDashboardSnapshot,
  setSessionActiveLanguage,
  getActiveVoiceLanguage,
  clearConversationId,
  type DashboardSnapshot,
} from "@/lib/storage";
import { agentStateLabel } from "@/lib/voice/agent-states";
import { getWorkingOnItMessage, resolveVoiceLanguage } from "@aiboss/shared";

function greetingForHour(hour: number): string {
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export default function HomeScreen() {
  const router = useRouter();
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>(() => [createWelcomeMessage("en")]);
  const messagesRef = useRef(messages);
  messagesRef.current = messages;

  const [businessName, setBusinessName] = useState("Your business");
  const [businessId, setBusinessId] = useState<string | null>(null);
  const [showVideo, setShowVideo] = useState(false);
  const [dashboard, setDashboard] = useState<DashboardSnapshot | null>(null);
  const [processingStartedAt, setProcessingStartedAt] = useState<number | null>(null);
  const [statusLanguage, setStatusLanguage] = useState<ReturnType<typeof resolveVoiceLanguage>>("en");
  const [approvalBusy, setApprovalBusy] = useState(false);

  const appendMessage = useCallback((message: ChatMessage) => {
    setMessages((prev) => [...prev, message]);
  }, []);

  const restVoice = useVoiceInput();
  const { sendMessage, isSending } = useAibossChat();

  const loadScreenData = useCallback(async (options?: { force?: boolean }) => {
    const profile = await getBusinessProfile();
    setBusinessName(profile?.name ?? "Your business");
    setBusinessId(profile?.id ?? null);

    const cached = await getDashboardSnapshot();
    setDashboard(cached);

    const shouldFetch =
      Boolean(profile?.id) &&
      (options?.force === true || isDashboardSnapshotStale(cached));

    if (!shouldFetch) return;

    try {
      const languagePreference = await getLanguagePreference();
      const remote = await fetchDashboard({
        businessId: profile!.id,
        businessName: profile!.name,
        language: languagePreference,
      });
      const snapshot: DashboardSnapshot = {
        metrics: remote.metrics,
        insight: remote.insight,
        updatedAt: new Date().toISOString(),
      };
      await saveDashboardSnapshot(snapshot);
      setDashboard(snapshot);
    } catch {
      // Keep cached snapshot when API is unreachable.
    }
  }, []);

  const realtimeVoice = useRealtimeVoice({
    getHistory: () => messagesRef.current,
    onUserTranscript: (text) => {
      appendMessage(createChatMessage("user", text));
    },
    onAssistantReply: (text, response) => {
      if (response) {
        appendMessage(assistantMessageFromReply(response));
      } else {
        appendMessage(createChatMessage("assistant", text));
      }
      void loadScreenData({ force: true });
    },
    onMetricsUpdated: (metrics) => {
      void applyMetricsToSnapshot(metrics).then(setDashboard);
    },
  });
  const isRealtime = VOICE_MODE === "realtime";
  const voice = isRealtime ? realtimeVoice : restVoice;

  useFocusEffect(
    useCallback(() => {
      void restVoice.refreshPermission();
      void loadScreenData();
      void (async () => {
        const preference = await getLanguagePreference();
        const active = resolveVoiceLanguage(preference, await getActiveVoiceLanguage());
        setStatusLanguage(active);
        setMessages((prev) => {
          if (prev.length !== 1 || prev[0]?.id !== "welcome") return prev;
          return [createWelcomeMessage(active)];
        });
      })();
    }, [loadScreenData, restVoice.refreshPermission]),
  );

  async function applyReply(reply: ChatResponse) {
    appendMessage(assistantMessageFromReply(reply));
    if (reply.metrics?.length) {
      const snapshot = await applyMetricsToSnapshot(reply.metrics);
      setDashboard(snapshot);
    }
    if (reply.activeLanguage) {
      setStatusLanguage(
        resolveVoiceLanguage(await getLanguagePreference(), reply.activeLanguage),
      );
    }
    if (reply.endSession) {
      await clearConversationId();
      if (isRealtime && realtimeVoice.isLive) {
        await realtimeVoice.stopLiveVoice();
      }
    }
    void loadScreenData({ force: true });
  }

  async function handleExchange(userText: string) {
    const userMsg = createChatMessage("user", userText);
    appendMessage(userMsg);
    setProcessingStartedAt(Date.now());

    const reply = await sendMessage(userText, [...messagesRef.current, userMsg]);
    setProcessingStartedAt(null);

    if (reply?.message) {
      await applyReply(reply);
    }
  }

  async function handleApprovePending() {
    if (approvalBusy || isSending) return;
    setApprovalBusy(true);
    setMessages((prev) => markPendingApprovalsResolved(prev));
    try {
      await handleExchange("yes");
    } finally {
      setApprovalBusy(false);
    }
  }

  async function handleRejectPending() {
    if (approvalBusy || isSending) return;
    setApprovalBusy(true);
    setMessages((prev) => markPendingApprovalsResolved(prev));
    try {
      await handleExchange("no");
    } finally {
      setApprovalBusy(false);
    }
  }

  async function handleVoiceComplete(uri: string) {
    try {
      const languagePreference = await getLanguagePreference();
      const result = await transcribeAudio({
        uri,
        mimeType: recordingMimeType(),
        language: languagePreference,
      });

      const text = result.text.trim();
      if (!text) {
        throw new Error("No speech detected. Please try again.");
      }

      setSessionActiveLanguage(
        resolveVoiceLanguage(languagePreference, result.detectedLanguage ?? result.language),
      );

      await handleExchange(text);
    } catch (error) {
      const message =
        error instanceof ApiError
          ? error.message
          : error instanceof Error
            ? error.message
            : "Could not transcribe audio. Check your connection and try again.";
      Alert.alert("Voice error", message);
    }
  }

  async function handleSubmit(messageOverride?: string) {
    const message = (messageOverride ?? input).trim();
    if (!message || isSending) return;

    setInput("");
    await handleExchange(message);
  }

  async function handleEndConversation() {
    if (isRealtime && realtimeVoice.isLive) {
      await realtimeVoice.stopLiveVoice();
    }
    const cancelText = isRealtime
      ? await realtimeVoice.endConversation()
      : "Conversation ended. Tap the mic when you're ready to continue.";
    appendMessage(createChatMessage("assistant", cancelText));
  }

  const metrics = dashboard?.metrics ?? [];
  const greeting = greetingForHour(new Date().getHours());
  const voiceBusy = isRealtime
    ? realtimeVoice.voiceBusy || isSending
    : restVoice.isProcessing || isSending;
  const isTyping =
    isSending ||
    (isRealtime &&
      realtimeVoice.isPipelineBusy &&
      !realtimeVoice.isRecording);

  useEffect(() => {
    if (isRealtime && realtimeVoice.isPipelineBusy && !realtimeVoice.isRecording) {
      setProcessingStartedAt((current) => current ?? Date.now());
      return;
    }
    if (!isSending) {
      setProcessingStartedAt(null);
    }
  }, [isRealtime, isSending, realtimeVoice.isPipelineBusy, realtimeVoice.isRecording]);

  const typingStatusLabel = isRealtime
    ? agentStateLabel(realtimeVoice.agentState)
    : getWorkingOnItMessage(statusLanguage);

  const videoAvailable = VIDEO_MODE_ENABLED && isDailyNativeAvailable() && Boolean(businessId);

  if (showVideo && businessId) {
    return (
      <VideoChat
        businessId={businessId}
        businessName={businessName}
        onClose={() => {
          setShowVideo(false);
          void loadScreenData({ force: true });
        }}
        onMetricsUpdated={(updated) => {
          void applyMetricsToSnapshot(updated).then(setDashboard);
        }}
      />
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top"]}>
      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={8}
      >
        <View className="px-6 pt-4 pb-3 border-b border-border">
          <View className="flex-row items-start justify-between gap-3">
            <View className="flex-1">
              <Text className="text-sm text-muted">{greeting}</Text>
              <Text className="text-2xl font-semibold text-foreground tracking-tight mt-1">
                {businessName}
              </Text>
            </View>
            <View className="flex-row items-center gap-2">
              {videoAvailable ? (
                <Pressable
                  onPress={() => setShowVideo(true)}
                  className="flex-row items-center gap-1 bg-primary px-3 py-2 rounded-full"
                  accessibilityRole="button"
                  accessibilityLabel="Start live video assistant"
                >
                  <Ionicons name="videocam" size={16} color="#ffffff" />
                  <Text className="text-xs font-medium text-white">Live</Text>
                </Pressable>
              ) : null}
              <Pressable
                onPress={() => router.push("/(tabs)/ledger")}
                className="flex-row items-center gap-1 bg-primary/10 px-3 py-2 rounded-full"
              >
                <Ionicons name="book-outline" size={16} color="#0d7a5f" />
                <Text className="text-xs font-medium text-primary">Ledger</Text>
              </Pressable>
            </View>
          </View>
          {voice.permission === "denied" ? (
            <Pressable onPress={() => void voice.ensurePermission()} className="mt-2">
              <Text className="text-sm text-primary">
                Microphone blocked — tap to enable voice entry
              </Text>
            </Pressable>
          ) : null}
        </View>

        <ConversationThread
          messages={messages}
          isTyping={isTyping}
          statusLabel={typingStatusLabel}
          processingStartedAt={processingStartedAt}
          approvalLanguage={statusLanguage}
          approvalBusy={approvalBusy}
          onApprovePending={() => void handleApprovePending()}
          onRejectPending={() => void handleRejectPending()}
          className="flex-1 px-6 py-3"
        />

        <View className="px-6 py-2 flex-row flex-wrap gap-2">
          {metrics.slice(0, 4).map((m) => (
            <View
              key={m.label}
              className="bg-card border border-border rounded-lg px-3 py-2 min-w-[44%] flex-1"
            >
              <Text className="text-[10px] text-muted">{m.label}</Text>
              <Text className="text-sm font-semibold text-foreground mt-0.5">{m.value}</Text>
            </View>
          ))}
        </View>

        <View className="px-6 pb-4 pt-2 border-t border-border">
          {isRealtime && realtimeVoice.transportMode === "daily-webrtc" ? (
            <Text className="text-xs text-primary mb-2">
              WebRTC live — {realtimeVoice.statusMessage}
            </Text>
          ) : null}
          {isRealtime && realtimeVoice.statusMessage && realtimeVoice.transportMode !== "daily-webrtc" ? (
            <Text className="text-xs text-primary mb-2">{realtimeVoice.statusMessage}</Text>
          ) : null}
          {voice.isRecording ? (
            <Text className="text-xs text-muted mb-2">
              Live — speak naturally. AI BOSS replies automatically.
            </Text>
          ) : null}
          <View className="flex-row items-center justify-end gap-2 mb-2">
            {(isRealtime && realtimeVoice.isLive) || messages.length > 1 ? (
              <Pressable
                onPress={() => void handleEndConversation()}
                className="flex-row items-center gap-1 px-3 py-1.5 rounded-full bg-muted/20"
              >
                <Ionicons name="stop-circle-outline" size={14} color="#6b6b6b" />
                <Text className="text-xs text-muted">Stop conversation</Text>
              </Pressable>
            ) : null}
          </View>
          <View className="flex-row items-end bg-card border border-border rounded-2xl px-3 py-2 gap-2">
            <Pressable
              onPress={() => {
                if (isRealtime) {
                  void realtimeVoice.toggleLiveVoice();
                  return;
                }
                void restVoice.toggleRecording(handleVoiceComplete);
              }}
              disabled={voiceBusy}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={
                voice.isRecording ? "Stop recording" : "Start voice recording"
              }
              className={`w-11 h-11 rounded-full items-center justify-center ${
                voice.isRecording ? "bg-red-500" : "bg-primary/10"
              }`}
            >
              {voice.isProcessing || (isRealtime && realtimeVoice.isPipelineBusy) ? (
                <ActivityIndicator size="small" color="#0d7a5f" />
              ) : (
                <Ionicons
                  name={voice.isRecording ? "radio" : "mic"}
                  size={22}
                  color={voice.isRecording ? "#ffffff" : "#0d7a5f"}
                />
              )}
            </Pressable>
            <TextInput
              value={input}
              onChangeText={setInput}
              placeholder="Ask AI BOSS anything…"
              placeholderTextColor="#6b6b6b"
              className="flex-1 text-base text-foreground py-2 max-h-20"
              editable={!voiceBusy}
              multiline
              onSubmitEditing={() => void handleSubmit()}
              returnKeyType="send"
            />
            {input.trim().length > 0 ? (
              <Pressable
                onPress={() => void handleSubmit()}
                disabled={voiceBusy}
                className="w-9 h-9 rounded-full bg-primary items-center justify-center mb-0.5"
              >
                <Ionicons name="arrow-up" size={18} color="#ffffff" />
              </Pressable>
            ) : null}
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
