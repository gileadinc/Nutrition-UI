"use client";

/**
 * Opt-in browser alerts for due doses (forkthis-web `medicationBrowserAlerts`). They only work
 * while the app is open, and never name the medication or dose. The choice is device-local.
 */

import { medicationApi, type MedicationDose } from "@/lib/api";
import { isoDate } from "@/lib/nutrition";

export const ALERT_KEY = "forkthis.medication-alerts";
export const ALERT_CHANGE = "forkthis-medication-alerts-change";
const ALERT_LOCK = "forkthis-medication-alerts";
const ALERT_SCOPE = "/__forkthis-alerts/";
const ALERT_WORKER = `${ALERT_SCOPE}display-worker.js`;
const ALERT_TAG = "forkthis-reminder";
const FRESH_MS = 5 * 60 * 1000;

type AlertPreference = { enabledAt: number; deliveredDay?: string; deliveredIds?: string[] };
export type BrowserAlertStatus = "unavailable" | "disabled" | "blocked" | "enabled";

function supported() {
  // Web Locks keep the first delivery atomic across tabs.
  return (
    typeof window !== "undefined" &&
    window.isSecureContext &&
    window.top === window &&
    typeof window.Notification?.requestPermission === "function" &&
    typeof navigator.serviceWorker?.register === "function" &&
    typeof navigator.locks?.request === "function"
  );
}

function readPreference(): AlertPreference | null {
  try {
    const data = JSON.parse(window.localStorage.getItem(ALERT_KEY) ?? "null");
    if (!data || !Number.isFinite(data.enabledAt)) return null;
    return {
      enabledAt: data.enabledAt,
      deliveredDay: typeof data.deliveredDay === "string" ? data.deliveredDay : undefined,
      deliveredIds: Array.isArray(data.deliveredIds) ? data.deliveredIds : [],
    };
  } catch {
    return null;
  }
}

function writePreference(value: AlertPreference | null) {
  try {
    if (value) window.localStorage.setItem(ALERT_KEY, JSON.stringify(value));
    else window.localStorage.removeItem(ALERT_KEY);
    return true;
  } catch {
    return false;
  }
}

export const browserAlertsOptedIn = () =>
  typeof window !== "undefined" && readPreference() !== null;

export function browserAlertStatus(): BrowserAlertStatus {
  if (!supported()) return "unavailable";
  if (Notification.permission === "denied") return "blocked";
  return readPreference() && Notification.permission === "granted" ? "enabled" : "disabled";
}

/** Call only from a user gesture. */
export async function enableBrowserAlerts() {
  if (!supported()) return false;
  try {
    // Ask before awaiting anything else: the prompt needs the gesture.
    const permission =
      Notification.permission === "default"
        ? await Notification.requestPermission()
        : Notification.permission;
    if (permission !== "granted") return false;
    await navigator.serviceWorker.register(ALERT_WORKER, { scope: ALERT_SCOPE });
    if (browserAlertStatus() === "enabled") return true;
    if (!writePreference({ enabledAt: Date.now() })) return false;
    window.dispatchEvent(new Event(ALERT_CHANGE));
    return true;
  } catch {
    return false;
  }
}

export async function disableBrowserAlerts() {
  const saved = writePreference(null);
  window.dispatchEvent(new Event(ALERT_CHANGE));
  if (!saved) return false;
  try {
    await navigator.locks.request(ALERT_LOCK, async () => {
      if (readPreference()) return;
      const registration = await navigator.serviceWorker.getRegistration(ALERT_SCOPE);
      for (const n of (await registration?.getNotifications({ tag: ALERT_TAG })) ?? []) n.close();
    });
  } catch {
    // Opting out holds even if a visible alert can't be dismissed.
  }
  return true;
}

/** Doses that became due in the last few minutes; older ones stay in the inbox only. */
export function freshDoseIds(
  doses: Pick<MedicationDose, "scheduleId" | "time" | "status">[],
  now: Date,
  enabledAt: number,
  delivered: string[],
): string[] {
  const stamp = now.getTime();
  return doses
    .map((d) => {
      const [h, m] = d.time.split(":").map(Number);
      const due = new Date(now.getFullYear(), now.getMonth(), now.getDate(), h, m).getTime();
      return { id: `${d.scheduleId}-${d.time}`, due, open: d.status !== "taken" };
    })
    .filter(
      (d) =>
        d.open &&
        !delivered.includes(d.id) &&
        d.due >= enabledAt &&
        d.due <= stamp &&
        stamp - d.due < FRESH_MS,
    )
    .map((d) => d.id);
}

export async function dispatchBrowserAlert() {
  if (browserAlertStatus() !== "enabled") return;
  try {
    const now = new Date();
    const date = isoDate(now);
    const { doses } = await medicationApi.getMedicationReminders(date);
    await navigator.locks.request(ALERT_LOCK, async () => {
      const registration = await navigator.serviceWorker.getRegistration(ALERT_SCOPE);
      const config = readPreference();
      if (!registration?.active || !config || browserAlertStatus() !== "enabled") return;
      const delivered = config.deliveredDay === date ? (config.deliveredIds ?? []) : [];
      const due = freshDoseIds(doses, now, config.enabledAt, delivered);
      if (!due.length) return;
      // Reserve before showing, so closing the tab mid-delivery can't repeat it.
      if (!writePreference({ ...config, deliveredDay: date, deliveredIds: [...delivered, ...due] }))
        return;
      try {
        await registration.showNotification("ForkThis!", {
          body: "You have a reminder. Open ForkThis! to view it.",
          tag: ALERT_TAG,
        });
      } catch {
        if (readPreference()?.enabledAt === config.enabledAt) writePreference(config);
      }
    });
  } catch {
    // Unsupported, offline or throttled: the inbox still shows the dose.
  }
}
