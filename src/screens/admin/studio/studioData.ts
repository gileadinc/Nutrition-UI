"use client";

import { useSyncExternalStore } from "react";

/** House rules for dish photos: restaurant presets, the prompt they compile to, and local sign-offs. */

export interface Preset {
  name: string;
  packaging: string;
  structure: string;
  exclusions: string[];
  /** https links or uploaded images that show the packaging. */
  references?: string[];
}

const preset = (name: string, packaging: string, structure: string, exclusions: string[]): Preset => ({
  name,
  packaging,
  structure,
  exclusions,
});

export const PRESETS: Preset[] = [
  preset("Chick-fil-A", "Plain white paper wrap or unbranded paperboard tray", "Show the chicken cutlet or tenders clearly", ["printed paper", "branded dipping cups"]),
  preset("Taco Bell", "Plain parchment or unbranded white paperboard", "Show the filling clearly inside each shell or tortilla", ["printed wrappers", "purple packaging"]),
  preset("McDonald's", "Unbranded kraft clamshell or plain white paper wrap", "Keep the patty layers visible and distinct", ["yellow checkerboard paper", "red cartons"]),
  preset("Chipotle", "Unbranded natural fibre bowl, or plain silver foil for a wrapped item", "Keep protein centrally visible above the base", ["foil logos", "printed bowl rims"]),
  preset("Jersey Mike's", "Plain unbranded white deli paper", "Arrange visible protein layers in the sandwich cross-section", ["striped paper", "printed wrappers"]),
  preset("Wendy's", "Plain unbranded paper wrap or cardboard tray", "Keep the beef patty and its edges visible", ["red cartons", "printed liners"]),
  preset("Raising Cane's", "Plain unbranded white clamshell with no dinnerware", "Separate the chicken tenders so each one reads clearly", ["red script", "branded sauce lids"]),
  preset("Arby's", "Unbranded paper wrap or plain cardboard box", "Make the sliced protein layers visually distinct", ["printed foil", "red marks"]),
  preset("Panda Express", "Plain unbranded white takeout container", "Give the protein the clearest visual space", ["red lettering", "patterned bowls"]),
  preset("Five Guys", "Plain silver foil or unbranded white paper", "Keep the patties and stacked layers visible", ["red checkerboard paper", "printed cups"]),
  preset("In-N-Out Burger", "Open unbranded wax paper fold-box", "Keep toasted bun and layered patties visible", ["printed wax paper", "palm tree graphics"]),
  preset("Subway", "Plain deli-paper liner in an unmarked display tray", "Keep the sub cross-section and vegetable layers readable", ["green lettering", "branded wrappers"]),
  preset("Jimmy John's", "Open plain deli paper cradle", "Keep lettuce wrap edges and sliced filling visible", ["printed paper", "labels"]),
  preset("Popeyes", "Plain unbranded white paper box or wrap", "Show the fried chicken as the main subject", ["orange cartons", "printed wrappers"]),
];

const key = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

/* ---------- browser-stored state ---------- */

function store<T>(name: string, fallback: T) {
  let cache: T | null = null;
  const listeners = new Set<() => void>();
  const read = (): T => {
    if (cache !== null) return cache;
    try {
      const raw = localStorage.getItem(name);
      cache = raw ? (JSON.parse(raw) as T) : fallback;
    } catch {
      cache = fallback;
    }
    return cache;
  };
  const write = (next: T) => {
    cache = next;
    try {
      localStorage.setItem(name, JSON.stringify(next));
    } catch {
      // Storage full or blocked: keeps working until the page closes.
    }
    listeners.forEach((l) => l());
  };
  const use = () =>
    useSyncExternalStore(
      (l) => {
        listeners.add(l);
        return () => listeners.delete(l);
      },
      read,
      () => fallback,
    );
  return { read, write, use };
}

export interface PresetEdits {
  global?: string;
  byName?: Record<string, Partial<Preset>>;
}

const edits = store<PresetEdits>("forkthis.admin.studio-presets", {});
export const usePresetEdits = edits.use;
export const savePresetEdits = edits.write;
export const presetsWith = (e: PresetEdits): Preset[] => PRESETS.map((p) => ({ ...p, ...e.byName?.[p.name] }));
export const presetFor = (restaurant: string, e: PresetEdits = edits.read()) =>
  presetsWith(e).find((p) => key(p.name) === key(restaurant));

export interface Flag {
  categories: string[];
  notes: string;
  scope: "preset" | "global";
  preset: string;
  prompt: string;
  at: string;
  resolvedAt?: string;
}

export interface Review {
  /** The dish's name, so a flag can be listed without loading the catalogue. */
  title: string;
  approved?: boolean;
  flagged?: boolean;
  flag?: Flag;
}

/** Keyed `kind:id`. */
const reviews = store<Record<string, Review>>("forkthis.admin.studio-reviews", {});
export const useReviews = reviews.use;
export const markReview = (id: string, change: Partial<Review> & { title: string }) =>
  reviews.write({ ...reviews.read(), [id]: { ...reviews.read()[id], ...change } });

