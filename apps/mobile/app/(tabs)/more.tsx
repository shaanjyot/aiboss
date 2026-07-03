import { useEffect, useState } from "react";
import {
  View,
  Text,
  TextInput,
  Pressable,
  ScrollView,
  ActivityIndicator,
  Alert,
} from "react-native";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { getLanguageLabel, type VoiceLanguagePreference } from "@aiboss/shared";
import { useAuth } from "@/contexts/AuthContext";
import { LanguageSelectorCompact } from "@/components/LanguageSelector";
import { updateProfile } from "@/lib/api/client";
import { getBusinessProfile, getLanguagePreference, setLanguagePreference } from "@/lib/storage";

export default function MoreScreen() {
  const { user, me, signOut, refreshMe } = useAuth();
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phone, setPhone] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [language, setLanguage] = useState<VoiceLanguagePreference>("auto");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    void (async () => {
      const local = await getBusinessProfile();
      const preference = await getLanguagePreference();
      setLanguage(preference);
      setFirstName(me?.profile.first_name ?? "");
      setLastName(me?.profile.last_name ?? "");
      setPhone(me?.profile.phone ?? local?.phone ?? "");
      setBusinessName(local?.name ?? me?.businesses[0]?.name ?? "");
    })();
  }, [me]);

  async function handleSave() {
    setSaving(true);
    try {
      await setLanguagePreference(language);
      await updateProfile({
        firstName: firstName.trim() || undefined,
        lastName: lastName.trim() || undefined,
        phone: phone.trim() || undefined,
      });
      await refreshMe();
      Alert.alert("Saved", "Your profile has been updated.");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not save profile.";
      Alert.alert("Save failed", message);
    } finally {
      setSaving(false);
    }
  }

  async function handleLogout() {
    Alert.alert("Sign out", "You will need to sign in again to use AI BOSS.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Sign out",
        style: "destructive",
        onPress: () => {
          void (async () => {
            await signOut();
            router.replace("/(auth)/login");
          })();
        },
      },
    ]);
  }

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top"]}>
      <ScrollView className="flex-1 px-6 py-6" keyboardShouldPersistTaps="handled">
        <Text className="text-2xl font-semibold text-foreground">Profile</Text>
        <Text className="text-sm text-muted mt-1 mb-6">
          Manage your account and business details.
        </Text>

        <View className="gap-4">
          <ProfileField label="Email" value={user?.email ?? ""} editable={false} />
          <ProfileField label="First name" value={firstName} onChangeText={setFirstName} />
          <ProfileField label="Last name" value={lastName} onChangeText={setLastName} />
          <ProfileField label="Phone" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
          <ProfileField label="Business" value={businessName} editable={false} />
        </View>

        <View className="mt-8">
          <Text className="text-sm font-medium text-foreground mb-1">Voice language</Text>
          <Text className="text-xs text-muted mb-3">
            Current: {getLanguageLabel(language)}. Automatic uses Sarvam to detect Indian languages.
          </Text>
          <LanguageSelectorCompact value={language} onChange={setLanguage} />
        </View>

        <Pressable
          onPress={() => void handleSave()}
          disabled={saving}
          className="mt-6 bg-primary rounded-xl py-4 items-center active:opacity-90"
        >
          {saving ? (
            <ActivityIndicator color="#ffffff" />
          ) : (
            <Text className="text-white font-semibold text-base">Save profile</Text>
          )}
        </Pressable>

        <Pressable
          onPress={() => void handleLogout()}
          className="mt-4 border border-border rounded-xl py-4 items-center"
        >
          <Text className="text-red-600 font-medium">Sign out</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

function ProfileField({
  label,
  value,
  onChangeText,
  editable = true,
  keyboardType,
}: {
  label: string;
  value: string;
  onChangeText?: (value: string) => void;
  editable?: boolean;
  keyboardType?: "default" | "phone-pad";
}) {
  return (
    <View>
      <Text className="text-sm font-medium text-foreground mb-2">{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        editable={editable}
        keyboardType={keyboardType}
        className={`bg-card border border-border rounded-xl px-4 py-3.5 text-base ${
          editable ? "text-foreground" : "text-muted"
        }`}
        placeholderTextColor="#6b6b6b"
      />
    </View>
  );
}
