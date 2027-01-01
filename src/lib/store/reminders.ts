"use client";

/**
 * Reminders a person sets for themselves (forkthis-web `CustomReminders`).
 *
 * The API has nowhere to keep these, so they live in this browser, one list per
 * account, and only show up while ForkThis is open. Medication has its own
 * server-side schedule.
 */

import { useCallback, useSyncExternalStore } from "react";
import type { AppNotification } from "@/lib/api";
import { isoDate } from "@/lib/nutrition";
import { useAppSession } from "./session";

export type ReminderKind = "meal" | "water" | "activity" | "weight";

export interface CustomReminder {
  id: string;
  kind: ReminderKind;
  /** `HH:MM`, 24 hour. */
  time: string;
  /** 1 = Monday to 7 = Sunday. Without `days` or `dates` it repeats every day. */
  days?: number[];
  /** `YYYY-MM-DD` */
  dates?: string[];
  createdAt: string;
}

export const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

export const REMINDER_KINDS: Record<
  ReminderKind,
  { label: string; title: string; body: string; to: string }
> = {
  meal: { label: "Meal", title: "Meal reminder", body: "You set this time to log a meal.", to: "/track?log=meal" },
  water: { label: "Water", title: "Water reminder", body: "You set this time for a water reminder.", to: "/track?log=water" },
  activity: { label: "Activity", title: "Activity reminder", body: "You set this time to log activity.", to: "/track?log=activity" },
  weight: { label: "Weigh-in", title: "Weigh-in reminder", body: "You set this time to log a weigh-in.", to: "/track?log=weight" },
};

/** "08:05" as "8:05 AM". */
export function clockLabel(time: string): string {
  const [h, m] = time.split(":").map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}

