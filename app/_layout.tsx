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
  const { isAuthenticated, isLoading, userType } = useAuth();
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
      console.log("NAV CHECK", { pathname, isAuthenticated, isLoading, userType });

    if (isLoading || pathname === "/") return;

    const isPublicRoute =
      pathname === "/welcome" || pathname.startsWith("/auth");

    // Not logged in -> only public routes allowed
    if (!isAuthenticated) {
      if (!isPublicRoute) router.replace("/welcome");
      return;
    }

    // Logged in but role not loaded yet -> wait
    if (!userType) return;

    const home = userType === "store" ? "/store" : "/customer/tabs";

    if (isPublicRoute) {
      router.replace(home);
    } else if (pathname.startsWith("/customer") && userType !== "customer") {
      router.replace(home);
    } else if (pathname.startsWith("/store") && userType !== "store") {
      router.replace(home);
    }
  }, [isAuthenticated, isLoading, userType, pathname]);

  if (isLoading) return null;

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="welcome" />
      <Stack.Screen name="auth" />
      <Stack.Screen name="customer" />
      <Stack.Screen name="store" />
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

  if (!fontsLoaded) return null;

  return (
    <ToastProvider>
      <AuthProvider>
        <ShopProvider>
          <ProfileProvider>
            <CartProvider>
              <RootNavigator />
            </CartProvider>
          </ProfileProvider>
        </ShopProvider>
      </AuthProvider>
    </ToastProvider>
  );
}