import { useCallback, useRef, useState } from "react";
import { Alert } from "react-native";
import { useBargeInMonitor } from "@/hooks/useBargeInMonitor";
import { useDailyVoiceRoom } from "@/hooks/useDailyVoiceRoom";
import { useHandsFreeRecorder } from "@/hooks/useHandsFreeRecorder";
import { useVoiceSpeak } from "@/hooks/useVoiceSpeak";
import {
  ApiError,
  createVoiceSession,
  sendChatMessage,
  stopVoiceSession,
  transcribeAudio,
  type ChatResponse,
} from "@/lib/api/client";
import { pickLocalFiller, splitVoiceChunks } from "@/lib/voice/filler-engine";
import {
  dailyUnavailableMessage,
  isDailyNativeAvailable,
} from "@/lib/voice/daily-native";
import { recordingMimeType } from "@/lib/voice/audio";
import type { VoiceAgentEvent } from "@/lib/voice/events";
import { voiceEventToTimeline, type TimelineEntry } from "@/lib/voice/events";
import {
  agentStateLabel,
  type AgentState,
} from "@/lib/voice/agent-states";
import type { ChatMessage } from "@/types/chat";
import { toChatHistory } from "@/types/chat";
import {
  applyMetricsToSnapshot,
  clearConversationId,
  getBusinessProfile,
  getConversationId,
  getLanguagePreference,
  setSessionActiveLanguage,
  setConversationId,
  updateInsightFromMessage,
} from "@/lib/storage";
import { resolveVoiceLanguage } from "@aiboss/shared";

