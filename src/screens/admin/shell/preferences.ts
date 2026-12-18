"use client";

import { useSyncExternalStore } from "react";

/**
 * The signed-in person's own console preferences. The API has no profile endpoint, so the display
 * name lives in this browser's localStorage (the Settings screen says so) and only changes what the
 * account menu shows. It never touches the real account.
 */
export const NAME_MIN = 2;
export const NAME_MAX = 60;

const KEY = "forkthis.admin.profile";
const listeners = new Set<() => void>();
let cache: string | null = null;

const clean = (text: string) => text.normalize("NFKC").trim().replace(/\s+/gu, " ");
const invalid = (value: string) => [...value].some((c) => c === "<" || c === ">" || c.charCodeAt(0) < 32 || c.charCodeAt(0) === 127);

/** Null when `raw` is a fine display name, otherwise what to tell the person. */
export function displayNameError(raw: string): string | null {
  const name = clean(raw);
  if (name.length < NAME_MIN || name.length > NAME_MAX || !/\p{L}/u.test(name) || invalid(name)) {
    return `Enter a name with ${NAME_MIN}–${NAME_MAX} characters, including at least one letter.`;
  }
  return null;
}

function read(): string {
  if (cache !== null) return cache;
  try {
    const raw = JSON.parse(window.localStorage.getItem(KEY) ?? "null") as { displayName?: unknown } | null;
    const name = typeof raw?.displayName === "string" ? clean(raw.displayName) : "";
    cache = name && !displayNameError(name) ? name : "";
  } catch {
    cache = "";
  }
  return cache;
}

/** Saves the name (an empty string clears it). Returns an error message when it can't be saved. */
export function saveDisplayName(raw: string): { ok: true } | { ok: false; message: string } {
  const name = clean(raw);
  if (name) {
    const message = displayNameError(name);
    if (message) return { ok: false, message };
  }
  cache = name;
  try {
    window.localStorage.setItem(KEY, JSON.stringify({ displayName: name }));
  } catch {
    // Storage blocked: the name still applies until the tab closes.
  }
  listeners.forEach((l) => l());
  return { ok: true };
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  const onStorage = (e: StorageEvent) => {
    if (e.key !== KEY && e.key !== null) return;
    cache = null;
    l();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(l);
    window.removeEventListener("storage", onStorage);
  };
};

/** The saved display name, or an empty string when none is set. */
export function useDisplayName(): string {
  return useSyncExternalStore(subscribe, read, () => "");
}
