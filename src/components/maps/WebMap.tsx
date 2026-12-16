// Web stand-in for react-native-maps, used by AppMap.tsx in the browser.
import { Ionicons } from '@expo/vector-icons';
import { forwardRef, ReactNode, useImperativeHandle } from 'react';
import { StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';

import { Colors, typography } from '@/constants/theme';

export type Region = { latitude: number; longitude: number; latitudeDelta: number; longitudeDelta: number };

type MapProps = { style?: StyleProp<ViewStyle>; children?: ReactNode } & Record<string, any>;

const MapView = forwardRef<{ animateToRegion: (r: Region, ms?: number) => void }, MapProps>(function MapView(
  { style },
  ref,
) {
  useImperativeHandle(ref, () => ({ animateToRegion: () => {} }), []);
  return (
    <View style={[styles.box, style]}>
      <Ionicons name="map-outline" size={28} color={Colors.primary} />
      <Text style={styles.text}>Map preview is available in the mobile app</Text>
    </View>
  );
});

export default MapView;

export function Marker(_props: Record<string, unknown>) {
  return null;
}

const styles = StyleSheet.create({
  box: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: Colors.primaryTint,
    borderRadius: 14,
    minHeight: 140,
  },
  text: { fontFamily: typography.semibold, fontSize: 12, color: Colors.textSecondary },
});
