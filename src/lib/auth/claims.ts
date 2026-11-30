"use client";

import type { AuthSession } from "./session";

/** Decode a JWT payload (no signature verification — client-side hints only). */
function decodeJwtPayload(token: string): Record<string, unknown> | null {
  try {
    const part = token.split(".")[1];
    if (!part) return null;
    const base64 = part.replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
    return JSON.parse(atob(padded)) as Record<string, unknown>;
  } catch {
    return null;
  }
}

/**
 * Whether the session belongs to the Cognito `admin` group. This only decides what UI to show;
 * the backend enforces access on every `/api/admin/*` request.
 */
export function isAdmin(session: AuthSession): boolean {
  const token = session.idToken ?? session.accessToken;
  const groups = token ? decodeJwtPayload(token)?.["cognito:groups"] : null;
  return Array.isArray(groups) && groups.includes("admin");
}
