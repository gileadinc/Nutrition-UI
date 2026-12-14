"use client";

import { useEffect } from "react";
import { getSession, isSessionExpired, refreshSession } from "./session";

/** Access tokens last ~1 hour (Cognito default); refresh a little early. */
const REFRESH_INTERVAL_MS = 55 * 60 * 1000;

/**
 * Keeps the 30-day login session alive across page loads: refreshes on mount if a stored
 * refresh token is still within its session window, then again every hour so the access
 * token doesn't go stale while the tab stays open. Renders nothing. See docs/auth-sessions.md.
 */
export function SessionKeepAlive() {
  useEffect(() => {
    if (!getSession().refreshToken || isSessionExpired()) return;
    void refreshSession();
    const id = window.setInterval(() => {
      if (!getSession().refreshToken || isSessionExpired()) return;
      void refreshSession();
    }, REFRESH_INTERVAL_MS);
    return () => window.clearInterval(id);
  }, []);

  return null;
}
