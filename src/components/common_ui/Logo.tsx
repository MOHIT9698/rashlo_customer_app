import { Image } from "expo-image";

/** The Rashloo app mark (green tile with the grocery basket). */
export default function Logo({ size = 56 }: { size?: number }) {
  return (
    <Image
      source={require("@/assets/images/logo.png")}
      style={{ width: size, height: size }}
      contentFit="contain"
      accessibilityLabel="Rashloo"
    />
  );
}
