"use client";

import { useEffect } from "react";
import { recordVisit } from "@/lib/api/endpoints/analytics";
import { getAnonymousId } from "@/lib/analytics/anonymousId";

const SESSION_KEY = "forkthis_visit_sent";

/**
 * Reports one visit each time the site is opened in a browser session, with where it came from
 * (`utm_source`, else the referrer). Renders nothing, and stays out of the admin console.
 */
export function VisitTracker() {
  useEffect(() => {
    if (window.location.pathname.startsWith("/admin")) return;
    try {
      if (window.sessionStorage.getItem(SESSION_KEY)) return;
      window.sessionStorage.setItem(SESSION_KEY, "1");
    } catch {
      // Storage blocked: the visit is reported each page load, which is the best we can do.
    }
    const source = new URLSearchParams(window.location.search).get("utm_source")?.trim() || undefined;
    void recordVisit({ source, referrer: document.referrer || undefined, anonymousId: getAnonymousId() });
  }, []);
  return null;
}
