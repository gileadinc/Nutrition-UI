"use client";

/**
 * Activity log. Kept in localStorage so guests can use it; when signed in it is mirrored to
 * `/api/tracking/me/workouts` (pulled once per session, written through on every change, and any
 * entries saved before signing in are uploaded once).
 */

import { useCallback, useEffect, useMemo, useSyncExternalStore } from "react";
import { fitnessApi, type Workout } from "@/lib/api";
import { isoDate } from "@/lib/nutrition";
import { background, isSignedIn, pullOnce } from "./serverSync";

export interface ActivityEntry {
  id: string;
  name: string;
  minutes: number;
  calories: number;
  /** ISO timestamp. */
  loggedAt: string;
  /** Server workout id once synced. */
  remoteId?: string;
}

export const ACTIVE_MINUTES_GOAL = 30;

const KEY = "forkthis.activity";
const EMPTY: ActivityEntry[] = [];
const listeners = new Set<() => void>();
let cached: { raw: string | null; value: ActivityEntry[] } = { raw: null, value: EMPTY };
/** The in-flight server create for a just-added entry, keyed by its local id, so `remove` can
 * wait for it instead of racing it: deleting before the id exists server-side would silently
 * leave the workout there, reappearing on the next load. */
const pendingCreates = new Map<string, Promise<Workout>>();

const isEntry = (x: unknown): x is ActivityEntry => {
  const e = x as ActivityEntry;
  return (
    !!e &&
    typeof e === "object" &&
    typeof e.id === "string" &&
    typeof e.name === "string" &&
    typeof e.minutes === "number" &&
    typeof e.calories === "number" &&
    typeof e.loggedAt === "string"
  );
};

function read(): ActivityEntry[] {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw === cached.raw) return cached.value;
    const p = raw ? (JSON.parse(raw) as unknown) : null;
    const list = Array.isArray(p) ? p.filter(isEntry) : [];
    cached = { raw, value: list.length ? list : EMPTY };
    return cached.value;
  } catch {
    return EMPTY;
  }
}

function write(list: ActivityEntry[]) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    // storage unavailable: entries just won't persist
  }
  listeners.forEach((l) => l());
}

const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
};

const dayOf = (iso: string) => isoDate(new Date(iso));

const fromServer = (w: Workout): ActivityEntry => ({
  id: `act-${w.workoutId}`,
  remoteId: w.workoutId,
  name: w.name,
  minutes: w.durationMinutes,
  calories: w.caloriesBurned,
  loggedAt: w.performedAt,
});

const toServer = (e: ActivityEntry) => ({
  name: e.name,
  durationMinutes: e.minutes,
  caloriesBurned: e.calories,
  performedAt: e.loggedAt,
});

/** Replace synced entries with the server's, and upload entries that were only saved here. */
async function pull() {
  const server = fitnessApi
    .itemsOf(await fitnessApi.listWorkouts({ limit: 100, sortBy: "performedAt", sortOrder: "desc" }))
    .map(fromServer);
  const uploaded: ActivityEntry[] = [];
  for (const local of read().filter((e) => !e.remoteId)) {
    const created = await fitnessApi.createWorkout(toServer(local));
    uploaded.push({ ...local, remoteId: created.workoutId });
  }
  write([...server, ...uploaded]);
}

/** On sign-out: drop entries that belong to the account (they're on the server). */
export function forgetSyncedActivity() {
  write(read().filter((e) => !e.remoteId));
}

export function useActivity() {
  const all = useSyncExternalStore(subscribe, read, () => EMPTY);
  const today = isoDate(new Date());
  useEffect(() => pullOnce("activity", pull), []);

  /** Newest first. */
  const entries = useMemo(() => [...all].sort((a, b) => b.loggedAt.localeCompare(a.loggedAt)), [all]);
  const todayEntries = useMemo(() => entries.filter((e) => dayOf(e.loggedAt) === today), [entries, today]);
  const todayMinutes = todayEntries.reduce((s, e) => s + e.minutes, 0);
  const todayCalories = todayEntries.reduce((s, e) => s + e.calories, 0);

  /** Distinct recent activities (newest first), for the quick-add "Recent" rows. */
  const recents = useMemo(() => {
    const seen = new Set<string>();
    const out: ActivityEntry[] = [];
    for (const e of entries) {
      const k = e.name.trim().toLowerCase();
      if (seen.has(k)) continue;
      seen.add(k);
      out.push(e);
      if (out.length === 3) break;
    }
    return out;
  }, [entries]);

  const add = useCallback((input: { name: string; minutes: number; calories: number }, at = new Date()) => {
    const list = read();
    const entry: ActivityEntry = {
      id: `act-${Date.now().toString(36)}-${list.length}`,
      name: input.name,
      minutes: input.minutes,
      calories: input.calories,
      loggedAt: at.toISOString(),
    };
    write([...list, entry]);
    if (isSignedIn()) {
      const created = fitnessApi.createWorkout(toServer(entry)).then((result) => {
        write(read().map((e) => (e.id === entry.id ? { ...e, remoteId: result.workoutId } : e)));
        return result;
      });
      pendingCreates.set(entry.id, created);
      created.finally(() => {
        if (pendingCreates.get(entry.id) === created) pendingCreates.delete(entry.id);
      });
      background(() => created);
    }
    return entry;
  }, []);

  const remove = useCallback((id: string) => {
    const gone = read().find((e) => e.id === id);
    write(read().filter((e) => e.id !== id));
    const pending = pendingCreates.get(id);
    pendingCreates.delete(id);
    background(async () => {
      // Undoing right after logging is the common case: the matching create may still be in
      // flight. Deleting before it resolves server-side would leave the workout there, so wait
      // for its id instead of racing it.
      const created = pending ? await pending.catch(() => undefined) : undefined;
      const remoteId = gone?.remoteId ?? created?.workoutId;
      if (remoteId) await fitnessApi.deleteWorkout(remoteId);
    });
  }, []);

  return {
    entries,
    todayEntries,
    todayMinutes,
    todayCalories,
    goalMinutes: ACTIVE_MINUTES_GOAL,
    recents,
    add,
    remove,
  };
}
