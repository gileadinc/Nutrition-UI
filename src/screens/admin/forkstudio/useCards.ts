"use client";

import { useMemo } from "react";
import { adminApi, type AdminItem } from "@/lib/api";
import { useApiResource } from "@/lib/hooks";
import { fetchAllPages } from "@/lib/store/catalog";
import { statusOf } from "../catalogue";
import { publishedCatalogTemplates, type CatalogTemplate, type TemplateKind } from "./catalogTemplates";

/** One recipe or Fast Hack as the Content overview lists it. */
export interface StudioCard {
  kind: TemplateKind;
  item: AdminItem;
  name: string;
  /** Upper-case lifecycle status: DRAFT, IN_REVIEW, APPROVED, PUBLISHED, REJECTED, UNPUBLISHED (or ""). */
  status: string;
  /** The restaurant of a Fast Hack, or the category of a recipe. */
  place: string;
  restaurantId: string;
}

export const num = (v: unknown): number | null => {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() ? Number(v) : NaN;
  return Number.isFinite(n) ? n : null;
};

/**
 * Every recipe and Fast Hack (all pages), the restaurants they point at, and the published ones as
 * templates. Not cached across visits: a card saved a moment ago must show up straight away.
 */
export function useCards() {
  const res = useApiResource(async () => {
    const [recipes, hacks, restaurants] = await Promise.all([
      fetchAllPages((page) => adminApi.list("recipes", { page, limit: 100 })),
      fetchAllPages((page) => adminApi.list("fast-hacks", { page, limit: 100 })),
      // The restaurant list only adds names and logos; the overview still works without it.
      fetchAllPages((page) => adminApi.list("restaurants", { page, limit: 100 })).catch(() => ({ items: [] as AdminItem[] })),
    ]);
    return { recipes: recipes.items, hacks: hacks.items, restaurants: restaurants.items };
  }, []);

  const data = res.data;
  const restaurantNames = useMemo(
    () => new Map((data?.restaurants ?? []).map((r) => [r.id, String(r.name ?? "")] as const)),
    [data],
  );
  const cards = useMemo<StudioCard[]>(() => {
    if (!data) return [];
    const toCard = (kind: TemplateKind) => (item: AdminItem): StudioCard => {
      const restaurantId = String(item.restaurantId ?? "");
      return {
        kind,
        item,
        name: String(item.title ?? "") || "Untitled",
        status: statusOf(item),
        place:
          kind === "fast-hacks"
            ? String(item.restaurantName ?? "") || restaurantNames.get(restaurantId) || ""
            : String(item.category ?? ""),
        restaurantId,
      };
    };
    return [...data.recipes.map(toCard("recipes")), ...data.hacks.map(toCard("fast-hacks"))];
  }, [data, restaurantNames]);
  const templates = useMemo<CatalogTemplate[]>(
    () =>
      data
        ? [...publishedCatalogTemplates(data.recipes, "recipes"), ...publishedCatalogTemplates(data.hacks, "fast-hacks", restaurantNames)]
        : [],
    [data, restaurantNames],
  );
  return {
    cards,
    templates,
    restaurants: data?.restaurants ?? [],
    status: (res.error ? "unavailable" : data ? "ready" : "loading") as "loading" | "ready" | "unavailable",
    error: res.error,
    refetch: res.refetch,
  };
}
