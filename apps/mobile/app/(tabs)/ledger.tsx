import { useCallback, useState } from "react";
import { useFocusEffect } from "expo-router";
import {
  View,
  Text,
  FlatList,
  ActivityIndicator,
  Pressable,
  Modal,
  TextInput,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import {
  ApiError,
  deleteLedgerEntry,
  fetchLedger,
  updateLedgerEntry,
  type LedgerEntry,
} from "@/lib/api/client";
import { applyMetricsToSnapshot, getBusinessProfile } from "@/lib/storage";

function formatAmount(amount: number): string {
  if (amount >= 100000) return `₹${(amount / 100000).toFixed(2)}L`;
  if (amount >= 1000) return `₹${(amount / 1000).toFixed(1)}K`;
  return `₹${Math.round(amount)}`;
}

function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString(undefined, {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

export default function LedgerScreen() {
  const [entries, setEntries] = useState<LedgerEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState<LedgerEntry | null>(null);
  const [editDescription, setEditDescription] = useState("");
  const [editAmount, setEditAmount] = useState("");

  const loadLedger = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const profile = await getBusinessProfile();
      if (!profile?.id) {
        setEntries([]);
        return;
      }
      const response = await fetchLedger({ businessId: profile.id });
      setEntries(response.entries);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load ledger");
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadLedger();
    }, [loadLedger]),
  );

  function openEdit(entry: LedgerEntry) {
    setEditing(entry);
    setEditDescription(entry.description);
    setEditAmount(String(entry.amount));
  }

  function closeEdit() {
    setEditing(null);
    setEditDescription("");
    setEditAmount("");
  }

  async function handleSaveEdit() {
    if (!editing) return;
    const profile = await getBusinessProfile();
    if (!profile?.id) return;

    const amount = Number(editAmount);
    if (!editDescription.trim() || !Number.isFinite(amount) || amount <= 0) {
      Alert.alert("Invalid entry", "Enter a description and a valid amount.");
      return;
    }

    setSaving(true);
    try {
      const result = await updateLedgerEntry({
        businessId: profile.id,
        entryId: editing.id,
        description: editDescription.trim(),
        amount,
      });
      await applyMetricsToSnapshot(result.metrics);
      closeEdit();
      await loadLedger();
    } catch (err) {
      const message =
        err instanceof ApiError ? err.message : "Could not update this entry.";
      Alert.alert("Update failed", message);
    } finally {
      setSaving(false);
    }
  }

  function confirmDelete(entry: LedgerEntry) {
    Alert.alert("Delete entry?", "This will reverse the effect on your books.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () => void handleDelete(entry),
      },
    ]);
  }

  async function handleDelete(entry: LedgerEntry) {
    const profile = await getBusinessProfile();
    if (!profile?.id) return;

    setSaving(true);
    try {
      const result = await deleteLedgerEntry({
        businessId: profile.id,
        entryId: entry.id,
      });
      await applyMetricsToSnapshot(result.metrics);
      await loadLedger();
    } catch (err) {
      const message =
        err instanceof ApiError ? err.message : "Could not delete this entry.";
      Alert.alert("Delete failed", message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top"]}>
      <View className="px-6 pt-4 pb-3 border-b border-border flex-row items-center justify-between">
        <View>
          <Text className="text-2xl font-semibold text-foreground">Ledger</Text>
          <Text className="text-sm text-muted mt-1">Recent entries from AI BOSS</Text>
        </View>
        <Pressable onPress={() => void loadLedger()} hitSlop={8}>
          <Ionicons name="refresh" size={22} color="#0d7a5f" />
        </Pressable>
      </View>

      {loading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color="#0d7a5f" />
        </View>
      ) : error ? (
        <View className="flex-1 items-center justify-center px-8">
          <Text className="text-sm text-muted text-center">{error}</Text>
        </View>
      ) : entries.length === 0 ? (
        <View className="flex-1 items-center justify-center px-8">
          <Ionicons name="book-outline" size={48} color="#c4c4c4" />
          <Text className="text-base font-medium text-foreground mt-4">
            No entries yet
          </Text>
          <Text className="text-sm text-muted text-center mt-2">
            Record a purchase, sale, or expense on the home screen to populate your ledger.
          </Text>
        </View>
      ) : (
        <FlatList
          data={entries}
          keyExtractor={(item) => item.id}
          contentContainerClassName="px-6 py-4 gap-3"
          renderItem={({ item }) => (
            <View className="bg-card border border-border rounded-xl p-4">
              <View className="flex-row items-center justify-between">
                <Text className="text-xs text-muted">{formatDate(item.date)}</Text>
                <Text className="text-sm font-semibold text-foreground">
                  {formatAmount(item.amount)}
                </Text>
              </View>
              <Text className="text-sm text-foreground mt-2">{item.description}</Text>
              <View className="flex-row items-center gap-2 mt-2">
                <View className="bg-primary/10 px-2 py-0.5 rounded">
                  <Text className="text-[10px] text-primary uppercase">{item.type}</Text>
                </View>
                <Text className="text-xs text-muted">{item.account}</Text>
              </View>
              <View className="flex-row justify-end gap-3 mt-3">
                <Pressable
                  onPress={() => openEdit(item)}
                  className="flex-row items-center gap-1 px-2 py-1"
                >
                  <Ionicons name="create-outline" size={16} color="#0d7a5f" />
                  <Text className="text-xs text-primary font-medium">Edit</Text>
                </Pressable>
                <Pressable
                  onPress={() => confirmDelete(item)}
                  className="flex-row items-center gap-1 px-2 py-1"
                >
                  <Ionicons name="trash-outline" size={16} color="#b45309" />
                  <Text className="text-xs text-amber-700 font-medium">Delete</Text>
                </Pressable>
              </View>
            </View>
          )}
        />
      )}

      <Modal visible={editing !== null} animationType="slide" transparent onRequestClose={closeEdit}>
        <KeyboardAvoidingView
          className="flex-1 justify-end"
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <Pressable className="flex-1 bg-black/40" onPress={closeEdit} />
          <View className="bg-background rounded-t-3xl px-6 pt-5 pb-8 border-t border-border">
            <Text className="text-lg font-semibold text-foreground">Edit entry</Text>
            <Text className="text-sm text-muted mt-1">Books will recalculate after you save.</Text>

            <Text className="text-xs text-muted mt-4 mb-1">Description</Text>
            <TextInput
              value={editDescription}
              onChangeText={setEditDescription}
              className="bg-card border border-border rounded-xl px-3 py-3 text-base text-foreground"
              placeholder="What was this for?"
              placeholderTextColor="#6b6b6b"
            />

            <Text className="text-xs text-muted mt-4 mb-1">Amount (₹)</Text>
            <TextInput
              value={editAmount}
              onChangeText={setEditAmount}
              keyboardType="numeric"
              className="bg-card border border-border rounded-xl px-3 py-3 text-base text-foreground"
              placeholder="0"
              placeholderTextColor="#6b6b6b"
            />

            <View className="flex-row gap-3 mt-6">
              <Pressable
                onPress={closeEdit}
                className="flex-1 border border-border rounded-xl py-3 items-center"
              >
                <Text className="text-sm font-medium text-foreground">Cancel</Text>
              </Pressable>
              <Pressable
                onPress={() => void handleSaveEdit()}
                disabled={saving}
                className="flex-1 bg-primary rounded-xl py-3 items-center"
              >
                {saving ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <Text className="text-sm font-semibold text-white">Save</Text>
                )}
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}
