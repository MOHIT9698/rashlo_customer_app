import { ReactNode } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Colors, typography } from "../../constants/theme";

interface AuthLayoutProps {
  children: ReactNode;
}

export default function AuthLayout({ children }: AuthLayoutProps) {
  return (
    <View style={styles.safe}>
      <SafeAreaView style={styles.safe}>
        {/* soft decorative circles, purely visual */}
        <View pointerEvents="none" style={styles.blobTop} />
        <View pointerEvents="none" style={styles.blobBottom} />

        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
        

          <ScrollView
            contentContainerStyle={styles.scroll}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
          >
            {children}
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

interface AuthHeaderProps {
  icon: ReactNode;
  title: string;
  subtitle?: string;
  highlight?: string; // optional bold line under the subtitle, e.g. a phone number
}

export function AuthHeader({ icon, title, subtitle, highlight }: AuthHeaderProps) {
  return (
    <View style={styles.header}>
      <View style={styles.badge}>{icon}</View>
      <Text style={styles.title}>{title}</Text>
      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      {highlight ? <Text style={styles.highlight}>{highlight}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  safe: { flex: 1, backgroundColor: Colors.primaryTint, },
  blobTop: {
    position: "absolute",
    top: -90,
    right: -70,
    width: 300,
    height: 300,
    borderRadius: "100%",
    backgroundColor: "#f4501ea5",
  },
  blobBottom: {
    position: "absolute",
    bottom: -110,
    left: -80,
    width: 280,
    height: 280,
    borderRadius: "100%",
    backgroundColor: "#f4501ea5",
  },
  topBar: {
    paddingHorizontal: 16,
    paddingTop: 6,
  },
  scroll: {
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: 20,
    paddingVertical: 24,
  },
  header: {
    alignItems: "center",
    marginBottom: 24,
  },
  badge: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 18,
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.18,
    shadowRadius: 12,
    elevation: 4,
  },
  title: {
    fontSize: 28,
    fontFamily: typography.bold,
    color: Colors.textPrimary,
    textAlign: "center",
  },
  subtitle: {
    fontSize: 15,
    fontFamily: typography.medium,
    color: Colors.textSecondary,
    textAlign: "center",
    marginTop: 6,
    paddingHorizontal: 12,
    lineHeight: 21,
  },
  highlight: {
    fontSize: 17,
    fontFamily: typography.bold,
    color: Colors.textPrimary,
    textAlign: "center",
    marginTop: 2,
  },
});