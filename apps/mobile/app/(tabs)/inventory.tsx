import { View, Text } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function InventoryScreen() {
  return (
    <SafeAreaView className="flex-1 bg-background items-center justify-center px-6">
      <Text className="text-lg font-semibold text-foreground">Inventory</Text>
      <Text className="text-sm text-muted mt-2 text-center">
        Stock levels, movements, and low-stock alerts will appear here.
      </Text>
    </SafeAreaView>
  );
}