export type Stage = "missing" | "review" | "approved" | "flagged";
export const STAGE_LABEL: Record<Stage, string> = {
  missing: "Needs image",
  review: "In review",
  approved: "Approved",
  flagged: "Flagged",
};

export function stageOf(item: { imageUrl?: unknown; status?: unknown }, review: Review | undefined): Stage {
  if (review?.flagged) return "flagged";
  if (!item.imageUrl) return "missing";
  return review?.approved || String(item.status).toUpperCase() === "PUBLISHED" ? "approved" : "review";
}

/* ---------- the prompt ---------- */

export type Form = "bowl" | "tall" | "pizza";

export interface Shot {
  mealType: "fast-hack" | "recipe";
  form: Form;
  pizzaAngle: "overhead" | "side";
  name: string;
  ingredients: string;
  preset: string;
  count: string;
  exclusions: string;
  modifications: string[];
  sauces: string;
  /** The "Describe your photo" line. */
  note: string;
}

export const BASE_NEGATIVES = ["text", "logo", "watermark", "branded packaging", "gray floor", "horizon line", "harsh or long cast shadows", "gradient", "vignette", "props", "decorative garnishes"];
export const LOCKED_RULES = ["Pure white background", "Shadowless front lighting", "Camera perspective", "No logos or text", "Protein prominence"];
export const FIXES: [string, string][] = [
  ["Force pure white", "Make the background solid white edge to edge; keep contact shadows away from the frame"],
  ["Remove logos or specks", "Remove all printed marks, text and stray specks"],
  ["Emphasize protein", "Keep the primary protein prominent, not buried"],
];

export const formFor = (name: string): Form => {
  if (/pizza|flatbread|calzone/i.test(name)) return "pizza";
  return /burger|sandwich|wrap|submarine|stack|crunchy taco|sub\b/i.test(name) ? "tall" : "bowl";
};

export const cameraOf = (shot: Pick<Shot, "form" | "pizzaAngle">): "overhead" | "side" =>
  shot.form === "tall" ? "side" : shot.form === "pizza" ? shot.pizzaAngle : "overhead";
export const cameraLabel = (camera: "overhead" | "side") => (camera === "overhead" ? "90° overhead" : "0° eye level");

/** Chain names are taken out before anything is sent to a model. */
function withoutBrands(text: string) {
  let value = text.replace(/[’‘]/g, "'");
  for (const p of [...PRESETS].sort((a, b) => b.name.length - a.name.length)) {
    value = value.replace(new RegExp(p.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "(?:'s)?", "gi"), "");
  }
  return value.replace(/\s{2,}/g, " ").trim();
}

export function compilePrompt(shot: Shot, e: PresetEdits) {
  const fast = shot.mealType === "fast-hack";
  const camera = cameraOf(shot);
  const chosen = fast ? presetFor(shot.preset, e) : undefined;
  const packaging = fast
    ? shot.form === "pizza"
      ? "open plain unbranded kraft pizza box"
      : (chosen?.packaging ?? "plain unbranded wrap, foil liner, or cardboard only")
    : "simple white ceramic dinnerware with at most two minimal culinary garnishes";
  const positive = [
    "commercial food photography",
    "seamless absolute white #FFFFFF background",
    "neutral bright front lighting with a subtle grounded contact shadow near the vessel",
    camera === "side" ? "strict eye-level side view at 0 degrees, never elevated or overhead" : "90-degree bird’s-eye overhead, sharp edge to edge",
    packaging,
    "primary protein visibly dominant where applicable",
    `Dish: ${withoutBrands(shot.name) || "the selected dish"}`,
    shot.ingredients && `Visible food details: ${shot.ingredients}`,
    "Use a realistic single serving and do not add ingredients that were not specified",
    shot.count && `Exact quantity: ${shot.count}`,
    ...shot.modifications,
    shot.sauces && `Structural sauce: ${shot.sauces}`,
    chosen?.structure,
    shot.note && `Operator note (only if consistent with all locked rules): ${shot.note}`,
  ]
    .filter((l): l is string => !!l)
    .map(withoutBrands)
    .filter(Boolean)
    .join(". ");
  const negative = [
    ...new Set(
      [
        ...BASE_NEGATIVES,
        ...(fast ? ["ceramic or glass plates beneath packaging"] : ["restaurant boxes and wrappers", "more than two garnishes"]),
        camera === "side" ? "overhead or elevated view" : "tilted or eye-level view",
        ...(chosen?.exclusions ?? []),
        ...shot.exclusions.split(/[\n,]+/),
        ...(e.global ?? "").split(/[\n,]+/),
      ]
        .map(withoutBrands)
        .filter(Boolean),
    ),
  ].join(", ");
  return { positive, negative, reference: chosen?.references?.find(Boolean) };
}
