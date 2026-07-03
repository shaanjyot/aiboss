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
import { Link, router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "@/contexts/AuthContext";

export default function SignupScreen() {
  const { signUp } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSignup() {
    if (!email.trim() || password.length < 6) {
      Alert.alert("Missing details", "Enter email and a password with at least 6 characters.");
      return;
    }

    setSubmitting(true);
    try {
      await signUp(email.trim().toLowerCase(), password);
      Alert.alert(
        "Account created",
        "Check your email if confirmation is required, then sign in.",
        [{ text: "Continue", onPress: () => router.replace("/(onboarding)/language") }],
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Sign up failed.";
      Alert.alert("Sign up failed", message);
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
          Create your account
        </Text>
        <Text className="text-base text-muted mt-2 mb-8">
          One login for voice, chat, and inventory across devices.
        </Text>

        <View className="gap-4">
          <Field
            label="Email"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
            placeholder="you@business.com"
          />
          <Field
            label="Password"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            placeholder="At least 6 characters"
          />
        </View>

        <Pressable
          onPress={() => void handleSignup()}
          disabled={submitting}
          className="mt-8 bg-primary rounded-xl py-4 items-center active:opacity-90"
        >
          {submitting ? (
            <ActivityIndicator color="#ffffff" />
          ) : (
            <Text className="text-white font-semibold text-base">Create account</Text>
          )}
        </Pressable>

        <View className="flex-row justify-center mt-6 gap-1">
          <Text className="text-muted">Already have an account?</Text>
          <Link href="/(auth)/login" asChild>
            <Pressable>
              <Text className="text-primary font-medium">Sign in</Text>
            </Pressable>
          </Link>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Field({
  label,
  value,
  onChangeText,
  placeholder,
  secureTextEntry,
  autoCapitalize,
  keyboardType,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
  secureTextEntry?: boolean;
  autoCapitalize?: "none" | "sentences";
  keyboardType?: "default" | "email-address";
}) {
  return (
    <View>
      <Text className="text-sm font-medium text-foreground mb-2">{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        secureTextEntry={secureTextEntry}
        autoCapitalize={autoCapitalize}
        keyboardType={keyboardType}
        className="bg-card border border-border rounded-xl px-4 py-3.5 text-base text-foreground"
        placeholderTextColor="#6b6b6b"
      />
    </View>
  );
}
