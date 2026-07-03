import { useEffect } from "react";
import { Stack, router } from "expo-router";
import { useAuth } from "@/contexts/AuthContext";

export default function OnboardingLayout() {
  const { loading, session } = useAuth();

  useEffect(() => {
    if (loading) return;
    if (!session) {
      router.replace("/(auth)/login");
    }
  }, [loading, session]);

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="language" />
      <Stack.Screen name="business-type" />
      <Stack.Screen name="business-setup" />
      <Stack.Screen name="education" />
    </Stack>
  );
}
