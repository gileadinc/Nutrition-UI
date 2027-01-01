"use client";

/**
 * The untouched CookThis! (forkthis-web `PhoneBrowse`: `RecipeBrowse` and `WideRecipeBrowse`):
 * best picks, the highest-protein recipes, the person's own, then everything else. Each recipe
 * sits on one of the top shelves only. Any filter, meal or sort drops the shelves.
 */

import { useState } from "react";
import { DishCard } from "@/components/Cards/DishCard";
import { useCustomRecipes } from "@/lib/store/customRecipes";
import { fitsToday } from "@/lib/nutrition";
import {
  BrowseSectionHeader,
  ResultsGrid,
  type DiscoverItem,
  type PhoneView,
} from "./Discover";
import { MyRecipesSection } from "./MyRecipes";

const PICKS = 3;
const DESKTOP_PICKS = 4;
const HIGH_PROTEIN_G = 30;
/** Cards in a sideways row before "See all": the live catalogue has hundreds of recipes. */
const ROW_LIMIT = 12;
const TIME_ORDER = ["Breakfast", "Lunch", "Dinner", "Snacks", "Desserts"];

const fits = (item: DiscoverItem) => !!item.fit && fitsToday(item.fit);

/** What fits today first, then the rest in their order. */
function bestPicks(items: DiscoverItem[], count: number) {
  const picks = [...items.filter(fits), ...items.filter((i) => !fits(i))].slice(0, count);
  return { picks, rest: items.filter((i) => !picks.includes(i)) };
}

/** One row per time of day, then up to four tags with at least two recipes. */
export function resultSections(items: DiscoverItem[]): [string, DiscoverItem[]][] {
  const out: [string, DiscoverItem[]][] = [];
  for (const time of TIME_ORDER) {
    const hits = items.filter((i) => i.timeOfDay === time);
    if (hits.length > 0) out.push([time, hits]);
  }
  const byTag = new Map<string, DiscoverItem[]>();
  for (const item of items) {
    for (const tag of item.tags ?? []) byTag.set(tag, [...(byTag.get(tag) ?? []), item]);
  }
  const tagRows = [...byTag]
    .filter(([, hits]) => hits.length >= 2)
    .sort((a, b) => b[1].length - a[1].length);
  out.push(...tagRows.slice(0, 4));
  return out.length > 0 ? out : [["All", items]];
}

/** A sideways row of compact cards, two and about a third of the next in view. */
function CardRail({ items, personalised, label }: { items: DiscoverItem[]; personalised: boolean; label: string }) {
  return (
    <ul
      aria-label={label}
      className="rail-scroll -mx-5 flex snap-x items-stretch gap-3 overflow-x-auto px-5 pb-1"
      style={{ scrollPaddingInline: 20 }}
    >
      {items.map((item) => (
        <li
          key={item.id}
          className="min-w-0 shrink-0 snap-start"
          style={{ width: "clamp(120px, calc((100vw - 44px) / 2.35), 180px)" }}
        >
          <DishCard item={item} layout="compact" personalised={personalised} sizes="240px" />
        </li>
      ))}
    </ul>
  );
}

function ResultRow({ title, items, personalised }: { title: string; items: DiscoverItem[]; personalised: boolean }) {
  const [all, setAll] = useState(false);
  return (
    <section aria-label={title}>
      <div className="flex items-center justify-between gap-3 pb-2.5">
        <h3 className="min-w-0 truncate text-[1.125rem] type-section-title leading-6 text-brand-navy">{title}</h3>
        <span className="text-[0.8125rem] type-meta text-text-secondary">{items.length}</span>
      </div>
      {all ? (
        <ul aria-label={`${title} recipes`} className="grid grid-cols-2 items-stretch gap-3">
          {items.map((item) => (
            <li key={item.id} className="min-w-0">
              <DishCard item={item} layout="compact" personalised={personalised} sizes="240px" />
            </li>
          ))}
        </ul>
      ) : (
        <CardRail items={items.slice(0, ROW_LIMIT)} personalised={personalised} label={`${title} recipes`} />
      )}
      {items.length > ROW_LIMIT && (
        <button
          type="button"
          aria-expanded={all}
          onClick={() => setAll((v) => !v)}
          className="flex min-h-11 items-center text-[0.875rem] type-button-secondary text-primary"
        >
          {all ? "Show fewer" : `See all ${items.length}`}
        </button>
      )}
    </section>
  );
}

interface BrowseProps {
  items: DiscoverItem[];
  personalised: boolean;
  signedIn: boolean;
}

/** The phone's shelves. */
export function RecipeBrowse({
  items,
  personalised,
  signedIn,
  view,
  onHighProtein,
}: BrowseProps & { view: PhoneView; onHighProtein: () => void }) {
  const mine = useCustomRecipes();
  const { picks, rest: others } = bestPicks(items, PICKS);
  const protein = others
    .filter((i) => i.protein >= HIGH_PROTEIN_G)
    .sort((a, b) => b.protein - a.protein)
    .slice(0, PICKS);
  const rest = others.filter((i) => !protein.includes(i));
  return (
    <div data-testid="recipe-browse">
      <section aria-label="Best picks">
        <BrowseSectionHeader title="Best Picks Today" linkTo="/search?scope=recipes" />
        <div className="mt-1">
          <CardRail items={picks} personalised={personalised} label="Best picks" />
        </div>
      </section>
      {protein.length > 0 && (
        <section aria-label="High protein" className="pt-7">
          <BrowseSectionHeader title="High Protein" subtitle="Most protein first" onLink={onHighProtein} />
          <div className="mt-2.5">
            <CardRail items={protein} personalised={personalised} label="High protein recipes" />
          </div>
        </section>
      )}
      <div className="mt-7">
        <MyRecipesSection recipes={signedIn ? mine : []} flat />
      </div>
      {rest.length > 0 && (
        <section aria-label="More to cook" className="mt-3 pt-3">
          <BrowseSectionHeader title="More to Cook" subtitle="Everything else" />
          <div className="mt-3">
            {view === "list" ? (
              <ResultsGrid items={rest} view="list" label="More to cook" personalised={personalised} />
            ) : (
              <div className="flex flex-col gap-7">
                {resultSections(rest).map(([title, hits]) => (
                  <ResultRow key={title} title={title} items={hits} personalised={personalised} />
                ))}
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
}

/** The wide layout: the same order, as grids. */
export function WideRecipeBrowse({ items, personalised, signedIn }: BrowseProps) {
  const mine = useCustomRecipes();
  const { picks, rest } = bestPicks(items, DESKTOP_PICKS);
  return (
    <div className="flex flex-col gap-8">
      <section aria-label="Best picks">
        <BrowseSectionHeader title="Best Picks Today" linkTo="/search?scope=recipes" />
        <div className="mt-3">
          <ResultsGrid items={picks} label="Best picks" personalised={personalised} />
        </div>
      </section>
      <MyRecipesSection recipes={signedIn ? mine : []} flat />
      {rest.length > 0 && (
        <section aria-label="More recipes">
          <BrowseSectionHeader title="More Recipes" />
          <div className="mt-3">
            <ResultsGrid items={rest} label="Recipes" personalised={personalised} />
          </div>
        </section>
      )}
    </div>
  );
}
