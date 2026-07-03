import { useState } from "react";
import { View, Text, Pressable, TextInput, ScrollView, KeyboardAvoidingView, Platform } from "react-native";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";

import { saveBusinessProfile } from "@/lib/storage";

export default function BusinessSetupScreen() {
  const [name, setName] = useState("");
  const [gst, setGst] = useState("");
  const [phone, setPhone] = useState("");

  async function handleContinue() {
    await saveBusinessProfile({ name, gst, phone });
    router.push("/(onboarding)/education");
  }

  const canContinue = name.length >= 2 && phone.length >= 10;

  return (
    <SafeAreaView className="flex-1 bg-background">
      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <View className="px-6 pt-8 pb-4">
          <Text className="text-sm text-primary font-medium">Step 3 of 4</Text>
          <Text className="text-2xl font-semibold text-foreground mt-2 tracking-tight">
            Set up your business
          </Text>
        </View>

        <ScrollView
          className="flex-1 px-6"
          contentInsetAdjustmentBehavior="automatic"
          keyboardShouldPersistTaps="handled"
        >
          <View className="gap-5 pb-6">
            <Field label="Business Name" value={name} onChangeText={setName} placeholder="Ramesh Traders" />
            <Field label="GST Number" value={gst} onChangeText={setGst} placeholder="22AAAAA0000A1Z5" />
            <Field label="Phone" value={phone} onChangeText={setPhone} placeholder="9876543210" keyboardType="phone-pad" />
            <View className="rounded-xl border border-dashed border-border bg-card p-6 items-center">
              <Text className="text-muted text-sm">Tap to upload logo</Text>
            </View>
          </View>
        </ScrollView>

        <View className="px-6 pb-8">
          <Pressable
            onPress={handleContinue}
            disabled={!canContinue}
            className={`rounded-xl py-4 items-center ${
              canContinue ? "bg-primary active:opacity-90" : "bg-border"
            }`}
          >
            <Text className={`font-semibold text-base ${canContinue ? "text-white" : "text-muted"}`}>
              Continue
            </Text>
          </Pressable>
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
  keyboardType,
}: {
  label: string;
  value: string;
  onChangeText: (t: string) => void;
  placeholder?: string;
  keyboardType?: "default" | "phone-pad";
}) {
  return (
    <View>
      <Text className="text-sm font-medium text-foreground mb-2">{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        keyboardType={keyboardType}
        className="bg-card border border-border rounded-xl px-4 py-3.5 text-base text-foreground"
        placeholderTextColor="#6b6b6b"
      />
    </View>
  );
}
