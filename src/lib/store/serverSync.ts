"use client";

import { getSession } from "@/lib/auth/session";

/**
 * Helpers for stores that keep a localStorage copy (so guests and offline use keep working) and,
 * when signed in, mirror it to the API: pull once per session, push local-only records up, then
 * write through on every change.
 */

export const isSignedIn = () => typeof window !== "undefined" && Boolean(getSession().accessToken);

const pulled = new Set<string>();

/** Run `pull` once per store per signed-in account (retried on the next call if it fails). */
export function pullOnce(store: string, pull: () => Promise<void>) {
  const s = getSession();
  if (!s.accessToken) return;
  const key = `${store}:${s.userId ?? s.email ?? "me"}`;
  if (pulled.has(key)) return;
  pulled.add(key);
  pull().catch(() => pulled.delete(key));
}

/** Fire-and-forget a server write; failures leave the local copy, which is retried on the next pull. */
export function background(task: () => Promise<unknown>) {
  if (!isSignedIn()) return;
  task().catch(() => {
    // Kept locally; the next session's pull re-uploads anything without a server id.
  });
}

/** Forget which stores were pulled (on sign-out, so the next account pulls fresh). */
export function resetPulls() {
  pulled.clear();
}

export const LB_PER_KG = 2.2046226218;
export const CM_PER_IN = 2.54;
export const round1 = (n: number) => Math.round(n * 10) / 10;
