
import axios, { AxiosError } from 'axios';
import { API_BASE_URL } from '../config/env';

// Supported HTTP methods
export type HttpMethod =
  | 'GET'
  | 'POST'
  | 'PUT'
  | 'PATCH'
  | 'DELETE';

// Request configuration
interface ApiRequestOptions {
  method: HttpMethod;
  endpoint: string;
  data?: unknown;
  params?: Record<string, unknown>;
  headers?: Record<string, string>;
}

// Standardized API error
export class ApiError extends Error {
  status?: number;
  data?: unknown;

  constructor(message: string, status?: number, data?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

// Create one Axios instance for the entire app
const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: {
    Accept: 'application/json',
  },
});

// Store authentication token in memory
let authToken: string | null = null;

// Call this after login or logout
export const setAuthToken = (token: string | null) => {
  authToken = token;
};

// Automatically attach token to requests
api.interceptors.request.use((config) => {
  if (authToken) {
    config.headers.Authorization = `Bearer ${authToken}`;
  }

  return config;
});

// Common reusable API function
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
      const axiosError = error as AxiosError<{
        detail?: string;
        message?: string;
      }>;

      const responseData = axiosError.response?.data;

      let message =
        responseData?.detail ||
        responseData?.message ||
        axiosError.message ||
        'Something went wrong';

      if (axiosError.code === 'ECONNABORTED') {
        message = 'Request timed out. Please try again.';
      } else if (axiosError.message === 'Network Error') {
        message =
          'Unable to connect to the server. Please check your connection.';
      }

      throw new ApiError(
        message,
        axiosError.response?.status,
        responseData
      );
    }

    throw error;
  }
}
