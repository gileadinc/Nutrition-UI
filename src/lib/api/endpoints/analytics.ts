import { authHeader, getSession } from "@/lib/auth/session";
import { rawRequest } from "../client";

interface Base {
  /** One per browser; required when signed out. */
  anonymousId?: string;
  /** One per visit (new after 30 minutes idle). */
  visitId: string;
  platform?: "web" | "ios" | "android";
}

export type AnalyticsEvent =
  | (Base & { type: "visit"; referrer?: string; source?: string; medium?: string; campaign?: string })
  | (Base & { type: "page_view"; path: string })
  | (Base & { type: "click"; label: string; path?: string })
  | (Base & { type: "session_end"; durationSeconds: number });

/**
 * Send one analytics event (`POST /api/analytics/events`, answers 202 with no body). This is a raw
 * request so a stale token can't redirect a visitor to sign-in, and analytics must never get in the
 * way, so every failure is swallowed. `keepalive` lets the last event leave as the tab closes.
 */
export async function sendEvent(event: AnalyticsEvent): Promise<void> {
  try {
    await rawRequest("POST", "/api/analytics/events", {
      body: event,
      headers: getSession().accessToken ? authHeader() : undefined,
      timeoutMs: 8000,
      keepalive: true,
    });
  } catch {
    // Not worth reporting: a missed event is better than a broken page.
  }
}
