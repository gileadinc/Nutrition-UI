"use client";

import { useEffect, useState } from "react";
import {
  CenteredShell,
  Icon,
  PageContainer,
  StatePanel,
} from "@/components";
import {
  CollectionFormDialog,
  ConfirmDialog,
  itemCountLabel,
} from "@/components/Collections";
import { DetailPageSkeleton } from "@/components/Feedback";
import { Link, useBack, useNavigate, useParams } from "@/lib/nav";
import {
  useAppSession,
  useCollection,
  useCollections,
  useRequireAccount,
  useSaved,
} from "@/lib/store";
import type { SavedItem } from "@/lib/api";
import { useAllFastHacks, useAllRecipes } from "@/lib/store/catalog";
import { recipeNutrition, useCustomRecipes } from "@/lib/store/customRecipes";
import { cleanTitle } from "@/lib/recipeText";

const BAR_BUTTON =
  "flex size-12 shrink-0 items-center justify-center rounded-full text-text-primary transition-colors hover:bg-navy-50";

export function CollectionDetailScreen() {
  // Saved entries carry no photo or nutrition, so both come from the catalogue.
  const recipesById = new Map(useAllRecipes().data?.items.map((r) => [r.id, r]));
  const hacksById = new Map(useAllFastHacks().data?.items.map((h) => [h.id, h]));
  const myRecipes = useCustomRecipes();
  const { id = "" } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const back = useBack("/you/saved");
  const session = useAppSession();
  const requireAccount = useRequireAccount();
  const detail = useCollection(id);
  const { remove, setMembership } = useCollections();
  const saved = useSaved();
  const [renaming, setRenaming] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  // Guests get the account gate (and a panel behind it).
  useEffect(() => {
    if (session.ready && !session.isSignedIn) requireAccount("Collections");
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run when the session settles
  }, [session.ready, session.isSignedIn]);

  if (!session.ready || (session.isSignedIn && detail.isLoading && !detail.data))
    return <DetailPageSkeleton />;

  if (!session.isSignedIn)
    return (
      <CenteredShell>
        <StatePanel
          icon="lock"
          title="Collections need an account"
          body="Create a free account to organise your saved recipes and hacks into folders."
          primary={{ label: "Create free account", to: "/signup" }}
          secondary={{ label: "Back to saved", to: "/you/saved" }}
        />
      </CenteredShell>
    );

  const c = detail.data;
  if (!c)
    return (
      <CenteredShell>
        <StatePanel
          icon="folder"
          title="That collection isn't here"
          body={
            detail.error && !/not found/i.test(detail.error)
              ? detail.error
              : "It may have been deleted. Your saved recipes are unaffected."
          }
          primary={{ label: "Back to saved", to: "/you/saved" }}
          secondary={{ label: "Browse recipes", to: "/recipes" }}
        />
      </CenteredShell>
    );

  // Hearts that were un-saved elsewhere drop out right away.
  const live = new Set(saved.items.map((i) => i.savedItemId));
  const isLive = (i: SavedItem) => saved.isLoading || live.has(i.savedItemId);
  const items = c.items.filter(isLive);

  const removeItem = (item: SavedItem) => {
    detail.mutate((prev) =>
      prev
        ? {
            ...prev,
            itemCount: Math.max(0, prev.itemCount - 1),
            items: prev.items.filter((i) => i.savedItemId !== item.savedItemId),
          }
        : c,
    );
    void setMembership(item, c.collectionId, false);
  };

  const doDelete = async () => {
    setBusy(true);
    const ok = await remove(c);
    setBusy(false);
    if (ok) navigate("/you/saved", { replace: true });
    else setConfirming(false);
  };

  return (
    <PageContainer className="max-w-3xl">
      <header className="-ml-3 -mr-1 flex items-center">
        <button type="button" aria-label="Go back" onClick={back} className={BAR_BUTTON}>
          <Icon name="arrowBack" size={20} color="currentColor" />
        </button>
        <p className="min-w-0 flex-1 text-center text-lg type-section-title text-brand-navy">
          Collection details
        </p>
        <button
          type="button"
          aria-label="Edit collection"
          aria-haspopup="dialog"
          onClick={() => setRenaming(true)}
          className={BAR_BUTTON}
        >
          <Icon name="pencilEdit" size={18} color="currentColor" />
        </button>
      </header>

      <h1 className="mt-3 break-words text-2xl type-display leading-8 tracking-[-0.84px] text-brand-navy">
        {c.name}
      </h1>
      <p className="mt-1 text-[0.9375rem] text-text-secondary">
        {itemCountLabel(items.length)} in this collection
        {c.description ? ` · ${c.description}` : ""}
      </p>

      {items.length === 0 ? (
        <div className="mt-10 flex flex-col items-center gap-3 text-center text-[0.9375rem] text-text-secondary">
          <Icon name="folder" size={40} color="var(--color-text-secondary)" />
          <p>Nothing here yet. Save a recipe or hack and add it to this collection.</p>
          <Link to="/you/saved" className="tap-44 relative type-button text-primary">
            Go to saved
          </Link>
        </div>
      ) : (
        <ul className="mt-4">
          {items.map((i) => {
            const recipe = i.itemType === "recipe";
            const own = recipe ? myRecipes.find((r) => r.remoteId === i.itemId) : undefined;
            const found = (recipe ? recipesById : hacksById).get(i.itemId);
            const numbers = own ? recipeNutrition(own).perServing : found;
            const photo = own ? own.photo : found?.imageUrl;
            const nutrition =
              numbers?.calories != null && numbers.protein != null
                ? `${Math.round(numbers.calories)} kcal · ${Math.round(numbers.protein)}g protein`
                : (i.subtitle ?? (recipe ? "Recipe" : "Fast hack"));
            return (
              <li
                key={i.savedItemId}
                className="panel relative mb-3 flex items-center gap-3 p-3 shadow-card"
              >
                {photo ? (
                  // eslint-disable-next-line @next/next/no-img-element -- catalogue photo
                  <img
                    src={photo}
                    alt=""
                    className="size-14 shrink-0 rounded-xl object-contain"
                  />
                ) : (
                  <span className="flex size-14 shrink-0 items-center justify-center rounded-xl bg-navy-50">
                    <Icon name="folder" size={22} color="var(--color-text-secondary)" />
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <Link
                    to={
                      own
                        ? `/recipes/mine/${own.id}`
                        : recipe
                          ? `/recipes/${i.itemId}`
                          : `/hack/${i.itemId}`
                    }
                    className="block text-sm type-item-title leading-[1.28] text-text-primary after:absolute after:inset-0 after:rounded-2xl"
                  >
                    {cleanTitle(i.title)}
                  </Link>
                  <p className="text-xs type-meta text-text-secondary">{nutrition}</p>
                </div>
                <button
                  type="button"
                  aria-label={`Remove ${i.title} from collection`}
                  onClick={() => removeItem(i)}
                  className="relative z-10 flex size-12 shrink-0 items-center justify-center rounded-full text-text-secondary transition-colors hover:text-error-red"
                >
                  <Icon name="trash" size={18} color="currentColor" />
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {renaming && (
        <CollectionFormDialog
          collection={c}
          onClose={() => setRenaming(false)}
          onDelete={() => {
            setRenaming(false);
            setConfirming(true);
          }}
        />
      )}
      {confirming && (
        <ConfirmDialog
          title={`Delete ${c.name}?`}
          body="The collection goes away. Everything in it stays in your saved list."
          confirmLabel="Yes, delete it"
          busy={busy}
          onConfirm={() => void doDelete()}
          onCancel={() => setConfirming(false)}
        />
      )}
    </PageContainer>
  );
}
