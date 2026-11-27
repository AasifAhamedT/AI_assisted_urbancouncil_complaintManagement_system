import axios, { AxiosError, type AxiosRequestConfig } from "axios";

import { webEnv } from "../env";
import { sessionStore } from "../auth/session-store";
import type { Session, SessionTokens } from "./types";

interface ErrorBody {
  error?: {
    code?: string;
    message?: string;
    details?: unknown;
    requestId?: string;
  };
}

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown,
    public readonly requestId?: string
  ) {
    super(message);
    this.name = "ApiError";
  }
}

const http = axios.create({
  baseURL: webEnv.apiBaseUrl,
  timeout: 15_000,
  headers: { Accept: "application/json" }
});

export const knowledgeRequestTimeoutMs = 200_000;
const refreshing = new Map<Session, Promise<void>>();
const sessionChanged = () => new ApiError(401, "SESSION_CHANGED", "Your sign-in session changed. Please try again.");

const toApiError = (error: unknown): ApiError => {
  if (error instanceof ApiError) return error;
  if (error instanceof AxiosError) {
    const body = error.response?.data as ErrorBody | undefined;
    return new ApiError(
      error.response?.status ?? 0,
      body?.error?.code ?? "NETWORK_ERROR",
      body?.error?.message ?? "The server could not be reached. Please try again.",
      body?.error?.details,
      body?.error?.requestId
    );
  }
  return new ApiError(0, "UNKNOWN_ERROR", "An unexpected error occurred.");
};

const refreshSession = async (session: Session): Promise<void> => {
  const response = await axios.post<{ data: { tokens: SessionTokens } }>(
    `${webEnv.apiBaseUrl}/api/v1/auth/refresh`,
    { refreshToken: session.tokens.refreshToken },
    { timeout: 15_000 }
  );
  if (sessionStore.get() !== session) {
    throw sessionChanged();
  }
  sessionStore.set({ ...session, tokens: response.data.data.tokens });
};

export const apiRequest = async <T>(
  config: AxiosRequestConfig,
  allowRefresh = true
): Promise<T> => {
  const session = sessionStore.get();
  try {
    const response = await http.request<T>({
      ...config,
      headers: {
        ...config.headers,
        ...(session ? { Authorization: `Bearer ${session.tokens.accessToken}` } : {})
      }
    });
    return response.data;
  } catch (rawError) {
    const error = toApiError(rawError);
    const isAuthRoute = String(config.url ?? "").includes("/auth/");
    if (error.status === 401 && allowRefresh && session && !isAuthRoute) {
      const current = sessionStore.get();
      // Token rotation preserves the user object. A new login creates a new one.
      if (current?.user !== session.user) throw sessionChanged();
      try {
        if (current === session) {
          let pending = refreshing.get(session);
          if (!pending) {
            pending = refreshSession(session).finally(() => { refreshing.delete(session); });
            refreshing.set(session, pending);
          }
          await pending;
        }
      } catch (refreshError) {
        if (sessionStore.get()?.user !== session.user) throw sessionChanged();
        const failure = toApiError(refreshError);
        if ([401, 403, 423].includes(failure.status)) {
          if (sessionStore.get() === session) sessionStore.clear();
          throw new ApiError(401, "SESSION_EXPIRED", "Your session expired. Please sign in again.");
        }
        throw failure;
      }
      if (sessionStore.get()?.user !== session.user) throw sessionChanged();
      // A retried request's 403/409/500 is not a failed sign-in refresh.
      return apiRequest<T>(config, false);
    }
    throw error;
  }
};

export const messageFromError = (error: unknown): string =>
  error instanceof ApiError ? error.message : "Something went wrong. Please try again.";
