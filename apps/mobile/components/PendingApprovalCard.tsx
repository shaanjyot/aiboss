import { View, Text, Pressable, ActivityIndicator } from "react-native";
import { getApprovalLabels, type SupportedLanguage } from "@aiboss/shared";
import { LedgerEntryCard, type LedgerEntryPreview } from "@/components/LedgerEntryCard";

interface PendingApprovalCardProps {
  entry: LedgerEntryPreview;
  language: SupportedLanguage;
  resolved?: boolean;
  busy?: boolean;
  showActions?: boolean;
  onApprove: () => void;
  onReject: () => void;
}

export function PendingApprovalCard({
  entry,
  language,
  resolved = false,
  busy = false,
  showActions = true,
  onApprove,
  onReject,
}: PendingApprovalCardProps) {
  const labels = getApprovalLabels(language);

  return (
    <View>
      <LedgerEntryCard entry={entry} variant="pending" />
      {!resolved && showActions ? (
        <View className="flex-row gap-2 mt-3">
          <Pressable
            onPress={onApprove}
            disabled={busy}
            className="flex-1 bg-primary rounded-xl py-2.5 items-center flex-row justify-center gap-1.5"
          >
            {busy ? (
              <ActivityIndicator size="small" color="#ffffff" />
            ) : (
              <>
                <Text className="text-sm font-semibold text-white">{labels.approve}</Text>
              </>
            )}
          </Pressable>
          <Pressable
            onPress={onReject}
            disabled={busy}
            className="flex-1 bg-muted/20 border border-border rounded-xl py-2.5 items-center"
          >
            <Text className="text-sm font-semibold text-foreground">{labels.reject}</Text>
          </Pressable>
        </View>
      ) : (
        <Text className="text-xs text-muted mt-2">Response recorded.</Text>
      )}
    </View>
  );
}
