import { authHeader, getSession } from "@/lib/auth/session";
import { rawRequest } from "../client";

export interface VisitInput {
  /** `utm_source` from the landing URL, when there is one. */
  source?: string;
  referrer?: string;
  /** Stable per-browser id (used when nobody is signed in). */
  anonymousId?: string | null;
}

/**
 * Tell the backend the site was opened (`POST /api/analytics/events`, type `visit`). It answers 202
 * with no body. This is a raw request so a stale token can't redirect a visitor to sign-in, and
 * analytics must never get in the way, so every failure is swallowed.
 */
export async function recordVisit({ source, referrer, anonymousId }: VisitInput): Promise<void> {
  try {
    await rawRequest("POST", "/api/analytics/events", {
      body: {
        type: "visit",
        platform: "web",
        ...(source ? { source } : {}),
        ...(referrer ? { referrer } : {}),
        ...(anonymousId ? { anonymousId } : {}),
      },
      headers: getSession().accessToken ? authHeader() : undefined,
      timeoutMs: 8000,
    });
  } catch {
    // Not worth reporting: a missed visit is better than a broken page.
  }
}
