import { ActivityIndicator, StyleSheet, Text, TouchableOpacity } from "react-native";
import { Colors, typography } from "../../constants/theme";
import GradientFill from '@/components/common_ui/GradientFill';

interface AuthButtonProps {
  title: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
}

const AuthButton = ({ title, onPress, loading = false, disabled = false }: AuthButtonProps) => {
  const inactive = disabled || loading;

  return (
    <TouchableOpacity
      style={[styles.button, inactive && styles.buttonInactive]}
      activeOpacity={0.85}
      onPress={onPress}
      disabled={inactive}
      accessibilityRole="button"
      accessibilityState={{ disabled: inactive, busy: loading }}
    >{!inactive && <GradientFill />}
      {loading ? (
        <ActivityIndicator color="#FFFFFF" />
      ) : (
        <Text style={styles.text}>{title}</Text>
      )}
    </TouchableOpacity>
  );
};

export default AuthButton;

const styles = StyleSheet.create({
  button: { overflow: 'hidden',
    height: 54,
    borderRadius: 27,
    backgroundColor: Colors.primary,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.28,
    shadowRadius: 10,
    elevation: 4,
  },
  buttonInactive: {
    opacity: 0.6,
  },
  text: {
    color: "#FFFFFF",
    fontSize: 17,
    fontFamily: typography.semibold,
  },
});