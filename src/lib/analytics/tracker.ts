import { sendEvent, type AnalyticsEvent } from "@/lib/api/endpoints/analytics";
import { getAnonymousId } from "./anonymousId";

const VISIT_KEY = "forkthis_visit";
/** A visitor who comes back after this long without activity starts a new visit. */
export const IDLE_MS = 30 * 60 * 1000;
const MAX_SECONDS = 86400;

interface Visit {
  id: string;
  startedAt: number;
  lastActiveAt: number;
}

let memoryVisit: Visit | null = null;

function makeId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
  });
}

function read(): Visit | null {
  try {
    const raw = window.localStorage.getItem(VISIT_KEY);
    if (raw) {
      const v = JSON.parse(raw) as Visit;
      if (typeof v.id === "string" && typeof v.startedAt === "number" && typeof v.lastActiveAt === "number") return v;
    }
  } catch {
    // Storage blocked or corrupt: fall back to the in-memory visit.
  }
  return memoryVisit;
}

function write(v: Visit) {
  memoryVisit = v;
  try {
    window.localStorage.setItem(VISIT_KEY, JSON.stringify(v));
  } catch {
    // Kept in memory for this page's lifetime.
  }
}

/**
 * The current visit, refreshed by this activity. `isNew` is true when it just started (first ever
 * visit, or the visitor was idle for 30 minutes). Storage is shared across tabs, so tabs share a visit.
 */
export function touchVisit(now = Date.now()): { visit: Visit; isNew: boolean } {
  const existing = read();
  if (existing && now - existing.lastActiveAt < IDLE_MS) {
    const visit = { ...existing, lastActiveAt: now };
    write(visit);
    return { visit, isNew: false };
  }
  const visit = { id: makeId(), startedAt: now, lastActiveAt: now };
  write(visit);
  return { visit, isNew: true };
}

/** Where the visit came from: UTM tags from the URL, plus the referring page. */
export function readAttribution(): { referrer?: string; source?: string; medium?: string; campaign?: string } {
  const q = new URLSearchParams(window.location.search);
  const pick = (k: string) => q.get(k)?.trim().slice(0, 100) || undefined;
  const referrer = document.referrer ? document.referrer.slice(0, 500) : undefined;
  return { referrer, source: pick("utm_source"), medium: pick("utm_medium"), campaign: pick("utm_campaign") };
}

const inAdmin = () => window.location.pathname.startsWith("/admin");

type EventBody = AnalyticsEvent extends infer E ? (E extends unknown ? Omit<E, "anonymousId" | "visitId" | "platform"> : never) : never;

function dispatch(event: EventBody, visitId: string) {
  const anonymousId = getAnonymousId();
  void sendEvent({ ...event, visitId, platform: "web", ...(anonymousId ? { anonymousId } : {}) } as AnalyticsEvent);
}

/**
 * Report a page or screen being shown. Starts a new visit first (and sends `visit`) when there is
 * none or the old one went idle.
 */
export function trackPageView(path: string) {
  if (typeof window === "undefined" || inAdmin()) return;
  const { visit, isNew } = touchVisit();
  if (isNew) dispatch({ type: "visit", ...readAttribution() }, visit.id);
  dispatch({ type: "page_view", path }, visit.id);
}

/** Report a press of an important button, by its fixed label (e.g. `sign_up`). */
export function trackClick(label: string) {
  if (typeof window === "undefined" || inAdmin() || !label) return;
  const { visit, isNew } = touchVisit();
  if (isNew) dispatch({ type: "visit", ...readAttribution() }, visit.id);
  dispatch({ type: "click", label: label.slice(0, 100), path: window.location.pathname }, visit.id);
}

/** Report how long the visit has lasted so far. Safe to send repeatedly; the longest counts. */
export function trackSessionEnd() {
  if (typeof window === "undefined" || inAdmin()) return;
  const v = read();
  if (!v) return;
  const seconds = Math.min(MAX_SECONDS, Math.max(0, Math.round((Date.now() - v.startedAt) / 1000)));
  dispatch({ type: "session_end", durationSeconds: seconds }, v.id);
}
