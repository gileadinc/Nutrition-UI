"use client";

/**
 * "My recipes": recipes the person builds themselves. Kept in localStorage so guests can use them;
 * when signed in they are mirrored to `/api/custom-recipes/me` (pulled once per session, written
 * through on save/delete, and recipes made before signing in are uploaded once).
 */

import { useEffect, useMemo, useSyncExternalStore } from "react";
import {
  collectionsApi,
  customRecipesApi,
  fitnessApi,
  savedItemsApi,
  type CustomRecipeInput,
  type CustomRecipeIngredientInput,
  type Food as ApiFood,
  type RecipeReviewStatus,
  type ServerCustomRecipe,
} from "@/lib/api";
import { patchSavedItemsCache } from "@/lib/hooks/useSavedItems";
import { refreshCollections } from "./collections";
import { toCustomRecipeIngredient, type IngredientResult } from "@/lib/api/endpoints/nutrition";
import { background, isSignedIn, pullOnce } from "./serverSync";

export interface Macros {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
}

export type IngredientUnit =
  | "g"
  | "kg"
  | "mg"
  | "oz"
  | "lb"
  | "cup"
  | "tbsp"
  | "tsp"
  | "ml"
  | "l"
  | "pint"
  | "quart"
  | "gallon"
  | "piece";

export interface RecipeIngredient {
  id: string;
  name: string;
  /** Matched food in the built-in list, or null for a free-typed ingredient. */
  refId: string | null;
  quantity: number | null;
  unit: IngredientUnit;
  /** Values typed by the person for the amount above; null = use the estimate. */
  macros: Macros | null;
  /** Set when the nutrition calculator worked this row out; sent to the server as the row's own values. */
  calc?: IngredientCalc;
}

/** One row of a nutrition-calculator result, as kept on the ingredient (nulls already dropped). */
export interface IngredientCalc {
  /** The food it matched, used as the saved ingredient name. */
  matchName?: string;
  grams?: number;
  fiber?: number;
  sugar?: number;
  saturatedFat?: number;
  sodiumMg?: number;
  /** A model guess rather than a database match: show "AI estimated — verify". */
  aiEstimated?: boolean;
  warnings?: string[];
}

export interface CustomRecipe {
  id: string;
  title: string;
  servings: number;
  finishedGrams: number | null;
  photo: string | null;
  ingredients: RecipeIngredient[];
  /** Optional method, one step per entry (a time like "10 minutes" in a step feeds the cook timer). */
  steps: string[];
  updatedAt: number;
  /** Server recipe id once synced. */
  remoteId?: string;
  /** Review state once submitted for the catalogue; absent when never submitted. */
  reviewStatus?: RecipeReviewStatus;
  /** The reviewer's note, shown when a recipe is rejected. */
  reviewNotes?: string;
  /** ISO time of the latest submission. */
  submittedAt?: string;
}

/* ------------------------------------------------------------ food list */

interface Food {
  id: string;
  name: string;
  per100g: Macros;
  /** Grams in one "piece", when that makes sense. */
  pieceG?: number;
}

const f = (
  id: string,
  name: string,
  calories: number,
  protein: number,
  carbs: number,
  fat: number,
  pieceG?: number,
): Food => ({
  id,
  name,
  per100g: { calories, protein, carbs, fat },
  pieceG,
});

