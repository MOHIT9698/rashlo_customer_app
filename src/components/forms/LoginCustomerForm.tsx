import { apiRequest } from "@/api/apiClient";
import { endPoints } from "@/api/endPoints";
import { useToast } from "@/context/ToastContext";
import { AuthResponse } from "@/types/auth";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "expo-router";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { StyleSheet, View } from "react-native";
import { LoginCustomerFormData } from "../../constants/formData";
import { loginCustomerSchema } from "../../constants/schema";
import { Colors, typography } from "../../constants/theme";
import AuthButton from "../common_ui/AuthButton";
import InputField from "../common_ui/InputField";

const LoginCustomerForm = () => {
    const {
        control,
        handleSubmit,
        formState: { errors },
    } = useForm<LoginCustomerFormData>({
        resolver: zodResolver(loginCustomerSchema),
        defaultValues: {
            mobile_number: "",
        },
    });
    const router = useRouter();
    const { showToast } = useToast();
    const [loading, setLoading] = useState(false);

    const onSubmit = async (data: LoginCustomerFormData) => {
        setLoading(true);

        try {
            const result = await apiRequest<AuthResponse>({
                method: "POST",
                endpoint: endPoints.auth.login,
                data
            });

            if (result.status && result.data) {

                
                showToast("OTP sent successfully!", "success");

                setTimeout(() => {
                    router.push({
                        pathname: "/auth/verify_otp",
                        params: { mobile_number: data?.mobile_number, purpose: "login" },
                    });
                }, 1000)
            }
        } catch (err: any) {
            showToast(err.message ?? "Something went wrong!", "error");
        } finally {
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

            {/* <PasswordInput
                control={control}
                name="password"
                label="Password"
                placeholder="Enter password"
                error={errors.password}
            /> */}

            {/* Forgot password, aligned to the right, close to the password field */}
            {/* <View style={styles.forgotRow}>
                <Link href="/auth/forgot_password" style={styles.forgotLink}>
                    Forgot password?
                </Link>
            </View> */}

            <AuthButton title="Login" loading={loading} onPress={handleSubmit(onSubmit)} />
        </View>
    );
};

export default LoginCustomerForm;

const styles = StyleSheet.create({
    forgotRow: {
        alignSelf: "flex-end",
        marginTop: -6,
        marginBottom: 22,
    },
    forgotLink: {
        fontSize: 14,
        fontFamily: typography.semibold,
        color: Colors.primary,
        paddingVertical: 4,
    },
})