"use client";

/**
 * Lightweight client-side auth session for the placeholder / API-testing UI.
 * Tokens are held in localStorage so the API playground and authenticated
 * pages can attach a bearer token. This is intentionally simple — a real
 * build would use httpOnly cookies and refresh rotation on the server.
 */

const STORAGE_KEY = "forkthis.auth.session";

export interface AuthSession {
  accessToken: string | null;
  idToken: string | null;
  refreshToken: string | null;
  email: string | null;
  userId: string | null;
  /** Epoch ms when the access token expires, if known. */
  expiresAt: number | null;
  /**
   * Epoch ms when the 30-day login session ends (sign-in time + `SESSION_MAX_DAYS`).
   * Fixed at sign-in; refreshing the access token never moves it (see docs/auth-sessions.md).
   */
  sessionExpiresAt: number | null;
}

const EMPTY: AuthSession = {
  accessToken: null,
  idToken: null,
  refreshToken: null,
  email: null,
  userId: null,
  expiresAt: null,
  sessionExpiresAt: null,
};

type Listener = () => void;
const listeners = new Set<Listener>();

/**
 * Cached snapshot so getSession() returns a stable reference between changes —
 * required for useSyncExternalStore not to loop.
 */
let snapshot: AuthSession | null = null;

function read(): AuthSession {
  if (typeof window === "undefined") return EMPTY;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return EMPTY;
    return { ...EMPTY, ...(JSON.parse(raw) as Partial<AuthSession>) };
  } catch {
    return EMPTY;
  }
}

function write(session: AuthSession) {
  snapshot = session;
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    } catch {
      // ignore quota / disabled storage
    }
  }
  listeners.forEach((fn) => fn());
}

export function getSession(): AuthSession {
  if (snapshot === null) snapshot = read();
  return snapshot;
}

export function isAuthenticated(): boolean {
  return Boolean(getSession().accessToken);
}

export interface SignInTokens {
  accessToken?: string | null;
  idToken?: string | null;
  refreshToken?: string | null;
  email?: string | null;
  userId?: string | null;
  expiresIn?: number | null;
  /** ISO timestamp or epoch ms from the API; fixed at sign-in, carried through refreshes unchanged. */
  sessionExpiresAt?: string | number | null;
}

function toEpochMs(value: string | number | null | undefined): number | null {
  if (value === null || value === undefined) return null;
  if (typeof value === "number") return value;
  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? null : parsed;
}

export function setSession(tokens: SignInTokens): AuthSession {
  const current = getSession();
  const next: AuthSession = {
    accessToken: tokens.accessToken ?? current.accessToken,
    idToken: tokens.idToken ?? current.idToken,
    refreshToken: tokens.refreshToken ?? current.refreshToken,
    email: tokens.email ?? current.email,
    userId: tokens.userId ?? current.userId,
    expiresAt:
      typeof tokens.expiresIn === "number"
        ? Date.now() + tokens.expiresIn * 1000
        : current.expiresAt,
    sessionExpiresAt:
      tokens.sessionExpiresAt !== undefined
        ? toEpochMs(tokens.sessionExpiresAt)
        : current.sessionExpiresAt,
  };
  write(next);
  return next;
}

export function clearSession() {
  snapshot = EMPTY;
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  }
  listeners.forEach((fn) => fn());
}

export function subscribe(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Authorization header carrying the ID token. The nutrition API rejects access tokens with 401. */
export function idTokenHeader(): Record<string, string> {
  const { idToken, accessToken } = getSession();
  const token = idToken ?? accessToken;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

/** Authorization header for authenticated requests, or an empty object. */
export function authHeader(): Record<string, string> {
  const token = getSession().accessToken;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

/** Whether the 30-day login session (set at sign-in) has run out. Refreshing never extends it. */
export function isSessionExpired(): boolean {
  const { sessionExpiresAt } = getSession();
  return sessionExpiresAt !== null && Date.now() >= sessionExpiresAt;
}

function joinUrl(path: string): string {
  const base = (process.env.NEXT_PUBLIC_API_BASE_URL ?? "").replace(/\/+$/, "");
  const suffix = path.startsWith("/") ? path : `/${path}`;
  if (suffix.startsWith("/api/") && /\/api$/.test(base)) return `${base}${suffix.slice("/api".length)}`;
  return `${base}${suffix}`;
}

let inFlightRefresh: Promise<boolean> | null = null;

/**
 * Calls `POST /api/auth/refresh` with the stored refresh token and stores the new tokens.
 * `sessionExpiresAt` never changes here — the API returns the same value it issued at sign-in.
 * Concurrent callers share one in-flight request. Returns false (and clears nothing itself) on
 * any failure, including an already-expired or revoked session — the caller decides what to do.
 */
export function refreshSession(): Promise<boolean> {
  if (inFlightRefresh) return inFlightRefresh;

  const { refreshToken, email, userId } = getSession();
  if (!refreshToken || isSessionExpired()) return Promise.resolve(false);

  inFlightRefresh = (async () => {
    try {
      const response = await fetch(joinUrl("/api/auth/refresh"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          email ? { refreshToken, email } : { refreshToken, username: userId ?? undefined },
        ),
      });
      if (!response.ok) return false;
      const payload = (await response.json().catch(() => null)) as {
        success?: boolean;
        data?: SignInTokens & { accessToken?: string | null };
      } | null;
      const data = payload?.success ? payload.data : undefined;
      if (!data?.accessToken) return false;
      setSession({
        accessToken: data.accessToken,
        idToken: data.idToken,
        refreshToken: data.refreshToken,
        expiresIn: (data as { expiresIn?: number | null }).expiresIn,
        sessionExpiresAt: data.sessionExpiresAt,
      });
      return true;
    } catch {
      return false;
    }
  })();

  return inFlightRefresh.finally(() => {
    inFlightRefresh = null;
  });
}
