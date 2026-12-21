"use client";

import { useSyncExternalStore } from "react";

/** Which notifications this browser has marked read. Local only: the API has no read state. */
const KEY = "forkthis.admin.notification-reads";
/** Enough for any real backlog; stops the list growing without end. */
const MAX = 500;
const listeners = new Set<() => void>();
const EMPTY: string[] = [];
let reads: string[] | null = null;

function read(): string[] {
  if (reads) return reads;
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem(KEY) ?? "[]");
    reads = Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : [];
  } catch {
    reads = [];
  }
  return reads;
}

function commit(next: string[]) {
  reads = next.slice(-MAX);
  try {
    window.localStorage.setItem(KEY, JSON.stringify(reads));
  } catch {
    // Storage blocked: read marks last for this tab only.
  }
  listeners.forEach((l) => l());
}

export const markRead = (ids: string[]) => commit([...read().filter((id) => !ids.includes(id)), ...ids]);
export const markUnread = (id: string) => commit(read().filter((other) => other !== id));

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export function useNotificationReads(): string[] {
  return useSyncExternalStore(subscribe, read, () => EMPTY);
}
