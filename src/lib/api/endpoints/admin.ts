import { authHeader } from "@/lib/auth/session";
import { apiClient } from "../client";
import type { Paginated } from "../models";
import { toQuery, type ListParams } from "./query";

/** Catalog types the admin API manages; each value is its `/api/admin/{kind}` path segment. */
export type AdminContentKind = "recipes" | "restaurants" | "menu-items" | "fast-hacks";

/**
 * A catalog item as the admin API returns it. The API docs don't describe these responses, so
 * everything beyond `id` is optional and the screens read fields defensively.
 */
export interface AdminItem {
  id: string;
  status?: string | null;
  imageUrl?: string | null;
  [key: string]: unknown;
}

export type AdminPayload = Record<string, string | number | string[]>;

const path = (kind: AdminContentKind, id?: string) =>
  `/api/admin/${kind}${id ? `/${encodeURIComponent(id)}` : ""}`;

export function list(kind: AdminContentKind, params?: ListParams) {
  return apiClient.get<Paginated<AdminItem>>(`${path(kind)}${toQuery(params)}`, {
    headers: authHeader(),
  });
}

export function get(kind: AdminContentKind, id: string) {
  return apiClient.get<AdminItem>(path(kind, id), { headers: authHeader() });
}

export function create(kind: AdminContentKind, body: AdminPayload) {
  return apiClient.post<AdminItem>(path(kind), body, { headers: authHeader() });
}

export function update(kind: AdminContentKind, id: string, body: AdminPayload) {
  return apiClient.patch<AdminItem>(path(kind, id), body, { headers: authHeader() });
}

export function remove(kind: AdminContentKind, id: string) {
  return apiClient.delete<null>(path(kind, id), { headers: authHeader() });
}

/** Totals across the app (`GET /api/admin/analytics/overview`). */
export interface AdminAnalytics {
  users: number;
  onboardingSessions: number;
  nutritionLogs: number;
  savedItems: number;
  recipes: number;
  restaurants: number;
  menuItems: number;
  fastHacks: number;
}

export function analyticsOverview() {
  return apiClient.get<AdminAnalytics>("/api/admin/analytics/overview", { headers: authHeader() });
}

/** Deeper reporting. `catalog` and `engagement` aren't described in the API docs. */
export interface AdminDashboard {
  overview: AdminAnalytics;
  catalog?: Record<string, unknown>;
  engagement?: Record<string, unknown>;
}

export function dashboard() {
  return apiClient.get<AdminDashboard>("/api/admin/dashboard", { headers: authHeader() });
}

export function publish(
  kind: AdminContentKind,
  id: string,
  body: { status: string; reviewNotes?: string },
) {
  return apiClient.patch<AdminItem>(`${path(kind, id)}/publish`, body, { headers: authHeader() });
}
