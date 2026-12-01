
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";

import * as SecureStore from "expo-secure-store";

import {
  setAuthToken,
  setSessionExpiredHandler,
} from "@/api/apiClient";

import { AuthSession, AuthUser } from "@/types/auth";

const AUTH_STORAGE_KEY = "rashloo_auth_session";

interface AuthContextType {
  user: AuthUser | null;
  session: AuthSession | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (session: AuthSession) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider = ({
  children,
}: {
  children: React.ReactNode;
}) => {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Restore session when app starts
  useEffect(() => {
    const restoreSession = async () => {
      try {
        console.log("Checking saved session...");
        const savedSession = await SecureStore.getItemAsync(
          AUTH_STORAGE_KEY
        );
        console.log("Saved session exists:", !!savedSession);

        if (savedSession) {
          const parsed: AuthSession = JSON.parse(savedSession);

          if (
            parsed.access_token &&
            parsed.refresh_token &&
            parsed.user
          ) {
            setAuthToken(parsed.access_token);
            setSession(parsed);
            console.log("Session restored successfully");
          } else {
            await SecureStore.deleteItemAsync(AUTH_STORAGE_KEY);
          }
        }
      } catch (error) {
        console.error("Session restoration failed:", error);

        setAuthToken(null);
        setSession(null);

        await SecureStore.deleteItemAsync(AUTH_STORAGE_KEY);
      } finally {
        setIsLoading(false);
      }
    };

    restoreSession();
  }, []);

  // Keep React authentication state synchronized with API refresh failures
  useEffect(() => {
    setSessionExpiredHandler(() => {
      setAuthToken(null);
      setSession(null);
    });

    return () => {
      setSessionExpiredHandler(null);
    };
  }, []);

  // Save session after successful OTP verification
  const login = useCallback(async (newSession: AuthSession) => {
    await SecureStore.setItemAsync(
      AUTH_STORAGE_KEY,
      JSON.stringify(newSession)
    );

    setAuthToken(newSession.access_token);
    setSession(newSession);
  }, []);

  // Clear local session
  const logout = useCallback(async () => {
    setAuthToken(null);
    setSession(null);

    await SecureStore.deleteItemAsync(AUTH_STORAGE_KEY);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user: session?.user ?? null,
        session,
        isAuthenticated: !!session,
        isLoading,
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider");
  }

  return context;
};
