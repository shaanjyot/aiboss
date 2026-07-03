import { useState } from "react";
import {
  View,
  Text,
  TextInput,
  Pressable,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Alert,
} from "react-native";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "@/contexts/AuthContext";

export default function ForgotPasswordScreen() {
  const { resetPassword } = useAuth();
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleReset() {
    if (!email.trim()) {
      Alert.alert("Email required", "Enter the email on your account.");
      return;
    }

    setSubmitting(true);
    try {
      await resetPassword(email.trim().toLowerCase());
      Alert.alert(
        "Check your email",
        "If an account exists, you will receive a password reset link.",
        [{ text: "OK", onPress: () => router.back() }],
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Reset failed.";
      Alert.alert("Reset failed", message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <SafeAreaView className="flex-1 bg-background">
      <KeyboardAvoidingView
        className="flex-1 px-6 justify-center"
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <Text className="text-3xl font-semibold text-foreground tracking-tight">
          Reset password
        </Text>
        <Text className="text-base text-muted mt-2 mb-8">
          We will email you a link to choose a new password.
        </Text>

        <View>
          <Text className="text-sm font-medium text-foreground mb-2">Email</Text>
          <TextInput
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
            placeholder="you@business.com"
            className="bg-card border border-border rounded-xl px-4 py-3.5 text-base text-foreground"
            placeholderTextColor="#6b6b6b"
          />
        </View>

        <Pressable
          onPress={() => void handleReset()}
          disabled={submitting}
          className="mt-8 bg-primary rounded-xl py-4 items-center active:opacity-90"
        >
          {submitting ? (
            <ActivityIndicator color="#ffffff" />
          ) : (
            <Text className="text-white font-semibold text-base">Send reset link</Text>
          )}
        </Pressable>

        <Pressable onPress={() => router.back()} className="mt-6 items-center">
          <Text className="text-primary">Back to sign in</Text>
        </Pressable>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
