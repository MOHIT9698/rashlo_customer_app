import { Stack } from "expo-router";
// import { StoreProvider } from "@/context/StoreContext"; // when you create one

export default function StoreLayout() {
  return (
    // <StoreProvider>
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      {/* Add store screens as you build them:
      <Stack.Screen name="orders" />
      <Stack.Screen name="products" />
      */}
    </Stack>
    // </StoreProvider>
  );
}