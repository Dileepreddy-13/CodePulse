export interface ObservabilityLogEntry {
  level: "info" | "warn" | "error";
  message: string;
  requestId: string;
  route: string;
  context?: Record<string, string | number | boolean | null>;
  timestamp: string;
}

function generateRequestId(): string {
  if (typeof globalThis.crypto?.randomUUID === "function") {
    return globalThis.crypto.randomUUID();
  }
  return `req-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export class ErrorLogger {
  private readonly entries: ObservabilityLogEntry[] = [];

  log(
    level: ObservabilityLogEntry["level"],
    message: string,
    context?: Record<string, string | number | boolean | null>,
  ): ObservabilityLogEntry {
    const requestId =
      typeof context?.requestId === "string" && context.requestId.trim()
        ? context.requestId.trim()
        : generateRequestId();
    const route =
      typeof context?.route === "string" && context.route.trim()
        ? context.route.trim()
        : typeof context?.url === "string" && context.url.trim()
          ? context.url.trim()
          : "unknown";

    const entry: ObservabilityLogEntry = {
      level,
      message,
      requestId,
      route,
      context,
      timestamp: new Date().toISOString(),
    };
    this.entries.push(entry);
    return entry;
  }

  error(
    message: string,
    context?: Record<string, string | number | boolean | null>,
  ): ObservabilityLogEntry {
    return this.log("error", message, context);
  }

  getEntries(): readonly ObservabilityLogEntry[] {
    return this.entries;
  }
}

export const defaultErrorLogger = new ErrorLogger();

export interface AxiosLikeHeaders {
  Authorization?: string;
  [key: string]: string | undefined;
}

export interface AxiosLikeRequestConfig {
  url?: string;
  method?: string;
  headers?: AxiosLikeHeaders;
  data?: unknown;
  _retry?: boolean;
}

export interface AxiosLikeError<T = unknown> extends Error {
  config?: AxiosLikeRequestConfig;
  response?: {
    status?: number;
    data?: T;
  };
}

export interface AxiosLikeClient<TResponse = unknown> {
  (config: AxiosLikeRequestConfig): Promise<TResponse>;
  defaults?: {
    headers?: {
      common?: AxiosLikeHeaders;
    };
  };
  interceptors: {
    response: {
      use: (
        onFulfilled: (response: TResponse) => TResponse | Promise<TResponse>,
        onRejected: (error: AxiosLikeError) => Promise<TResponse>,
      ) => number;
    };
  };
}

export interface SupabaseSessionRefresher {
  refreshSession: () => Promise<string | null>;
}

export interface AuthRefreshInterceptorOptions<TResponse = unknown> {
  client: AxiosLikeClient<TResponse>;
  sessionRefresher: SupabaseSessionRefresher;
  logger?: ErrorLogger;
  onRefreshFailed?: (error: unknown) => void;
}

export function attachAuth401RefreshInterceptor<TResponse = unknown>({
  client,
  sessionRefresher,
  logger = defaultErrorLogger,
  onRefreshFailed,
}: AuthRefreshInterceptorOptions<TResponse>): number {
  let inflightRefreshPromise: Promise<string | null> | null = null;

  const runSingleFlightRefresh = async (): Promise<string | null> => {
    if (!inflightRefreshPromise) {
      inflightRefreshPromise = sessionRefresher
        .refreshSession()
        .finally(() => {
          inflightRefreshPromise = null;
        });
    }
    return inflightRefreshPromise;
  };

  return client.interceptors.response.use(
    (response) => response,
    async (error: AxiosLikeError): Promise<TResponse> => {
      const status = error.response?.status;
      const originalConfig = error.config;

      if (status !== 401 || !originalConfig || originalConfig._retry) {
        return Promise.reject(error);
      }

      originalConfig._retry = true;

      try {
        const refreshedAccessToken = await runSingleFlightRefresh();
        if (!refreshedAccessToken) {
          throw new Error("Supabase session refresh returned no access token");
        }

        const nextHeaders: AxiosLikeHeaders = {
          ...(originalConfig.headers ?? {}),
          Authorization: `Bearer ${refreshedAccessToken}`,
        };
        originalConfig.headers = nextHeaders;

        if (client.defaults?.headers?.common) {
          client.defaults.headers.common.Authorization = `Bearer ${refreshedAccessToken}`;
        }

        return await client(originalConfig);
      } catch (refreshError: unknown) {
        logger.error("Failed to refresh session after 401 response", {
          route: originalConfig.url ?? "unknown",
          url: originalConfig.url ?? "unknown",
          requestId: originalConfig.headers?.["x-request-id"] ?? null,
          status: 401,
        });
        onRefreshFailed?.(refreshError);
        return Promise.reject(error);
      }
    },
  );
}
