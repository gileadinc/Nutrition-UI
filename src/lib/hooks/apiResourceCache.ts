"use client";

/**
 * localStorage cache for useApiResource: keeps a fetch's last result for 24h so
 * reopening a screen (or switching tabs) shows data instantly instead of refetching.
 * The user's "Refresh" actions bypass this by calling refetch(), which overwrites the entry.
 */

const PREFIX = "forkthis.apiCache.";
const TTL_MS = 24 * 60 * 60 * 1000;

interface CacheEntry<T> {
  data: T;
  expiresAt: number;
}

export function readApiCache<T>(key: string): T | null {
  try {
    const raw = window.localStorage.getItem(PREFIX + key);
    if (!raw) return null;
    const entry = JSON.parse(raw) as CacheEntry<T>;
    if (typeof entry.expiresAt !== "number" || entry.expiresAt < Date.now()) return null;
    return entry.data;
  } catch {
    return null;
  }
}

export function writeApiCache<T>(key: string, data: T): void {
  try {
    const entry: CacheEntry<T> = { data, expiresAt: Date.now() + TTL_MS };
    window.localStorage.setItem(PREFIX + key, JSON.stringify(entry));
  } catch {
    // Storage can be full or blocked; the fetch result still renders, just uncached.
  }
}

export function clearApiCache(key: string): void {
  try {
    window.localStorage.removeItem(PREFIX + key);
  } catch {
    // ignore
  }
}
