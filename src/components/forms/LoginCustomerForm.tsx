import { apiRequest } from "@/api/apiClient";
import { endPoints } from "@/api/endPoints";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "expo-router";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { StyleSheet, View } from "react-native";
import Toast from "react-native-toast-message";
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
    const [loading, setLoading] = useState(false);

    const onSubmit = async (data: LoginCustomerFormData) => {
        setLoading(true);

        try {
            const result = await apiRequest({
                method: "POST",
                endpoint: endPoints.auth.login,
                data
            });

            console.log("login result:", result);

            Toast.show({
                type: "success",
                text1: "OTP sent successfully!",

            });

            // TODO: decide what happens after a successful registration,
            // for example sending the user to the OTP screen:
            setTimeout(() => {
                router.push({
                    pathname: "/auth/verify_otp",
                    params: { mobile_number: data?.mobile_number, purpose: "login" },
                });
            }, 2000)
        } catch (err: any) {
            console.log("login error:", err);
            Toast.show({
                type: "error",
                text1: "Failed!",
                text2: err.message ?? "Something went wrong!",

            });
        } finally {
            // Runs on success and on failure, so the button never stays stuck loading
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