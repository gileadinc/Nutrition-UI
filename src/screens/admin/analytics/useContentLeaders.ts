"use client";

import { useMemo } from "react";
import * as analytics from "@/lib/api/endpoints/adminAnalytics";
import { useApiResource } from "@/lib/hooks";
import { leaderOf, restaurantLeader, type Leaders } from "./highlightMetrics";

/** How many fast hacks are read to work out the top restaurant. */
const HACK_SCAN = 100;

/**
 * The most opened recipe, fast hack and restaurant for the period, from the live content report.
 * `hackRestaurants` maps a fast hack's id to its restaurant's name; pass `null` until the catalogue has loaded.
 */
export function useContentLeaders(days: number, hackRestaurants: Record<string, string> | null) {
  const recipes = useApiResource(() => analytics.contentAnalytics({ days, kind: "recipe", sort: "views", order: "desc", limit: 1 }), [days], {
    cacheKey: `admin.leaders.recipe.${days}`,
  });
  const hacks = useApiResource(() => analytics.contentAnalytics({ days, kind: "fast_hack", sort: "views", order: "desc", limit: HACK_SCAN }), [days], {
    cacheKey: `admin.leaders.hacks.${days}`,
  });
  const leaders: Leaders | null = useMemo(() => {
    if (!recipes.data || !hacks.data) return null;
    return {
      recipe: leaderOf(recipes.data.items),
      hack: leaderOf(hacks.data.items),
      restaurant: hackRestaurants ? restaurantLeader(hacks.data.items, (id) => hackRestaurants[id]) : null,
    };
  }, [recipes.data, hacks.data, hackRestaurants]);
  return { leaders, restaurantReady: hackRestaurants !== null, error: recipes.error ?? hacks.error, resources: [recipes, hacks] };
}
