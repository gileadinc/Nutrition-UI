import type * as analytics from "@/lib/api/endpoints/adminAnalytics";

/** The stage a person was at, and the one they stopped before. */
export interface VisitDrop {
  from: string;
  to: string;
  lost: number;
  eligible: number;
  pct: number;
}

/**
 * The largest stage-to-stage loss, measured against the people who reached the earlier stage. A stage
 * with fewer than five people before it is too small to compare, and a stage that lost nobody is no drop.
 */
export function largestDrop(steps: { label: string; count: number }[]): VisitDrop | null {
  const drops = steps.flatMap((step, i) => {
    const before = steps[i - 1];
    const lost = before ? before.count - step.count : 0;
    return before && before.count >= 5 && lost > 0 ? [{ from: before.label, to: step.label, lost, eligible: before.count, pct: (lost / before.count) * 100 }] : [];
  });
  return drops.sort((a, b) => b.pct - a.pct || b.lost - a.lost)[0] ?? null;
}

export interface Leader {
  id: string;
  title: string;
  views: number;
  kind: analytics.ContentKind;
}

export interface Leaders {
  recipe: Leader | null;
  hack: Leader | null;
  restaurant: { name: string; views: number } | null;
}

/** No zero-activity item is ever presented as a leader. */
export const leaderOf = (items: analytics.ContentItem[] | undefined): Leader | null => {
  const top = items?.filter((i) => i.views > 0).sort((a, b) => b.views - a.views)[0];
  return top ? { id: top.id, title: top.title, views: top.views, kind: top.kind } : null;
};

/**
 * Restaurant usage is dish opens of its fast hacks, since restaurant pages are not what people open.
 * Hacks that cannot be tied to a restaurant are left out rather than guessed.
 */
export function restaurantLeader(hacks: analytics.ContentItem[], restaurantOf: (hackId: string) => string | undefined) {
  const totals = new Map<string, number>();
  for (const h of hacks) {
    const name = h.views > 0 ? restaurantOf(h.id) : undefined;
    if (name) totals.set(name, (totals.get(name) ?? 0) + h.views);
  }
  return [...totals].map(([name, views]) => ({ name, views })).sort((a, b) => b.views - a.views || a.name.localeCompare(b.name))[0] ?? null;
}

/** The save rate of the type with the best one, ignoring types opened too few times to compare. */
export function strongestSaveRate(kinds: { label: string; views: number; saves: number }[] | null, minViews = 5) {
  return (
    kinds
      ?.filter((k) => k.views >= minViews)
      .map((k) => ({ ...k, pct: (k.saves / k.views) * 100 }))
      .sort((a, b) => b.pct - a.pct)[0] ?? null
  );
}
