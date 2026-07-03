import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { resolveVoiceLanguage, type SupportedLanguage } from "@aiboss/shared";
import { useVoiceInput } from "@/hooks/useVoiceInput";
import { useAibossChat } from "@/hooks/useAibossChat";
import { useTavusVideoRoom } from "@/hooks/useTavusVideoRoom";
import { PendingApprovalCard } from "@/components/PendingApprovalCard";
import {
  ApiError,
  startVideoSession,
  stopVideoSession,
  transcribeAudio,
  type ChatResponse,
} from "@/lib/api/client";
import { loadDailyMediaView } from "@/lib/voice/daily-native";
import { recordingMimeType } from "@/lib/voice/audio";
import {
  createChatMessage,
  type ChatMessage,
  type ChatPendingApproval,
} from "@/types/chat";
import {
  getLanguagePreference,
  setSessionActiveLanguage,
  applyMetricsToSnapshot,
} from "@/lib/storage";

interface VideoChatProps {
  businessId: string;
  businessName: string;
  onClose: () => void;
  onMetricsUpdated?: (metrics: Array<{ label: string; value: string }>) => void;
}

type Phase = "connecting" | "live" | "error";

export function VideoChat({
  businessId,
  businessName,
  onClose,
  onMetricsUpdated,
}: VideoChatProps) {
  const room = useTavusVideoRoom();
  const recorder = useVoiceInput();
  const { sendMessage, isSending } = useAibossChat({ speakReplies: false });

  const [phase, setPhase] = useState<Phase>("connecting");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [language, setLanguage] = useState<SupportedLanguage>("en");
  const [pending, setPending] = useState<ChatPendingApproval | null>(null);
  const [approvalBusy, setApprovalBusy] = useState(false);

  const [MediaView, setMediaView] = useState<React.ComponentType<{
    videoTrack: unknown;
    audioTrack: unknown;
    objectFit?: "contain" | "cover";
    style?: unknown;
  }> | null>(null);

  const historyRef = useRef<ChatMessage[]>([]);
  const conversationIdRef = useRef<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    loadDailyMediaView()
      .then((component) => {
        if (!cancelled) setMediaView(() => component);
      })
      .catch(() => {
        // Falls back to audio-only stage when the view can't load.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const preference = await getLanguagePreference();
        const session = await startVideoSession({
          businessId,
          businessName,
          language: preference,
        });
        if (cancelled) return;
        conversationIdRef.current = session.conversationId;
        setLanguage(resolveVoiceLanguage(preference, session.language));
        await room.joinRoom({
          conversationUrl: session.conversationUrl,
          conversationId: session.conversationId,
        });
        if (!cancelled) setPhase("live");
      } catch (error) {
        if (cancelled) return;
        const message =
          error instanceof ApiError
            ? error.message
            : error instanceof Error
              ? error.message
              : "Could not start the video assistant.";
        setErrorMessage(message);
        setPhase("error");
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [businessId, businessName]);

  const handleReply = useCallback(
    (reply: ChatResponse) => {
      historyRef.current = [
        ...historyRef.current,
        createChatMessage("assistant", reply.message),
      ];
      if (reply.activeLanguage) {
        setLanguage((prev) => resolveVoiceLanguage(prev, reply.activeLanguage));
      }
      room.echo(reply.message);

      if (reply.type === "confirmation" && reply.pendingPreview) {
        setPending({ ...reply.pendingPreview, resolved: false });
      } else {
        setPending(null);
      }

      if (reply.metrics?.length) {
        void applyMetricsToSnapshot(reply.metrics);
        onMetricsUpdated?.(reply.metrics);
      }
    },
    [room, onMetricsUpdated],
  );

  const exchange = useCallback(
    async (text: string) => {
      const userMsg = createChatMessage("user", text);
      historyRef.current = [...historyRef.current, userMsg];
      const reply = await sendMessage(text, historyRef.current);
      if (reply?.message) handleReply(reply);
    },
    [sendMessage, handleReply],
  );

  const handleUtterance = useCallback(
    async (uri: string) => {
      try {
        const preference = await getLanguagePreference();
        const result = await transcribeAudio({
          uri,
          mimeType: recordingMimeType(),
          language: preference,
        });
        const text = result.text.trim();
        if (!text) return;
        setSessionActiveLanguage(
          resolveVoiceLanguage(preference, result.detectedLanguage ?? result.language),
        );
        await exchange(text);
      } catch (error) {
        const message =
          error instanceof ApiError
            ? error.message
            : error instanceof Error
              ? error.message
              : "Could not transcribe audio. Try again.";
        Alert.alert("Voice error", message);
      }
    },
    [exchange],
  );

  const respondToApproval = useCallback(
    async (answer: "yes" | "no") => {
      if (approvalBusy || isSending) return;
      setApprovalBusy(true);
      setPending((prev) => (prev ? { ...prev, resolved: true } : prev));
      try {
        await exchange(answer);
      } finally {
        setApprovalBusy(false);
      }
    },
    [approvalBusy, isSending, exchange],
  );

  const handleClose = useCallback(async () => {
    const conversationId = conversationIdRef.current;
    await room.leaveRoom();
    if (conversationId) {
      try {
        await stopVideoSession({ conversationId });
      } catch {
        // Tavus auto-reaps idle rooms via participant timeouts.
      }
    }
    onClose();
  }, [room, onClose]);

  const busy = recorder.isProcessing || isSending;

  return (
    <SafeAreaView className="flex-1 bg-[#0b0e0d]" edges={["top", "bottom"]}>
      <View className="flex-1">
        {MediaView && room.videoTrack ? (
          <MediaView
            videoTrack={room.videoTrack}
            audioTrack={room.audioTrack}
            objectFit="cover"
            style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}
          />
        ) : (
          <View className="absolute inset-0 items-center justify-center">
            <View className="w-28 h-28 rounded-full bg-primary/15 items-center justify-center">
              <Ionicons name="person" size={56} color="#0d7a5f" />
            </View>
          </View>
        )}

        <View className="px-6 pt-2 flex-row items-start justify-between">
          <View className="bg-black/35 rounded-2xl px-4 py-2">
            <Text className="text-[11px] text-white/70">Live assistant</Text>
            <Text className="text-base font-semibold text-white tracking-tight">
              {businessName}
            </Text>
          </View>
          <Pressable
            onPress={() => void handleClose()}
            hitSlop={10}
            className="w-10 h-10 rounded-full bg-black/40 items-center justify-center"
            accessibilityRole="button"
            accessibilityLabel="End video chat"
          >
            <Ionicons name="close" size={22} color="#ffffff" />
          </Pressable>
        </View>

        {phase === "connecting" ? (
          <View className="absolute inset-0 items-center justify-center">
            <ActivityIndicator size="large" color="#0d7a5f" />
            <Text className="text-sm text-white/70 mt-3">Connecting your assistant…</Text>
          </View>
        ) : null}

        {phase === "error" ? (
          <View className="absolute inset-0 items-center justify-center px-8">
            <Ionicons name="videocam-off-outline" size={40} color="#ffffff" />
            <Text className="text-base font-semibold text-white mt-3 text-center">
              Video assistant unavailable
            </Text>
            <Text className="text-sm text-white/70 mt-1 text-center">
              {errorMessage ?? "Please try again."}
            </Text>
            <Pressable
              onPress={() => void handleClose()}
              className="mt-5 bg-white rounded-full px-5 py-2.5"
            >
              <Text className="text-sm font-semibold text-[#0b0e0d]">Back to chat</Text>
            </Pressable>
          </View>
        ) : null}

        {pending ? (
          <View className="absolute inset-0 bg-black/60 items-center justify-center px-6">
            <View className="w-full max-w-md bg-card rounded-3xl p-5">
              <Text className="text-base font-semibold text-foreground mb-3">
                Confirm this entry
              </Text>
              <PendingApprovalCard
                entry={pending}
                language={language}
                resolved={pending.resolved}
                busy={approvalBusy}
                onApprove={() => void respondToApproval("yes")}
                onReject={() => void respondToApproval("no")}
              />
            </View>
          </View>
        ) : null}

        {phase === "live" ? (
          <View className="absolute left-0 right-0 bottom-0 px-6 pb-6 items-center">
            <Text className="text-xs text-white/70 mb-3">
              {recorder.isProcessing
                ? "Sending…"
                : isSending
                  ? "Thinking…"
                  : recorder.isRecording
                    ? "Listening — tap to send"
                    : "Tap the mic and speak"}
            </Text>
            <Pressable
              onPress={() => void recorder.toggleRecording(handleUtterance)}
              disabled={busy || Boolean(pending)}
              hitSlop={12}
              accessibilityRole="button"
              accessibilityLabel={recorder.isRecording ? "Stop and send" : "Start speaking"}
              className={`w-20 h-20 rounded-full items-center justify-center ${
                recorder.isRecording ? "bg-red-500" : "bg-primary"
              } ${busy || pending ? "opacity-60" : ""}`}
            >
              {busy ? (
                <ActivityIndicator size="small" color="#ffffff" />
              ) : (
                <Ionicons
                  name={recorder.isRecording ? "stop" : "mic"}
                  size={34}
                  color="#ffffff"
                />
              )}
            </Pressable>
          </View>
        ) : null}
      </View>
    </SafeAreaView>
  );
}
