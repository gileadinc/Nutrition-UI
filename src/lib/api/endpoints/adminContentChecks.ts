/** Admin tools for allergen flags, recipe steps and Fast Hack order steps (backend notes NLA-176 to 179). */
import { apiClient } from "../client";
import { authHeader } from "@/lib/auth/session";
import type { AllergenKey, AllergenInfo, Paginated } from "../models";
import type { AdminItem } from "./admin";
import { toQuery } from "./query";

export type ReviewKind = "recipes" | "fast-hacks";

/** Screens show whatever numbers a coverage or dry-run report holds. */
export type Report = Record<string, unknown>;

export const coverage = () => apiClient.get<Report>("/api/admin/allergens/coverage", { headers: authHeader() });

export const backfill = (dryRun: boolean) =>
  apiClient.post<Report>("/api/admin/allergens/backfill", { dryRun }, { headers: authHeader(), timeoutMs: 300000 });

export const cleanupOrderSteps = (dryRun: boolean) =>
  apiClient.post<Report>("/api/admin/fast-hacks/order-steps/cleanup", { dryRun }, { headers: authHeader(), timeoutMs: 300000 });

interface AllergenSaveResponse {
  results?: { result: "updated" | "skipped_verified" | "not_found" }[];
}

/**
 * Edit or verify one item's flags. The route takes a list, and answers 200 even when an item wasn't
 * changed, so the item's own result is checked. `overwriteVerified`: this is a person's deliberate edit.
 */
export async function saveAllergens(
  kind: ReviewKind,
  id: string,
  body: Pick<AllergenInfo, "status"> & { contains: AllergenKey[]; mayContain: AllergenKey[]; notes?: string },
): Promise<void> {
  const data = await apiClient.patch<AllergenSaveResponse>(
    "/api/admin/allergens",
    { items: [{ type: kind === "recipes" ? "recipe" : "fast_hack", id, source: "admin", ...body }], overwriteVerified: true },
    { headers: authHeader() },
  );
  const result = data?.results?.[0]?.result;
  if (result && result !== "updated") {
    throw new Error(result === "not_found" ? "This item no longer exists, so nothing was saved." : "Nothing was saved: the item is already verified.");
  }
}

export type AllergenStatus = AllergenInfo["status"];

export const needingAllergenReview = (kind: ReviewKind, page: number, allergenStatus: AllergenStatus = "needs_review") =>
  apiClient.get<Paginated<AdminItem>>(`/api/admin/${kind}${toQuery({ allergenStatus, page, limit: 20 })}`, {
    headers: authHeader(),
  });

export type OrderScriptStatus = "approved" | "needs_review" | "unreviewed" | "missing";

export const hacksByStepStatus = (status: OrderScriptStatus, page: number) =>
  apiClient.get<Paginated<AdminItem>>(`/api/admin/fast-hacks${toQuery({ orderScriptStatus: status, page, limit: 20 })}`, {
    headers: authHeader(),
  });

export const saveOrderScript = (id: string, body: { orderScript: string[]; orderScriptStatus: "approved" | "needs_review"; orderScriptNotes?: string }) =>
  apiClient.patch<AdminItem>(`/api/admin/fast-hacks/${encodeURIComponent(id)}`, body, { headers: authHeader() });

export type RecipeStepsStatus = "needs_review" | "unreviewed" | "missing" | "incomplete";

export const recipesByStepStatus = (status: RecipeStepsStatus, page: number) =>
  apiClient.get<Paginated<AdminItem>>(`/api/admin/recipes${toQuery({ stepsStatus: status, page, limit: 20 })}`, {
    headers: authHeader(),
  });

export interface GeneratedSteps {
  items?: { result: string; notes?: string }[];
}

/** Writes steps with AI and saves them as `needs_review`; approved steps are never touched. */
export const generateRecipeSteps = (ids: string[]) =>
  apiClient.post<GeneratedSteps>("/api/admin/recipes/steps/generate", { ids, dryRun: false }, { headers: authHeader(), timeoutMs: 300000 });

/** Puts back the steps from before the AI wrote them, only where nobody has reviewed them. No `ids` means all of them. */
export const undoRecipeSteps = (body: { ids?: string[]; dryRun: boolean }) =>
  apiClient.post<Report>("/api/admin/recipes/steps/undo", body, { headers: authHeader(), timeoutMs: 300000 });

export interface CustomAllergen {
  id: string;
  name: string;
}

/** Allergen names the team keeps track of, shared by every admin. */
export const customAllergens = () => apiClient.get<CustomAllergen[]>("/api/admin/custom-allergens", { headers: authHeader() });
export const addCustomAllergen = (name: string) =>
  apiClient.post<CustomAllergen>("/api/admin/custom-allergens", { name }, { headers: authHeader() });
export const removeCustomAllergen = (id: string) =>
  apiClient.delete<void>(`/api/admin/custom-allergens/${encodeURIComponent(id)}`, { headers: authHeader() });
