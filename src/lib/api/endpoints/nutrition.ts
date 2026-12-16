import { idTokenHeader } from "@/lib/auth/session";
import type { CustomRecipeIngredientInput } from "./customRecipes";
import { apiClient } from "../client";
import { nutritionUrl } from "./aiBase";

/** Recipe nutrition calculator (USDA + Open Food Facts). All calls need the ID token as the Bearer token. */

export interface Macros {
  /** kcal */
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  sugar: number;
  /** mg */
  sodium: number;
  saturatedFat: number;
}

/** One ingredient row: free `text`, or a structured `name` with optional amounts / exact food. */
export interface NutritionIngredientInput {
  text?: string;
  name?: string;
  quantity?: number;
  unit?: string;
  grams?: number;
  source?: string;
  sourceId?: string;
}

export interface NutritionRecipeInput {
  servings: number;
  ingredients: NutritionIngredientInput[];
}

/** `ai_estimated` rows are model guesses: show "AI estimated — verify" next to them. */
export type IngredientStatus = "matched" | "ai_estimated" | "unmatched" | "to_taste" | "quantity_unresolved" | "skipped";

export interface IngredientResult {
  input: NutritionIngredientInput;
  status: IngredientStatus;
  grams?: number | null;
  gramsEstimated?: boolean;
  nutrition?: Partial<Macros> | null;
  warnings?: string[];
  match?: {
    source?: string;
    sourceId?: string;
    description?: string;
    brand?: string | null;
    confidence?: number;
  } | null;
}

export interface NutritionAttribution {
  source: string;
  name: string;
  license: string;
  /** When true the `text` must be shown next to the numbers (Open Food Facts licence). */
  required: boolean;
  text: string;
  url?: string;
}

export interface NutritionResult {
  perServing: Macros;
  totals: Macros;
  ingredients: IngredientResult[];
  coverage: { matched: number; total: number; ratio: number };
  complete: boolean;
  unmatched: string[];
  notCounted: string[];
  /** Names of ingredients whose numbers are AI estimates. */
  aiEstimated?: string[];
  attributions: NutritionAttribution[];
  warnings: string[];
}

export interface FoodSearchItem {
  source: string;
  sourceId: string;
  description: string;
  brand?: string | null;
  category?: string | null;
  confidence?: number;
  per100g: Partial<Macros>;
  portions?: { label: string; grams: number }[];
}

export function calculateRecipe(input: NutritionRecipeInput) {
  return apiClient.post<NutritionResult>(nutritionUrl("/api/nutrition/recipe"), input, {
    headers: idTokenHeader(),
    timeoutMs: 45000,
  });
}

/** Per-ingredient nutrition for the recipe editor (no servings needed). */
export function calculateIngredients(ingredients: NutritionIngredientInput[]) {
  return apiClient.post<NutritionResult>(nutritionUrl("/api/nutrition/ingredients"), { ingredients }, {
    headers: idTokenHeader(),
    timeoutMs: 45000,
  });
}

/** Per-ingredient values in the shape Nest stores (no `foodId`; null nutrients are left out). Nest works out totals and perServing itself. */
export function toCustomRecipeIngredient(row: IngredientResult): CustomRecipeIngredientInput {
  const n = row.nutrition ?? {};
  const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : undefined);
  const out: CustomRecipeIngredientInput = {
    name: row.match?.description || row.input.name || row.input.text || "Ingredient",
    grams: num(row.grams) ?? num(row.input.grams),
    quantity: num(row.input.quantity),
    unit: row.input.unit,
    calories: num(n.calories),
    protein: num(n.protein),
    carbs: num(n.carbs),
    fat: num(n.fat),
    fiber: num(n.fiber),
    sugar: num(n.sugar),
    saturatedFat: num(n.saturatedFat),
    sodiumMg: num(n.sodium),
  };
  return Object.fromEntries(Object.entries(out).filter(([, v]) => v !== undefined && v !== null)) as CustomRecipeIngredientInput;
}

export function searchIngredients(q: string, limit = 10, live?: boolean) {
  const query = `q=${encodeURIComponent(q)}&limit=${limit}${live === undefined ? "" : `&live=${live}`}`;
  return apiClient.get<{ items: FoodSearchItem[] }>(nutritionUrl(`/api/nutrition/ingredients/search?${query}`), {
    headers: idTokenHeader(),
    timeoutMs: 30000,
  });
}

/** Nutrition for an existing recipe, plus the calories / protein currently stated on it. */
export function recipeNutrition(recipeId: string) {
  return apiClient.get<NutritionResult & { statedCalories?: number | null; statedProtein?: number | null }>(
    nutritionUrl(`/api/recipes/${encodeURIComponent(recipeId)}/nutrition`),
    { headers: idTokenHeader(), timeoutMs: 45000 },
  );
}

export function sources() {
  return apiClient.get<unknown>(nutritionUrl("/api/nutrition/sources"), { headers: idTokenHeader() });
}
