"use client";

/**
 * Saved items (hearts). Signed in only: `/api/saved-items/me`. Guests are sent
 * through the account gate.
 */

import { useCallback, useMemo } from "react";
import { savedItemsApi, getErrorMessage, type SavedItem } from "@/lib/api";
import { patchSavedItemsCache, readSavedItems, refreshSavedItems, useSavedItems } from "@/lib/hooks";
import { refreshCollections } from "./collections";
import { useRequireAccount } from "./gate";
import { toast } from "./toast";

export interface SaveTarget {
  /** "recipe" | "fast_hack" | "order" */
  itemType: string;
  itemId: string;
  title: string;
  subtitle?: string;
}

/** Items with a save or removal on its way, so a double tap can't create a second row. */
const busy = new Set<string>();

export function useSaved() {
  const { items, isLoading, loadFailed, find } = useSavedItems();
  const requireAccount = useRequireAccount();

  const isSaved = useCallback(
    (itemType: string, itemId: string) => Boolean(find(itemType, itemId)),
    [find],
  );

  /** Toggle with optimistic update, gate for guests, toast with Undo. Returns the new saved state. */
  const toggle = useCallback(
    async (t: SaveTarget): Promise<boolean | undefined> => {
      if (!requireAccount(t.itemType === "recipe" ? "Saving recipes" : "Saving hacks"))
        return undefined;
      const key = `${t.itemType}:${t.itemId}`;
      if (busy.has(key)) return undefined;
      busy.add(key);
      // Before the list has loaded we can't tell whether it's already saved.
      if (isLoading) await refreshSavedItems();
      // Earlier duplicate rows for the same item all have to go, or it stays saved.
      const copies = readSavedItems().filter(
        (i) => i.itemType === t.itemType && i.itemId === t.itemId,
      );
      const existing = copies[0];
      try {
        if (existing) {
          patchSavedItemsCache((list) =>
            list.filter((i) => i.itemType !== t.itemType || i.itemId !== t.itemId),
          );
          await Promise.all(
            copies.map((c) =>
              savedItemsApi.removeSavedItem(c.savedItemId),
            ),
          );
          if (existing.collectionIds?.length) refreshCollections();
          toast.success(`${t.title} removed`, {
            body: "Taken out of your saved items.",
            action: {
              label: "Undo",
              run: () => void savedItemsApi.saveItem(t).then(refreshSavedItems),
            },
          });
          return false;
        }
        const optimistic: SavedItem = {
          savedItemId: `pending-${t.itemType}-${t.itemId}`,
          itemType: t.itemType,
          itemId: t.itemId,
          title: t.title,
          subtitle: t.subtitle ?? null,
          createdAt: null,
        };
        patchSavedItemsCache((list) => [optimistic, ...list]);
        const saved = await savedItemsApi.saveItem(t);
        patchSavedItemsCache((list) =>
          list.map((i) => (i.savedItemId === optimistic.savedItemId ? saved : i)),
        );
        toast.success(`${t.title} saved`, {
          body: "Find it under You > Saved.",
          action: {
            label: "Undo",
            run: () =>
              void savedItemsApi.removeSavedItem(saved.savedItemId).then(refreshSavedItems),
          },
        });
        return true;
      } catch (err) {
        await refreshSavedItems();
        toast.error("Couldn't update saved items", { body: getErrorMessage(err) });
        return undefined;
      } finally {
        busy.delete(key);
      }
    },
    [requireAccount, isLoading],
  );

  const unique = useMemo(
    () => [...new Map(items.map((i) => [`${i.itemType}:${i.itemId}`, i])).values()],
    [items],
  );

  return { items: unique, isLoading, loadFailed, isSaved, toggle, count: unique.length };
}
