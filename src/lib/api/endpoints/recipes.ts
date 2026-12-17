import { authHeader } from "@/lib/auth";
import { apiClient } from "../client";
import { getPersonalized } from "./personalized";
import type { Paginated, Recipe } from "../models";
import { toQuery, type ListParams } from "./query";

export interface RecipeListParams extends ListParams {
  goal?: string;
  category?: string;
}

export function listRecipes(params?: RecipeListParams): Promise<Paginated<Recipe>> {
  return getPersonalized<Paginated<Recipe>>(`/api/recipes${toQuery(params)}`);
}

export function getRecipe(recipeId: string): Promise<Recipe> {
  // The bearer token is what lets the backend record this as a "recently viewed" item.
  return apiClient.get<Recipe>(`/api/recipes/${encodeURIComponent(recipeId)}`, {
    headers: authHeader(),
  });
}

export function getSimilarRecipes(recipeId: string, limit = 4): Promise<Recipe[]> {
  return getPersonalized<Recipe[] | Paginated<Recipe>>(
    `/api/recipes/${encodeURIComponent(recipeId)}/similar${toQuery({ limit })}`,
  )
    .then((res) => (Array.isArray(res) ? res : res.items));
}
