import { Ionicons } from '@expo/vector-icons';
import { useEffect, useMemo, useRef } from 'react';
import { Animated, Dimensions, Easing, Modal, StyleSheet, Text, View } from 'react-native';

const { width: W, height: H } = Dimensions.get('window');

const GREEN = '#F4511E'; // brand primary (Colors.primary)
const CONFETTI_COLORS = ['#FFFFFF', '#FFD54F', '#FF8A65', '#81D4FA', '#F48FB1', '#C5E1A5', '#FFF59D'];
const PARTICLE_COUNT = 44;

type Props = {
  visible: boolean;
  title?: string;
  subtitle?: string;
  /** How long the screen stays before calling onFinish (ms). */
  duration?: number;
  onFinish: () => void;
};

export default function OrderSuccess({
  visible,
  title = 'Order placed!',
  subtitle = 'Your shop has received it',
  duration = 5000,
  onFinish,
}: Props) {
  const bg = useRef(new Animated.Value(0)).current;
  const ring = useRef(new Animated.Value(0)).current;
  const circle = useRef(new Animated.Value(0)).current;
  const tick = useRef(new Animated.Value(0)).current;
  const burst = useRef(new Animated.Value(0)).current;
  const text = useRef(new Animated.Value(0)).current;
  const exit = useRef(new Animated.Value(1)).current;

  // Random but stable confetti pieces
  const particles = useMemo(
    () =>
      Array.from({ length: PARTICLE_COUNT }, (_, i) => {
        const angle = (Math.PI * 2 * i) / PARTICLE_COUNT + Math.random() * 0.4;
        const dist = 110 + Math.random() * Math.min(W, 340) * 0.6;
        return {
          dx: Math.cos(angle) * dist,
          up: Math.sin(angle) * dist * 0.9 - 40,
          fall: 90 + Math.random() * 220,
          size: 6 + Math.random() * 7,
          wide: Math.random() > 0.5,
          color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
          spin: (Math.random() > 0.5 ? 1 : -1) * (360 + Math.random() * 540),
        };
      }),
    []
  );

  useEffect(() => {
    if (!visible) return;

    [bg, ring, circle, tick, burst, text].forEach((v) => v.setValue(0));
    exit.setValue(1);

    const run = Animated.sequence([
      Animated.timing(bg, { toValue: 1, duration: 250, useNativeDriver: true }),
      Animated.spring(circle, { toValue: 1, friction: 5, tension: 90, useNativeDriver: true }),
      Animated.parallel([
        Animated.spring(tick, { toValue: 1, friction: 4, tension: 120, useNativeDriver: true }),
        Animated.timing(ring, { toValue: 1, duration: 700, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.timing(burst, { toValue: 1, duration: 1500, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
        Animated.timing(text, { toValue: 1, duration: 450, delay: 150, useNativeDriver: true }),
      ]),
    ]);
    run.start();

    const t = setTimeout(() => {
      Animated.timing(exit, { toValue: 0, duration: 250, useNativeDriver: true }).start(() => onFinish());
    }, duration);

    return () => {
      clearTimeout(t);
      run.stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  return (
    <Modal visible={visible} animationType="none" statusBarTranslucent transparent onRequestClose={() => {}}>
      <Animated.View style={[styles.root, { opacity: Animated.multiply(bg, exit) }]}>
        <View style={styles.center}>
          {/* Expanding ring */}
          <Animated.View
            style={[
              styles.ring,
              {
                opacity: ring.interpolate({ inputRange: [0, 1], outputRange: [0.5, 0] }),
                transform: [{ scale: ring.interpolate({ inputRange: [0, 1], outputRange: [1, 2.6] }) }],
              },
            ]}
          />

          {/* Confetti */}
          {particles.map((p, i) => (
            <Animated.View
              key={i}
              style={[
                styles.particle,
                {
                  width: p.wide ? p.size * 1.8 : p.size,
                  height: p.size,
                  backgroundColor: p.color,
                  opacity: burst.interpolate({
                    inputRange: [0, 0.08, 0.75, 1],
                    outputRange: [0, 1, 1, 0],
                  }),
                  transform: [
                    { translateX: burst.interpolate({ inputRange: [0, 1], outputRange: [0, p.dx] }) },
                    {
                      translateY: burst.interpolate({
                        inputRange: [0, 0.45, 1],
                        outputRange: [0, -Math.abs(p.up) * 0.6 + (p.up > 0 ? p.up * 0.4 : 0), p.fall],
                      }),
                    },
                    { rotate: burst.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${p.spin}deg`] }) },
                  ],
                },
              ]}
            />
          ))}

          {/* White circle + tick */}
          <Animated.View style={[styles.circle, { transform: [{ scale: circle }] }]}>
            <Animated.View
              style={{
                opacity: tick,
                transform: [{ scale: tick.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] }) }],
              }}
            >
              <Ionicons name="checkmark" size={72} color={GREEN} />
            </Animated.View>
          </Animated.View>
        </View>

        <Animated.View
          style={[
            styles.textWrap,
            {
              opacity: text,
              transform: [{ translateY: text.interpolate({ inputRange: [0, 1], outputRange: [20, 0] }) }],
            },

          ]}
        >
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.subtitle}>{subtitle}</Text>
        </Animated.View>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: GREEN,
    alignItems: 'center',
    justifyContent: 'center',
  },
  center: { width: 140, height: 140, alignItems: 'center', justifyContent: 'center' },
  circle: {
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ring: {
    position: 'absolute',
    width: 140,
    height: 140,
    borderRadius: 70,
    borderWidth: 3,
    borderColor: '#FFFFFF',
  },
  particle: { position: 'absolute', borderRadius: 2 },
  textWrap: { position: 'absolute', top: H * 0.5 + 100, alignItems: 'center', paddingHorizontal: 32 },
  title: { fontSize: 26, fontWeight: '800', color: '#FFFFFF', textAlign: 'center' },
  subtitle: { fontSize: 15, color: 'rgba(255,255,255,0.85)', textAlign: 'center', marginTop: 8, lineHeight: 21 },
});
