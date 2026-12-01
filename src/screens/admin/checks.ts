import type { AdminContentKind } from "@/lib/api";
import type { FormValues } from "./contentTypes";
import type { AdminSettings, RuleKey } from "./settingsStore";

/** Something still needed before an item can be submitted or published. */
export interface Requirement {
  id: string;
  label: string;
  /** Field key to focus in the editor. */
  field: string;
  met: boolean;
}

const filled = (v: string | undefined) => !!v && v.trim().length > 0;
const hasLine = (v: string | undefined) => !!v && v.split("\n").some((l) => l.trim());
const positive = (v: string | undefined) => filled(v) && Number(v) > 0;

const RULE_FIELDS: Record<RuleKey, { label: string; field: string; test: (v?: string) => boolean }> = {
  title: { label: "Title", field: "title", test: filled },
  description: { label: "Description", field: "description", test: filled },
  category: { label: "Category", field: "category", test: filled },
  image: { label: "Image", field: "imageUrl", test: filled },
  calories: { label: "Calories", field: "calories", test: positive },
  protein: { label: "Protein", field: "protein", test: filled },
  carbs: { label: "Carbs", field: "carbs", test: filled },
  fat: { label: "Fat", field: "fat", test: filled },
};

/** Fields each kind always needs, whatever the Settings say. */
const ALWAYS: Partial<Record<AdminContentKind, { id: string; label: string; field: string; test: (v?: string) => boolean }[]>> = {
  recipes: [
    { id: "time", label: "Time", field: "prepTimeMinutes", test: positive },
    { id: "ingredient", label: "At least one ingredient", field: "ingredients", test: hasLine },
    { id: "step", label: "At least one step", field: "steps", test: hasLine },
  ],
  "fast-hacks": [
    { id: "outcome", label: "Outcome", field: "outcome", test: filled },
    { id: "restaurant", label: "Restaurant", field: "restaurantId", test: filled },
  ],
  restaurants: [{ id: "name", label: "Name", field: "name", test: filled }],
  "menu-items": [
    { id: "restaurant", label: "Restaurant", field: "restaurantId", test: filled },
    { id: "name", label: "Name", field: "name", test: filled },
    { id: "description", label: "Description", field: "description", test: filled },
  ],
};

/** Which settings rules apply to a kind (restaurants aren't affected by publishing rules). */
const RULES_FOR: Record<AdminContentKind, RuleKey[]> = {
  recipes: ["title", "description", "category", "image", "calories", "protein", "carbs", "fat"],
  "fast-hacks": ["title", "description", "image"],
  restaurants: [],
  "menu-items": ["image", "calories", "protein", "carbs", "fat"],
};

export function requirements(
  kind: AdminContentKind,
  values: FormValues,
  settings: AdminSettings,
  /** A browser-only placeholder image counts as "has an image" for the checklist. */
  hasPlaceholder = false,
): Requirement[] {
  const fromRules = RULES_FOR[kind]
    .filter((k) => settings.rules[k])
    .map((k) => {
      const r = RULE_FIELDS[k];
      const met = k === "image" ? r.test(values[r.field]) || hasPlaceholder : r.test(values[r.field]);
      return { id: k, label: r.label, field: r.field, met };
    });
  const always = (ALWAYS[kind] ?? []).map((r) => ({
    id: r.id,
    label: r.label,
    field: r.field,
    met: r.test(values[r.field]),
  }));
  return [...fromRules, ...always];
}

/** Calories implied by the macros, and whether they disagree with the stated calories by >15%. */
export function macroCheck(values: Record<string, unknown>): { implied: number; off: boolean } | null {
  const n = (k: string) => {
    const v = Number(values[k]);
    return Number.isFinite(v) ? v : null;
  };
  const [cal, p, c, f] = [n("calories"), n("protein"), n("carbs"), n("fat")];
  if (cal === null || p === null || c === null || f === null || cal <= 0) return null;
  const implied = Math.round(p * 4 + c * 4 + f * 9);
  return { implied, off: Math.abs(implied - cal) / cal > 0.15 };
}

/** What reviewers look at before approving (the house checklist). */
export const IMAGE_CHECKS: { title: string; body: string }[] = [
  { title: "Recipe fidelity", body: "The dish and its visible components match the record." },
  { title: "Portion integrity", body: "The visible amount is credible for the nutrition values shown above." },
  { title: "House style", body: "Angle, upper-left daylight, warm neutral surface, one vessel, restrained composition." },
  { title: "Crop safety", body: "The subject stays legible at 4:3 and centre-cropped to 1:1 and 16:9." },
  { title: "Artifact check", body: "No malformed food, duplicated ingredients, implausible texture, text, logos, or people." },
  { title: "Logo and identity check", body: "No brand marks, packaging, signage or people carried over from the source image." },
  { title: "Accessibility", body: "The alt text describes the final image, concisely and meaningfully." },
];
