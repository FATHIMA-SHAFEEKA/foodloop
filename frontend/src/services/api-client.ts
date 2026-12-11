
import axios from "axios";
import { normalizeApiError } from "./api-error";

const API_BASE_URL = "/api/v1";
const REQUEST_TIMEOUT_MS = 10_000;

const SAFE_METHODS = new Set([
  "GET",
  "HEAD",
  "OPTIONS",
]);

let csrfToken: string | null = null;

export function setCsrfToken(token: string | null): void {
  csrfToken = token;
}

export function clearCsrfToken(): void {
  csrfToken = null;
}

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: REQUEST_TIMEOUT_MS,
  withCredentials: true,
  allowAbsoluteUrls: false,

  headers: {
    Accept: "application/json",
  },
});

apiClient.interceptors.request.use((config) => {
  const method = (config.method ?? "GET").toUpperCase();

  if (!SAFE_METHODS.has(method) && csrfToken) {
    config.headers.set("X-CSRF-Token", csrfToken);
  }

  return config;
});

apiClient.interceptors.response.use(
  (response) => response,

  (error: unknown) => {
    return Promise.reject(normalizeApiError(error));
  },
);
