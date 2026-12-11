import axios from "axios";
import { BACKEND_API_URL, JWT_TOKEN, REQUEST_TIMEOUT_MS } from "../../config/env.js";

export const apiClient = axios.create({
  baseURL: BACKEND_API_URL,
  timeout: REQUEST_TIMEOUT_MS,
  headers: JWT_TOKEN
    ? {
        authorization: JWT_TOKEN,
      }
    : undefined,
});

export function formatApiError(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const status = error.response?.status;
    const serverMessage =
      typeof error.response?.data === "object" && error.response?.data !== null
        ? (error.response.data as { message?: string }).message
        : undefined;
    if (serverMessage) {
      return status ? `HTTP ${status}: ${serverMessage}` : serverMessage;
    }
    return error.message || "HTTP request failed";
  }

  if (error instanceof Error) {
    return error.message;
  }

  return String(error);
}
