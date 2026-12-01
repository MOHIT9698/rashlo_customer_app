import { Ionicons } from "@expo/vector-icons";
import { Link } from "expo-router";
import { Linking, StyleSheet, Text, View } from "react-native";
import AuthLayout, { AuthHeader } from "../../src/components/common_ui/AuthLayout";
import RegisterCustomerForm from "../../src/components/forms/RegisterCustomerForm";
import { Colors, typography } from "../../src/constants/theme";

// TODO: put your real policy page addresses here.
// While these are empty, tapping the links does nothing (it never opens a wrong page).
const TERMS_URL = "";
const PRIVACY_URL = "";

function openUrl(url: string) {
    if (!url) return;
    Linking.openURL(url).catch(() => {});
}

const RegisterCustomerScreen = () => {
    return (
        <AuthLayout >
            <AuthHeader
                icon={<Ionicons name="person-add-outline" size={34} color={Colors.primary} />}
                title="Create your account"
                subtitle="Just your mobile number and name to get started"
            />

            {/* Form card */}
            <View style={styles.card}>
                <RegisterCustomerForm />
            </View>

            {/* Terms */}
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

            {/* Already have an account */}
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

export default RegisterCustomerScreen;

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