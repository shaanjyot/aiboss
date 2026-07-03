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

export default function LoginScreen() {
  const { signIn } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleLogin() {
    if (!email.trim() || password.length < 6) {
      Alert.alert("Missing details", "Enter your email and password (min 6 characters).");
      return;
    }

    setSubmitting(true);
    try {
      await signIn(email.trim().toLowerCase(), password);
      router.replace("/");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Sign in failed.";
      Alert.alert("Sign in failed", message);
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
          Welcome back
        </Text>
        <Text className="text-base text-muted mt-2 mb-8">
          Sign in to sync your business data securely.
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
            placeholder="••••••••"
          />
        </View>

        <Link href="/(auth)/forgot-password" asChild>
          <Pressable className="mt-4 self-end">
            <Text className="text-sm text-primary">Forgot password?</Text>
          </Pressable>
        </Link>

        <Pressable
          onPress={() => void handleLogin()}
          disabled={submitting}
          className="mt-8 bg-primary rounded-xl py-4 items-center active:opacity-90"
        >
          {submitting ? (
            <ActivityIndicator color="#ffffff" />
          ) : (
            <Text className="text-white font-semibold text-base">Sign in</Text>
          )}
        </Pressable>

        <View className="flex-row justify-center mt-6 gap-1">
          <Text className="text-muted">New to AI BOSS?</Text>
          <Link href="/(auth)/signup" asChild>
            <Pressable>
              <Text className="text-primary font-medium">Create account</Text>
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
