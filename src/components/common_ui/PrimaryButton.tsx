import { ActivityIndicator, StyleSheet, Text, TouchableOpacity } from "react-native";
import { Colors } from "../../constants/theme";
import GradientFill from '@/components/common_ui/GradientFill';

interface ButtonProp {
    isLoading: boolean;
    disabled?: boolean;
    text: string;
    onPress: (data: any) => void;
}

const PrimaryButton = ({ isLoading, onPress, text = "Button", disabled=false }: ButtonProp) => {
    return (
        <TouchableOpacity
            style={[styles.createButton, (isLoading || disabled) && styles.createButtonDisabled]}
            onPress={onPress}
            disabled={isLoading || disabled}
            activeOpacity={0.8}
        >{!(isLoading || disabled) && <GradientFill />}
            {isLoading ? (
                <ActivityIndicator size="small" color="#fff" />
            ) : (
                <Text style={styles.createButtonText}>{text}</Text>
            )}
        </TouchableOpacity>
    )
};

export default PrimaryButton;



const styles = StyleSheet.create({

    createButton: { overflow: 'hidden',
        backgroundColor: Colors.primary,
        borderRadius: 12,
        paddingVertical: 16,
        alignItems: 'center',
        justifyContent: 'center',
        marginTop: 8,
        marginBottom: 32,
        shadowColor: 'Colors.primary',
        shadowOffset: {
            width: 0,
            height: 4,
        },
        shadowOpacity: 0.3,
        shadowRadius: 8,
        elevation: 4,
    },
    createButtonDisabled: {
        backgroundColor: '#9ca3af',
        shadowOpacity: 0,
        elevation: 0,
    },
    createButtonText: {
        color: 'white',
        fontSize: 18,
        fontWeight: '600',
    },
});