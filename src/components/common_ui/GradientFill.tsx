import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet } from 'react-native';

import { Gradients } from '@/constants/theme';

/**
 * Paints the brand orange → red gradient behind a button or banner.
 * Put it as the first child of a container that has `overflow: 'hidden'`.
 */
export default function GradientFill({ colors = Gradients.brand }: { colors?: readonly [string, string, ...string[]] }) {
  return (
    <LinearGradient
      colors={colors}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={StyleSheet.absoluteFill}
      pointerEvents="none"
    />
  );
}
