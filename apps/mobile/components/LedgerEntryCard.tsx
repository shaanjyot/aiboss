import { View, Text } from "react-native";
import { Ionicons } from "@expo/vector-icons";

export interface LedgerEntryPreview {
  id?: string;
  date?: string;
  description: string;
  type: string;
  amount: number;
  account: string;
}

function formatAmount(amount: number): string {
  if (amount >= 100000) return `₹${(amount / 100000).toFixed(1)}L`;
  if (amount >= 1000) return `₹${(amount / 1000).toFixed(1)}K`;
  return `₹${Math.round(amount)}`;
}

interface LedgerEntryCardProps {
  entry: LedgerEntryPreview;
  variant?: "recorded" | "pending";
}

export function LedgerEntryCard({ entry, variant = "recorded" }: LedgerEntryCardProps) {
  const isPending = variant === "pending";

  return (
    <View
      className={`mt-3 rounded-xl border p-3 ${
        isPending ? "border-amber-300 bg-amber-50/80" : "border-primary/20 bg-primary/5"
      }`}
    >
      <View className="flex-row items-center justify-between">
        <View className="flex-row items-center gap-1.5">
          <Ionicons
            name={isPending ? "help-circle-outline" : "checkmark-circle-outline"}
            size={16}
            color={isPending ? "#b45309" : "#0d7a5f"}
          />
          <Text className="text-[11px] font-semibold uppercase text-primary">
            {isPending ? "Awaiting approval" : "Ledger entry"}
          </Text>
        </View>
        <Text className="text-sm font-semibold text-foreground">
          {formatAmount(entry.amount)}
        </Text>
      </View>
      <Text className="text-sm text-foreground mt-2">{entry.description}</Text>
      <View className="flex-row items-center gap-2 mt-2">
        <View className="bg-primary/10 px-2 py-0.5 rounded">
          <Text className="text-[10px] text-primary uppercase">{entry.type}</Text>
        </View>
        <Text className="text-xs text-muted">{entry.account}</Text>
      </View>
    </View>
  );
}
