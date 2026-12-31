"use client";

import { useId, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { CheckMark } from "@/components/Layout";
import { FoodCard } from "@/components/Cards";
import { FormSection, ProfileLayout } from "@/components/Track/ProfileParts";
import { Icon } from "@/components/Icon";
import { CollectionCard, CollectionFormDialog, CollectionPicker } from "@/components/Collections";
import { Link, useSearchParams } from "@/lib/nav";
import { refreshSavedItems } from "@/lib/hooks";
import {
  useAllFastHacks,
  useAllRecipes,
  useAppSession,
  useCollections,
  useRequireAccount,
  useSaved,
} from "@/lib/store";
import { recipeNutrition, useCustomRecipes, type CustomRecipe } from "@/lib/store/customRecipes";
import type { SavedItem } from "@/lib/api";
import { cleanDescription, cleanTitle } from "@/lib/recipeText";
import { SELECTED_CHIP } from "@/components/styles";

const REVIEW_LABEL: Partial<Record<NonNullable<CustomRecipe["reviewStatus"]>, string>> = {
  IN_REVIEW: "In review",
  PUBLISHED: "Published",
  REJECTED: "Not approved",
};

const f = (n: number) => Math.round(n).toLocaleString("en-US");

const TABS = [
  { value: "all", label: "All" },
  { value: "hacks", label: "Fast Hacks" },
  { value: "recipes", label: "Recipes" },
] as const;
type Tab = (typeof TABS)[number]["value"];
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const LINK = "type-button text-primary underline underline-offset-2";
const SAVED_LINK =
  "flex min-h-12 items-center rounded-full px-3 text-sm type-item-title tracking-[0.1px] text-primary hover:bg-navy-soft focus-visible:outline-2 focus-visible:outline-focus";

export function SavedScreen() {
  const session = useAppSession();
  const saved = useSaved();
  const collections = useCollections();
  const requireAccount = useRequireAccount();
  const allRecipes = useAllRecipes();
  const allHacks = useAllFastHacks();
  const myRecipes = useCustomRecipes();
  const [creating, setCreating] = useState(false);
  const [pickFor, setPickFor] = useState<SavedItem | null>(null);
  const [params, setParams] = useSearchParams();
  const tabParam = params.get("tab");
  const tab: Tab = tabParam === "hacks" || tabParam === "recipes" ? tabParam : "all";
  const uid = useId();
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);

  const recipeById = new Map((allRecipes.data?.items ?? []).map((r) => [r.id, r]));
  const hackById = new Map((allHacks.data?.items ?? []).map((h) => [h.id, h]));

  const hacks = saved.items.filter((i) => i.itemType === "fast_hack");
  const recipes = saved.items.filter((i) => i.itemType === "recipe");
  const empty = hacks.length === 0 && recipes.length === 0;

  const select = (v: Tab) => {
    const next = new URLSearchParams(params);
    if (v === "all") next.delete("tab");
    else next.set("tab", v);
    setParams(next, { replace: true });
  };
  const onKey = (e: React.KeyboardEvent, i: number) => {
    const last = TABS.length - 1;
    const to =
      e.key === "ArrowRight"
        ? i === last
          ? 0
          : i + 1
        : e.key === "ArrowLeft"
          ? i === 0
            ? last
            : i - 1
          : e.key === "Home"
            ? 0
            : e.key === "End"
              ? last
              : null;
    if (to !== null) {
      e.preventDefault();
      select(TABS[to].value);
      tabs.current[to]?.focus();
    }
  };

  const grid = (kind: "recipe" | "fast_hack", list: typeof saved.items) => (
    <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {list.map((i) => {
        const full = kind === "recipe" ? recipeById.get(i.itemId) : hackById.get(i.itemId);
        // A recipe of your own isn't in the catalogue: its photo and numbers are on this side.
        const own = kind === "recipe" ? myRecipes.find((r) => r.remoteId === i.itemId) : undefined;
        const mine = own ? recipeNutrition(own).perServing : undefined;
        const calories = mine?.calories ?? full?.calories;
        const protein = mine?.protein ?? full?.protein;
        const meta =
          calories != null && protein != null
            ? `${f(calories)} kcal · ${f(protein)}g protein`
            : (i.subtitle ?? (kind === "recipe" ? "Recipe" : "Fast hack"));
        return (
          // A column, so the full-height card leaves room for the button under it.
          <li key={i.savedItemId} className="flex min-w-0 flex-col">
            <div className="flex-1">
              <FoodCard
                layout="grid"
                image={own ? own.photo : full?.imageUrl}
                title={cleanTitle(i.title)}
                subtitle={cleanDescription(full?.description ?? "") || (i.subtitle ?? undefined)}
                brandName={kind === "fast_hack" ? (i.subtitle ?? undefined) : undefined}
                meta={meta}
                saved
                onSave={() =>
                  void saved.toggle({
                    itemType: i.itemType,
                    itemId: i.itemId,
                    title: i.title,
                    subtitle: i.subtitle ?? undefined,
                  })
                }
                to={
                  own
                    ? `/recipes/mine/${own.id}`
                    : kind === "recipe"
                      ? `/recipes/${i.itemId}`
                      : `/hack/${i.itemId}`
                }
              />
            </div>
            <button
              type="button"
              onClick={() => setPickFor(i)}
              disabled={i.savedItemId.startsWith("pending-")}
              className="tap-44 relative mt-1.5 flex min-h-11 items-center gap-1.5 self-start px-1 text-[13px] type-button text-primary disabled:opacity-50"
            >
              <Icon name="folderAdd" size={16} color="var(--color-primary)" />
              {(i.collectionIds?.length ?? 0) > 0
                ? `In ${i.collectionIds!.length} ${i.collectionIds!.length === 1 ? "collection" : "collections"}`
                : "Add to collection"}
            </button>
          </li>
        );
      })}
    </ul>
  );

  const hackSection = (
    <FormSection title="Fast Hacks" action={String(hacks.length)}>
      {hacks.length === 0 ? (
        <p className="type-meta text-[13px] text-text-secondary">
          No saved fast hacks yet. Tap the heart on a hack to keep it here.{" "}
          <Link to="/fast-hacks" className={LINK}>
            Browse Fast Hacks
          </Link>
        </p>
      ) : (
        grid("fast_hack", hacks)
      )}
    </FormSection>
  );
  const recipeSection = (
    <FormSection title="Recipes" action={String(recipes.length)}>
      {recipes.length === 0 ? (
        <p className="type-meta text-[13px] text-text-secondary">
          No saved recipes yet. Tap the heart on a recipe to keep it here.{" "}
          <Link to="/recipes" className={LINK}>
            Browse recipes
          </Link>
        </p>
      ) : (
        grid("recipe", recipes)
      )}
    </FormSection>
  );

  const myRecipesSection = myRecipes.length > 0 && (
    <FormSection title="My Recipes" action={String(myRecipes.length)}>
      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {myRecipes.map((r) => {
          const { perServing } = recipeNutrition(r);
          const badge = r.reviewStatus ? REVIEW_LABEL[r.reviewStatus] : undefined;
          return (
            <li key={r.id} className="min-w-0">
              <FoodCard
                layout="grid"
                image={r.photo}
                title={r.title || "Untitled recipe"}
                meta={`${f(perServing.calories)} kcal · ${f(perServing.protein)}g protein`}
                leadingBadge={badge}
                to={`/recipes/mine/${r.id}`}
              />
            </li>
          );
        })}
      </ul>
    </FormSection>
  );

  const subtitle = empty
    ? "Hacks and recipes you keep for later."
    : `${plural(hacks.length, "fast hack", "fast hacks")} · ${plural(recipes.length, "recipe", "recipes")}`;

  const newCollection = () => {
    if (requireAccount("Collections")) setCreating(true);
  };
  // As in the design: collections sit under the saved items, not above an empty page.
  const showCollections = session.isSignedIn && (collections.collections.length > 0 || !empty);

  const collectionsSection = showCollections && (
    <FormSection
      title="Collections"
      action={
        collections.collections.length > 0 ? String(collections.collections.length) : undefined
      }
      className="mt-7"
    >
      {collections.isLoading && collections.collections.length === 0 ? (
        <p className="type-meta text-[13px] text-text-secondary">Loading…</p>
      ) : (
        <>
          {collections.collections.length === 0 ? (
            <p className="mb-3 type-meta text-[13px] text-text-secondary">
              Group your saved recipes and hacks into folders, like Weeknight dinners.
            </p>
          ) : (
            <ul className="mb-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {collections.collections.map((c) => (
                <li key={c.collectionId} className="min-w-0">
                  <CollectionCard collection={c} />
                </li>
              ))}
            </ul>
          )}
          <button
            type="button"
            onClick={newCollection}
            className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-border-default bg-white text-sm type-button text-primary transition-colors hover:border-text-neutral-400"
          >
            <Icon name="plusSign" size={16} color="var(--color-primary)" />
            New Collection
          </button>
        </>
      )}
    </FormSection>
  );

  return (
    <ProfileLayout icon="bookmark" title="Saved" subtitle={subtitle}>
      {session.isSignedIn && saved.isLoading && empty ? (
        <p className="panel p-4 text-[13px] type-meta text-text-secondary">Loading…</p>
      ) : session.isSignedIn && saved.loadFailed && empty ? (
        <div className="panel p-4 text-center">
          <p className="text-[13px] type-meta text-text-secondary">
            Couldn&apos;t load your saved items.
          </p>
          <button
            type="button"
            onClick={() => void refreshSavedItems()}
            className={cn(SAVED_LINK, "mx-auto mt-2 w-fit")}
          >
            Try again
          </button>
        </div>
      ) : !session.isSignedIn ? (
        <div className="panel p-4 text-center">
          <p className="text-[13px] type-meta text-text-secondary">
            Sign in to see the hacks and recipes you&apos;ve saved.
          </p>
          <Link
            to={`/signin?next=${encodeURIComponent("/you/saved")}`}
            className={cn(SAVED_LINK, "mx-auto mt-2 flex w-fit")}
          >
            Sign in
          </Link>
        </div>
      ) : empty ? (
        <>
          <div className="rounded-2xl border border-border-default bg-[#f9f9f9] p-4 text-center shadow-card">
            <Icon name="heart" size={28} color="var(--color-primary)" className="mx-auto" />
            <h2 className="mt-2.5 text-lg leading-6 type-section-title text-brand-navy">
              Nothing Saved Yet
            </h2>
            <p className="mt-1 text-[0.9375rem] leading-5 type-body text-text-secondary">
              Tap the heart on any hack or recipe to keep it here for your next order or shop.
            </p>
            <Link to="/fast-hacks" className={cn(SAVED_LINK, "mx-auto mt-3 flex w-fit")}>
              Browse fast hacks
            </Link>
          </div>
          <Link to="/recipes" className={cn(SAVED_LINK, "mx-auto flex w-fit")}>
            Or browse recipes
          </Link>
          <Link to="/recipes/new" className={cn(SAVED_LINK, "mx-auto flex w-fit")}>
            Make your own
          </Link>
        </>
      ) : (
        <>
          <div
            role="tablist"
            aria-label="Saved items"
            className="mb-5 grid grid-cols-[repeat(3,minmax(0,1fr))] gap-1 rounded-2xl bg-brand-warm-gray p-1"
          >
            {TABS.map((t, i) => {
              const on = t.value === tab;
              return (
                <button
                  key={t.value}
                  ref={(el) => {
                    tabs.current[i] = el;
                  }}
                  type="button"
                  role="tab"
                  id={`${uid}-tab-${t.value}`}
                  aria-selected={on}
                  aria-controls={`${uid}-panel`}
                  tabIndex={on ? 0 : -1}
                  onClick={() => select(t.value)}
                  onKeyDown={(e) => onKey(e, i)}
                  className={cn(
                    "flex min-h-11 items-center justify-center gap-1 rounded-xl border px-2 text-[13px] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-focus",
                    on
                      ? cn(SELECTED_CHIP, "type-button")
                      : "type-button-secondary border-transparent text-text-primary hover:bg-white",
                  )}
                >
                  {on && <CheckMark size={12} />}
                  {t.label}
                </button>
              );
            })}
          </div>
          <div
            role="tabpanel"
            id={`${uid}-panel`}
            aria-labelledby={`${uid}-tab-${tab}`}
            className="flex flex-col gap-7"
          >
            {tab === "all" ? (
              <>
                {hacks.length > 0 && hackSection}
                {myRecipesSection}
                {recipes.length > 0 && recipeSection}
              </>
            ) : tab === "hacks" ? (
              hackSection
            ) : (
              <>
                {myRecipesSection}
                {recipeSection}
              </>
            )}
          </div>
          {collectionsSection}
        </>
      )}
      {creating && <CollectionFormDialog onClose={() => setCreating(false)} />}
      {pickFor && <CollectionPicker item={pickFor} onClose={() => setPickFor(null)} />}
    </ProfileLayout>
  );
}
