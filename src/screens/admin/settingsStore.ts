"use client";

import { useSyncExternalStore } from "react";

/**
 * Console settings. The API has no settings endpoint, so these live in this browser's
 * localStorage (the Settings screen says so) and apply only to this console.
 */
export interface AdminSettings {
  /** Fields a recipe or fast hack needs before it can be submitted or published. */
  rules: {
    title: boolean;
    description: boolean;
    category: boolean;
    image: boolean;
    calories: boolean;
    protein: boolean;
    carbs: boolean;
    fat: boolean;
  };
  /** Category new recipes and fast hacks start with. */
  defaultCategory: string;
  /** Reminder shown to editors beside image fields. */
  houseStyle: string;
}

export type RuleKey = keyof AdminSettings["rules"];

export const CATEGORIES = ["Breakfast", "Lunch", "Dinner", "Snacks", "Desserts"] as const;

export const DEFAULT_SETTINGS: AdminSettings = {
  rules: {
    title: true,
    description: true,
    category: false,
    image: true,
    calories: true,
    protein: false,
    carbs: false,
    fat: false,
  },
  defaultCategory: "Lunch",
  houseStyle: "Overhead, natural light, matte surface, no props.",
};

const KEY = "forkthis.admin.settings";
const listeners = new Set<() => void>();
let cache: AdminSettings | null = null;

function read(): AdminSettings {
  if (cache) return cache;
  try {
    const raw = window.localStorage.getItem(KEY);
    const parsed = raw ? (JSON.parse(raw) as Partial<AdminSettings>) : {};
    cache = {
      ...DEFAULT_SETTINGS,
      ...parsed,
      rules: { ...DEFAULT_SETTINGS.rules, ...parsed.rules },
    };
  } catch {
    cache = DEFAULT_SETTINGS;
  }
  return cache;
}

export function updateSettings(patch: Partial<AdminSettings>) {
  cache = { ...read(), ...patch };
  try {
    window.localStorage.setItem(KEY, JSON.stringify(cache));
  } catch {
    // Storage blocked: the change still applies for this session.
  }
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export function useAdminSettings(): AdminSettings {
  return useSyncExternalStore(subscribe, read, () => DEFAULT_SETTINGS);
}
