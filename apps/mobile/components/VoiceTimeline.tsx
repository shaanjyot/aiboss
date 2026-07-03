import { View, Text, ActivityIndicator } from "react-native";
import type { TimelineEntry } from "@/lib/voice/events";

interface VoiceTimelineProps {
  entries: TimelineEntry[];
  isBusy?: boolean;
}

export function VoiceTimeline({ entries, isBusy }: VoiceTimelineProps) {
  if (entries.length === 0 && !isBusy) {
    return null;
  }

  return (
    <View className="mt-3 gap-2">
      {entries.map((entry) => {
        switch (entry.kind) {
          case "user_transcript":
            return (
              <View
                key={entry.id}
                className="self-end max-w-[90%] bg-primary/10 border border-primary/20 rounded-xl px-3 py-2"
              >
                <Text className="text-xs text-muted mb-0.5">You said</Text>
                <Text className="text-sm text-foreground">{entry.text}</Text>
              </View>
            );
          case "agent_thinking":
            return (
              <View key={entry.id} className="flex-row items-center gap-2">
                <ActivityIndicator size="small" color="#0d7a5f" />
                <Text className="text-sm text-muted">Thinking…</Text>
              </View>
            );
          case "agent_status":
            return (
              <Text key={entry.id} className="text-xs text-muted">
                {entry.text}
              </Text>
            );
          case "db_action":
            return (
              <Text key={entry.id} className="text-xs text-primary">
                {entry.entity === "inventory"
                  ? "Inventory updated."
                  : "Report updated."}
              </Text>
            );
          case "agent_reply":
            return (
              <View
                key={entry.id}
                className="self-start max-w-[90%] bg-card border border-border rounded-xl px-3 py-2"
              >
                <Text className="text-sm text-foreground leading-relaxed">
                  {entry.text}
                </Text>
              </View>
            );
          case "error":
            return (
              <Text key={entry.id} className="text-xs text-red-600">
                {entry.text}
              </Text>
            );
          default: {
            const _exhaustive: never = entry;
            return _exhaustive;
          }
        }
      })}
      {isBusy ? (
        <View className="flex-row items-center gap-2">
          <ActivityIndicator size="small" color="#0d7a5f" />
          <Text className="text-sm text-muted">Working…</Text>
        </View>
      ) : null}
    </View>
  );
}
