import { useState } from "react";
import { View, Text, Pressable, ActivityIndicator, Alert } from "react-native";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useAuth } from "@/contexts/AuthContext";
import { ApiError } from "@/lib/api/client";
import { syncLocalBusinessToServer } from "@/lib/auth/migrate-business";

const CHALLENGES = [
  "Missing records that hide real profit",
  "Inventory leakage across godowns",
  "Vendor costs rising without notice",
  "Collections delayed by weeks",
  "Hidden expenses in transport and packaging",
];

export default function EducationScreen() {
  const { refreshMe } = useAuth();
  const [finishing, setFinishing] = useState(false);

  async function handleFinish() {
    setFinishing(true);
    try {
      await syncLocalBusinessToServer();
      await refreshMe();
      await AsyncStorage.setItem("aiboss_onboarded", "true");
      router.replace("/(tabs)");
    } catch (error) {
      const message =
        error instanceof ApiError
          ? error.message
          : error instanceof Error
            ? error.message
            : "Could not link your business.";
      Alert.alert("Setup incomplete", message);
    } finally {
      setFinishing(false);
    }
  }

  return (
    <SafeAreaView className="flex-1 bg-background">
      <View className="flex-1 px-6 pt-8">
        <Text className="text-sm text-primary font-medium">Step 4 of 4</Text>
        <Text className="text-2xl font-semibold text-foreground mt-2 tracking-tight leading-tight">
          Why businesses lose money
        </Text>
        <Text className="text-base text-muted mt-3 leading-relaxed">
          AI BOSS watches for these patterns automatically — so you do not have to.
        </Text>

        <View className="mt-8 gap-4">
          {CHALLENGES.map((item) => (
            <View key={item} className="flex-row gap-3 items-start">
              <View className="w-2 h-2 rounded-full bg-primary mt-2" />
              <Text className="flex-1 text-base text-foreground leading-relaxed">
                {item}
              </Text>
            </View>
          ))}
        </View>

        <View className="mt-10 rounded-2xl bg-primary/5 border border-primary/20 p-5">
          <Text className="text-base font-medium text-foreground">
            Just tell AI BOSS what happened.
          </Text>
          <Text className="text-sm text-muted mt-2 leading-relaxed">
            Purchases, sales, expenses — by voice, chat, or WhatsApp. No menus required.
          </Text>
        </View>
      </View>

      <View className="px-6 pb-8">
        <Pressable
          onPress={() => void handleFinish()}
          disabled={finishing}
          className="bg-primary rounded-xl py-4 items-center active:opacity-90"
        >
          {finishing ? (
            <ActivityIndicator color="#ffffff" />
          ) : (
            <Text className="text-white font-semibold text-base">Start using AI BOSS</Text>
          )}
        </Pressable>
      </View>
    </SafeAreaView>
  );
}
