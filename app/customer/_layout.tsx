import { Stack } from "expo-router";

export default function CustomerLayout() {
  return (

    <>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="tabs" />
        <Stack.Screen
          name="add-item/[categoryId]"
          options={{ presentation: "modal" }}
        />
        <Stack.Screen name="order/[id]" />
        <Stack.Screen name="profile" />
        <Stack.Screen name="checkout" />
      </Stack>
    </>
  );
}