import axios from "axios";

export const TOKEN_STORAGE_KEY = "auth_token";

export const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || "/api",
  headers: {
    "Content-Type": "application/json",
  },
});

apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_STORAGE_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

interface ErrorBody {
  error?: {
    message?: string;
    code?: string;
    details?: Array<{ field?: string; message?: string }>;
  };
}

export const getApiErrorMessage = (error: unknown, fallback = "Something went wrong"): string => {
  if (axios.isAxiosError<ErrorBody>(error)) {
    const apiError = error.response?.data?.error;
    if (apiError?.details && Array.isArray(apiError.details) && apiError.details.length > 0) {
      return apiError.details
        .map((d) => d.message)
        .filter(Boolean)
        .join(". ");
    }
    if (apiError?.message) {
      return apiError.message;
    }
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return fallback;
};
