const KEY = "forkthis_anonymous_id";

let memoryId: string | null = null;

function makeId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  // Fallback for very old browsers: a v4-shaped id from Math.random.
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
  });
}

/**
 * A stable id for this browser, used to count visitors who aren't signed in. Created once and kept
 * in localStorage; if storage is blocked it lasts for the page's lifetime. Null on the server.
 */
export function getAnonymousId(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const stored = window.localStorage.getItem(KEY);
    if (stored) return stored;
    const id = memoryId ?? makeId();
    window.localStorage.setItem(KEY, id);
    memoryId = id;
    return id;
  } catch {
    memoryId ??= makeId();
    return memoryId;
  }
}
