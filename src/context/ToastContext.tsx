
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";

import {
  Animated,
  Easing,
  PanResponder,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { Ionicons } from "@expo/vector-icons";

type ToastType = "success" | "error" | "warning" | "info";

interface ToastData {
  message: string;
  type: ToastType;
}

interface ToastContextType {
  showToast: (message: string, type?: ToastType) => void;
}

const ToastContext = createContext<ToastContextType | undefined>(
  undefined
);

const TOAST_DURATION = 3000;

const toastConfig = {
  success: {
    title: "Success",
    icon: "checkmark-circle" as const,
    color: "#16A34A",
    background: "#EAF8EF",
  },
  error: {
    title: "Oops!",
    icon: "close-circle" as const,
    color: "#DC2626",
    background: "#FEF0F0",
  },
  warning: {
    title: "Attention",
    icon: "alert-circle" as const,
    color: "#D97706",
    background: "#FFF7E8",
  },
  info: {
    title: "Information",
    icon: "information-circle" as const,
    color: "#2563EB",
    background: "#EFF6FF",
  },
};

export function ToastProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [toast, setToast] = useState<ToastData | null>(null);

  const translateY = useRef(new Animated.Value(-35)).current;
  const opacity = useRef(new Animated.Value(0)).current;
  const scale = useRef(new Animated.Value(0.95)).current;

  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback(
    (message: string, type: ToastType = "success") => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }

      setToast({ message, type });
    },
    []
  );

  const dismissToast = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }

    Animated.parallel([
      Animated.timing(translateY, {
        toValue: -100,
        duration: 250,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(opacity, {
        toValue: 0,
        duration: 200,
        useNativeDriver: true,
      }),
      Animated.timing(scale, {
        toValue: 0.95,
        duration: 200,
        useNativeDriver: true,
      }),
    ]).start(({ finished }) => {
      if (finished) {
        setToast(null);
      }
    });
  }, [translateY, opacity, scale]);

  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, gesture) => {
        return (
          gesture.dy < -8 &&
          Math.abs(gesture.dy) > Math.abs(gesture.dx)
        );
      },

      onPanResponderMove: (_, gesture) => {
        // Allow only upward movement
        translateY.setValue(Math.min(0, gesture.dy));
      },

      onPanResponderRelease: (_, gesture) => {
        if (gesture.dy < -50 || gesture.vy < -0.5) {
          dismissToast();
        } else {
          // Return toast to its original position
          Animated.spring(translateY, {
            toValue: 0,
            friction: 7,
            tension: 80,
            useNativeDriver: true,
          }).start();
        }
      },

      onPanResponderTerminate: () => {
        Animated.spring(translateY, {
          toValue: 0,
          friction: 7,
          tension: 80,
          useNativeDriver: true,
        }).start();
      },
    })
  ).current;

  useEffect(() => {
    if (!toast) return;

    translateY.setValue(-35);
    opacity.setValue(0);
    scale.setValue(0.95);

    Animated.parallel([
      Animated.timing(translateY, {
        toValue: 0,
        duration: 350,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(opacity, {
        toValue: 1,
        duration: 300,
        useNativeDriver: true,
      }),
      Animated.spring(scale, {
        toValue: 1,
        friction: 7,
        tension: 80,
        useNativeDriver: true,
      }),
    ]).start();

    timerRef.current = setTimeout(() => {
      dismissToast();
    }, TOAST_DURATION);

    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, [toast, translateY, opacity, scale, dismissToast]);
  const config = toast ? toastConfig[toast.type] : null;

  return (
    <ToastContext.Provider value={{ showToast }}>
      <View style={{ flex: 1 }}>
        {children}

        {toast && config && (
          <View
            pointerEvents="box-none"
            style={styles.container}
          >
            <Animated.View
              {...panResponder.panHandlers}
              style={[
                styles.toast,
                {
                  opacity,
                  transform: [
                    { translateY },
                    { scale },
                  ],
                },
              ]}
            >
              <View
                style={[
                  styles.iconContainer,
                  { backgroundColor: config.background },
                ]}
              >
                <Ionicons
                  name={config.icon}
                  size={27}
                  color={config.color}
                />
              </View>

              <View style={styles.content}>
                <Text style={styles.title}>
                  {config.title}
                </Text>

                <Text style={styles.message}>
                  {toast.message}
                </Text>
              </View>
            </Animated.View>
          </View>
        )}
      </View>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);

  if (!context) {
    throw new Error(
      "useToast must be used inside ToastProvider"
    );
  }

  return context;
}

const styles = StyleSheet.create({
  container: {
    position: "absolute",
    top: 55,
    left: 16,
    right: 16,
    zIndex: 99999,
    elevation: 99999,
  },

  toast: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    padding: 14,
    gap: 12,

    shadowColor: "#000000",
    shadowOffset: {
      width: 0,
      height: 5,
    },
    shadowOpacity: 0.12,
    shadowRadius: 12,
    elevation: 8,

    borderWidth: 1,
    borderColor: "#F0F0F0",
  },

  iconContainer: {
    width: 46,
    height: 46,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },

  content: {
    flex: 1,
    gap: 3,
  },

  title: {
    fontSize: 15,
    fontFamily: "NunitoSans_800ExtraBold",
    color: "#222222",
  },

  message: {
    fontSize: 13,
    fontFamily: "NunitoSans_600SemiBold",
    color: "#666666",
    lineHeight: 19,
  },
});
