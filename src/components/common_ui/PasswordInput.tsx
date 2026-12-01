import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { Controller, FieldError } from "react-hook-form";
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { Colors, typography } from "../../constants/theme";

interface PasswordInputProps {
    control: any;
    name: any;
    label: string;
    placeholder?: string;
    error?: FieldError;
}

const PasswordInput = ({
    control,
    name,
    label,
    placeholder,
    error,
}: PasswordInputProps) => {
    const [showPassword, setShowPassword] = useState(false);
    const [focused, setFocused] = useState(false);

    return (
        <Controller
            control={control}
            name={name}
            render={({ field: { onChange, onBlur, value } }) => (
                <View style={styles.inputGroup}>
                    <Text style={styles.label}>{label}</Text>

                    <View
                        style={[
                            styles.inputContainer,
                            focused && styles.inputFocused,
                            !!error && styles.inputError,
                        ]}
                    >
                        <Ionicons
                            name="lock-closed-outline"
                            size={20}
                            color={error ? "#ef4444" : focused ? Colors.primary : "#9ca3af"}
                            style={styles.inputIcon}
                        />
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
                            secureTextEntry={!showPassword}
                            autoCapitalize="none"
                            autoCorrect={false}
                            autoComplete="password"
                        />
                        <TouchableOpacity
                            onPress={() => setShowPassword((prev) => !prev)}
                            activeOpacity={0.7}
                            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                            accessibilityRole="button"
                            accessibilityLabel={showPassword ? "Hide password" : "Show password"}
                        >
                            <Ionicons
                                name={showPassword ? "eye-outline" : "eye-off-outline"}
                                size={20}
                                color="#9ca3af"
                            />
                        </TouchableOpacity>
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

export default PasswordInput;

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
        backgroundColor: "#F3F6F3",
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