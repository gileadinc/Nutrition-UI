"use client";

import { useEffect, useState } from "react";
import { adminImagesApi } from "@/lib/api";
import type { ImageStudioConfig, RestaurantPreset, StudioChoice, StyleOptions } from "@/lib/api/endpoints/adminImages";

/** The selectors `GET /api/admin/images/config` lists, in the order they're shown. */
export type SelectorField = "surfaceStyle" | "cameraAngle" | "plateStyle" | "packagingStyle" | "lightingMood" | "shadowStyle" | "garnishLevel";

export const SELECTORS: { field: SelectorField; label: string; hint?: string }[] = [
  { field: "surfaceStyle", label: "Background", hint: "Pure white is the default and is checked at the corners." },
  { field: "cameraAngle", label: "Camera angle" },
  { field: "plateStyle", label: "Plate (home cooking)" },
  { field: "packagingStyle", label: "Takeout packaging" },
  { field: "lightingMood", label: "Lighting" },
  { field: "shadowStyle", label: "Shadows" },
  { field: "garnishLevel", label: "Garnish" },
];

const choices = (...keys: string[]): StudioChoice[] => keys.map((key) => ({ key }));

/** Used only when the config response doesn't list a selector. Values are the ones the studio guide documents. */
const FALLBACK: Record<SelectorField, StudioChoice[]> = {
  surfaceStyle: choices("pure_ffffff_white", "soft_alabaster_stone", "light_cool_stone", "pure_soft_white", "warm_linen_stone"),
  cameraAngle: [
    { key: "high_angle_75deg", label: "75° high angle (default)" },
    { key: "eye_level_0deg", label: "0° eye level: burgers, sandwiches, tacos" },
    { key: "overhead_90deg", label: "90° overhead: bowls, salads, platters" },
  ],
  plateStyle: choices("matte_offwhite_ceramic", "alabaster_ceramic_rim", "plain_white_porcelain", "skillet_serve", "bowl_ceramic"),
  packagingStyle: choices("mixed_unbranded_takeout", "unbranded_kraft_box", "plain_white_carton", "unbranded_paper_wrapper"),
  lightingMood: choices("high_key_commercial", "morning_window_45deg", "soft_even_studio"),
  shadowStyle: choices("ultra_soft_diffused", "short_contained_bottom_right"),
  garnishLevel: choices("minimal_1_2", "none"),
};

const LABELS: Record<string, string> = {
  pure_ffffff_white: "Pure white #FFFFFF (default)",
  soft_alabaster_stone: "Soft alabaster stone",
  light_cool_stone: "Light cool-gray stone",
  pure_soft_white: "Soft off-white",
  warm_linen_stone: "Warm linen stone",
  matte_offwhite_ceramic: "Matte off-white ceramic (default)",
  alabaster_ceramic_rim: "Alabaster ceramic with rim",
  plain_white_porcelain: "Plain white porcelain",
  skillet_serve: "Mini cast-iron skillet",
  bowl_ceramic: "Shallow stoneware bowl",
  mixed_unbranded_takeout: "Mixed unbranded takeout (default)",
  unbranded_kraft_box: "Unbranded kraft box",
  plain_white_carton: "Plain white carton",
  unbranded_paper_wrapper: "Unbranded paper wrapper",
  high_key_commercial: "High-key commercial (default)",
  morning_window_45deg: "Morning window, 45°",
  soft_even_studio: "Soft even studio",
  ultra_soft_diffused: "Ultra-soft, diffused (default)",
  short_contained_bottom_right: "Short, contained, bottom right",
  minimal_1_2: "Minimal, 1–2 accents (default)",
  none: "None",
};

/** `high_angle_75deg` → `High angle 75deg`, for keys nobody has written a label for. */
export const humanizeKey = (key: string) => {
  const t = key.replace(/[_-]+/g, " ").trim();
  return t ? t.charAt(0).toUpperCase() + t.slice(1) : key;
};

export const labelOf = (c: StudioChoice) => c.label || LABELS[c.key] || humanizeKey(c.key);

const snake = (s: string) => s.replace(/[A-Z]/g, (m) => `_${m.toLowerCase()}`);

