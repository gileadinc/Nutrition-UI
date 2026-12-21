import { getAnonymousId, readGuestSessionId } from "@/lib/analytics/anonymousId";
import { clearSession, getSession, refreshSession } from "@/lib/auth/session";
import { ApiError, isApiError, type ApiErrorOptions } from "./ApiError";
import { noteFailedRequest, withReference } from "./requestRef";
import type { ApiEnvelope } from "./types";

const DEFAULT_TIMEOUT_MS = 15000;

/** Reads a human message from whatever error shape a service returns (`message`, `error`, `detail`, `errors`). */
function bodyMessage(body: unknown): string | null {
  if (typeof body === "string") return body.trim() || null;
  if (!body || typeof body !== "object") return null;
  const b = body as Record<string, unknown>;
  for (const key of ["message", "error", "detail", "errorMessage", "error_description"]) {
    const v = b[key];
    if (typeof v === "string" && v.trim()) return v.trim();
    if (v && typeof v === "object") {
      const nested = bodyMessage(v);
      if (nested) return nested;
    }
  }
  if (Array.isArray(b.errors)) {
    const parts = b.errors.map((e) => bodyMessage(e)).filter(Boolean);
    if (parts.length) return parts.join(" ");
  }
  return null;
}

/** The server's own message when it sent one, otherwise a plain-language message for the status code. */
function statusMessage(status: number, body: unknown): string {
  const fromServer = bodyMessage(body);
  if (fromServer && !/^(forbidden|unauthorized|internal server error|bad request|not found)$/i.test(fromServer)) return fromServer;
  switch (status) {
    case 400:
      return fromServer ? `The request wasn’t valid: ${fromServer}.` : "The request wasn’t valid. Check what you entered and try again.";
    case 401:
      return "Your session has expired or isn’t allowed to do this. Sign in again.";
    case 403:
      return "You don’t have permission to do this.";
    case 404:
      return "That wasn’t found. It may have been moved or deleted.";
    case 408:
      return "The request timed out. Please try again.";
    case 413:
      return "That file is too large to upload.";
    case 422:
      return "Some of the details aren’t valid. Check them and try again.";
    case 429:
      return "Too many requests right now. Wait a moment and try again.";
    case 502:
    case 503:
    case 504:
      return "The service is temporarily unavailable. Try again in a moment.";
    default:
      return status >= 500
        ? "The server hit an error. Try again, and tell us if it keeps happening."
        : `Request failed (status ${status}).`;
  }
}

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
 * A 401 on a request that carried a bearer token means the session is dead (expired / revoked,
 * or refreshing it just failed): clear it and send the user to the login page, keeping where
 * they were as `next`. Requests without a token (e.g. a wrong password on sign-in) are left for
 * the caller to report.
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

/** `details.code` from the error envelope, however it's nested (see docs/auth-sessions.md). */
function errorCode(details: unknown): string | undefined {
  if (!details || typeof details !== "object") return undefined;
  const code = (details as Record<string, unknown>).code;
  return typeof code === "string" ? code : undefined;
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

/**
 * `X-App-Version`, so the API logs show which release had a problem. Only to our own API, and only when
 * `NEXT_PUBLIC_SEND_APP_VERSION_HEADER=true`: its CORS preflight must list the header first, or browsers
 * block every request.
 */
function versionHeaders(path: string): Record<string, string> {
  const version = process.env.NEXT_PUBLIC_APP_VERSION;
  if (process.env.NEXT_PUBLIC_SEND_APP_VERSION_HEADER !== "true" || !version || /^https?:/.test(path)) return {};
  return { "X-App-Version": version };
}

/** An error for a response the server answered, quoting its request id. */
function responseError(response: Response, message: string, options: ApiErrorOptions): ApiError {
  const requestId = response.headers?.get("X-Request-Id") ?? undefined;
  if (requestId) noteFailedRequest(requestId);
  return new ApiError(withReference(message, requestId), { ...options, requestId });
}

/** One HTTP attempt: fetch, parse the envelope, and throw an ApiError for a non-2xx or `success: false`. */
async function attempt<T>(path: string, options: RequestOptions): Promise<T> {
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
        ...versionHeaders(path),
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

  let payload: ApiEnvelope<T> | undefined;
  const rawText = await response.text();
  if (rawText) {
    try {
      payload = JSON.parse(rawText) as ApiEnvelope<T>;
    } catch (cause) {
      if (response.ok) {
        throw responseError(response, "Received an unexpected response from the server.", {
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
    throw responseError(response, legacy?.message ?? payload.message ?? statusMessage(response.status, payload), {
      kind: "api",
      status: payload.statusCode ?? response.status,
      code: legacy?.code ?? payload.code ?? errorCode(payload.details),
      details: legacy?.details ?? payload.details,
    });
  }

  if (!response.ok) {
    // Other services (e.g. the AWS image/nutrition deployment) don't use the envelope above.
    throw responseError(response, statusMessage(response.status, payload), {
      kind: "api",
      status: response.status,
      details: payload,
    });
  }

  // `{ success: true, data }` is unwrapped. Some services (the image/nutrition API) put the fields
  // next to `success` with no `data` key, so those are returned whole.
  if (payload && payload.success === true && "data" in payload) {
    return payload.data;
  }

  return payload as T;
}

/**
 * Re-sends an `Authorization: Bearer <token>` header with whichever fresh token matches what
 * the original request sent, judged against the session as it was *before* this refresh (the
 * ID token for the nutrition/image API, the access token for everything else — see the two
 * call sites of `authHeader`/`idTokenHeader`).
 */
function withFreshToken(
  headers: HeadersInit | undefined,
  before: { accessToken: string | null; idToken: string | null },
): HeadersInit | undefined {
  const sent = new Headers(headers).get("Authorization");
  if (!sent?.startsWith("Bearer ")) return headers;
  const wasIdToken = before.idToken !== null && sent === `Bearer ${before.idToken}`;
  const { accessToken, idToken } = getSession();
  const fresh = wasIdToken ? (idToken ?? accessToken) : accessToken;
  if (!fresh) return headers;
  return { ...headers, Authorization: `Bearer ${fresh}` };
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const hadToken = new Headers(options.headers).has("Authorization");

  try {
    return await attempt<T>(path, options);
  } catch (err) {
    if (!isApiError(err) || err.status !== 401 || !hadToken) throw err;

    // SESSION_EXPIRED / SESSION_REVOKED mean refreshing would fail too (see docs/auth-sessions.md) —
    // skip straight to signing the user out.
    const code = errorCode(err.details) ?? err.code;
    if (code !== "SESSION_EXPIRED" && code !== "SESSION_REVOKED") {
      const { accessToken, idToken } = getSession();
      const refreshed = await refreshSession();
      if (refreshed) {
        try {
          return await attempt<T>(path, {
            ...options,
            headers: withFreshToken(options.headers, { accessToken, idToken }),
          });
        } catch (retryErr) {
          if (!isApiError(retryErr) || retryErr.status !== 401) throw retryErr;
          err = retryErr;
        }
      }
    }

    handleUnauthorized(options.headers);
    throw err;
  }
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
        ...versionHeaders(path),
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