export const dateLabel = (date: string) =>
  new Date(`${date}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric" });

/** "Every day", "Mon, Wed" or "Dec 24, Dec 31". */
export function repeatLabel({ days, dates }: Pick<CustomReminder, "days" | "dates">): string {
  if (dates?.length) return dates.map(dateLabel).join(", ");
  if (days?.length && days.length < 7) return days.map((d) => WEEKDAYS[d - 1]).join(", ");
  return "Every day";
}

/** Marks notification ids that belong to this device rather than the server. */
export const LOCAL_PREFIX = "reminder:";

/**
 * Today's reminders whose time has come. The id carries the date, so each one
 * returns unread the next time it is due. A time that had already passed when
 * the reminder was created waits for its next day.
 */
export function dueReminders(reminders: readonly CustomReminder[], now: Date): AppNotification[] {
  const today = isoDate(now);
  const weekday = now.getDay() || 7;
  return reminders.flatMap((r) => {
    if (r.dates ? !r.dates.includes(today) : r.days && !r.days.includes(weekday)) return [];
    const [h, m] = r.time.split(":").map(Number);
    const due = new Date(now.getFullYear(), now.getMonth(), now.getDate(), h, m);
    if (due > now || due.getTime() < new Date(r.createdAt).setSeconds(0, 0)) return [];
    const { title, body, to } = REMINDER_KINDS[r.kind];
    return [
      {
        id: `${LOCAL_PREFIX}${today}:${r.id}`,
        title,
        body,
        read: false,
        createdAt: due.toISOString(),
        type: "custom_reminder",
        data: { kind: r.kind, to },
      },
    ];
  });
}

/* ------------------------------------------------------------- Storage */

export interface ReminderState {
  reminders: CustomReminder[];
  read: string[];
  dismissed: string[];
  /** Inbox topics switched off in this browser. */
  muted: string[];
}

const EMPTY: ReminderState = { reminders: [], read: [], dismissed: [], muted: [] };
const listeners = new Set<() => void>();
const cache = new Map<string, { raw: string | null; value: ReminderState }>();

const storageKey = (owner: string) => `forkthis.reminders.${owner}`;

const strings = (v: unknown) =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];

export function readReminders(owner: string): ReminderState {
  try {
    const raw = window.localStorage.getItem(storageKey(owner));
    const hit = cache.get(owner);
    if (hit && hit.raw === raw) return hit.value;
    const parsed = (raw ? JSON.parse(raw) : null) as Partial<ReminderState> | null;
    const value: ReminderState = parsed
      ? {
          reminders: Array.isArray(parsed.reminders)
            ? parsed.reminders.filter(
                (r) => r && typeof r.id === "string" && r.kind in REMINDER_KINDS && /^\d{2}:\d{2}$/.test(r.time),
              )
            : [],
          read: strings(parsed.read),
          dismissed: strings(parsed.dismissed),
          muted: strings(parsed.muted),
        }
      : EMPTY;
    cache.set(owner, { raw, value });
    return value;
  } catch {
    return EMPTY;
  }
}

function write(owner: string, next: ReminderState) {
  try {
    window.localStorage.setItem(storageKey(owner), JSON.stringify(next));
  } catch {
    // No storage (private window, quota): nothing to keep.
  }
  listeners.forEach((l) => l());
}

export function addReminder(
  owner: string,
  kind: ReminderKind,
  time: string,
  repeat: { days?: number[]; dates?: string[] } = {},
  now = new Date(),
) {
  const days = repeat.days?.length && repeat.days.length < 7 ? [...repeat.days].sort() : undefined;
  const dates = repeat.dates?.length ? [...repeat.dates].sort() : undefined;
  const id = [kind, time, days?.join("."), dates?.join(".")].filter(Boolean).join("-");
  const state = readReminders(owner);
  // A second identical reminder (kind, time and repeat) is ignored.
  if (state.reminders.some((r) => r.id === id)) return;
  write(owner, {
    ...state,
    reminders: [...state.reminders, { id, kind, time, days, dates, createdAt: now.toISOString() }].sort(
      (a, b) => a.time.localeCompare(b.time),
    ),
  });
}

export function removeReminder(owner: string, id: string) {
  const state = readReminders(owner);
  write(owner, { ...state, reminders: state.reminders.filter((r) => r.id !== id) });
}

/** Read and dismissed ids are dated, so only the recent ones are worth keeping. */
const remember = (list: string[], ids: string[]) => [...new Set([...list, ...ids])].slice(-100);

export function markRemindersRead(owner: string, ids: string[]) {
  const state = readReminders(owner);
  write(owner, { ...state, read: remember(state.read, ids) });
}

export function dismissReminder(owner: string, id: string) {
  const state = readReminders(owner);
  write(owner, { ...state, dismissed: remember(state.dismissed, [id]) });
}

export type MutableTopic = "hydration" | "medication";

/** Which switchable topic a notification is about, going by its wording (the API sends none). */
export function topicOf(n: Pick<AppNotification, "title" | "body">): MutableTopic | null {
  const t = `${n.title} ${n.body ?? ""}`.toLowerCase();
  if (/water|hydrat|drink/.test(t)) return "hydration";
  if (/medic|dose|supplement/.test(t)) return "medication";
  return null;
}

export function toggleTopic(owner: string, topic: MutableTopic) {
  const state = readReminders(owner);
  const muted = state.muted.includes(topic)
    ? state.muted.filter((t) => t !== topic)
    : [...state.muted, topic];
  write(owner, { ...state, muted });
}

const subscribe = (cb: () => void) => {
  listeners.add(cb);
  window.addEventListener("storage", cb);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", cb);
  };
};

/** The signed-in account's reminders. `owner` is null when nobody is signed in. */
export function useReminders() {
  const session = useAppSession();
  const owner = session.isSignedIn ? (session.userId ?? session.email) : null;
  const state = useSyncExternalStore(
    subscribe,
    useCallback(() => (owner ? readReminders(owner) : EMPTY), [owner]),
    () => EMPTY,
  );
  return { owner, ...state };
}
