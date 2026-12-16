
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";

import { secureStorage } from "@/utils/secureStorage";

import {
  setAuthToken,
  setSessionExpiredHandler,
} from "@/api/apiClient";

import { UserType } from "@/constants/formData";
import { AuthSession, AuthUser } from "@/types/auth";

const AUTH_STORAGE_KEY = "rashloo_auth_session";

interface AuthContextType {
  user: AuthUser | null;
  userType: UserType | null;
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
        const savedSession = await secureStorage.getItem(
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
            await secureStorage.removeItem(AUTH_STORAGE_KEY);
          }
        }
      } catch (error) {
        console.error("Session restoration failed:", error);

        setAuthToken(null);
        setSession(null);

        await secureStorage.removeItem(AUTH_STORAGE_KEY);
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
    await secureStorage.setItem(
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

    await secureStorage.removeItem(AUTH_STORAGE_KEY);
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
        userType:session?.user?.user_type ?? null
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
