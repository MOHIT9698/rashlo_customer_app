import { apiRequest } from "@/api/apiClient";
import { endPoints } from "@/api/endPoints";
import { useAuth } from "@/context/AuthContext";
import { useProfile } from "@/context/ProfileContext";
import { useToast } from "@/context/ToastContext";
import { AuthResponse } from "@/types/auth";
import { useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { StyleSheet, Text, TouchableOpacity, useWindowDimensions, View } from "react-native";
import OTPTextInput from "react-native-otp-textinput";
import AuthButton from "../../src/components/common_ui/AuthButton";
import AuthLayout, { AuthHeader } from "../../src/components/common_ui/AuthLayout";
import { MobileOtp } from "../../src/constants/Icons";
import { Colors, typography } from "../../src/constants/theme";

const OTP_LENGTH = 6;
const RESEND_SECONDS = 30;

const VerifyOtpScreen = () => {
    const { mobile_number, purpose } = useLocalSearchParams<{ mobile_number: string, purpose: string }>();
    const { width } = useWindowDimensions();
    const { login } = useAuth();
    const { showToast } = useToast();
    const { loginProfile } = useProfile();
    const otpRef = useRef<OTPTextInput>(null);
    const [otp, setOtp] = useState("");
    const [count, setCount] = useState(RESEND_SECONDS);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    const isRunning = count > 0;

    // Size the boxes from the screen width so six of them always fit,
    // even on small phones (screen padding 20 + card padding 20, on both sides)
    const boxWidth = Math.min(50, Math.floor((width - 80 - 5 * 8) / OTP_LENGTH));

    // Simple countdown: tick once per second until it reaches zero
    useEffect(() => {
        if (count <= 0) return;
        const timer = setTimeout(() => setCount((c) => c - 1), 1000);
        return () => clearTimeout(timer);
    }, [count]);

    const handleResend = async () => {
        // TODO: call your "resend OTP" API here
        otpRef.current?.clear(); // an old, wrong code shouldn't stay in the boxes
        setOtp("");
        setError("");
        setCount(RESEND_SECONDS);
        try {
            const result = await apiRequest<AuthResponse>({
                method: "POST",
                endpoint: endPoints.auth.resendOtp,
                data: {
                    mobile_number,
                    purpose,
                },
            });


            if (result.status && result.data) {
                showToast("OTP sent successfully!", "success");

            }

        } catch (err: any) {
            setError(err?.message ?? "Something went wrong!");
            showToast(err.message ?? "Something went wrong!", "error");
        }
    };

    const onSubmit = async () => {
        if (otp.length !== OTP_LENGTH) return;
        setLoading(true);
        setError("");

        try {
            const result = await apiRequest<AuthResponse>({
                method: "POST",
                endpoint: endPoints.auth.verifyOtp,
                data: {
                    mobile_number, otp, purpose
                },
            });


            console.log("token ----", result);
            if (result.status && result.data) {

                const toastMsg = purpose === "register" ? "Register Succesfully!" : "Login Successfully!";
                showToast(toastMsg, "success");
                if (result?.data?.user?.user_type === "customer") {

                    await login(result.data);
                    loginProfile();
                    // router.replace("/customer/tabs");
                } else {
                    await login(result.data);

                    // router.replace("/store");

                }
            }

        } catch (err: any) {
            setError(err?.message ?? "That code didn't work. Please try again.");
            showToast(err?.message ?? "That code didn't work. Please try again.", "error");
        } finally {
            setLoading(false);
        }
    };

    return (
        <AuthLayout >
            <AuthHeader
                icon={<MobileOtp size={44} fill={Colors.primary} />}
                title="Verify mobile number"
                subtitle={
                    mobile_number
                        ? `We've sent a ${OTP_LENGTH}-digit code to`
                        : `Enter the ${OTP_LENGTH}-digit code we sent to your mobile number`
                }
                highlight={mobile_number ? `+91 ${mobile_number}` : undefined}
            />

            <View style={styles.card}>
                <OTPTextInput
                    ref={otpRef}
                    inputCount={OTP_LENGTH}
                    handleTextChange={(val: string) => {
                        setOtp(val);
                        if (error) setError("");
                    }}
                    autoFocus
                    tintColor={Colors.primary}
                    offTintColor="#E4E9E4"
                    containerStyle={styles.otpContainer}
                    textInputStyle={{
                        width: boxWidth,
                        height: 56,
                        marginHorizontal: 0,
                        borderRadius: 14,
                        borderWidth: 1.5,
                        backgroundColor: Colors.background,
                        fontSize: 22,
                        fontFamily: typography.bold,
                        color: Colors.textPrimary,
                    }}
                />

                {error ? <Text style={styles.errorText}>{error}</Text> : null}

                <View style={styles.resendBox}>
                    <Text style={styles.resendLabel}>Didn't receive the code?</Text>
                    {isRunning ? (
                        <Text style={styles.timerText}>
                            Resend code in 00:{count.toString().padStart(2, "0")}
                        </Text>
                    ) : (
                        <TouchableOpacity
                            onPress={handleResend}
                            hitSlop={{ top: 10, bottom: 10, left: 20, right: 20 }}
                            accessibilityRole="button"
                        >
                            <Text style={styles.resendLink}>Resend code</Text>
                        </TouchableOpacity>
                    )}
                </View>

                <AuthButton
                    title="Verify"
                    loading={loading}
                    disabled={otp.length !== OTP_LENGTH}
                    onPress={onSubmit}
                />
            </View>
        </AuthLayout>
    );
};

export default VerifyOtpScreen;

const styles = StyleSheet.create({
    card: {
        backgroundColor: "#FFFFFF",
        borderRadius: 24,
        padding: 20,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.07,
        shadowRadius: 16,
        elevation: 3,
    },
    otpContainer: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignSelf: "stretch",
    },
    errorText: {
        fontSize: 13,
        fontFamily: typography.medium,
        color: "#ef4444",
        textAlign: "center",
        marginTop: 12,
    },
    resendBox: {
        alignItems: "center",
        gap: 6,
        marginTop: 24,
        marginBottom: 26,
    },
    resendLabel: {
        fontSize: 14,
        fontFamily: typography.medium,
        color: Colors.textSecondary,
    },
    timerText: {
        fontSize: 15,
        fontFamily: typography.semibold,
        color: Colors.textSecondary,
    },
    resendLink: {
        fontSize: 16,
        fontFamily: typography.semibold,
        color: Colors.primary,
    },
});