export const FOODS: Food[] = [
  f("chicken-breast", "Chicken breast, cooked", 165, 31, 0, 3.6),
  f("ground-turkey", "Ground turkey, cooked", 203, 27, 0, 10),
  f("ground-beef", "Lean ground beef, cooked", 217, 26, 0, 12),
  f("salmon", "Salmon, cooked", 206, 22, 0, 12),
  f("tuna", "Tuna, canned in water", 116, 26, 0, 1),
  f("shrimp", "Shrimp, cooked", 99, 24, 0.2, 0.3),
  f("egg", "Egg, whole", 143, 12.6, 0.7, 9.5, 50),
  f("egg-white", "Egg white", 52, 11, 0.7, 0.2, 33),
  f("tofu", "Tofu, firm", 144, 17, 3, 9),
  f("greek-yogurt", "Greek yogurt, plain nonfat", 59, 10, 3.6, 0.4),
  f("milk", "Milk, 2%", 50, 3.3, 4.8, 2),
  f("cheddar", "Cheddar cheese", 403, 25, 1.3, 33),
  f("feta", "Feta cheese", 264, 14, 4, 21),
  f("rice", "White rice, cooked", 130, 2.7, 28, 0.3),
  f("brown-rice", "Brown rice, cooked", 123, 2.7, 26, 1),
  f("quinoa", "Quinoa, cooked", 120, 4.4, 21, 1.9),
  f("oats", "Rolled oats, dry", 379, 13, 68, 6.5),
  f("pasta", "Pasta, cooked", 158, 5.8, 31, 0.9),
  f("bread", "Whole wheat bread", 252, 12, 43, 3.5, 30),
  f("tortilla", "Flour tortilla", 312, 8, 52, 8, 45),
  f("potato", "Potato, baked", 93, 2.5, 21, 0.1, 170),
  f("sweet-potato", "Sweet potato, baked", 90, 2, 21, 0.2, 130),
  f("black-beans", "Black beans, cooked", 132, 8.9, 24, 0.5),
  f("chickpeas", "Chickpeas, cooked", 164, 8.9, 27, 2.6),
  f("lentils", "Lentils, cooked", 116, 9, 20, 0.4),
  f("broccoli", "Broccoli", 34, 2.8, 7, 0.4),
  f("spinach", "Spinach", 23, 2.9, 3.6, 0.4),
  f("kale", "Kale", 49, 4.3, 9, 0.9),
  f("tomato", "Tomato", 18, 0.9, 3.9, 0.2, 120),
  f("cucumber", "Cucumber", 15, 0.7, 3.6, 0.1),
  f("bell-pepper", "Bell pepper", 31, 1, 6, 0.3, 120),
  f("onion", "Onion", 40, 1.1, 9.3, 0.1, 110),
  f("carrot", "Carrot", 41, 0.9, 9.6, 0.2, 60),
  f("avocado", "Avocado", 160, 2, 8.5, 15, 150),
  f("banana", "Banana", 89, 1.1, 23, 0.3, 120),
  f("apple", "Apple", 52, 0.3, 14, 0.2, 180),
  f("blueberries", "Blueberries", 57, 0.7, 14, 0.3),
  f("olive-oil", "Olive oil", 884, 0, 0, 100),
  f("butter", "Butter", 717, 0.9, 0.1, 81),
  f("almonds", "Almonds", 579, 21, 22, 50),
  f("peanut-butter", "Peanut butter", 588, 25, 20, 50),
  f("honey", "Honey", 304, 0.3, 82, 0),
];

// Weight units convert through grams; volume units convert through milliliters as water, except
// the kitchen measures of the dry and dense foods in CUP_GRAMS.
const UNIT_G: Record<Exclude<IngredientUnit, "piece">, number> = {
  g: 1,
  kg: 1000,
  mg: 0.001,
  oz: 28.3495,
  lb: 453.592,
  cup: 240,
  tbsp: 15,
  tsp: 5,
  ml: 1,
  l: 1000,
  pint: 473.176,
  quart: 946.353,
  gallon: 3785.41,
};

/** Typical grams in one cup. The first match wins, so the more specific names come first. */
const CUP_GRAMS: [RegExp, number][] = [
  [/peanut butter|almond butter/, 258],
  [/\bmilk\b|yogh?urt/, 244],
  [/protein powder|\bwhey\b/, 110],
  [/flour/, 120],
  [/\boats?\b|oatmeal/, 90],
  [/cooked.*rice|rice.*cooked/, 160],
  [/\brice\b/, 185],
  [/sugar/, 200],
  [/honey|syrup/, 330],
  [/\boil\b/, 218],
  [/\bbutter\b/, 227],
  [/almonds?\b|walnuts?|cashews?|\bnuts\b/, 140],
  [/cheese/, 113],
  [/spinach|lettuce|\bkale\b/, 30],
];
const KITCHEN: Partial<Record<IngredientUnit, true>> = { cup: true, tbsp: true, tsp: true };

export const UNIT_LABEL: Record<IngredientUnit, string> = {
  g: "grams",
  kg: "kilograms",
  mg: "milligrams",
  oz: "ounces",
  lb: "pounds",
  cup: "cups",
  tbsp: "tablespoons",
  tsp: "teaspoons",
  ml: "milliliters",
  l: "liters",
  pint: "pints",
  quart: "quarts",
  gallon: "gallons",
  piece: "pieces",
};
export const UNITS: IngredientUnit[] = [
  "g",
  "kg",
  "mg",
  "oz",
  "lb",
  "cup",
  "tbsp",
  "tsp",
  "ml",
  "l",
  "pint",
  "quart",
  "gallon",
  "piece",
];

