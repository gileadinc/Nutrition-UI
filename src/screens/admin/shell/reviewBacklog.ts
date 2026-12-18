"use client";

import { useCallback, useEffect, useState } from "react";
import { adminApi, type AdminContentKind } from "@/lib/api";
import { ROUTES } from "@/lib/constants/routes";
import { contentType, itemName } from "../contentTypes";

export const KIND_NAME: Record<AdminContentKind, string> = {
  recipes: "Recipe",
  "fast-hacks": "Fast hack",
  restaurants: "Restaurant",
  "menu-items": "Menu item",
};

/** What is waiting on a person, read from the real review queue. */
export interface Notification {
  /** Carries the last-updated stamp, so an item sent round again arrives unread. */
  id: string;
  tone: "attention";
  title: string;
  detail: string;
  /** ISO time, used to group and sort. */
  at: string;
  to: string;
  cta: string;
}

const KINDS: AdminContentKind[] = ["recipes", "fast-hacks", "restaurants", "menu-items"];

const iso = (value: unknown): string => {
  const d = typeof value === "string" || typeof value === "number" ? new Date(value) : null;
  return d && !Number.isNaN(d.getTime()) ? d.toISOString() : new Date(0).toISOString();
};

/**
 * The items in review (newest change first), re-read whenever `key` changes (the page) or `refresh`
 * is called. Null until the first answer, or when the API can't be reached: callers show no number
 * rather than a wrong one.
 */
export function useReviewBacklog(key: string, enabled: boolean) {
  const [list, setList] = useState<Notification[] | null>(null);
  const [tick, setTick] = useState(0);
  const refresh = useCallback(() => setTick((t) => t + 1), []);

  useEffect(() => {
    if (!enabled) return;
    let live = true;
    Promise.all(KINDS.map((k) => adminApi.list(k, { limit: 100 })))
      .then((pages) => {
        if (!live) return;
        const next = pages.flatMap((page, i) =>
          page.items
            .filter((item) => String(item.status ?? "").toUpperCase() === "IN_REVIEW")
            .map((item): Notification => {
              const kind = KINDS[i];
              const at = iso(item.updatedAt ?? item.submittedAt ?? item.createdAt);
              return {
                id: `review:${kind}:${item.id}:${at}`,
                tone: "attention",
                title: `${itemName(contentType(kind), item).trim() || "Untitled"} is waiting for review`,
                detail: `${KIND_NAME[kind]} · approve it or send it back`,
                at,
                to: ROUTES.adminReviewItem(kind, String(item.id)),
                cta: "Review",
              };
            }),
        );
        setList(next.sort((a, b) => b.at.localeCompare(a.at)));
      })
      .catch(() => live && setList(null));
    return () => {
      live = false;
    };
  }, [key, enabled, tick]);

  return { list, refresh };
}
