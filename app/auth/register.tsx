import { UserType } from "@/constants/formData";
import { Ionicons } from "@expo/vector-icons";
import { Link, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Linking, StyleSheet, Text, View } from "react-native";
import AuthLayout, { AuthHeader } from "../../src/components/common_ui/AuthLayout";
import UserTypeToggle from "../../src/components/common_ui/UserTypeToggle";
import RegisterForm from "../../src/components/forms/RegisterForm";
import { Colors, typography } from "../../src/constants/theme";

const TERMS_URL = "";
const PRIVACY_URL = "";

function openUrl(url: string) {
    if (!url) return;
    Linking.openURL(url).catch(() => {});
}

const RegisterScreen = () => {
    // Deep link support: /auth/register?type=store preselects the Store tab
    const { type } = useLocalSearchParams<{ type?: string }>();
    const [userType, setUserType] = useState<UserType>(type === "store" ? "store" : "customer");
    const [submitting, setSubmitting] = useState(false);

    const isStore = userType === "store";

    return (
        <AuthLayout>
            <AuthHeader
                icon={
                    <Ionicons
                        name={isStore ? "storefront-outline" : "person-add-outline"}
                        size={34}
                        color={Colors.primary}
                    />
                }
                title={isStore ? "Register your store" : "Create your account"}
                subtitle={
                    isStore
                        ? "Tell us about your store and you to get started"
                        : "Just your mobile number and name to get started"
                }
            />

            <UserTypeToggle value={userType} onChange={setUserType} disabled={submitting} />

            <View style={styles.card}>
                <RegisterForm userType={userType} onLoadingChange={setSubmitting} />
            </View>

            <View style={styles.terms}>
                <Text style={styles.termsText}>By continuing, you agree to our</Text>
                <Text style={styles.termsText}>
                    <Text style={styles.termsLink} onPress={() => openUrl(TERMS_URL)}>
                        Terms & Conditions
                    </Text>
                    {" and "}
                    <Text style={styles.termsLink} onPress={() => openUrl(PRIVACY_URL)}>
                        Privacy Policy
                    </Text>
                </Text>
            </View>

            <View style={styles.footer}>
                <Text style={styles.footerText}>
                    Already have an account?{" "}
                    <Link href="/auth/login" style={styles.footerLink}>
                        Log in
                    </Link>
                </Text>
            </View>
        </AuthLayout>
    );
};

export default RegisterScreen;

// styles: unchanged from your file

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
    terms: {
        marginTop: 20,
        alignItems: "center",
        gap: 2,
    },
    termsText: {
        fontSize: 13,
        fontFamily: typography.medium,
        color: Colors.textSecondary,
        textAlign: "center",
        lineHeight: 20,
    },
    termsLink: {
        fontFamily: typography.semibold,
        color: Colors.textLink,
    },
    footer: {
        marginTop: 20,
        alignItems: "center",
    },
    footerText: {
        fontSize: 15,
        fontFamily: typography.medium,
        color: Colors.textSecondary,
        textAlign: "center",
    },
    footerLink: {
        fontSize: 15,
        fontFamily: typography.semibold,
        color: Colors.primary,
    },
});