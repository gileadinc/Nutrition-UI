"use client";

/**
 * Steps, sleep, mood and body measurements (inches), one record per day. Kept in localStorage so
 * guests can use it; when signed in it is mirrored to `/api/tracking/me/body-logs/{date}` (pulled
 * once per session for the last 90 days, written through on every change, and days saved before
 * signing in are uploaded once).
 */
import { useCallback, useEffect, useMemo, useSyncExternalStore } from "react";
import { fitnessApi, type BodyLog, type BodyLogInput } from "@/lib/api";
import { isoDate } from "@/lib/nutrition";
import { CM_PER_IN, background, isSignedIn, pullOnce, round1 } from "@/lib/store/serverSync";

export interface BodyDay {
  steps?: number | null;
  sleepHours?: number | null;
  feeling?: string | null;
  bedtime?: string | null;
  wakeTime?: string | null;
  /** 1 (drained) to 5 (great). */
  energy?: number | null;
  /** Percent. */
  bodyFat?: number | null;
  measurements?: { waist: number; hips: number; chest: number } | null;
  /** True once the server has this day. */
  synced?: boolean;
}

const KEY = "forkthis.bodylog";
type Store = Record<string, BodyDay>;
const EMPTY: Store = {};
const listeners = new Set<() => void>();
let cached: { raw: string | null; value: Store } = { raw: null, value: EMPTY };

function read(): Store {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw === cached.raw) return cached.value;
    const p = raw ? (JSON.parse(raw) as unknown) : null;
    const value = p && typeof p === "object" && !Array.isArray(p) ? (p as Store) : EMPTY;
    cached = { raw, value };
    return value;
  } catch {
    return EMPTY;
  }
}

function write(next: Store) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* storage unavailable: values just won't persist */
  }
  listeners.forEach((l) => l());
}

const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
};

const num = (v: unknown) => (typeof v === "number" ? v : typeof v === "string" && v.trim() && Number.isFinite(Number(v)) ? Number(v) : null);

function toServer(d: BodyDay): BodyLogInput {
  const out: BodyLogInput = {};
  if ("steps" in d) out.steps = d.steps ?? null;
  if ("sleepHours" in d) out.sleepHours = d.sleepHours ?? null;
  if ("feeling" in d) out.mood = d.feeling ?? null;
  if ("bedtime" in d) out.bedtime = d.bedtime ?? null;
  if ("wakeTime" in d) out.wakeTime = d.wakeTime ?? null;
  if ("energy" in d) out.energy = d.energy ?? null;
  if ("measurements" in d) {
    const m = d.measurements;
    out.measurements = {
      waistCm: m ? round1(m.waist * CM_PER_IN) : null,
      hipsCm: m ? round1(m.hips * CM_PER_IN) : null,
      chestCm: m ? round1(m.chest * CM_PER_IN) : null,
    };
  }
  if ("bodyFat" in d) out.measurements = { ...out.measurements, bodyFatPercent: d.bodyFat ?? null };
  return out;
}

function fromServer(b: BodyLog): BodyDay {
  const m = b.measurements ?? {};
  const [w, h, c] = [num(m.waistCm), num(m.hipsCm), num(m.chestCm)];
  return {
    steps: num(b.steps),
    sleepHours: num(b.sleepHours),
    feeling: typeof b.mood === "string" ? b.mood : null,
    bedtime: b.bedtime?.slice(0, 5) ?? null,
    wakeTime: b.wakeTime?.slice(0, 5) ?? null,
    energy: num(b.energy),
    bodyFat: num(m.bodyFatPercent),
    measurements:
      w || h || c ? { waist: round1((w ?? 0) / CM_PER_IN), hips: round1((h ?? 0) / CM_PER_IN), chest: round1((c ?? 0) / CM_PER_IN) } : null,
    synced: true,
  };
}

/** Replace synced days with the server's, and upload days that were only saved here. */
async function pull() {
  const to = isoDate(new Date());
  const from = isoDate(new Date(Date.now() - 90 * 86_400_000));
  const server = fitnessApi.itemsOf(await fitnessApi.listBodyLogs({ from, to }));
  const next: Store = {};
  for (const b of server) next[b.date.slice(0, 10)] = fromServer(b);
  for (const [date, day] of Object.entries(read())) {
    if (day.synced || next[date]) continue;
    await fitnessApi.putBodyLog(date, toServer(day));
    next[date] = { ...day, synced: true };
  }
  write(next);
}

/** On sign-out: drop days that belong to the account (they're on the server). */
export function forgetSyncedBodyLog() {
  write(Object.fromEntries(Object.entries(read()).filter(([, d]) => !d.synced)));
}

export function useBodyLog() {
  const all = useSyncExternalStore(subscribe, read, () => EMPTY);
  const date = isoDate(new Date());
  useEffect(() => pullOnce("bodylog", pull), []);
  const today = useMemo<BodyDay>(() => all[date] ?? {}, [all, date]);
  const set = useCallback((patch: BodyDay) => {
    const d = isoDate(new Date());
    const cur = read();
    write({ ...cur, [d]: { ...cur[d], ...patch } });
    if (!isSignedIn()) return;
    background(async () => {
      await fitnessApi.putBodyLog(d, toServer(patch));
      const now = read();
      write({ ...now, [d]: { ...now[d], synced: true } });
    });
  }, []);
  return { today, all, set };
}
