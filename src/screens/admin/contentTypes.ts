import type { AdminContentKind, AdminItem, AdminPayload } from "@/lib/api";

export interface FieldDef {
  key: string;
  label: string;
  /** `list` is one entry per line; `restaurant` is a picker that also sets `restaurantName`. */
  type?: "text" | "long" | "number" | "list" | "restaurant";
  required?: boolean;
}

export interface ContentType {
  kind: AdminContentKind;
  label: string;
  singular: string;
  /** Field holding the item's display name. */
  nameKey: "title" | "name";
  fields: FieldDef[];
}

const MACROS: FieldDef[] = [
  { key: "calories", label: "Calories", type: "number" },
  { key: "protein", label: "Protein (g)", type: "number" },
  { key: "carbs", label: "Carbs (g)", type: "number" },
  { key: "fat", label: "Fat (g)", type: "number" },
];
const GOAL_TAGS: FieldDef = { key: "goalTags", label: "Goal tags", type: "list" };
const IMAGE: FieldDef = { key: "imageUrl", label: "Image URL" };

/** Fields and required flags follow the Create*Dto schemas in the API docs. */
export const CONTENT_TYPES: ContentType[] = [
  {
    kind: "recipes",
    label: "Recipes",
    singular: "recipe",
    nameKey: "title",
    fields: [
      { key: "title", label: "Title", required: true },
      { key: "description", label: "Description", type: "long", required: true },
      { key: "category", label: "Category" },
      ...MACROS,
      { key: "prepTimeMinutes", label: "Prep time (minutes)", type: "number" },
      { key: "servings", label: "Servings", type: "number" },
      GOAL_TAGS,
      { key: "ingredients", label: "Ingredients", type: "list" },
      { key: "steps", label: "Steps", type: "list" },
      IMAGE,
    ],
  },
  {
    kind: "fast-hacks",
    label: "Fast Hacks",
    singular: "Fast Hack",
    nameKey: "title",
    fields: [
      { key: "title", label: "Title", required: true },
      { key: "outcome", label: "Outcome", required: true },
      { key: "description", label: "Description", type: "long", required: true },
      GOAL_TAGS,
      { key: "restaurantId", label: "Restaurant ID" },
      { key: "menuItemId", label: "Menu item ID" },
      IMAGE,
    ],
  },
  {
    kind: "restaurants",
    label: "Restaurants",
    singular: "restaurant",
    nameKey: "name",
    fields: [
      { key: "name", label: "Name", required: true },
      { key: "summary", label: "Summary", type: "long" },
      { key: "category", label: "Category" },
      { key: "city", label: "City" },
      { key: "state", label: "State" },
      { key: "distanceMiles", label: "Distance (miles)", type: "number" },
      { key: "latitude", label: "Latitude", type: "number" },
      { key: "longitude", label: "Longitude", type: "number" },
      { key: "testedOrderCount", label: "Tested orders", type: "number" },
      { key: "bestForGoals", label: "Best for goals", type: "list" },
      IMAGE,
      { key: "logoUrl", label: "Logo URL" },
    ],
  },
  {
    kind: "menu-items",
    label: "Menu items",
    singular: "menu item",
    nameKey: "name",
    fields: [
      { key: "restaurantId", label: "Restaurant", type: "restaurant", required: true },
      { key: "name", label: "Name", required: true },
      { key: "description", label: "Description", type: "long", required: true },
      ...MACROS,
      GOAL_TAGS,
      { key: "whatToOrder", label: "What to order", type: "list" },
      { key: "swaps", label: "Swaps", type: "list" },
      { key: "whyThisWorks", label: "Why this works", type: "long" },
      IMAGE,
    ],
  },
];

export const contentType = (kind: string | null): ContentType =>
  CONTENT_TYPES.find((t) => t.kind === kind) ?? CONTENT_TYPES[0];

export const itemName = (type: ContentType, item: AdminItem): string =>
  String(item[type.nameKey] ?? "") || "Untitled";

export type FormValues = Record<string, string>;

export function toFormValues(type: ContentType, item: AdminItem | null): FormValues {
  return Object.fromEntries(
    type.fields.map(({ key }) => {
      const v = item?.[key];
      return [key, Array.isArray(v) ? v.join("\n") : v == null ? "" : String(v)];
    }),
  );
}

/**
 * Turn form strings into a request body. When editing (`initial` given) only changed fields are
 * sent, so fields the API didn't return are never overwritten with blanks.
 */
export function buildPayload(
  type: ContentType,
  values: FormValues,
  initial: FormValues | null,
): { payload: AdminPayload; error: string | null } {
  const payload: AdminPayload = {};
  for (const { key, label, type: fieldType, required } of type.fields) {
    const value = values[key].trim();
    const changed = initial === null || values[key] !== initial[key];
    if (required && !value && changed) return { payload, error: `${label} is required.` };
    if (!changed || (initial === null && !value)) continue;
    if (fieldType === "number") {
      if (!value) return { payload, error: `${label} can't be cleared. Enter a number.` };
      if (!Number.isFinite(Number(value))) return { payload, error: `${label} must be a number.` };
      payload[key] = Number(value);
    } else if (fieldType === "list") {
      payload[key] = value
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean);
    } else {
      payload[key] = value;
    }
  }
  return { payload, error: null };
}
