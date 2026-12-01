import { apiClient } from "../client";
import { toQuery, type ListParams } from "./query";
import type { ListResult } from "./fitness";

/** Public food & ingredient database (`/api/foods`). */

export type FoodCategory =
  | "protein"
  | "dairy"
  | "grains"
  | "legumes"
  | "fruit"
  | "vegetables"
  | "nuts_seeds"
  | "fats_oils"
  | "beverages"
  | "sweets_snacks"
  | "condiments"
  | "prepared";

export interface FoodNutrients {
  calories?: number;
  protein?: number;
  carbs?: number;
  fat?: number;
  fiber?: number;
  sugar?: number;
  sodiumMg?: number;
  [key: string]: number | undefined;
}

export interface FoodPortion {
  label?: string;
  name?: string;
  unit?: string;
  grams: number;
}

export interface Food {
  id: string;
  name: string;
  category: FoodCategory;
  aliases?: string[];
  per100g: FoodNutrients;
  portions?: FoodPortion[];
  /** Present when requested with `grams`. */
  nutrients?: FoodNutrients;
}

export function searchFoods(
  params: ListParams & { q?: string; category?: FoodCategory },
): Promise<ListResult<Food>> {
  return apiClient.get<ListResult<Food>>(`/api/foods/search${toQuery(params)}`);
}

export function listFoodCategories(): Promise<unknown> {
  return apiClient.get<unknown>("/api/foods/categories");
}

export function getFood(foodId: string, grams?: number): Promise<Food> {
  return apiClient.get<Food>(`/api/foods/${encodeURIComponent(foodId)}${toQuery({ grams })}`);
}
