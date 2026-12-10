
import axios, {
  AxiosError,
  InternalAxiosRequestConfig,
} from "axios";
import * as SecureStore from "expo-secure-store";

import { API_BASE_URL } from "@/config/env";
import { AuthSession, RefreshResponse } from "@/types/auth";

const AUTH_STORAGE_KEY = "rashloo_auth_session";

interface ApiRequestOptions {
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  endpoint: string;
  data?: unknown;
  params?: Record<string, unknown>;
  headers?: Record<string, string>;
}

interface RetryConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
}

export class ApiError extends Error {
  status?: number;
  data?: unknown;

  constructor(message: string, status?: number, data?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.data = data;
  }
}

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: {
    Accept: "application/json",
  },
});

const refreshApi = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: {
    Accept: "application/json",
  },
});

let authToken: string | null = null;
let refreshPromise: Promise<string> | null = null;
let onSessionExpired: (() => void) | null = null;

export const setAuthToken = (token: string | null) => {
  authToken = token;
};

export const setSessionExpiredHandler = (
  handler: (() => void) | null
) => {
  onSessionExpired = handler;
};

// Clear the session only when it is genuinely invalid.
let isExpiringSession = false;

const expireSession = async () => {
  if (isExpiringSession) return;

  isExpiringSession = true;
  authToken = null;

  try {
    await SecureStore.deleteItemAsync(AUTH_STORAGE_KEY);
  } finally {
    onSessionExpired?.();
    isExpiringSession = false;
  }
};

// Attach the current access token to requests.
api.interceptors.request.use((config) => {
  if (authToken) {
    config.headers.Authorization = `Bearer ${authToken}`;
  }

  return config;
});

// All simultaneous refresh requests share one promise.
const refreshAccessToken = async (): Promise<string> => {
  if (refreshPromise) {
    return refreshPromise;
  }

  refreshPromise = (async () => {
    // First, read and validate the locally saved session.
    let session: AuthSession;

    try {
      const saved = await SecureStore.getItemAsync(AUTH_STORAGE_KEY);

      if (!saved) {
        throw new Error("No saved authentication session");
      }

      session = JSON.parse(saved) as AuthSession;

      if (
        !session.access_token ||
        !session.refresh_token ||
        !session.user
      ) {
        throw new Error("Invalid saved authentication session");
      }
    } catch (error) {
      await expireSession();
      throw error;
    }

    // Next, request new tokens from the backend.
    let response;

    try {
      response = await refreshApi.post<RefreshResponse>(
        "/auth/refresh-token",
        {
          refresh_token: session.refresh_token,
        }
      );
    } catch (error) {
      const status = axios.isAxiosError(error)
        ? error.response?.status
        : undefined;

      // Only an explicit rejection means the refresh token is invalid.
      if (status === 401 || status === 403) {
        await expireSession();
      }

      // Network errors and server errors preserve the saved session.
      throw error;
    }

    const refreshed = response.data?.data;

    if (
      !response.data?.status ||
      !refreshed?.access_token ||
      !refreshed?.refresh_token
    ) {
      throw new Error("Invalid token refresh response");
    }

    // Preserve the existing customer details.
    const updatedSession: AuthSession = {
      ...session,
      access_token: refreshed.access_token,
      refresh_token: refreshed.refresh_token,
      token_type: refreshed.token_type,
      expires_in: refreshed.expires_in,
    };

    await SecureStore.setItemAsync(
      AUTH_STORAGE_KEY,
      JSON.stringify(updatedSession)
    );

    authToken = updatedSession.access_token;

    return updatedSession.access_token;
  })();

  try {
    return await refreshPromise;
  } finally {
    refreshPromise = null;
  }
};

// Automatically refresh an expired access token.
api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as RetryConfig | undefined;
    const status = error.response?.status;

    // LOGOUT whenever any API returns 403
    if (status === 403) {
      await expireSession();
      return Promise.reject(error);
    }

    // Handle expired access token (401)
    if (
      status !== 401 ||
      !originalRequest ||
      originalRequest._retry
    ) {
      return Promise.reject(error);
    }

    const url = originalRequest.url ?? "";

    const isAuthEndpoint =
      url.includes("/auth/login") ||
      url.includes("/auth/register") ||
      url.includes("/auth/verify") ||
      url.includes("/auth/refresh-token") ||
      url.includes("/auth/forgot-password");

    if (isAuthEndpoint || !authToken) {
      return Promise.reject(error);
    }

    originalRequest._retry = true;

    const requestHeader =
      originalRequest.headers.get("Authorization");

    const requestToken =
      typeof requestHeader === "string"
        ? requestHeader.replace(/^Bearer\s+/i, "")
        : null;

    if (requestToken && requestToken !== authToken) {
      originalRequest.headers.set(
        "Authorization",
        `Bearer ${authToken}`
      );

      return api(originalRequest);
    }

    try {
      const newToken = await refreshAccessToken();

      originalRequest.headers.set(
        "Authorization",
        `Bearer ${newToken}`
      );

      return api(originalRequest);
    } catch (refreshError) {
      return Promise.reject(refreshError);
    }
  }
);

// Reusable API function.
export async function apiRequest<T = unknown>({
  method,
  endpoint,
  data,
  params,
  headers,
}: ApiRequestOptions): Promise<T> {
  try {
    const response = await api.request<T>({
      method,
      url: endpoint,
      data,
      params,
      headers,
    });

    return response.data;
  } catch (error) {
    if (axios.isAxiosError(error)) {
      const responseData = error.response?.data as
        | {
            detail?: string | Array<{ msg?: string }>;
            msg?: string;
          }
        | undefined;

      let message = "Something went wrong";

      if (typeof responseData?.detail === "string") {
        message = responseData.detail;
      } else if (Array.isArray(responseData?.detail)) {
        message =
          responseData.detail
            .map((item) => item.msg)
            .filter(Boolean)
            .join(", ") || message;
      } else if (responseData?.msg) {
        message = responseData.msg;
      } else if (error.code === "ECONNABORTED") {
        message = "Request timed out. Please try again.";
      } else if (error.message === "Network Error") {
        message =
          "Unable to connect to the server. Please check your connection.";
      } else if (error.message) {
        message = error.message;
      }

      throw new ApiError(
        message,
        error.response?.status,
        responseData
      );
    }

    throw error;
  }
}