function nextId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function useRealtimeVoice(options?: {
  speakReplies?: boolean;
  onAssistantReply?: (text: string, response?: ChatResponse) => void;
  onUserTranscript?: (text: string) => void;
  onMetricsUpdated?: (metrics: Array<{ label: string; value: string }>) => void;
  getHistory?: () => ChatMessage[];
}) {
  const speakReplies = options?.speakReplies ?? true;
  const handsFree = useHandsFreeRecorder();
  const daily = useDailyVoiceRoom();
  const { speak, speakStreaming, stop } = useVoiceSpeak();
  const bargeIn = useBargeInMonitor(() => {
    stop();
    void bargeIn.stopMonitoring();
  });

  const [events, setEvents] = useState<VoiceAgentEvent[]>([]);
  const [timeline, setTimeline] = useState<TimelineEntry[]>([]);
  const [agentState, setAgentState] = useState<AgentState>("idle");
  const [isPipelineBusy, setIsPipelineBusy] = useState(false);
  const [isLive, setIsLive] = useState(false);
  const [transportMode, setTransportMode] = useState<"daily-webrtc" | "rest">("rest");
  const sessionRef = useRef<string | null>(null);
  const liveRef = useRef(false);
  const longWaitTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const statusMessage =
    transportMode === "daily-webrtc" && daily.isConnected
      ? "Connected — speak naturally. AI BOSS is listening via WebRTC."
      : agentStateLabel(agentState);

  const pushEvent = useCallback((event: VoiceAgentEvent) => {
    setEvents((prev) => [...prev, event]);
    const entry = voiceEventToTimeline(event, nextId());
    if (entry) {
      setTimeline((prev) => [...prev, entry]);
    }
  }, []);

  const clearLongWaitTimer = useCallback(() => {
    if (longWaitTimerRef.current) {
      clearTimeout(longWaitTimerRef.current);
      longWaitTimerRef.current = null;
    }
  }, []);

  const speakWithFillers = useCallback(
    async (response: ChatResponse) => {
      if (!speakReplies) return;

      await bargeIn.startMonitoring();

      try {
        const serverFillers = response.fillers ?? [];
        for (const filler of serverFillers.slice(0, 2)) {
          if (!liveRef.current && !isLive) break;
          pushEvent({ type: "tts_started" });
          setAgentState("speaking");
          await speak(filler);
        }

        const chunks =
          response.voiceChunks && response.voiceChunks.length > 0
            ? response.voiceChunks
            : splitVoiceChunks(response.message);

        pushEvent({ type: "tts_started" });
        setAgentState("speaking");
        await speakStreaming(chunks);
        pushEvent({ type: "tts_completed" });
      } finally {
        await bargeIn.stopMonitoring();
      }
    },
    [bargeIn, isLive, pushEvent, speak, speakStreaming, speakReplies],
  );

  const processUtterance = useCallback(
    async (uri: string) => {
      const profile = await getBusinessProfile();
      if (!profile) {
        Alert.alert(
          "Business profile missing",
          "Complete onboarding to set your business name and phone number.",
        );
        return;
      }

      const languagePreference = await getLanguagePreference();
      setIsPipelineBusy(true);
      clearLongWaitTimer();

      longWaitTimerRef.current = setTimeout(() => {
        if (speakReplies && liveRef.current) {
          void speak(pickLocalFiller("long_wait"));
        }
      }, 2000);

      try {
        pushEvent({ type: "transcription_started" });
        setAgentState("transcribing");
        if (speakReplies) {
          await speak(pickLocalFiller("short"));
        }

        const transcript = await transcribeAudio({
          uri,
          mimeType: recordingMimeType(),
          language: languagePreference,
        });

        const text = transcript.text.trim();
        if (!text) return;

        const activeLanguage = resolveVoiceLanguage(
          languagePreference,
          transcript.detectedLanguage ?? transcript.language,
        );
        setSessionActiveLanguage(activeLanguage);

        pushEvent({ type: "transcription_completed", text });
        options?.onUserTranscript?.(text);

        pushEvent({ type: "agent_processing" });
        setAgentState("working_on_it");
        if (speakReplies) {
          await speak(pickLocalFiller("processing"));
        }

        const conversationId = await getConversationId();
        const history = options?.getHistory?.() ?? [];
        const response = await sendChatMessage({
          businessId: profile.id,
          message: text,
          language: languagePreference,
          detectedLanguage: transcript.detectedLanguage ?? transcript.language,
          channel: "voice",
          conversationId,
          history: toChatHistory(history),
        });

        clearLongWaitTimer();

        if (response.conversationId) {
          await setConversationId(response.conversationId);
        }

        if (response.activeLanguage) {
          setSessionActiveLanguage(
            resolveVoiceLanguage(languagePreference, response.activeLanguage),
          );
        }

        if (response.type === "cancelled") {
          await clearConversationId();
          setAgentState("completed");
          options?.onAssistantReply?.(response.message, response);
          await speakWithFillers(response);
          if (response.endSession) {
            liveRef.current = false;
            setIsLive(false);
            await handsFree.stopListening();
            await daily.leaveRoom();
          }
          return;
        }

        if (response.type === "confirmation") {
          setAgentState("awaiting_confirmation");
        }

        if (response.metrics?.length) {
          pushEvent({ type: "inventory_creating" });
          setAgentState("creating_transaction");
          await applyMetricsToSnapshot(response.metrics);
          options?.onMetricsUpdated?.(response.metrics);
          pushEvent({ type: "inventory_created" });
          pushEvent({ type: "report_updated" });
        }

        setAgentState("generating_response");
        await updateInsightFromMessage(response.message);
        options?.onAssistantReply?.(response.message, response);
        await speakWithFillers(response);
        setAgentState("completed");
      } catch (error) {
        clearLongWaitTimer();
        setAgentState("error");
        const message =
          error instanceof ApiError
            ? error.message
            : error instanceof Error
              ? error.message
              : "Voice request failed.";
        pushEvent({ type: "error", message });
        Alert.alert("Voice error", message);
      } finally {
        setIsPipelineBusy(false);
        if (liveRef.current) {
          setAgentState("listening");
        } else {
          setAgentState("idle");
        }
      }
    },
    [clearLongWaitTimer, options, pushEvent, speak, speakReplies, speakWithFillers],
  );

  const runRestLoop = useCallback(async () => {
    setTransportMode("rest");
    while (liveRef.current) {
      setAgentState("listening");
      const uri = await handsFree.captureUtterance();
      if (!liveRef.current) break;
      if (!uri) continue;
      stop();
      await processUtterance(uri);
    }
    setAgentState("idle");
  }, [handsFree, processUtterance, stop]);

  const startDailySession = useCallback(async () => {
    const profile = await getBusinessProfile();
    if (!profile) {
      Alert.alert("Business profile missing", "Complete onboarding first.");
      return false;
    }

    if (!isDailyNativeAvailable()) {
      console.info(dailyUnavailableMessage());
      setTransportMode("rest");
      void runRestLoop();
      return true;
    }

    const languagePreference = await getLanguagePreference();
    setAgentState("listening");
    setIsPipelineBusy(true);

    try {
      const session = await createVoiceSession({
        businessId: profile.id,
        language: languagePreference,
      });

      sessionRef.current = session.sessionId;
      pushEvent({ type: "session_started", sessionId: session.sessionId });

      if (session.pipeline.transport === "daily-webrtc" && session.roomUrl) {
        try {
          await daily.joinRoom({
            roomUrl: session.roomUrl,
            token: session.token,
            sessionId: session.sessionId,
          });
          setTransportMode("daily-webrtc");
          setAgentState("listening");
          return true;
        } catch (dailyError) {
          console.warn("Daily join failed, falling back to REST:", dailyError);
        }
      }

      setTransportMode("rest");
      void runRestLoop();
      return true;
    } catch (error) {
      const message =
        error instanceof ApiError
          ? error.message
          : error instanceof Error
            ? error.message
            : "Could not start voice session.";
      Alert.alert("Voice session failed", message);
      return false;
    } finally {
      setIsPipelineBusy(false);
    }
  }, [daily, pushEvent, runRestLoop]);

  const stopLiveVoice = useCallback(async () => {
    liveRef.current = false;
    handsFree.listeningRef.current = false;
    setIsLive(false);
    await handsFree.stopListening();
    stop();
    await bargeIn.stopMonitoring();
    clearLongWaitTimer();
    await daily.leaveRoom();

    if (sessionRef.current) {
      try {
        await stopVoiceSession({ sessionId: sessionRef.current });
      } catch {
        // Best-effort server teardown
      }
      sessionRef.current = null;
    }

    setTransportMode("rest");
    setAgentState("idle");
  }, [bargeIn, clearLongWaitTimer, daily, handsFree, stop]);

  const toggleLiveVoice = useCallback(async () => {
    if (liveRef.current) {
      await stopLiveVoice();
      return;
    }

    const allowed = await handsFree.ensurePermission();
    if (!allowed) return;

    liveRef.current = true;
    handsFree.listeningRef.current = true;
    setIsLive(true);

    const started = await startDailySession();
    if (!started) {
      liveRef.current = false;
      setIsLive(false);
    }
  }, [handsFree, startDailySession, stopLiveVoice]);

  const endConversation = useCallback(async () => {
    await stopLiveVoice();
    await clearConversationId();
    setAgentState("completed");
    return "Conversation ended. Tap the mic when you're ready to continue.";
  }, [stopLiveVoice]);

  const clearTimeline = useCallback(() => {
    setEvents([]);
    setTimeline([]);
    if (!isLive) {
      setAgentState("idle");
    }
  }, [isLive]);

  return {
    permission: handsFree.permission,
    refreshPermission: handsFree.refreshPermission,
    ensurePermission: handsFree.ensurePermission,
    isRecording: isLive,
    isLive,
    isProcessing: isPipelineBusy,
    durationMillis: 0,
    events,
    timeline,
    statusMessage,
    agentState,
    transportMode,
    dailyConnectionState: daily.connectionState,
    isPipelineBusy,
    voiceBusy: isPipelineBusy || isLive,
    toggleRecording: toggleLiveVoice,
    toggleLiveVoice,
    stopLiveVoice,
    endConversation,
    clearTimeline,
    stopSpeaking: stop,
  };
}
