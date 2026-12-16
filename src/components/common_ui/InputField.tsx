import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { Control, Controller } from "react-hook-form";
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { Colors, typography } from "../../constants/theme";

interface InputProps {
  control: Control | any;
  name: string;
  label?: string;
  iconName?: string;
  placeholder?: string;
  autoCapitalize?: "words" | "characters" | "none" | "sentences";
  keyboardType?: "phone-pad" | "email-address" | "default" | "numeric";
  autoComplete?: "tel" | "email" | "name" | "password" | "given-name" | "family-name" | "off";
  secureTextEntry?: boolean;
  error?: { message: string } | any;
  maxLength?: number;
}

const InputField = ({
  control,
  name,
  error,
  label = "Label",
  iconName = "",
  placeholder = "Enter",
  autoCapitalize,
  keyboardType,
  autoComplete,
  secureTextEntry = false,
  maxLength,
}: InputProps) => {
  const [focused, setFocused] = useState(false);
  // Password fields get a show/hide eye automatically
  const [hidden, setHidden] = useState(secureTextEntry);

  return (
    <Controller
      control={control}
      name={name}
      render={({ field: { onChange, onBlur, value } }) => (
        <View style={styles.inputGroup}>
          {label ? <Text style={styles.label}>{label}</Text> : null}

          <View
            style={[
              styles.inputContainer,
              focused && styles.inputFocused,
              !!error && styles.inputError,
            ]}
          >
            {iconName ? (
              <Ionicons
                name={iconName as keyof typeof Ionicons.glyphMap}
                size={20}
                color={error ? "#ef4444" : focused ? Colors.primary : "#9ca3af"}
                style={styles.inputIcon}
              />
            ) : null}

            <TextInput
              style={styles.input}
              placeholder={placeholder}
              placeholderTextColor="#A3ABA3"
              value={value ?? ""}
              onChangeText={onChange}
              onFocus={() => setFocused(true)}
              onBlur={() => {
                setFocused(false);
                onBlur();
              }}
              autoCapitalize={autoCapitalize}
              autoComplete={autoComplete}
              keyboardType={keyboardType}
              secureTextEntry={hidden}
              maxLength={maxLength}
              autoCorrect={false}
            />

            {secureTextEntry && (
              <TouchableOpacity
                onPress={() => setHidden((h) => !h)}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                accessibilityRole="button"
                accessibilityLabel={hidden ? "Show password" : "Hide password"}
              >
                <Ionicons
                  name={hidden ? "eye-off-outline" : "eye-outline"}
                  size={20}
                  color="#9ca3af"
                />
              </TouchableOpacity>
            )}
          </View>

          {error ? (
            <View style={styles.errorRow}>
              <Ionicons name="alert-circle" size={14} color="#ef4444" />
              <Text style={styles.errorText}>{error.message}</Text>
            </View>
          ) : null}
        </View>
      )}
    />
  );
};

export default InputField;

const styles = StyleSheet.create({
  inputGroup: {
    marginBottom: 18,
  },
  label: {
    fontSize: 14,
    fontFamily: typography.semibold,
    color: Colors.textPrimary,
    marginBottom: 8,
    marginLeft: 2,
  },
  inputContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor:Colors.background,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: "#E4E9E4",
    paddingHorizontal: 14,
  },
  inputFocused: {
    backgroundColor: "#FFFFFF",
    borderColor: Colors.primary,
  },
  inputError: {
    backgroundColor: "#FEF2F2",
    borderColor: "#ef4444",
  },
  inputIcon: {
    marginRight: 10,
  },
  input: {
    flex: 1,
    paddingVertical: 15,
    fontSize: 16,
    fontFamily: typography.medium,
    color: Colors.textPrimary,
  },
  errorRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 6,
    marginLeft: 2,
  },
  errorText: {
    color: "#ef4444",
    fontSize: 13,
    flexShrink: 1,
  },
});