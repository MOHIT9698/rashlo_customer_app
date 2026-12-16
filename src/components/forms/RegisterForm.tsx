import { apiRequest } from "@/api/apiClient";
import { endPoints } from "@/api/endPoints";
import { RegisterFormData, UserType } from "@/constants/formData";
import { registerSchema } from "@/constants/schema";
import { useToast } from "@/context/ToastContext";
import { AuthResponse } from "@/types/auth";
import { Ionicons } from "@expo/vector-icons";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { StyleSheet, Text, View } from "react-native";
import { typography } from "../../constants/theme";
import AuthButton from "../common_ui/AuthButton";
import InputField from "../common_ui/InputField";

interface Props {
    userType: UserType;
    onLoadingChange?: (loading: boolean) => void;
}

const RegisterForm = ({ userType, onLoadingChange }: Props) => {
    const {
        control,
        handleSubmit,
        setValue,
        clearErrors,
        formState: { errors },
    } = useForm<RegisterFormData>({
        resolver: zodResolver(registerSchema),
        defaultValues: {
            user_type: userType,
            first_name: "",
            last_name: "",
            mobile_number: "",
        },
    });
    const router = useRouter();
    const { showToast } = useToast();
    const [loading, setLoading] = useState(false);
    const [serverError, setServerError] = useState("");
    const navTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

    const isStore = userType === "store";

    // When the toggle changes: keep what they typed (mobile, names),
    // but drop stale validation / server errors from the other mode.
    useEffect(() => {
        setValue("user_type", userType);
        clearErrors();
        setServerError("");
    }, [userType, setValue, clearErrors]);

    // Don't navigate after the screen is gone
    useEffect(() => {
        return () => {
            if (navTimer.current) clearTimeout(navTimer.current);
        };
    }, []);

    const updateLoading = (value: boolean) => {
        setLoading(value);
        onLoadingChange?.(value);
    };

    const onSubmit = async (data: RegisterFormData) => {
        if (loading) return; // guard against double taps
        updateLoading(true);
        setServerError("");

        try {
            const result = await apiRequest<AuthResponse>({
                method: "POST",
                endpoint: endPoints.auth.register,
                data: {
                    mobile_number: data.mobile_number,
                    first_name: data.first_name,
                    last_name: data.last_name,
                    user_type: data.user_type,
                },
            });

            if (result.status && result.data) {
                showToast("OTP sent successfully!", "success");

                navTimer.current = setTimeout(() => {
                    router.push({
                        pathname: "/auth/verify_otp",
                        params: {
                            mobile_number: data.mobile_number,
                            purpose: "register",
                            user_type: data.user_type, // lets OTP screen route stores to onboarding
                        },
                    });
                }, 1000);
            } else {
                // API replied but not successful
                setServerError("Could not send OTP. Please try again.");
            }
        } catch (err: any) {
            const message = err?.message ?? "Something went wrong!";
            setServerError(message); // e.g. "Mobile number already registered"
            showToast(message, "error");
        } finally {
            updateLoading(false);
        }
    };

    return (
       <View>
    <InputField
        control={control}
        error={errors.mobile_number}
        keyboardType="phone-pad"
        autoComplete="tel"
        iconName="call-outline"
        label="Mobile Number"
        name="mobile_number"
        placeholder="Enter mobile number"
        maxLength={10}
    />
    <InputField
        control={control}
        error={errors.first_name}
        autoCapitalize="words"
        autoComplete="given-name"
        iconName="person-outline"
        label={isStore ? "Owner First Name" : "First Name"}
        name="first_name"
        placeholder="Enter first name"
    />
    <InputField
        control={control}
        error={errors.last_name}
        autoCapitalize="words"
        autoComplete="family-name"
        iconName="person-outline"
        label={isStore ? "Owner Last Name" : "Last Name"}
        name="last_name"
        placeholder="Enter last name"
    />

   

    {serverError ? (
        <View style={styles.errorBanner}>
            <Ionicons name="alert-circle" size={18} color="#ef4444" />
            <Text style={styles.errorBannerText}>{serverError}</Text>
        </View>
    ) : null}

    <View style={styles.buttonWrap}>
        <AuthButton
            title={isStore ? "Register Store" : "Get Started"}
            loading={loading}
            onPress={handleSubmit(onSubmit)}
        />
    </View>
</View>
    );
};

export default RegisterForm;

const styles = StyleSheet.create({
    buttonWrap: { marginTop: 6 },
    errorBanner: {
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        backgroundColor: "#FEF2F2",
        borderRadius: 12,
        paddingHorizontal: 12,
        paddingVertical: 10,
        marginBottom: 10,
    },
    errorBannerText: {
        flex: 1,
        fontSize: 13,
        fontFamily: typography.medium,
        color: "#B91C1C",
    },
});