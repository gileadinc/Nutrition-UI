"use client";

/**
 * Weigh-in history: one reading per day, in pounds. Kept in localStorage so guests can use it;
 * when signed in it is mirrored to `/api/tracking/me/weigh-ins` (pulled once per session, written
 * through on every change, and any readings saved before signing in are uploaded once).
 */

import { useCallback, useEffect, useMemo, useSyncExternalStore } from "react";
import { fitnessApi, type WeighIn } from "@/lib/api";
import { isoDate } from "@/lib/nutrition";
import { LB_PER_KG, background, isSignedIn, pullOnce, round1 } from "./serverSync";

export interface WeightReading {
  /** YYYY-MM-DD (local). */
  date: string;
  pounds: number;
  /** Server weigh-in id once synced. */
  id?: string;
}

const KEY = "forkthis.weight";
const EMPTY: WeightReading[] = [];
const listeners = new Set<() => void>();
let cached: { raw: string | null; value: WeightReading[] } = { raw: null, value: EMPTY };

const isReading = (x: unknown): x is WeightReading => {
  const r = x as WeightReading;
  return !!r && typeof r.date === "string" && typeof r.pounds === "number" && r.pounds > 0;
};

function read(): WeightReading[] {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw === cached.raw) return cached.value;
    const p = raw ? (JSON.parse(raw) as unknown) : null;
    const list = Array.isArray(p) ? p.filter(isReading) : [];
    cached = { raw, value: list.length ? list : EMPTY };
    return cached.value;
  } catch {
    return EMPTY;
  }
}

function write(list: WeightReading[]) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    // storage unavailable: readings just won't persist
  }
  listeners.forEach((l) => l());
}

const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
};

const toKg = (pounds: number) => round1(pounds / LB_PER_KG);
/** Midday local time, so the reading stays on the same calendar day in any timezone shift. */
const atNoon = (date: string) => new Date(`${date}T12:00:00`).toISOString();

const fromServer = (w: WeighIn): WeightReading => ({
  date: isoDate(new Date(w.measuredAt)),
  pounds: round1(w.weightKg * LB_PER_KG),
  id: w.weighInId,
});

/** Replace synced readings with the server's, and upload readings that were only saved here. */
async function pull() {
  const server = fitnessApi.itemsOf(
    await fitnessApi.listWeighIns({ limit: 100, sortBy: "measuredAt", sortOrder: "desc" }),
  );
  const byDate = new Map<string, WeightReading>();
  for (const w of server) {
    const r = fromServer(w);
    if (!byDate.has(r.date)) byDate.set(r.date, r); // newest first: keep the latest per day
  }
  for (const local of read().filter((r) => !r.id && !byDate.has(r.date))) {
    const created = await fitnessApi.createWeighIn({ weightKg: toKg(local.pounds), measuredAt: atNoon(local.date) });
    byDate.set(local.date, { ...local, id: created.weighInId });
  }
  write([...byDate.values()]);
}

/** On sign-out: drop readings that belong to the account (they're on the server). */
export function forgetSyncedWeight() {
  write(read().filter((r) => !r.id));
}

export function useWeight() {
  const all = useSyncExternalStore(subscribe, read, () => EMPTY);
  const today = isoDate(new Date());
  useEffect(() => pullOnce("weight", pull), []);
  /** Newest first. */
  const readings = useMemo(() => [...all].sort((a, b) => b.date.localeCompare(a.date)), [all]);
  const todayReading = readings.find((r) => r.date === today) ?? null;
  /** Most recent reading from a previous day. */
  const previous = readings.find((r) => r.date !== today) ?? null;

  /** Saves today's reading (replacing any earlier one); `null` clears today's. */
  const setToday = useCallback((pounds: number | null) => {
    const d = isoDate(new Date());
    const existing = read().find((r) => r.date === d);
    const rest = read().filter((r) => r.date !== d);
    write(pounds === null ? rest : [...rest, { date: d, pounds, id: existing?.id }]);
    if (!isSignedIn()) return;
    background(async () => {
      if (pounds === null) {
        if (existing?.id) await fitnessApi.deleteWeighIn(existing.id);
      } else if (existing?.id) {
        await fitnessApi.updateWeighIn(existing.id, { weightKg: toKg(pounds) });
      } else {
        const created = await fitnessApi.createWeighIn({ weightKg: toKg(pounds), measuredAt: new Date().toISOString() });
        write(read().map((r) => (r.date === d ? { ...r, id: created.weighInId } : r)));
      }
    });
  }, []);

  return { readings, todayReading, previous, setToday };
}
