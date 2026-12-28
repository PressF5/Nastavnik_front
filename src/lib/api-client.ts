import { useAuthStore, type AuthUser } from "@/store/auth-store";

const API_BASE = process.env.NEXT_PUBLIC_API_URL;

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

type ApiRequestOptions = RequestInit & {
  params?: Record<string, string | number | boolean | undefined>;
};

export type AuthResponse = AuthUser & {
  accessToken: string;
};

let refreshRequest: Promise<AuthResponse> | null = null;

function getApiBase(): string {
  if (!API_BASE) {
    throw new Error("Не задана переменная NEXT_PUBLIC_API_URL");
  }

  return API_BASE.replace(/\/+$/, "");
}

function getCookie(name: string): string | undefined {
  if (typeof document === "undefined") {
    return undefined;
  }

  const prefix = `${name}=`;
  const cookie = document.cookie
    .split("; ")
    .find((item) => item.startsWith(prefix));

  if (!cookie) {
    return undefined;
  }

  return decodeURIComponent(cookie.slice(prefix.length));
}

async function prepareCsrfToken(): Promise<string> {
  const response = await fetch(`${getApiBase()}/api/auth/csrf`, {
    method: "GET",
    credentials: "include",
    headers: {
      Accept: "application/json",
    },
    cache: "no-store",
  });

  if (!response.ok) {
    throw new ApiError("Не удалось получить CSRF-токен.", response.status);
  }

  const token = getCookie("XSRF-TOKEN");

  if (!token) {
    throw new Error(
      "CSRF cookie XSRF-TOKEN не получена. Проверьте настройки Spring Security, CORS и доменов.",
    );
  }

  return token;
}

async function readApiError(response: Response): Promise<ApiError> {
  const details: unknown = await response.json().catch(() => undefined);

  let message = `Ошибка HTTP: ${response.status}`;

  if (typeof details === "object" && details !== null) {
    if ("message" in details && typeof details.message === "string") {
      message = details.message;
    } else if ("detail" in details && typeof details.detail === "string") {
      message = details.detail;
    } else if ("error" in details && typeof details.error === "string") {
      message = details.error;
    } else if ("title" in details && typeof details.title === "string") {
      message = details.title;
    }
  }

  return new ApiError(message, response.status, details);
}

function isAuthEndpoint(path: string): boolean {
  return /^\/api\/auth\/(login|refresh|logout|csrf)(\/|$)/.test(path);
}

/**
 * Обновляет access JWT через refresh token из HttpOnly cookie.
 * Все параллельные вызовы используют один запрос.
 */
export function refreshSession(): Promise<AuthResponse> {
  if (!refreshRequest) {
    refreshRequest = (async () => {
      const csrfToken = await prepareCsrfToken();

      const response = await fetch(`${getApiBase()}/api/auth/refresh`, {
        method: "POST",
        credentials: "include",
        headers: {
          Accept: "application/json",
          "X-XSRF-TOKEN": csrfToken,
        },
        cache: "no-store",
      });

      if (!response.ok) {
        throw await readApiError(response);
      }

      return (await response.json()) as AuthResponse;
    })().finally(() => {
      refreshRequest = null;
    });
  }

  return refreshRequest;
}

function buildUrl(path: string, params?: ApiRequestOptions["params"]): URL {
  const url = new URL(`${getApiBase()}/${path.replace(/^\/+/, "")}`);

  if (params) {
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined) {
        url.searchParams.set(key, String(value));
      }
    }
  }

  return url;
}

function createHeaders(
  initialHeaders: HeadersInit | undefined,
  accessToken: string | null,
  body: BodyInit | null | undefined,
  csrfToken?: string,
): Headers {
  const headers = new Headers(initialHeaders);

  headers.set("Accept", "application/json");

  if (accessToken) {
    headers.set("Authorization", `Bearer ${accessToken}`);
  }

  if (
    body !== undefined &&
    body !== null &&
    !(typeof FormData !== "undefined" && body instanceof FormData) &&
    !(typeof Blob !== "undefined" && body instanceof Blob) &&
    !(body instanceof URLSearchParams)
  ) {
    headers.set("Content-Type", "application/json");
  }

  if (csrfToken) {
    headers.set("X-XSRF-TOKEN", csrfToken);
  }

  return headers;
}

export async function apiFetch<T>(
  path: string,
  options: ApiRequestOptions = {},
): Promise<T> {
  const { params, headers: initialHeaders, ...requestOptions } = options;

  const url = buildUrl(path, params);
  const normalizedPath = `/${path.replace(/^\/+/, "")}`;
  const method = (requestOptions.method ?? "GET").toUpperCase();

  const isUnsafeMethod = !["GET", "HEAD", "OPTIONS", "TRACE"].includes(method);

  const csrfToken =
    isUnsafeMethod && typeof document !== "undefined"
      ? await prepareCsrfToken()
      : undefined;

  const tokenUsed = useAuthStore.getState().accessToken;

  const sendRequest = (accessToken: string | null) =>
    fetch(url, {
      ...requestOptions,
      method,
      headers: createHeaders(
        initialHeaders,
        accessToken,
        requestOptions.body,
        csrfToken,
      ),
      credentials: "include",
    });

  let response = await sendRequest(tokenUsed);

  if (response.status === 401 && !isAuthEndpoint(normalizedPath)) {
    let accessToken = useAuthStore.getState().accessToken;

    // Другой запрос мог уже обновить токен.
    if (!accessToken || accessToken === tokenUsed) {
      try {
        const refreshed = await refreshSession();

        useAuthStore.getState().setAuth(refreshed.accessToken, {
          id: refreshed.id,
          email: refreshed.email,
          firstName: refreshed.firstName,
          lastName: refreshed.lastName,
          middleName: refreshed.middleName,
          role: refreshed.role,
          accountStatus: refreshed.accountStatus,
          mustChangePassword: refreshed.mustChangePassword,
        });

        accessToken = refreshed.accessToken;
      } catch (error) {
        // Удаляем сессию только при недействительном refresh token
        // или отказе сервера в обновлении авторизации.
        if (
          error instanceof ApiError &&
          (error.status === 401 || error.status === 403)
        ) {
          useAuthStore.getState().clearAuth();
        }

        throw await readApiError(response);
      }
    }

    // Повторяем исходный запрос не более одного раза.
    response = await sendRequest(accessToken);
  }

  if (!response.ok) {
    throw await readApiError(response);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const contentType = response.headers.get("content-type") ?? "";

  if (
    contentType.includes("application/pdf") ||
    contentType.includes("application/octet-stream") ||
    contentType.includes("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
  ) {
    return (await response.blob()) as T;
  }

  const responseBody = await response.text();

  if (!responseBody.trim()) {
    return undefined as T;
  }

  return JSON.parse(responseBody) as T;
}
