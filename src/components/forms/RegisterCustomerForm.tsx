import { apiRequest } from "@/api/apiClient";
import { endPoints } from "@/api/endPoints";
import { Ionicons } from "@expo/vector-icons";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "expo-router";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { StyleSheet, Text, View } from "react-native";
import Toast from "react-native-toast-message";
import { RegisterCustomerFormData } from "../../constants/formData";
import { registerCustomerSchema } from "../../constants/schema";
import { typography } from "../../constants/theme";
import AuthButton from "../common_ui/AuthButton";
import InputField from "../common_ui/InputField";


const RegisterCustomerForm = () => {
    const {
        control,
        handleSubmit,
        formState: { errors },
    } = useForm<RegisterCustomerFormData>({
        resolver: zodResolver(registerCustomerSchema),
        defaultValues: {
            first_name: "",
            last_name: "",
            mobile_number: "",
        },
    });
    const router = useRouter();
    const [loading, setLoading] = useState(false);
    const [serverError, setServerError] = useState("");

    const onSubmit = async (data: RegisterCustomerFormData) => {
        setLoading(true);
        setServerError(""); // clear any message from a previous attempt

        try {
            const result = await apiRequest({
                method: "POST",
                endpoint: endPoints.auth.register,
                data: {
                    ...data,
                    user_type: "customer",
                },
            });

            console.log("register result:", result);

            Toast.show({
                type: "success",
                text1: "OTP sent successfully!",

            });

            // TODO: decide what happens after a successful registration,
            // for example sending the user to the OTP screen:
            setTimeout(() => {
                router.push({
                    pathname: "/auth/verify_otp",
                    params: { mobile_number: data?.mobile_number,purpose:"register" },
                });
            }, 2000)
        } catch (err: any) {
            console.log("register error:", err);
            // Shown on screen, so the user always knows why nothing happened
            // setServerError(err?.message ?? "Something went wrong. Please try again.");
            Toast.show({
                type: "error",
                text1: "Failed!",
                text2: err.message ?? "Something went wrong!",

            });
        } finally {
            // Runs on success and failure, so the button never stays stuck loading
            setLoading(false);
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
                label="First Name"
                name="first_name"
                placeholder="Enter first name"
            />
            <InputField
                control={control}
                error={errors.last_name}
                autoCapitalize="words"
                autoComplete="family-name"
                iconName="person-outline"
                label="Last Name"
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
                <AuthButton title="Get Started" loading={loading} onPress={handleSubmit(onSubmit)} />
            </View>
        </View>
    );
};

export default RegisterCustomerForm;

const styles = StyleSheet.create({
    buttonWrap: {
        marginTop: 6,
    },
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