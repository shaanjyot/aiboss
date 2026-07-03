import { View, Text, Pressable } from "react-native";
import { SUPPORTED_LANGUAGES, type VoiceLanguagePreference } from "@aiboss/shared";

export function LanguageSelector(props: {
  value: VoiceLanguagePreference;
  onChange: (code: VoiceLanguagePreference) => void;
}) {
  return (
    <View className="flex-row flex-wrap gap-3">
      {SUPPORTED_LANGUAGES.map((lang) => {
        const isSelected = props.value === lang.code;
        return (
          <Pressable
            key={lang.code}
            onPress={() => props.onChange(lang.code as VoiceLanguagePreference)}
            className={`px-4 py-3 rounded-xl border ${
              isSelected ? "bg-primary/10 border-primary" : "bg-card border-border"
            }`}
          >
            <Text
              className={`text-base font-medium ${
                isSelected ? "text-primary" : "text-foreground"
              }`}
            >
              {lang.native}
            </Text>
            <Text className="text-xs text-muted mt-0.5">{lang.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function LanguageSelectorCompact(props: {
  value: VoiceLanguagePreference;
  onChange: (code: VoiceLanguagePreference) => void;
}) {
  return (
    <View className="flex-row flex-wrap gap-2">
      {SUPPORTED_LANGUAGES.map((lang) => {
        const isSelected = props.value === lang.code;
        return (
          <Pressable
            key={lang.code}
            onPress={() => props.onChange(lang.code as VoiceLanguagePreference)}
            className={`px-3 py-2 rounded-full border ${
              isSelected ? "bg-primary/10 border-primary" : "bg-card border-border"
            }`}
          >
            <Text
              className={`text-xs font-medium ${
                isSelected ? "text-primary" : "text-foreground"
              }`}
            >
              {lang.native}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
