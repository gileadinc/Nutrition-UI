import { apiClient } from "../client";
import type { NutritionEntry } from "../models";
import { authHeader } from "@/lib/auth";
import { toQuery, type ListParams } from "./query";
import type { ListResult } from "./fitness";

/** The signed-in person's own recipes (`/api/custom-recipes/me`). Nutrition is calculated server-side. */

export interface CustomRecipeIngredientInput {
  foodId?: string;
  name?: string;
  grams?: number;
  quantity?: number;
  unit?: string;
  calories?: number;
  protein?: number;
  carbs?: number;
  fat?: number;
  fiber?: number;
  sugar?: number;
  addedSugar?: number;
  saturatedFat?: number;
  sodiumMg?: number;
}

export interface CustomRecipeInput {
  name: string;
  description?: string | null;
  servings: number;
  finishedWeightGrams?: number | null;
  prepTimeMinutes?: number | null;
  photoUrl?: string | null;
  ingredients: CustomRecipeIngredientInput[];
  steps?: string[];
  tags?: string[];
  notes?: string | null;
}

export interface NutrientTotals {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber?: number;
  sugar?: number;
  addedSugar?: number;
  saturatedFat?: number;
  sodiumMg?: number;
}

/** Where a recipe is in the review queue; null when it was never submitted. */
export type RecipeReviewStatus = "IN_REVIEW" | "PUBLISHED" | "REJECTED";

export interface ServerCustomRecipe extends Omit<CustomRecipeInput, "ingredients"> {
  recipeId: string;
  ingredients: (CustomRecipeIngredientInput & Record<string, unknown>)[];
  totals?: NutrientTotals;
  perServing: NutrientTotals;
  per100g?: NutrientTotals | null;
  createdAt: string;
  updatedAt: string;
  reviewStatus?: RecipeReviewStatus | null;
  /** The reviewer's note, set when a recipe is rejected. */
  reviewNotes?: string | null;
  /** The catalogue copy created by a submission. */
  submittedRecipeId?: string | null;
  submittedAt?: string | null;
}

const base = "/api/custom-recipes/me";

export function listCustomRecipes(params?: ListParams): Promise<ListResult<ServerCustomRecipe>> {
  return apiClient.get<ListResult<ServerCustomRecipe>>(`${base}${toQuery(params)}`, {
    headers: authHeader(),
  });
}

export function getCustomRecipe(id: string): Promise<ServerCustomRecipe> {
  return apiClient.get<ServerCustomRecipe>(`${base}/${encodeURIComponent(id)}`, { headers: authHeader() });
}

export function createCustomRecipe(input: CustomRecipeInput): Promise<ServerCustomRecipe> {
  return apiClient.post<ServerCustomRecipe>(base, input, { headers: authHeader() });
}

/** Sending `ingredients` replaces the whole list. */
export function updateCustomRecipe(id: string, input: Partial<CustomRecipeInput>): Promise<ServerCustomRecipe> {
  return apiClient.patch<ServerCustomRecipe>(`${base}/${encodeURIComponent(id)}`, input, {
    headers: authHeader(),
  });
}

export function deleteCustomRecipe(id: string): Promise<null> {
  return apiClient.delete<null>(`${base}/${encodeURIComponent(id)}`, { headers: authHeader() });
}

/**
 * Offer a recipe to the catalogue (`POST .../{id}/submit`, no body). It waits in the review queue and
 * stays hidden from public lists until approved. A rejected recipe can be submitted again; a
 * published one answers 409 and one with no ingredients answers 400.
 */
export function submitCustomRecipe(id: string): Promise<ServerCustomRecipe> {
  return apiClient.post<ServerCustomRecipe>(`${base}/${encodeURIComponent(id)}/submit`, undefined, {
    headers: authHeader(),
  });
}

/** Log a portion as a meal (a tracking entry with sourceType=custom_recipe). */
export function logCustomRecipe(
  id: string,
  input: { mealType: string; servings?: number; grams?: number; loggedAt?: string; notes?: string },
): Promise<NutritionEntry> {
  return apiClient.post<NutritionEntry>(`${base}/${encodeURIComponent(id)}/log`, input, {
    headers: authHeader(),
  });
}

/** Presigned S3 form for a recipe photo (max 5 MB, valid 5 minutes). The response shape isn't documented. */
export type PhotoUploadForm = Record<string, unknown>;

export function getPhotoUploadUrl(
  contentType: "image/jpeg" | "image/png" | "image/webp" | "image/heic",
): Promise<PhotoUploadForm> {
  return apiClient.post<PhotoUploadForm>(`${base}/photo-upload-url`, { contentType }, { headers: authHeader() });
}
