import { Link } from "expo-router";
import { StyleSheet, Text, View } from "react-native";
// import AuthLayout, { AuthHeader } from "../../src/components/common_ui/AuthLayout";
import AuthLayout, { AuthHeader } from "@/components/common_ui/AuthLayout";
import LoginCustomerForm from "../../src/components/forms/LoginCustomerForm";
import { ShopingCartIcon } from "../../src/constants/Icons";
import { Colors, typography } from "../../src/constants/theme";

const LoginCustomerScreen = () => {
    return (
        <AuthLayout>
            <AuthHeader
                icon={<ShopingCartIcon size={44} fill={Colors.primary} />}
                title="Welcome back!"
                subtitle="Log in to order from your trusted shop"
            />

            {/* Form card */}
            <View style={styles.card}>
                <LoginCustomerForm />
            </View>

            <View style={styles.footer}>
                <Text style={styles.footerText}>
                    New user?{" "}
                    <Link href="/auth/register" style={styles.footerLink}>
                        Create account
                    </Link>
                </Text>
            </View>
        </AuthLayout>
    );
};

export default LoginCustomerScreen;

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
    footer: {
        marginTop: 24,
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