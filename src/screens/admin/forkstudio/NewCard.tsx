"use client";

import { adminApi, type AdminItem } from "@/lib/api";
import { useApiResource } from "@/lib/hooks";
import { useSearchParams } from "@/lib/nav";
import { fetchAllPages } from "@/lib/store/catalog";
import { CreatorFlow, type CardSeed } from "../creator/CreatorFlow";
import type { ContentType } from "../contentTypes";
import { Button } from "../primitives";
import { CARD, Loading } from "../ui";
import { STARTERS, copyValues, starterValues, type TemplateKind } from "./catalogTemplates";

/**
 * A new recipe or Fast Hack. Blank, or seeded from `?template=<kind>:<id>` (a copy of an existing
 * card: the source is only read) or `?starter=<id>` (a built-in quick template).
 */
export function NewCard({ type }: { type: ContentType }) {
  const [params] = useSearchParams();
  const kind = type.kind as TemplateKind;
  const [templateKind, templateId] = (params.get("template") ?? "").split(":");
  const starter = STARTERS.find((s) => s.id === params.get("starter") && s.kind === kind);
  // ?title=<term>: a link that starts a card for something people searched for.
  const typed = params.get("title")?.trim().slice(0, 160) ?? "";
  const copyOf = templateKind === kind && templateId ? templateId : null;

  const source = useApiResource(
    async () => {
      const item = await adminApi.get(kind, copyOf!);
      // A Fast Hack's order and nutrition live on its menu item; the copy gets its own.
      const menuItemId = typeof item.menuItemId === "string" ? item.menuItemId : "";
      const menuItem: AdminItem | null = menuItemId ? await adminApi.get("menu-items", menuItemId).catch(() => null) : null;
      return { item, menuItem };
    },
    [kind, copyOf],
    { enabled: !!copyOf },
  );
  const restaurants = useApiResource(
    () => fetchAllPages((page) => adminApi.list("restaurants", { page, limit: 100 })),
    [],
    { enabled: !!starter && kind === "fast-hacks" },
  );

  if (copyOf) {
    if (source.error) {
      return (
        <div className={CARD}>
          <p role="alert" className="text-sm text-error-ink">
            The card to copy could not be loaded: {source.error}
          </p>
          <Button variant="secondary" onClick={source.refetch} className="mt-3">
            Try again
          </Button>
        </div>
      );
    }
    if (!source.data) return <Loading />;
    const seed: CardSeed = { values: copyValues(kind, source.data.item), menuItem: source.data.menuItem };
    return <CreatorFlow key={`copy:${copyOf}`} type={type} item={null} seed={seed} />;
  }
  if (starter) {
    if (kind === "fast-hacks" && !restaurants.data && !restaurants.error) return <Loading />;
    const seed: CardSeed = { values: starterValues(starter, restaurants.data?.items ?? []) };
    return <CreatorFlow key={`starter:${starter.id}`} type={type} item={null} seed={seed} />;
  }
  // ?image=<url>: "Build Card" from a photo in the library.
  const image = params.get("image") ?? "";
  const imageUrl = /^https?:/.test(image) ? image : "";
  const blank: CardSeed | undefined =
    typed || imageUrl
      ? { values: { ...(typed && { title: typed }), ...(imageUrl && { imageUrl }) } }
      : undefined;
  return <CreatorFlow key={`new:${typed}:${imageUrl}`} type={type} item={null} seed={blank} />;
}
