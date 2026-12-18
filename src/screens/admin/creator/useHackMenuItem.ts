"use client";

import { useState } from "react";
import { adminApi, type AdminItem, type AdminPayload } from "@/lib/api";
import { useApiResource } from "@/lib/hooks";
import type { FormValues } from "../contentTypes";
import type { LinkedRecord } from "../EditorScreen";
import { decodeModification, orderSentence, storedSwaps, type Modification } from "./hackOrder";

/** What the Order, Benefits and Nutrition steps edit: the menu item behind a Fast Hack. */
export interface HackOrder {
  base: string;
  mods: Modification[];
  line: string;
  /** Further lines of `whatToOrder`, one per line. */
  extra: string;
  /** Kept as a "Tip: …" line at the end of `whatToOrder`. */
  tip: string;
  /** Reasons, one per line. */
  why: string;
  /** The order this replaces; kept as a "Usual order: …" line of `whyThisWorks`. */
  usualName: string;
  usualCalories: string;
  usualProtein: string;
  calories: string;
  protein: string;
  carbs: string;
  fat: string;
}

const EMPTY: HackOrder = {
  base: "", mods: [], line: "", extra: "", tip: "", why: "",
  usualName: "", usualCalories: "", usualProtein: "",
  calories: "", protein: "", carbs: "", fat: "",
};
const TIP = /^tip:\s*/i;
const USUAL = /^usual order:\s*(.*?)\s*(?:\((?:(\d+) kcal)?(?:, )?(?:(\d+) g protein)?\))?$/i;

function usualLine(o: HackOrder): string {
  const figures = [o.usualCalories && `${o.usualCalories} kcal`, o.usualProtein && `${o.usualProtein} g protein`].filter(Boolean).join(", ");
  const name = o.usualName.trim();
  return name || figures ? `Usual order: ${[name, figures && `(${figures})`].filter(Boolean).join(" ")}` : "";
}
const MACROS = ["calories", "protein", "carbs", "fat"] as const;

const strings = (v: unknown) => (Array.isArray(v) ? v.map(String).filter(Boolean) : []);

function fromItem(item: AdminItem): HackOrder {
  const lines = strings(item.whatToOrder);
  const tip = lines.find((l) => TIP.test(l)) ?? "";
  const [line = "", ...extra] = lines.filter((l) => l !== tip);
  const reasons = String(item.whyThisWorks ?? "").split("\n").map((l) => l.trim()).filter(Boolean);
  const usual = reasons.find((l) => USUAL.test(l)) ?? "";
  const [, usualName = "", usualCalories = "", usualProtein = ""] = USUAL.exec(usual) ?? [];
  const text = (k: string) => (item[k] == null ? "" : String(item[k]));
  return {
    base: text("name"),
    mods: strings(item.swaps).map(decodeModification),
    line,
    extra: extra.join("\n"),
    tip: tip.replace(TIP, ""),
    why: reasons.filter((l) => l !== usual).join("\n"),
    usualName,
    usualCalories,
    usualProtein,
    calories: text("calories"),
    protein: text("protein"),
    carbs: text("carbs"),
    fat: text("fat"),
  };
}

/**
 * `seedItem`: the menu item of a Fast Hack being copied. Its order and nutrition start in this hack's
 * edits (so they are saved as a new menu item, never onto the source's).
 */
export function useHackMenuItem(enabled: boolean, hack: AdminItem | null, restaurants: AdminItem[], seedItem: AdminItem | null = null) {
  const linkedId = typeof hack?.menuItemId === "string" ? hack.menuItemId : "";
  const [menuItemId, setMenuItemId] = useState(linkedId);
  const existing = useApiResource(() => adminApi.get("menu-items", linkedId), [linkedId], { enabled: enabled && !!linkedId });
  const [edits, setEdits] = useState<HackOrder | null>(() => (seedItem ? fromItem(seedItem) : null));
  const saved = existing.data ? fromItem(existing.data) : EMPTY;
  const order = edits ?? saved;
  const [savedSnapshot, setSavedSnapshot] = useState<string | null>(null);
  const dirty = edits !== null && JSON.stringify(edits) !== (savedSnapshot ?? JSON.stringify(saved));

  /** Changes rewrite the ordering line, unless it has been edited by hand. */
  const change = (patch: Partial<HackOrder>) =>
    setEdits((prev) => {
      const current = prev ?? saved;
      const next = { ...current, ...patch };
      const automatic = !current.line || current.line === orderSentence(current.base, current.mods);
      if (("base" in patch || "mods" in patch) && automatic) next.line = orderSentence(next.base, next.mods);
      return next;
    });

  function payloadFor(values: FormValues): AdminPayload {
    const restaurantId = values.restaurantId?.trim();
    if (!restaurantId) throw new Error("Choose a restaurant before saving the order or nutrition.");
    const restaurant = restaurants.find((r) => r.id === restaurantId);
    const payload: AdminPayload = {
      restaurantId,
      restaurantName: String(restaurant?.name ?? existing.data?.restaurantName ?? ""),
      name: order.base.trim() || values.title.trim(),
      description: values.description.trim(),
      whatToOrder: [order.line, ...order.extra.split("\n"), order.tip.trim() && `Tip: ${order.tip.trim()}`]
        .map((l) => l.trim())
        .filter(Boolean),
      swaps: storedSwaps(order.mods, strings(existing.data?.swaps)),
      whyThisWorks: [...order.why.split("\n"), usualLine(order)].map((l) => l.trim()).filter(Boolean).join("\n"),
      goalTags: values.goalTags.split("\n").map((t) => t.trim()).filter(Boolean),
    };
    for (const key of MACROS) if (order[key].trim() && Number.isFinite(Number(order[key]))) payload[key] = Number(order[key]);
    if (values.imageUrl) payload.imageUrl = values.imageUrl;
    return payload;
  }

  async function save(values: FormValues): Promise<string> {
    const payload = payloadFor(values);
    let id = menuItemId;
    if (id) await adminApi.update("menu-items", id, payload);
    else {
      id = (await adminApi.create("menu-items", { ...payload, status: "DRAFT" })).id;
      setMenuItemId(id);
    }
    setEdits(order);
    setSavedSnapshot(JSON.stringify(order));
    return id;
  }

  /** A separate menu item for a copy of the hack, so editing the copy leaves the original alone. */
  const duplicate = async (values: FormValues) =>
    (await adminApi.create("menu-items", { ...payloadFor(values), status: "DRAFT" })).id;

  const reasons = order.why.split("\n").some((l) => l.trim());
  const record: LinkedRecord | undefined = enabled
    ? {
        dirty,
        menuItemId,
        save,
        checks: [
          { id: "orderLine", label: "Ordering line", field: "orderLine", met: !!order.line.trim() },
          { id: "why", label: "At least one \u201cwhy it works\u201d point", field: "why", met: reasons },
        ],
      }
    : undefined;
  return {
    order,
    change,
    record,
    duplicate,
    loading: enabled && !!linkedId && !existing.data && !existing.error,
    error: existing.error,
    /** Name of the menu item already linked, if any. */
    linkedName: existing.data ? String(existing.data.name ?? "") : "",
  };
}
