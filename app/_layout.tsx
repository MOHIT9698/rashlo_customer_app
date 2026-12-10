
import { AuthProvider, useAuth } from "@/context/AuthContext";
import { CartProvider } from "@/context/CartContext";
import { ProfileProvider } from "@/context/ProfileContext";
import { ShopProvider } from "@/context/ShopContext";
import { ToastProvider } from "@/context/ToastContext";

import {
  NunitoSans_400Regular,
  NunitoSans_500Medium,
  NunitoSans_600SemiBold,
  NunitoSans_700Bold,
  NunitoSans_800ExtraBold,
} from "@expo-google-fonts/nunito-sans";

import { useFonts } from "expo-font";
import { Stack, usePathname, useRouter } from "expo-router";
import { useEffect } from "react";

function RootNavigator() {
  const { isAuthenticated, isLoading } = useAuth();
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (isLoading || pathname === '/') {
      return;
    }

    const isPublicRoute =
      pathname === '/welcome' ||
      pathname.startsWith('/auth');

    if (isAuthenticated && isPublicRoute) {
      router.replace('/tabs');
    } else if (!isAuthenticated && !isPublicRoute) {
      router.replace('/welcome');
    }
  }, [isAuthenticated, isLoading, pathname]);

  if (isLoading) {
    return null;
  }

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="welcome" />
      <Stack.Screen name="auth" />
      <Stack.Screen name="tabs" />
      <Stack.Screen
        name="add-item/[categoryId]"
        options={{ presentation: "modal" }}
      />
      <Stack.Screen name="order/[id]" />
      <Stack.Screen name="profile" />
      <Stack.Screen name="checkout" />
    </Stack>
  );
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    NunitoSans_400Regular,
    NunitoSans_500Medium,
    NunitoSans_600SemiBold,
    NunitoSans_700Bold,
    NunitoSans_800ExtraBold,
  });

  if (!fontsLoaded) {
    return null;
  }

  return (
    <ToastProvider>
      <AuthProvider>
        <ProfileProvider>
          <ShopProvider>
            <CartProvider>
              <RootNavigator />
            </CartProvider>
          </ShopProvider>
        </ProfileProvider>
      </AuthProvider>
    </ToastProvider>
  );
}
