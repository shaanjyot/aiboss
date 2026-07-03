import { useEffect } from "react";
import { View, Text, ActivityIndicator } from "react-native";
import { router } from "expo-router";
import * as Speech from "expo-speech";
import { APP_NAME, APP_TAGLINE, APP_VOICE_GREETING } from "@aiboss/shared";
import { useAuth } from "@/contexts/AuthContext";
import { fetchMe } from "@/lib/api/client";
import { syncBusinessFromMe } from "@/lib/auth/migrate-business";

export default function SplashScreen() {
  const { loading, session } = useAuth();

  useEffect(() => {
    if (loading) return;

    async function routeUser() {
      Speech.speak(APP_VOICE_GREETING, { language: "en-IN", rate: 0.9 });
      await new Promise((resolve) => setTimeout(resolve, 1200));

      if (!session) {
        router.replace("/(auth)/login");
        return;
      }

      try {
        const current = await fetchMe();
        if (current.businesses.length > 0) {
          await syncBusinessFromMe(current.businesses);
          router.replace("/(tabs)");
          return;
        }
      } catch {
        router.replace("/(auth)/login");
        return;
      }

      router.replace("/(onboarding)/language");
    }

    void routeUser();
  }, [loading, session]);

  return (
    <View className="flex-1 bg-background items-center justify-center px-8">
      <View className="w-16 h-16 rounded-2xl bg-primary items-center justify-center mb-6">
        <Text className="text-white text-xl font-bold">AB</Text>
      </View>
      <Text className="text-3xl font-semibold text-foreground tracking-tight">
        {APP_NAME}
      </Text>
      <Text className="text-base text-muted mt-3 text-center leading-relaxed">
        {APP_TAGLINE}
      </Text>
      <ActivityIndicator className="mt-10" color="#0d7a5f" />
    </View>
  );
}
