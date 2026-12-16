import { Ionicons } from "@expo/vector-icons";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { UserType } from "../../constants/formData";
import { Colors, typography } from "../../constants/theme";

interface Props {
    value: UserType;
    onChange: (type: UserType) => void;
    disabled?: boolean;
}

const OPTIONS: { key: UserType; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
    { key: "customer", label: "Customer", icon: "person-outline" },
    { key: "store", label: "Store", icon: "storefront-outline" },
];

const UserTypeToggle = ({ value, onChange, disabled }: Props) => (
    <View style={[styles.wrap, disabled && styles.disabled]} accessibilityRole="tablist">
        {OPTIONS.map((opt) => {
            const selected = opt.key === value;
            return (
                <Pressable
                    key={opt.key}
                    disabled={disabled}
                    onPress={() => !selected && onChange(opt.key)}
                    style={[styles.option, selected && styles.optionActive]}
                    accessibilityRole="tab"
                    accessibilityState={{ selected, disabled }}
                    accessibilityLabel={`Register as ${opt.label}`}
                >
                    <Ionicons
                        name={opt.icon}
                        size={18}
                        color={selected ? "#FFFFFF" : Colors.textSecondary}
                    />
                    <Text style={[styles.label, selected && styles.labelActive]}>{opt.label}</Text>
                </Pressable>
            );
        })}
    </View>
);

export default UserTypeToggle;

const styles = StyleSheet.create({
    wrap: {
        flexDirection: "row",
        backgroundColor: "#F1F5F9",
        borderRadius: 14,
        padding: 4,
        marginBottom: 16,
    },
    disabled: { opacity: 0.6 },
    option: {
        flex: 1,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 6,
        paddingVertical: 10,
        borderRadius: 11,
    },
    optionActive: { backgroundColor: Colors.primary },
    label: {
        fontSize: 14,
        fontFamily: typography.semibold,
        color: Colors.textSecondary,
    },
    labelActive: { color: "#FFFFFF" },
});