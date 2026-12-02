import { getAnonymousId, readGuestSessionId } from "@/lib/analytics/anonymousId";
import { clearSession } from "@/lib/auth/session";
import { ApiError } from "./ApiError";
import type { ApiEnvelope } from "./types";

const DEFAULT_TIMEOUT_MS = 15000;

export interface RequestOptions extends Omit<RequestInit, "body"> {
  body?: unknown;
  timeoutMs?: number;
}

function getBaseUrl(): string {
  return process.env.NEXT_PUBLIC_API_BASE_URL ?? "";
}

/**
 * Joins the configured base URL with an endpoint path.
 *
 * Endpoint paths in this module are written with their full `/api/...` prefix.
 * The base URL is allowed to be configured either way — with or without a
 * trailing `/api` — because both forms are in circulation across environments:
 *
 *   base ".../dev"      + "/api/auth/signin" -> ".../dev/api/auth/signin"
 *   base ".../dev/api"  + "/api/auth/signin" -> ".../dev/api/auth/signin"
 *
 * Without this normalisation the second form produces a doubled `/api/api/...`
 * and every request 404s. Trailing slashes on the base are trimmed too.
 */
function buildUrl(path: string): string {
  if (/^https?:\/\//.test(path)) return path;
  const base = getBaseUrl().replace(/\/+$/, "");
  const suffix = path.startsWith("/") ? path : `/${path}`;
  if (suffix.startsWith("/api/") && /\/api$/.test(base)) {
    return `${base}${suffix.slice("/api".length)}`;
  }
  return `${base}${suffix}`;
}

let redirectingToLogin = false;

/**
 * A 401 on a request that carried a bearer token means the session is dead (expired / revoked):
 * clear it and send the user to the login page, keeping where they were as `next`. Requests
 * without a token (e.g. a wrong password on sign-in) are left for the caller to report.
 */
function handleUnauthorized(headers: HeadersInit | undefined) {
  if (typeof window === "undefined" || redirectingToLogin) return;
  const sent = new Headers(headers).has("Authorization");
  if (!sent) return;

  redirectingToLogin = true;
  clearSession();
  const { pathname, search } = window.location;
  if (pathname === "/signin") {
    redirectingToLogin = false;
    return;
  }
  const next = encodeURIComponent(`${pathname}${search}`);
  window.location.replace(`/signin?next=${next}`);
}

/**
 * Headers every request carries so the backend can tell which app is calling and count people who
 * aren't signed in: `X-Platform`, and `X-Anonymous-Id` (plus `X-Guest-Session-Id` for a guest) when there's no bearer token.
 *
 * Off unless `NEXT_PUBLIC_SEND_ANALYTICS_HEADERS=true`: they are custom headers, so a browser only
 * sends them if the API's CORS preflight lists them in `Access-Control-Allow-Headers`. Until it does,
 * sending them would make every cross-origin request fail.
 */
function analyticsHeaders(headers: HeadersInit | undefined): Record<string, string> {
  if (process.env.NEXT_PUBLIC_SEND_ANALYTICS_HEADERS !== "true") return {};
  const out: Record<string, string> = { "X-Platform": "web" };
  if (!new Headers(headers).has("Authorization")) {
    const id = getAnonymousId();
    if (id) out["X-Anonymous-Id"] = id;
    const guest = readGuestSessionId();
    if (guest) out["X-Guest-Session-Id"] = guest;
  }
  return out;
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { body, timeoutMs = DEFAULT_TIMEOUT_MS, headers, ...rest } = options;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  let response: Response;
  try {
    response = await fetch(buildUrl(path), {
      ...rest,
      headers: {
        "Content-Type": "application/json",
        ...analyticsHeaders(headers),
        ...headers,
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
  } catch (cause) {
    if (cause instanceof DOMException && cause.name === "AbortError") {
      throw new ApiError("Request timed out. Please try again.", {
        kind: "timeout",
        cause,
      });
    }
    throw new ApiError("Unable to reach the server. Check your connection and try again.", {
      kind: "network",
      cause,
    });
  } finally {
    clearTimeout(timeout);
  }

  if (response.status === 401) handleUnauthorized(headers);

  let payload: ApiEnvelope<T> | undefined;
  const rawText = await response.text();
  if (rawText) {
    try {
      payload = JSON.parse(rawText) as ApiEnvelope<T>;
    } catch (cause) {
      if (response.ok) {
        throw new ApiError("Received an unexpected response from the server.", {
          kind: "parse",
          status: response.status,
          cause,
        });
      }
      // Non-2xx responses aren't guaranteed to return JSON (proxies, load balancers,
      // unhandled server errors) — fall through to the status-based ApiError below.
    }
  }

  if (payload && payload.success === false) {
    // Backend error envelope: { success: false, message, statusCode, details? }.
    // Older mock responses used a nested { error: { code, message, details } }.
    const legacy = payload.error;
    throw new ApiError(
      legacy?.message ?? payload.message ?? `Request failed with status ${response.status}.`,
      {
        kind: "api",
        status: payload.statusCode ?? response.status,
        code: legacy?.code,
        details: legacy?.details ?? payload.details,
      },
    );
  }

  if (!response.ok) {
    throw new ApiError(`Request failed with status ${response.status}.`, {
      kind: "api",
      status: response.status,
    });
  }

  if (payload && payload.success === true) {
    return payload.data;
  }

  return payload as T;
}

export const apiClient = {
  get: <T>(path: string, options?: RequestOptions) =>
    request<T>(path, { ...options, method: "GET" }),
  post: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    request<T>(path, { ...options, method: "POST", body }),
  put: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    request<T>(path, { ...options, method: "PUT", body }),
  patch: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    request<T>(path, { ...options, method: "PATCH", body }),
  delete: <T>(path: string, options?: RequestOptions) =>
    request<T>(path, { ...options, method: "DELETE" }),
};

export interface RawResponse {
  ok: boolean;
  status: number;
  statusText: string;
  durationMs: number;
  /** Parsed JSON body when available, otherwise the raw text. */
  body: unknown;
}

/**
 * Fire a request and return the full response (status + parsed body) instead of
 * unwrapping the envelope or throwing on non-2xx. Used by the API playground so
 * every outcome — including 4xx/5xx — can be inspected in the UI.
 */
export async function rawRequest(
  method: string,
  path: string,
  options: RequestOptions = {},
): Promise<RawResponse> {
  const { body, timeoutMs = DEFAULT_TIMEOUT_MS, headers, ...rest } = options;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  const startedAt = performance.now();

  let response: Response;
  try {
    response = await fetch(buildUrl(path), {
      ...rest,
      method,
      headers: {
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...analyticsHeaders(headers),
        ...headers,
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
  } catch (cause) {
    if (cause instanceof DOMException && cause.name === "AbortError") {
      throw new ApiError("Request timed out. Please try again.", { kind: "timeout", cause });
    }
    throw new ApiError("Unable to reach the server. Check your connection and try again.", {
      kind: "network",
      cause,
    });
  } finally {
    clearTimeout(timeout);
  }

  const durationMs = Math.round(performance.now() - startedAt);
  const rawText = await response.text();
  let parsed: unknown = rawText;
  if (rawText) {
    try {
      parsed = JSON.parse(rawText);
    } catch {
      // keep raw text
    }
  }

  return {
    ok: response.ok,
    status: response.status,
    statusText: response.statusText,
    durationMs,
    body: parsed,
  };
}
