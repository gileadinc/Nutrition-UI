"use client";

import { useCallback, useSyncExternalStore } from "react";
import { savedItemsApi, type SavedItem } from "@/lib/api";
import { getSession, subscribe as subscribeAuth } from "@/lib/auth";
import { fetchAllPages } from "@/lib/store/catalog";

/**
 * Loads the current user's saved items once and caches them module-wide so
 * every <SaveButton> on a page can tell whether its item is already saved
 * without each firing its own request.
 */

interface Snapshot {
  items: SavedItem[] | null; // null = not loaded yet
  loading: boolean;
  /** True when the last load attempt failed and left `items` as a stale or empty fallback,
   * not a confirmed "nothing saved" — callers should show a retry state, not an empty state. */
  failed: boolean;
}

let snapshot: Snapshot = { items: null, loading: false, failed: false };
let inflight: Promise<void> | null = null;
const listeners = new Set<() => void>();

const EMPTY: SavedItem[] = [];

function setSnapshot(next: Snapshot) {
  snapshot = next;
  listeners.forEach((fn) => fn());
}

function load(force = false): Promise<void> {
  if (!getSession().accessToken) {
    setSnapshot({ items: [], loading: false, failed: false });
    return Promise.resolve();
  }
  if (snapshot.items && !force) return Promise.resolve();
  if (inflight && !force) return inflight;

  setSnapshot({ items: snapshot.items, loading: true, failed: false });
  // The API caps a page at 100, so read every page.
  inflight = fetchAllPages((page) => savedItemsApi.listSavedItems({ page, limit: 100 }))
    .then((res) => setSnapshot({ items: res.items, loading: false, failed: false }))
    .catch(() =>
      // `items` must end up non-null even on failure, or `subscribe()`'s "not loaded yet"
      // check (`snapshot.items === null`) would retry on every re-render forever.
      setSnapshot({ items: snapshot.items ?? [], loading: false, failed: true }),
    )
    .finally(() => {
      inflight = null;
    });
  return inflight;
}

// Reload whenever auth changes (sign in / out).
if (typeof window !== "undefined") {
  let owner = getSession().userId;
  let signedIn = Boolean(getSession().accessToken);
  subscribeAuth(() => {
    const next = getSession();
    // A token refresh keeps the same person: leave the loaded list alone.
    if (next.userId === owner && Boolean(next.accessToken) === signedIn) return;
    owner = next.userId;
    signedIn = Boolean(next.accessToken);
    snapshot = { items: null, loading: false, failed: false };
    void load(true);
  });
}

/** Optimistically patch the cache after a save/remove. */
export function patchSavedItemsCache(mutate: (items: SavedItem[]) => SavedItem[]) {
  setSnapshot({ items: mutate(snapshot.items ?? []), loading: snapshot.loading, failed: false });
}

/** The list as it is right now (a render's `items` can be behind, e.g. after awaiting a load). */
export function readSavedItems(): SavedItem[] {
  return snapshot.items ?? EMPTY;
}

export function refreshSavedItems() {
  return load(true);
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  if (snapshot.items === null && !inflight) void load();
  return () => {
    listeners.delete(cb);
  };
}

const SERVER_SNAPSHOT: Snapshot = { items: null, loading: true, failed: false };

export interface UseSavedItems {
  items: SavedItem[];
  isLoading: boolean;
  /** The list couldn't be loaded (or refreshed) from the server; `items` may be stale or empty
   * rather than a confirmed "nothing saved yet." */
  loadFailed: boolean;
  find: (itemType: string, itemId: string) => SavedItem | undefined;
}

export function useSavedItems(): UseSavedItems {
  const snap = useSyncExternalStore(
    subscribe,
    () => snapshot,
    () => SERVER_SNAPSHOT,
  );

  const find = useCallback(
    (itemType: string, itemId: string) =>
      (snap.items ?? EMPTY).find((i) => i.itemType === itemType && i.itemId === itemId),
    [snap.items],
  );

  return {
    items: snap.items ?? EMPTY,
    isLoading: snap.items === null || snap.loading,
    loadFailed: snap.failed,
    find,
  };
}
