import { Stack } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";

export default function AuthLayout() {
    return (
        <SafeAreaView edges={[]} style={{flex:1, backgroundColor:"white"}}>
            <Stack
                screenOptions={{
                    headerShown: false,
                    headerTitle: "",
                    headerBackTitle: "",
                    headerShadowVisible: false,
                }}
            />
        </SafeAreaView>
    );
}