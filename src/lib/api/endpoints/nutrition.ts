import { authHeader } from "@/lib/auth/session";
import { apiClient } from "../client";
import { nutritionUrl } from "./aiBase";

/** Recipe nutrition calculator (USDA + Open Food Facts). All calls need a Bearer token. */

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

export type IngredientStatus = "matched" | "unmatched" | "to_taste" | "quantity_unresolved" | "skipped";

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
    headers: authHeader(),
    timeoutMs: 45000,
  });
}

export function searchIngredients(q: string, limit = 10, live = true) {
  const query = `q=${encodeURIComponent(q)}&limit=${limit}&live=${live}`;
  return apiClient.get<{ items: FoodSearchItem[] }>(nutritionUrl(`/api/nutrition/ingredients/search?${query}`), {
    headers: authHeader(),
    timeoutMs: 30000,
  });
}

/** Nutrition for an existing recipe, plus the calories / protein currently stated on it. */
export function recipeNutrition(recipeId: string) {
  return apiClient.get<NutritionResult & { statedCalories?: number | null; statedProtein?: number | null }>(
    nutritionUrl(`/api/recipes/${encodeURIComponent(recipeId)}/nutrition`),
    { headers: authHeader(), timeoutMs: 45000 },
  );
}

export function sources() {
  return apiClient.get<unknown>(nutritionUrl("/api/nutrition/sources"), { headers: authHeader() });
}
