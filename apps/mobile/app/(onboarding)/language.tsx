import { useState } from "react";
import { View, Text, Pressable, ScrollView } from "react-native";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { type VoiceLanguagePreference } from "@aiboss/shared";
import { LanguageSelector } from "@/components/LanguageSelector";
import { setLanguagePreference } from "@/lib/storage";

export default function LanguageScreen() {
  const [selected, setSelected] = useState<VoiceLanguagePreference>("auto");

  async function handleContinue() {
    await setLanguagePreference(selected);
    router.push("/(onboarding)/business-type");
  }

  return (
    <SafeAreaView className="flex-1 bg-background">
      <View className="px-6 pt-8 pb-4">
        <Text className="text-sm text-primary font-medium">Step 1 of 4</Text>
        <Text className="text-2xl font-semibold text-foreground mt-2 tracking-tight">
          Choose your language
        </Text>
        <Text className="text-base text-muted mt-2 leading-relaxed">
          Pick Automatic to detect Hindi, English, Tamil, and other Indian languages as you speak.
        </Text>
      </View>

      <ScrollView
        className="flex-1 px-6"
        contentInsetAdjustmentBehavior="automatic"
      >
        <LanguageSelector value={selected} onChange={setSelected} />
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
