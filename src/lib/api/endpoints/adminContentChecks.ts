/** Admin tools for allergen flags, recipe steps and Fast Hack order steps (backend notes NLA-176 to 179). */
import { apiClient } from "../client";
import { authHeader } from "@/lib/auth/session";
import type { AllergenKey, AllergenInfo, Paginated } from "../models";
import type { AdminItem } from "./admin";
import { toQuery } from "./query";

export type ReviewKind = "recipes" | "fast-hacks";

/** The coverage and dry-run reports aren't documented, so screens show whatever numbers they hold. */
export type Report = Record<string, unknown>;

export const coverage = () => apiClient.get<Report>("/api/admin/allergens/coverage", { headers: authHeader() });

export const backfill = (dryRun: boolean) =>
  apiClient.post<Report>("/api/admin/allergens/backfill", { dryRun }, { headers: authHeader(), timeoutMs: 300000 });

export const cleanupOrderSteps = (dryRun: boolean) =>
  apiClient.post<Report>("/api/admin/fast-hacks/order-steps/cleanup", { dryRun }, { headers: authHeader(), timeoutMs: 300000 });

/**
 * Edit or verify one item's flags. The note names the route but not the body: these field names are
 * assumed, and a rejected save shows the server's message.
 */
export const saveAllergens = (
  kind: ReviewKind,
  id: string,
  body: Pick<AllergenInfo, "status"> & { contains: AllergenKey[]; mayContain: AllergenKey[]; notes?: string },
) =>
  apiClient.patch<Report>(
    "/api/admin/allergens",
    { type: kind === "recipes" ? "recipe" : "fast_hack", id, ...body },
    { headers: authHeader() },
  );

export const needingAllergenReview = (kind: ReviewKind, page: number) =>
  apiClient.get<Paginated<AdminItem>>(`/api/admin/${kind}${toQuery({ allergenStatus: "needs_review", page, limit: 20 })}`, {
    headers: authHeader(),
  });

export type OrderScriptStatus = "approved" | "needs_review" | "unreviewed" | "missing";

export const hacksByStepStatus = (status: OrderScriptStatus, page: number) =>
  apiClient.get<Paginated<AdminItem>>(`/api/admin/fast-hacks${toQuery({ orderScriptStatus: status, page, limit: 20 })}`, {
    headers: authHeader(),
  });

export const saveOrderScript = (id: string, body: { orderScript: string[]; orderScriptStatus: "approved"; orderScriptNotes?: string }) =>
  apiClient.patch<AdminItem>(`/api/admin/fast-hacks/${encodeURIComponent(id)}`, body, { headers: authHeader() });

export type RecipeStepsStatus = "needs_review" | "missing" | "incomplete";

export const recipesByStepStatus = (status: RecipeStepsStatus, page: number) =>
  apiClient.get<Paginated<AdminItem>>(`/api/admin/recipes${toQuery({ stepsStatus: status, page, limit: 20 })}`, {
    headers: authHeader(),
  });

/** Writes steps with AI and saves them as `needs_review`; approved steps are never touched. */
export const generateRecipeSteps = (ids: string[]) =>
  apiClient.post<Report>("/api/admin/recipes/steps/generate", { ids, dryRun: false }, { headers: authHeader(), timeoutMs: 300000 });

/** Puts back the steps from before the AI wrote them, only where nobody has reviewed them. No `ids` means all of them. */
export const undoRecipeSteps = (body: { ids?: string[]; dryRun: boolean }) =>
  apiClient.post<Report>("/api/admin/recipes/steps/undo", body, { headers: authHeader(), timeoutMs: 300000 });