/** Reads one selector's values out of whatever shape the config gave them in: strings, `{key,label}`, or a key→label map. */
function parseChoices(raw: unknown): StudioChoice[] {
  if (Array.isArray(raw)) {
    return raw.flatMap((v): StudioChoice[] => {
      if (typeof v === "string") return [{ key: v }];
      if (v && typeof v === "object") {
        const o = v as Record<string, unknown>;
        const key = o.key ?? o.value ?? o.id;
        if (typeof key === "string") return [{ key, label: typeof o.label === "string" ? o.label : undefined }];
      }
      return [];
    });
  }
  if (raw && typeof raw === "object") {
    return Object.entries(raw as Record<string, unknown>).map(([key, v]) => ({ key, label: typeof v === "string" ? v : undefined }));
  }
  return [];
}

/** The values to offer for a selector: the config's own list, else the documented defaults. */
export function choicesFor(config: ImageStudioConfig | null, field: SelectorField): StudioChoice[] {
  const opts = config?.amendmentOptions;
  const fromAmendments = opts && parseChoices(opts[field] ?? opts[snake(field)] ?? opts[`${field}s`]);
  if (fromAmendments?.length) return fromAmendments;
  if (field === "cameraAngle" && config?.cameraAngles?.length) return config.cameraAngles;
  return FALLBACK[field];
}

export function presetsOf(config: ImageStudioConfig | null): RestaurantPreset[] {
  return config?.restaurantPresets ?? [];
}

const isOpenAi = (m: ImageStudioConfig["models"][number]) => /openai|gpt|dall-?e/i.test(`${m.key} ${m.label ?? ""}`);

/** The model the studio starts on: the server's active one if it's OpenAI's, else the first OpenAI model set up. "" when none is. */
export function openAiModelKey(config: ImageStudioConfig | null): string {
  const usable = (config?.models ?? []).filter((m) => m.configured !== false && isOpenAi(m));
  return (usable.find((m) => m.key === config?.config?.activeModelKey) ?? usable[0])?.key ?? "";
}

/** The configured default for a selector, if the config carries one (`config.generationDefaults` / `amendments`). */
export function defaultFor(config: ImageStudioConfig | null, field: SelectorField): string | undefined {
  const c = config?.config as Record<string, unknown> | undefined;
  for (const bag of [c?.amendments, c?.generationDefaults]) {
    const v = bag && typeof bag === "object" ? (bag as Record<string, unknown>)[field] ?? (bag as Record<string, unknown>)[snake(field)] : undefined;
    if (typeof v === "string") return v;
  }
  return undefined;
}

let loaded: Promise<ImageStudioConfig> | null = null;

/** The studio config (selectors, presets, guardrails), fetched once per page load and shared. */
export function useStudioConfig() {
  const [config, setConfig] = useState<ImageStudioConfig | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let off = false;
    loaded ??= adminImagesApi.getConfig();
    loaded
      .then((c) => !off && setConfig(c))
      .catch((e: unknown) => {
        loaded = null;
        if (!off) setError(e instanceof Error ? e.message : "Couldn’t load the studio options.");
      });
    return () => {
      off = true;
    };
  }, []);
  return { config, error };
}

/** Only what was changed from the defaults goes in the request. */
export function cleanStyle(style: StyleOptions): StyleOptions {
  const out: StyleOptions = {};
  for (const [k, v] of Object.entries(style)) {
    if (v === undefined || v === null || v === "" || (typeof v === "number" && Number.isNaN(v))) continue;
    (out as Record<string, unknown>)[k] = v;
  }
  return out;
}

/** `eye_level_0deg` → `eye-level 0 degree`; the wording the chat's interpreter is documented to understand. */
const spoken = (key: string) =>
  key
    .replace(/_/g, " ")
    .replace(/\bffffff\s*/i, "")
    .replace(/(\d+)\s*deg\b/, "$1 degree")
    .replace("eye level", "eye-level")
    .replace(/\s+/g, " ")
    .trim();

const article = (text: string) => (/^[aeiou]/i.test(text) ? "an" : "a");

/** A plain-English chat instruction for one option, e.g. "Try a soft alabaster stone background". */
export function instructionFor(field: SelectorField, choice: StudioChoice): string {
  const text = spoken(choice.key);
  switch (field) {
    case "surfaceStyle":
      return `Try a ${text} background`;
    case "cameraAngle": {
      const angle = text.replace(/\bangle\s*/, "").trim();
      return `Switch to ${article(angle)} ${angle} angle`;
    }
    case "plateStyle":
      return `Serve it using ${text}`;
    case "packagingStyle":
      return `Use ${text} packaging`;
    case "lightingMood":
      return `Use ${text} lighting`;
    case "shadowStyle":
      return `Use ${text} shadows`;
    case "garnishLevel":
      return choice.key === "none" ? "Remove the garnish" : "Add a minimal garnish, one or two accents";
  }
}
