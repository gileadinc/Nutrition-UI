"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { trackClick, trackPageView, trackSessionEnd } from "@/lib/analytics/tracker";

/**
 * Reports traffic: a page view on every route change (which also starts a visit when needed), a click
 * for any element marked `data-track="label"`, and the visit length when the tab is hidden or closed.
 * Renders nothing and stays out of the admin console.
 */
export function VisitTracker() {
  const pathname = usePathname();

  useEffect(() => {
    trackPageView(pathname);
  }, [pathname]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const el = (e.target as Element | null)?.closest?.("[data-track]");
      const label = el?.getAttribute("data-track");
      if (label) trackClick(label);
    };
    const onHide = () => {
      if (document.visibilityState === "hidden") trackSessionEnd();
    };
    document.addEventListener("click", onClick, true);
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", trackSessionEnd);
    return () => {
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", trackSessionEnd);
    };
  }, []);

  return null;
}