/* ---- foods from the API's database (`/api/foods`), cached so saved ingredients keep their estimate ---- */

const FOOD_CACHE_KEY = "forkthis.foods.cache";
let apiFoods: Record<string, Food> | null = null;

function apiFoodCache(): Record<string, Food> {
  if (apiFoods) return apiFoods;
  try {
    const raw = window.localStorage.getItem(FOOD_CACHE_KEY);
    apiFoods = raw ? (JSON.parse(raw) as Record<string, Food>) : {};
  } catch {
    apiFoods = {};
  }
  return apiFoods;
}

/** Prefix that marks a food from the API (its server id follows). */
export const API_FOOD = "api:";

/** A portion like "1 breast" or "1 medium" (one item), not a weight or volume like "3 oz". */
const PIECE = /^1\s+(?!(g|grams?|oz|ounces?|cups?|tbsp|tsp|ml|lb)\b)/i;

/** Turn an API food into the editor's food shape and remember it. */
export function rememberApiFood(f: ApiFood): Food {
  const n = f.per100g ?? {};
  const piece = f.portions?.find((p) => PIECE.test(String(p.label ?? p.name ?? "")));
  const food: Food = {
    id: `${API_FOOD}${f.id}`,
    name: f.name,
    per100g: {
      calories: n.calories ?? 0,
      protein: n.protein ?? 0,
      carbs: n.carbs ?? 0,
      fat: n.fat ?? 0,
    },
    pieceG: piece?.grams,
  };
  const cache = apiFoodCache();
  cache[food.id] = food;
  try {
    window.localStorage.setItem(FOOD_CACHE_KEY, JSON.stringify(cache));
  } catch {
    // storage full: the estimate just won't survive a reload
  }
  return food;
}

export const foodById = (id: string | null) =>
  !id
    ? null
    : id.startsWith(API_FOOD)
      ? (apiFoodCache()[id] ?? null)
      : (FOODS.find((x) => x.id === id) ?? null);

export type { Food };

export function searchFoods(q: string): Food[] {
  const t = q.trim().toLowerCase();
  if (!t) return [];
  return FOODS.filter((x) => x.name.toLowerCase().includes(t)).slice(0, 6);
}

/** Units that make sense for a food (pieces only when it has a piece weight). */
export const unitsFor = (refId: string | null): IngredientUnit[] =>
  foodById(refId)?.pieceG || !refId ? UNITS : UNITS.filter((u) => u !== "piece");

