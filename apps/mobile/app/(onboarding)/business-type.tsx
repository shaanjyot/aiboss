import { useState } from "react";
import { View, Text, Pressable, ScrollView } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { BUSINESS_TYPES, type BusinessType } from "@aiboss/shared";
import AsyncStorage from "@react-native-async-storage/async-storage";

export default function BusinessTypeScreen() {
  const [selected, setSelected] = useState<BusinessType>("dealer");

  async function handleContinue() {
    await AsyncStorage.setItem("aiboss_business_type", selected);
    router.push("/(onboarding)/business-setup");
  }

  return (
    <SafeAreaView className="flex-1 bg-background">
      <View className="px-6 pt-8 pb-4">
        <Text className="text-sm text-primary font-medium">Step 2 of 4</Text>
        <Text className="text-2xl font-semibold text-foreground mt-2 tracking-tight">
          What kind of business do you run?
        </Text>
      </View>

      <ScrollView className="flex-1 px-6" contentInsetAdjustmentBehavior="automatic">
        <View className="gap-2 pb-6">
          {BUSINESS_TYPES.map((type) => {
            const isSelected = selected === type.value;
            return (
              <Pressable
                key={type.value}
                onPress={() => setSelected(type.value)}
                className={`flex-row items-center justify-between px-5 py-4 rounded-xl border ${
                  isSelected
                    ? "bg-primary/5 border-primary"
                    : "bg-card border-border"
                }`}
              >
                <Text
                  className={`text-base ${
                    isSelected ? "text-primary font-semibold" : "text-foreground"
                  }`}
                >
                  {type.label}
                </Text>
                {isSelected && (
                  <Ionicons name="checkmark-circle" size={20} color="#0d7a5f" />
                )}
              </Pressable>
            );
          })}
        </View>
      </ScrollView>

      <View className="px-6 pb-8">
        <Pressable
          onPress={handleContinue}
          className="bg-primary rounded-xl py-4 items-center active:opacity-90"
        >
          <Text className="text-white font-semibold text-base">Continue</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}
