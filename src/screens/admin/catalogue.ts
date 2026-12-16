"use client";

import { adminApi, type AdminContentKind, type AdminItem } from "@/lib/api";
import { useApiResource } from "@/lib/hooks";
import { fetchAllPages } from "@/lib/store/catalog";
import { CONTENT_TYPES, contentType, itemName } from "./contentTypes";

/** One catalogue item with the type it belongs to. */
export interface CatalogueEntry {
  kind: AdminContentKind;
  item: AdminItem;
  name: string;
}

export type Catalogue = Record<AdminContentKind, AdminItem[]>;

export async function loadCatalogue(kinds = CONTENT_TYPES.map((t) => t.kind)): Promise<Catalogue> {
  const pages = await Promise.all(
    kinds.map((k) => fetchAllPages((page) => adminApi.list(k, { page, limit: 100 }))),
  );
  const out = { recipes: [], "fast-hacks": [], restaurants: [], "menu-items": [] } as Catalogue;
  kinds.forEach((k, i) => (out[k] = pages[i].items));
  return out;
}

/** Every item of every type (all pages). Screens filter it client-side. */
export function useCatalogue() {
  return useApiResource(() => loadCatalogue(), [], { cacheKey: "admin.catalogue.all" });
}

export function entries(cat: Catalogue, kinds?: AdminContentKind[]): CatalogueEntry[] {
  return (kinds ?? (Object.keys(cat) as AdminContentKind[])).flatMap((kind) =>
    cat[kind].map((item) => ({ kind, item, name: itemName(contentType(kind), item) })),
  );
}

export const statusOf = (item: AdminItem) => String(item.status ?? "").toUpperCase();

/** Best-effort timestamps: the API docs don't describe them, so several names are tried. */
export function updatedAt(item: AdminItem): Date | null {
  const raw = item.updatedAt ?? item.submittedAt ?? item.createdAt;
  const d = typeof raw === "string" || typeof raw === "number" ? new Date(raw) : null;
  return d && !Number.isNaN(d.getTime()) ? d : null;
}

export function authorOf(item: AdminItem): string {
  const v = item.author ?? item.createdBy ?? item.authorName ?? item.submittedBy;
  if (typeof v === "string") return v;
  if (v && typeof v === "object" && "name" in v) return String((v as { name: unknown }).name);
  return "—";
}

export const num = (v: unknown): number | null => {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() ? Number(v) : NaN;
  return Number.isFinite(n) ? n : null;
};

export const listOf = (v: unknown): string[] =>
  Array.isArray(v) ? v.map(String).filter(Boolean) : typeof v === "string" && v ? v.split("\n") : [];

export const formatDate = (d: Date | null) => (d ? d.toLocaleDateString() : "—");

export const daysSince = (d: Date | null) =>
  d ? Math.max(0, Math.floor((Date.now() - d.getTime()) / 86_400_000)) : null;