const uid = () => `ing-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

export const newIngredient = (food: Food | null, name: string): RecipeIngredient => ({
  id: uid(),
  name: food ? food.name : name.trim(),
  refId: food?.id ?? null,
  quantity: null,
  unit: food?.pieceG && food.per100g.calories < 200 ? "piece" : "g",
  macros: null,
});

/** "200 g chicken breast" -> ingredient. One per line. */
const FRACTIONS: Record<string, number> = {
  "¼": 0.25, "½": 0.5, "¾": 0.75, "⅓": 1 / 3, "⅔": 2 / 3,
  "⅛": 0.125, "⅜": 0.375, "⅝": 0.625, "⅞": 0.875, "⅕": 0.2,
};
const round2 = (n: number) => String(Math.round(n * 100) / 100);

/** A leading "⅓", "1½", "1 1/2" or "6," written as a plain number the reader below understands. */
function plainAmounts(line: string): string {
  return line
    .replace(/^(\d+)?\s*([¼½¾⅓⅔⅛⅜⅝⅞⅕])/, (_, whole, part) =>
      `${round2(Number(whole ?? 0) + FRACTIONS[part])} `,
    )
    .replace(/^(\d+)\s+(\d+)\s*\/\s*([1-9]\d*)/, (_, w, a, b) => round2(Number(w) + a / b))
    .replace(/^(\d+)\s*\/\s*([1-9]\d*)/, (_, a, b) => round2(a / b))
    .replace(/^(\d+(?:\.\d+)?)\s*,\s*/, "$1 ")
    .replace(/\s+/g, " ");
}

export function parseIngredients(text: string): RecipeIngredient[] {
  const out: RecipeIngredient[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = plainAmounts(raw.trim().replace(/^[-*•]\s*/, ""));
    if (!line) continue;
    const m =
      /^(\d+(?:\.\d+)?|\d+\s*\/\s*\d+)\s*(kilograms?|kg|milligrams?|mg|grams?|g|pounds?|lbs?|ounces?|oz|gallons?|gal|quarts?|qt|pints?|pt|liters?|litres?|l|milliliters?|millilitres?|ml|cups?|tablespoons?|tbsp|teaspoons?|tsp|pieces?|slices?|scoops?)?\.?\s+(?:of\s+)?(.+)$/i.exec(
        line,
      );
    const qty = m
      ? m[1].includes("/")
        ? Number(m[1].split("/")[0]) / Number(m[1].split("/")[1])
        : Number(m[1])
      : null;
    const u = (m?.[2] ?? "").toLowerCase();
    // Order matters: more specific prefixes (e.g. "gal", "pie") must be checked before the
    // shorter, more general ones they'd otherwise collide with ("g", "p").
    const unit: IngredientUnit = u.startsWith("kg")
      ? "kg"
      : u.startsWith("mg")
        ? "mg"
        : u.startsWith("gal")
          ? "gallon"
          : u.startsWith("g")
            ? "g"
            : u.startsWith("lb")
              ? "lb"
              : u.startsWith("o")
                ? "oz"
                : u.startsWith("q")
                  ? "quart"
                  : u.startsWith("pie")
                    ? "piece"
                    : u.startsWith("p")
                      ? "pint"
                      : u.startsWith("ml") || u.startsWith("milli")
                        ? "ml"
                        : u.startsWith("l")
                          ? "l"
                          : u.startsWith("c")
                            ? "cup"
                            : u.startsWith("tb")
                              ? "tbsp"
                              : u.startsWith("te") || u === "tsp"
                                ? "tsp"
                                : u
                                  ? "piece"
                                  : "piece";
    const name = (m ? m[3] : line).trim();
    const food =
      FOODS.find((x) =>
        x.name
          .toLowerCase()
          .split(",")[0]
          .split(" ")
          .every((w) => name.toLowerCase().includes(w.replace(/[^a-z]/g, ""))),
      ) ?? null;
    // A bare count ("3 cherries") is pieces; a food with no piece weight can't be counted that way.
    const counted = qty !== null && (u ? unit === "piece" : true);
    const match = counted && food && !food.pieceG ? null : food;
    const ing = newIngredient(match, name);
    out.push({
      ...ing,
      name: match ? match.name : name,
      quantity: qty,
      unit: u ? unit : counted || match?.pieceG ? "piece" : "g",
    });
  }
  return out;
}

/** Recipes saved before amounts were read still carry them in the name ("⅓ cup keto flour"). */
export function fillAmounts(list: RecipeIngredient[]): RecipeIngredient[] {
  return list.map((i) => {
    if (i.quantity !== null) return i;
    const [read] = parseIngredients(i.name);
    if (!read || read.quantity === null) return i;
    return {
      ...i,
      name: read.name,
      quantity: read.quantity,
      unit: read.unit,
      refId: i.refId ?? read.refId,
    };
  });
}

/* ----------------------------------------------------------------- maths */

const round1 = (n: number) => Math.round(n * 10) / 10;
const ZERO: Macros = { calories: 0, protein: 0, carbs: 0, fat: 0 };

export function gramsOf(i: RecipeIngredient): number | null {
  if (i.quantity === null) return null;
  const food = foodById(i.refId);
  if (i.unit === "piece") return food?.pieceG ? i.quantity * food.pieceG : null;
  const name = i.name.toLowerCase();
  const cup = KITCHEN[i.unit] ? CUP_GRAMS.find(([re]) => re.test(name))?.[1] : undefined;
  return i.quantity * UNIT_G[i.unit] * (cup ? cup / UNIT_G.cup : 1);
}

/** Nutrition for one ingredient: what the person typed, else an estimate, else none. */
export function ingredientMacros(i: RecipeIngredient): {
  macros: Macros;
  source: "typed" | "estimate" | "none";
} {
  if (i.macros) return { macros: i.macros, source: "typed" };
  const food = foodById(i.refId);
  const g = gramsOf(i);
  if (!food || g === null) return { macros: ZERO, source: "none" };
  const k = g / 100;
  const p = food.per100g;
  return {
    macros: {
      calories: p.calories * k,
      protein: p.protein * k,
      carbs: p.carbs * k,
      fat: p.fat * k,
    },
    source: "estimate",
  };
}

/**
 * `next` with its stored nutrition scaled from `base`, the last version of the row that had an
 * amount. Typed and calculated values are "for the amount above", so they can't outlive it.
 * When the two amounts can't be compared (e.g. to "piece"), the stored values are dropped.
 */
export function rescaleIngredient(base: RecipeIngredient, next: RecipeIngredient): RecipeIngredient {
  if (!base.macros || !base.quantity || !next.quantity) return next;
  const from = gramsOf(base);
  const to = gramsOf(next);
  const k =
    base.unit === next.unit ? next.quantity / base.quantity : from && to ? to / from : null;
  if (k === null) return { ...next, macros: null, calc: undefined };
  const by = (v: number | undefined) => (v === undefined ? undefined : v * k);
  const m = base.macros;
  return {
    ...next,
    macros: { calories: m.calories * k, protein: m.protein * k, carbs: m.carbs * k, fat: m.fat * k },
    calc: base.calc && {
      ...base.calc,
      grams: by(base.calc.grams),
      fiber: by(base.calc.fiber),
      sugar: by(base.calc.sugar),
      saturatedFat: by(base.calc.saturatedFat),
      sodiumMg: by(base.calc.sodiumMg),
    },
  };
}

export interface RecipeNutrition {
  total: Macros;
  perServing: Macros;
  incomplete: number;
  totalGrams: number | null;
  gramsFromFinished: boolean;
}

export function recipeNutrition(
  r: Pick<CustomRecipe, "ingredients" | "servings" | "finishedGrams">,
): RecipeNutrition {
  const total = { ...ZERO };
  let incomplete = 0;
  let grams = 0;
  let known = true;
  for (const i of r.ingredients) {
    const { macros, source } = ingredientMacros(i);
    if (source === "none") incomplete += 1;
    total.calories += macros.calories;
    total.protein += macros.protein;
    total.carbs += macros.carbs;
    total.fat += macros.fat;
    const g = gramsOf(i);
    if (g === null) known = false;
    else grams += g;
  }
  const n = r.servings > 0 ? r.servings : 1;
  const rounded: Macros = {
    calories: Math.round(total.calories),
    protein: Math.round(total.protein),
    carbs: Math.round(total.carbs),
    fat: Math.round(total.fat),
  };
  return {
    total: rounded,
    perServing: {
      calories: Math.round(total.calories / n),
      protein: round1(total.protein / n),
      carbs: round1(total.carbs / n),
      fat: round1(total.fat / n),
    },
    incomplete,
    totalGrams: r.finishedGrams ?? (known && r.ingredients.length > 0 ? grams : null),
    gramsFromFinished: r.finishedGrams !== null,
  };
}

export const emptyRecipe = (): CustomRecipe => ({
  id: "",
  title: "",
  servings: 1,
  finishedGrams: null,
  photo: null,
  ingredients: [],
  steps: [],
  updatedAt: 0,
});

/** Recipes saved before the Method step existed have no steps. */
export const stepsOf = (r: Pick<CustomRecipe, "steps">): string[] =>
  Array.isArray(r.steps) ? r.steps.filter((s) => typeof s === "string" && s.trim()) : [];

/** Problems that block saving, by field. */
export function recipeProblems(r: CustomRecipe): ("title" | "servings" | "ingredients")[] {
  const out: ("title" | "servings" | "ingredients")[] = [];
  if (!r.title.trim()) out.push("title");
  if (!(r.servings >= 1 && r.servings <= 100)) out.push("servings");
  if (r.ingredients.length === 0) out.push("ingredients");
  return out;
}

/* ----------------------------------------------------------------- store */

const KEY = "forkthis.customRecipes";
const EMPTY: CustomRecipe[] = [];
const listeners = new Set<() => void>();
let cached: { raw: string | null; value: CustomRecipe[] } = { raw: null, value: EMPTY };

function read(): CustomRecipe[] {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw === cached.raw) return cached.value;
    const p = raw ? (JSON.parse(raw) as unknown) : null;
    const list = Array.isArray(p)
      ? (p as CustomRecipe[]).filter(
          (x) => x && typeof x.id === "string" && Array.isArray(x.ingredients),
        )
      : [];
    cached = { raw, value: list.length ? list : EMPTY };
    return cached.value;
  } catch {
    return EMPTY;
  }
}

function write(list: CustomRecipe[]) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    /* storage unavailable (or the photo was too big): recipes just won't persist */
  }
  listeners.forEach((l) => l());
}

const subscribe = (cb: () => void) => {
  listeners.add(cb);
  window.addEventListener("storage", cb);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", cb);
  };
};

/* ------------------------------------------------------------ server sync */

const isHosted = (src: string | null) => !!src && /^https?:\/\//.test(src);

function toServer(r: CustomRecipe): CustomRecipeInput {
  return {
    name: r.title.trim() || "Untitled recipe",
    servings: r.servings,
    finishedWeightGrams: r.finishedGrams,
    // Photos picked on this device are data URLs; only hosted ones (uploaded via the API) are sent.
    photoUrl: isHosted(r.photo) ? r.photo : null,
    steps: stepsOf(r).map((s) => s.trim()),
    ingredients: r.ingredients.map((i) => {
      const { macros, source } = ingredientMacros(i);
      const g = gramsOf(i);
      // Rows worked out by the nutrition calculator go to the server as their own per-ingredient values, with no foodId.
      if (i.calc && source === "typed") {
        const c = i.calc;
        const row = {
          name: c.matchName || i.name,
          grams: c.grams ?? (g !== null ? Math.round(g * 10) / 10 : undefined),
          quantity: i.quantity ?? undefined,
          unit: i.quantity !== null ? i.unit : undefined,
          calories: Math.round(macros.calories),
          protein: Math.round(macros.protein * 10) / 10,
          carbs: Math.round(macros.carbs * 10) / 10,
          fat: Math.round(macros.fat * 10) / 10,
          fiber: c.fiber,
          sugar: c.sugar,
          saturatedFat: c.saturatedFat,
          sodiumMg: c.sodiumMg,
        };
        return Object.fromEntries(
          Object.entries(row).filter(([, v]) => v !== undefined),
        ) as CustomRecipeIngredientInput;
      }
      return {
        name: i.name,
        ...(i.refId?.startsWith(API_FOOD) ? { foodId: i.refId.slice(API_FOOD.length) } : {}),
        ...(g !== null ? { grams: Math.round(g * 10) / 10 } : {}),
        ...(i.quantity !== null ? { quantity: i.quantity, unit: i.unit } : {}),
        ...(source !== "none"
          ? {
              calories: Math.round(macros.calories),
              protein: Math.round(macros.protein * 10) / 10,
              carbs: Math.round(macros.carbs * 10) / 10,
              fat: Math.round(macros.fat * 10) / 10,
            }
          : {}),
      };
    }),
  };
}

/** What the nutrition API needs to work out one ingredient row. */
export function toNutritionInput(i: RecipeIngredient) {
  const g = gramsOf(i);
  return {
    name: i.name,
    ...(i.quantity !== null ? { quantity: i.quantity, unit: i.unit } : {}),
    ...(g !== null && i.unit === "g" ? { grams: g } : {}),
  };
}

/** Copy a calculator result onto the draft's rows (same order). Rows the API couldn't count keep what they had. */
export function applyNutritionResults(
  ingredients: RecipeIngredient[],
  rows: IngredientResult[],
): RecipeIngredient[] {
  return ingredients.map((ing, idx) => {
    const row = rows[idx];
    if (!row || (row.status !== "matched" && row.status !== "ai_estimated") || !row.nutrition)
      return ing;
    const mapped = toCustomRecipeIngredient(row);
    const m = row.nutrition;
    const n = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);
    return {
      ...ing,
      macros: { calories: n(m.calories), protein: n(m.protein), carbs: n(m.carbs), fat: n(m.fat) },
      calc: {
        matchName: row.match?.description || undefined,
        grams: mapped.grams,
        fiber: mapped.fiber,
        sugar: mapped.sugar,
        saturatedFat: mapped.saturatedFat,
        sodiumMg: mapped.sodiumMg,
        aiEstimated: row.status === "ai_estimated" || undefined,
        warnings: row.warnings?.length ? row.warnings : undefined,
      },
    };
  });
}

const REVIEW_STATUSES: RecipeReviewStatus[] = ["IN_REVIEW", "PUBLISHED", "REJECTED"];

/** The review fields of a server recipe, as the local copy stores them (absent = never submitted). */
function reviewFields(
  s: ServerCustomRecipe,
): Pick<CustomRecipe, "reviewStatus" | "reviewNotes" | "submittedAt"> {
  const status = REVIEW_STATUSES.find((x) => x === s.reviewStatus);
  return {
    reviewStatus: status,
    reviewNotes:
      status && typeof s.reviewNotes === "string" && s.reviewNotes ? s.reviewNotes : undefined,
    submittedAt: status && typeof s.submittedAt === "string" ? s.submittedAt : undefined,
  };
}

const numOrNull = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);

function fromServer(s: ServerCustomRecipe, localId?: string): CustomRecipe {
  return {
    id: localId ?? `srv-${s.recipeId}`,
    remoteId: s.recipeId,
    title: s.name,
    servings: s.servings || 1,
    finishedGrams: numOrNull(s.finishedWeightGrams),
    photo: typeof s.photoUrl === "string" ? s.photoUrl : null,
    steps: Array.isArray(s.steps) ? s.steps.filter((x): x is string => typeof x === "string") : [],
    updatedAt: Date.parse(s.updatedAt) || Date.now(),
    ...reviewFields(s),
    ingredients: (s.ingredients ?? []).map((i) => {
      const grams = numOrNull(i.grams);
      const unit = UNITS.includes(i.unit as IngredientUnit) ? (i.unit as IngredientUnit) : "g";
      const cal = numOrNull(i.calories);
      return {
        id: uid(),
        name: String(i.name ?? "Ingredient"),
        refId:
          typeof i.foodId === "string" && apiFoodCache()[`${API_FOOD}${i.foodId}`]
            ? `${API_FOOD}${i.foodId}`
            : null,
        quantity: grams !== null && unit === "g" ? grams : (numOrNull(i.quantity) ?? grams),
        unit: grams !== null && numOrNull(i.quantity) === null ? "g" : unit,
        macros:
          cal !== null
            ? {
                calories: cal,
                protein: numOrNull(i.protein) ?? 0,
                carbs: numOrNull(i.carbs) ?? 0,
                fat: numOrNull(i.fat) ?? 0,
              }
            : null,
      };
    }),
  };
}

/** Replace synced recipes with the server's, and upload recipes that were only saved here. */
async function pull() {
  const server = fitnessApi.itemsOf(await customRecipesApi.listCustomRecipes({ limit: 100 }));
  const local = read();
  const byRemote = new Map(local.filter((x) => x.remoteId).map((x) => [x.remoteId!, x.id]));
  const next = server.map((s) => fromServer(s, byRemote.get(s.recipeId)));
  for (const r of local.filter((x) => !x.remoteId)) {
    const created = await customRecipesApi.createCustomRecipe(toServer(r));
    next.push({ ...r, remoteId: created.recipeId, ...reviewFields(created) });
  }
  write(next);
  void fileOlder(server.map((s) => ({ id: s.recipeId, title: s.name })));
}

const FILED_KEY = "forkthis.customFiled";

/**
 * File the recipes made before the collection existed. Each is done once on this device, so one
 * the person later takes out stays out.
 */
async function fileOlder(recipes: { id: string; title: string }[]) {
  try {
    const filed = new Set<string>(JSON.parse(window.localStorage.getItem(FILED_KEY) ?? "[]"));
    for (const r of recipes) {
      if (filed.has(r.id) || !(await saveAsSavedItem(r.id, r.title))) continue;
      filed.add(r.id);
      window.localStorage.setItem(FILED_KEY, JSON.stringify([...filed]));
    }
  } catch {
    // Storage is unavailable; leave the older recipes as they are.
  }
}

/** On sign-out: drop recipes that belong to the account (they're on the server). */
export function forgetSyncedCustomRecipes() {
  write(read().filter((x) => !x.remoteId));
}

/** Server writes still in flight, by local id, so a submit never races the save before it. */
const syncing = new Map<string, Promise<unknown>>();

/** Make the server copy match the local one (creating it first if needed); returns its id. */
async function syncToServer(id: string): Promise<string> {
  const r = read().find((x) => x.id === id);
  if (!r) throw new Error("That recipe isn't here any more.");
  if (r.remoteId) {
    const updated = await customRecipesApi.updateCustomRecipe(r.remoteId, toServer(r));
    write(read().map((x) => (x.id === id ? { ...x, ...reviewFields(updated) } : x)));
    return r.remoteId;
  }
  const created = await customRecipesApi.createCustomRecipe(toServer(r));
  write(
    read().map((x) =>
      x.id === id ? { ...x, remoteId: created.recipeId, ...reviewFields(created) } : x,
    ),
  );
  // A recipe you made yourself is yours by default: save it the moment it's real on the server,
  // so it shows up under You > Saved right away, same as any recipe you'd heart from the catalogue.
  background(() => saveAsSavedItem(created.recipeId, r.title));
  return created.recipeId;
}

/** Best-effort: save a custom recipe to the account and file it. Never throws; true when filed. */
async function saveAsSavedItem(recipeId: string, title: string): Promise<boolean> {
  try {
    const saved = await savedItemsApi
      .saveItem({ itemType: "recipe", itemId: recipeId, title })
      .catch(async (err) => {
        // It may be saved already.
        const { items } = await savedItemsApi.listSavedItems({ itemType: "recipe", limit: 100 });
        const found = items.find((i) => i.itemId === recipeId);
        if (!found) throw err;
        return found;
      });
    patchSavedItemsCache((list) => [saved, ...list.filter((i) => i.itemId !== recipeId)]);
    await fileAsCustom(saved.savedItemId);
    return true;
  } catch {
    // Not fatal: the recipe still exists and syncs normally. The person can still heart it by hand.
    return false;
  }
}

/** The saved collection every recipe of your own is filed under. */
export const CUSTOM_COLLECTION = "Custom Food Hack";
let customCollection: Promise<string> | null = null;

/** Find or make that collection (once, even for two saves at a time) and add the item to it. */
async function fileAsCustom(savedItemId: string): Promise<void> {
  customCollection ??= (async () => {
    const { items } = await collectionsApi.listCollections({ limit: 100 });
    const found = items.find((c) => c.name.toLowerCase() === CUSTOM_COLLECTION.toLowerCase());
    return (found ?? (await collectionsApi.createCollection({ name: CUSTOM_COLLECTION })))
      .collectionId;
  })();
  try {
    const item = await collectionsApi.addToCollection(await customCollection, savedItemId);
    patchSavedItemsCache((list) => list.map((i) => (i.savedItemId === savedItemId ? item : i)));
    refreshCollections();
  } finally {
    // Looked up again next time: the person may rename or delete it, or sign into another account.
    customCollection = null;
  }
}

export function saveCustomRecipe(r: CustomRecipe): CustomRecipe {
  const id = r.id || `my-${Date.now().toString(36)}`;
  const next: CustomRecipe = { ...r, id, title: r.title.trim(), updatedAt: Date.now() };
  const rest = read().filter((x) => x.id !== id);
  write([next, ...rest]);
  if (isSignedIn()) {
    background(() => {
      const run = (syncing.get(id) ?? Promise.resolve())
        .catch(() => undefined)
        .then(() => syncToServer(id));
      syncing.set(id, run);
      void run.then(
        () => syncing.get(id) === run && syncing.delete(id),
        () => syncing.get(id) === run && syncing.delete(id),
      );
      return run;
    });
  }
  return next;
}

/**
 * Offer a recipe to the catalogue. Saves it to the account first so the server has the latest
 * version, then submits it. Rejects with the API's message (409 already published, 400 no
 * ingredients); the caller reports it. A rejected recipe can be submitted again.
 */
export async function submitCustomRecipeForReview(id: string): Promise<CustomRecipe> {
  await (syncing.get(id) ?? Promise.resolve()).catch(() => undefined);
  const remoteId = await syncToServer(id);
  const submitted = await customRecipesApi.submitCustomRecipe(remoteId);
  const fields = reviewFields(submitted);
  const current = read().find((x) => x.id === id);
  if (!current) throw new Error("That recipe isn't here any more.");
  const next = { ...current, ...fields };
  write(read().map((x) => (x.id === id ? next : x)));
  return next;
}

export function deleteCustomRecipe(id: string) {
  const gone = read().find((x) => x.id === id);
  write(read().filter((x) => x.id !== id));
  if (gone?.remoteId) background(() => customRecipesApi.deleteCustomRecipe(gone.remoteId!));
}

export function useCustomRecipes() {
  const all = useSyncExternalStore(subscribe, read, () => EMPTY);
  useEffect(() => pullOnce("customRecipes", pull), []);
  return useMemo(() => [...all].sort((a, b) => b.updatedAt - a.updatedAt), [all]);
}

export function useCustomRecipe(id: string | undefined) {
  const all = useCustomRecipes();
  return useMemo(() => (id ? all.find((x) => x.id === id) : undefined), [all, id]);
}
