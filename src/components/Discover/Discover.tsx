"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { LayoutGroup, motion } from "motion/react";
import { cn } from "@/lib/utils";
import { Link } from "@/lib/nav";
import { useReducedMotion } from "@/lib/hooks";
import { fitsToday } from "@/lib/nutrition/budget";
import { Icon, type IconName } from "@/components/Icon";
import { DishCard, type DishItem } from "@/components/Cards/DishCard";
import { BrandMark, hasBrandMark } from "@/components/Cards/BrandMark";
import {
  ProductCard,
  ProductCardContent,
  ProductCardImage,
  ProductCardTitle,
} from "@/components/Cards/ProductCard";
import { BudgetPills } from "@/components/Filters/BudgetPills";
import { CountBadge } from "@/components/Filters/Filters";
import { DESKTOP_CARD_GRID, SectionLink, cardColumnCount } from "@/components/Layout/Layout";
import { MemberAvatar } from "@/components/Avatar/MemberAvatar";
import { META_TEXT, PAGE_TITLE, SECTION_TITLE } from "@/components/styles";

/** What a discovery list shows per dish (forkthis-web `DiscoverItem`). */
export interface DiscoverItem extends DishItem {
  /** "Restaurant · 1.2 mi", for list rows. */
  subtitle?: string;
  /** The order itself, for a filtered hack card. */
  order?: string;
  /** Calories saved against the usual order. */
  saving?: number;
  distanceMi?: number | null;
  /** "Breakfast" … "Desserts", for the Cards view's rows. */
  timeOfDay?: string;
  orderSummary?: string;
  tags?: string[];
}

const fits = (item: DiscoverItem) => !!item.fit && fitsToday(item.fit);

/* -------------------------------------------------------------- Wordmark */

const WORDMARKS: Record<string, string> = {
  "HackThis!": "/assets/wordmarks/hackthis.webp",
  "CookThis!": "/assets/wordmarks/cookthis.webp",
  "LogThis!": "/assets/wordmarks/logthis.webp",
};

/** The drawn "HackThis!" / "CookThis!" / "LogThis!" lockup that heads each section's page. */
export function SectionWordmark({ title }: { title: string }) {
  return WORDMARKS[title] ? (
    // eslint-disable-next-line @next/next/no-img-element -- small static wordmark
    <img src={WORDMARKS[title]} alt={title} className="h-10 w-auto md:h-12" />
  ) : (
    <>{title}</>
  );
}

/* ------------------------------------------------------- CatalogueHeader */

export function searchPlaceholder(count: number, noun: string): string {
  if (count === 0) return `Search ${noun}s`;
  return `Search ${count} ${noun}${count === 1 ? "" : "s"}`;
}

/**
 * The catalogue header (forkthis-web `CatalogueHeader`): the wordmark and its count on the left,
 * then Search (phone), Filters and the profile avatar.
 */
export function CatalogueHeader({
  title,
  subtitle,
  count,
  noun,
  searchTo,
  actions,
  countSuffix,
  activeCount = 0,
  onOpenFilters,
  filtersOpen = false,
  avatarSeed,
}: {
  title: string;
  /** Shown from md only. */
  subtitle: string;
  count: number;
  /** Singular; pluralised here. */
  noun: string;
  searchTo: string;
  /** A primary action for the page ("New recipe"), before the circles. */
  actions?: ReactNode;
  countSuffix?: (count: number) => string;
  activeCount?: number;
  onOpenFilters?: () => void;
  filtersOpen?: boolean;
  avatarSeed: string;
}) {
  const circle =
    "tap-44 relative flex size-11 shrink-0 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-focus";
  const ring = "border border-border-divider bg-white text-brand-navy";
  return (
    <header className="flex items-start gap-3">
      <div className="min-w-0 flex-1">
        <h1 className={cn(PAGE_TITLE, "break-words")}>
          <SectionWordmark title={title} />
        </h1>
        <p className={cn(META_TEXT, "mt-1 leading-4")}>
          <span role="status" aria-live="polite">
            {count} {countSuffix ? countSuffix(count) : `${noun}${count === 1 ? "" : "s"}`}
          </span>
          <span className="hidden md:inline"> · {subtitle}</span>
        </p>
      </div>
      <div className="-mr-1.5 flex shrink-0 items-center">
        {actions}
        <Link
          to={searchTo}
          aria-label={searchPlaceholder(count, noun)}
          className={cn(circle, "md:hidden")}
        >
          <span aria-hidden className={cn("flex size-8 items-center justify-center rounded-full", ring)}>
            <Icon name="search" size={16} />
          </span>
        </Link>
        {onOpenFilters && (
          <button
            type="button"
            onClick={onOpenFilters}
            aria-haspopup="dialog"
            aria-expanded={filtersOpen}
            aria-label={activeCount > 0 ? `Filters, ${activeCount} active` : "Filters"}
            className={circle}
          >
            <span
              aria-hidden
              className={cn(
                "flex size-8 items-center justify-center rounded-full",
                activeCount > 0 ? "border border-primary bg-navy-soft text-brand-navy" : ring,
              )}
            >
              <Icon name="filterSliders" size={16} />
            </span>
            {activeCount > 0 && (
              <span aria-hidden className="absolute right-0.5 top-0.5">
                <CountBadge count={activeCount} />
              </span>
            )}
          </button>
        )}
        <Link to="/you" aria-label="My profile" className={circle}>
          <MemberAvatar seed={avatarSeed} sizeClass="size-8" />
        </Link>
      </div>
    </header>
  );
}

/** The top of HackThis! and CookThis!: the title row, then what is left of today. */
export function CatalogueTopBlock({
  children,
  trailing,
}: {
  children: ReactNode;
  trailing?: ReactNode;
}) {
  return (
    <section data-testid="catalogue-top-block" aria-label="Browse and filter">
      {children}
      <BudgetPills trailing={trailing} />
    </section>
  );
}

/* ------------------------------------------------------- CardsListSwitch */

export type PhoneView = "cards" | "list";

/** The List / Cards choice, one per catalogue and remembered on this device. */
export function usePhoneView(
  key: "hack_layout" | "cook_layout",
): [PhoneView, (view: PhoneView) => void] {
  const [view, setView] = useState<PhoneView>("cards");
  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- read the stored choice after hydration
      if (window.localStorage.getItem(key) === "list") setView("list");
    } catch {
      /* private mode */
    }
  }, [key]);
  const choose = (next: PhoneView) => {
    setView(next);
    try {
      window.localStorage.setItem(key, next);
    } catch {
      /* private mode: keep the in-memory choice */
    }
  };
  return [view, choose];
}

/** List / Cards beside the budget line: a 36px pill with a soft navy selector. */
export function CardsListSwitch({
  value,
  onChange,
}: {
  value: PhoneView;
  onChange: (v: PhoneView) => void;
}) {
  return (
    <div
      role="group"
      aria-label="Results layout"
      className="relative flex h-9 w-[158px] shrink-0 rounded-full border border-border-divider/70 bg-white p-0.5"
    >
      <span
        aria-hidden
        className={cn(
          "absolute top-0.5 h-8 w-[76px] rounded-full bg-navy-soft transition-[left] duration-200 motion-reduce:transition-none",
          value === "cards" ? "left-[80px]" : "left-0.5",
        )}
      />
      {(["list", "cards"] as const).map((v) => (
        <button
          key={v}
          type="button"
          aria-pressed={value === v}
          aria-label={`${v === "list" ? "List" : "Cards"} view`}
          onClick={() => onChange(v)}
          className={cn(
            "tap-44 relative z-10 flex h-8 w-[76px] items-center justify-center gap-1.5 rounded-full text-[0.8125rem]",
            value === v ? "font-semibold text-primary" : "font-medium text-text-secondary",
          )}
        >
          <Icon name={v === "list" ? "list" : "stackedCards"} size={16} color="currentColor" />
          {v === "list" ? "List" : "Cards"}
        </button>
      ))}
    </div>
  );
}

/* ------------------------------------------------------- MealCategoryRail */

export type MealCategory = "breakfast" | "lunch" | "dinner" | "snack" | "dessert";

export const MEAL_LABEL: Record<MealCategory, string> = {
  breakfast: "Breakfast",
  lunch: "Lunch",
  dinner: "Dinner",
  snack: "Snacks",
  dessert: "Desserts",
};

const RAIL: { value: MealCategory | null; label: string; icon: IconName }[] = [
  { value: null, label: "All", icon: "mealGrid" },
  { value: "breakfast", label: MEAL_LABEL.breakfast, icon: "mealBreakfast" },
  { value: "lunch", label: MEAL_LABEL.lunch, icon: "mealLunch" },
  { value: "dinner", label: MEAL_LABEL.dinner, icon: "mealDinner" },
  { value: "snack", label: MEAL_LABEL.snack, icon: "mealSnack" },
  { value: "dessert", label: MEAL_LABEL.dessert, icon: "mealDessert" },
];

/**
 * Food-category selector, an icon pill per category with its count. A choice with none is quiet and
 * cannot be picked, so a tap never lands on an empty list.
 */
export function MealCategoryRail({
  selected,
  onSelect,
  countFor,
}: {
  selected: MealCategory | null;
  onSelect: (value: MealCategory | null) => void;
  countFor: (value: MealCategory | null) => number;
}) {
  return (
    <div
      role="group"
      aria-label="Meal type"
      data-testid="meal-category-rail"
      className="rail-scroll -mx-5 flex gap-2 overflow-x-auto px-5 pb-1 pt-1.5 md:mx-0 md:px-0"
    >
      {RAIL.map(({ value, label, icon }) => {
        const count = countFor(value);
        const on = selected === value;
        const empty = count === 0 && !on;
        return (
          <button
            key={label}
            type="button"
            aria-pressed={on}
            disabled={empty}
            aria-label={`${label}, ${count}`}
            onClick={() => onSelect(value)}
            className={cn(
              "tap-44 relative flex h-9 shrink-0 items-center gap-2 rounded-full border py-0 pl-1 pr-3 text-[0.8125rem] type-item-title transition-colors",
              on
                ? "border-selected bg-selected text-on-selected"
                : "border-border-default bg-surface-card",
              !on && (empty ? "text-text-neutral-400" : "text-primary"),
            )}
          >
            <span
              aria-hidden
              className={cn(
                "flex size-7 items-center justify-center rounded-full",
                on ? "bg-white/20" : empty ? "bg-brand-warm-gray" : "bg-primary-soft",
              )}
            >
              <Icon name={icon} size={16} color="currentColor" />
            </span>
            {label}
            <span
              aria-hidden
              className={cn(
                "text-[0.75rem] font-semibold tabular-nums",
                on ? "text-on-selected/85" : "text-text-secondary",
              )}
            >
              {count}
            </span>
          </button>
        );
      })}
    </div>
  );
}

/* ----------------------------------------------------- Sections and grids */

const BLEED = "-mx-5 px-5 md:-mx-8 md:px-8 lg:-mx-10 lg:px-10 2xl:-mx-12 2xl:px-12";

/** A full-width band of a catalogue page. */
export function DiscoverSection({
  label,
  className,
  children,
}: {
  label?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section aria-label={label} className={cn("bg-brand-cream py-6", BLEED, className)}>
      {children}
    </section>
  );
}

const GRID = cn("grid grid-cols-2 gap-3", DESKTOP_CARD_GRID);

/** The results as a plain grid of equal cards that slide to their new places when you filter. */
export function ResultsGrid({
  items,
  label,
  view = "grid",
  personalised = true,
}: {
  items: DiscoverItem[];
  label: string;
  view?: "grid" | "list";
  personalised?: boolean;
}) {
  const reduce = useReducedMotion();
  return (
    <LayoutGroup>
      <ul
        aria-label={label}
        className={view === "list" ? "grid grid-cols-1 gap-3 md:grid-cols-2 md:gap-4" : GRID}
      >
        {items.map((item, i) => (
          <motion.li
            key={item.id}
            layout={reduce ? false : "position"}
            transition={{ type: "spring", stiffness: 320, damping: 34 }}
            className="min-w-0"
          >
            <motion.div
              className="h-full"
              initial={reduce ? false : { opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: 0.4,
                delay: Math.min(i, 9) * 0.045,
                ease: [0.2, 0.8, 0.2, 1],
              }}
            >
              <DishCard
                item={item}
                layout={view === "list" ? "row" : "stack"}
                personalised={personalised}
              />
            </motion.div>
          </motion.li>
        ))}
      </ul>
    </LayoutGroup>
  );
}

/** Title, an optional line under it (or a location), and a link at the foot. */
export function BrowseSectionHeader({
  title,
  subtitle,
  area,
  linkLabel = "See all",
  linkTo,
  onLink,
}: {
  title: string;
  subtitle?: string;
  area?: ReactNode;
  linkLabel?: string;
  linkTo?: string;
  onLink?: () => void;
}) {
  return (
    <div className="flex items-end gap-3">
      <div className="min-w-0 flex-1">
        <h2 className={SECTION_TITLE}>{title}</h2>
        {area ??
          (subtitle && (
            <p className="text-[0.625rem] type-meta leading-[13px] text-text-secondary md:text-xs md:leading-4">
              {subtitle}
            </p>
          ))}
      </div>
      {(linkTo || onLink) && (
        <SectionLink to={linkTo} onPress={onLink}>
          {linkLabel}
        </SectionLink>
      )}
    </div>
  );
}

/** The area line under "Best picks today". */
export function AreaLine({ place }: { place: string | null }) {
  if (!place) return null;
  return (
    <span className="mt-[3px] flex min-h-11 max-w-full items-center gap-2 text-xs type-meta text-text-secondary">
      <Icon name="location" size={14} />
      <span className="truncate">{place}</span>
    </span>
  );
}

/** A sideways row of compact cards, two and about a third of the next in view. */
export function CardRail({
  items,
  personalised,
  label,
}: {
  items: DiscoverItem[];
  personalised: boolean;
  label: string;
}) {
  return (
    <ul
      aria-label={label}
      className="rail-scroll -mx-5 -mb-7 flex snap-x items-start gap-3 overflow-x-auto px-5 pb-7"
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

/** Two compact cards across: a filtered CookThis! on a phone. */
export function CardGrid({
  items,
  personalised,
  label,
}: {
  items: DiscoverItem[];
  personalised: boolean;
  label: string;
}) {
  return (
    <ul aria-label={label} className="grid grid-cols-2 items-start gap-3">
      {items.map((item) => (
        <li key={item.id} className="min-w-0">
          <DishCard item={item} layout="compact" personalised={personalised} sizes="240px" />
        </li>
      ))}
    </ul>
  );
}

/** The List view: a 92px photo, the dish, where it is from, the figures and "Fits today". */
export function ResultList({
  items,
  personalised,
  label,
}: {
  items: DiscoverItem[];
  personalised: boolean;
  label: string;
}) {
  return (
    <ul aria-label={label} className="flex flex-col divide-y divide-border-divider">
      {items.map((item) => (
        <li key={item.id} className="relative">
          <Link
            to={item.to}
            className="flex items-center gap-3.5 py-3 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus"
          >
            <ProductCardImage
              src={item.image}
              sizes="92px"
              fit="cover"
              className="size-[92px] shrink-0 rounded-[14px] bg-food-photo-bg"
            />
            <span className="min-w-0 flex-1">
              <span className="line-clamp-2 text-[0.875rem] type-section-title leading-[17px] text-text-primary">
                {item.title}
              </span>
              <span className="mt-[3px] block truncate text-[0.75rem] type-meta leading-4 text-text-secondary">
                {item.subtitle ?? item.description}
              </span>
              <span className="mt-1.5 block text-[0.6875rem] type-display leading-4 tabular-nums text-text-primary">
                {item.calories}kcal · {item.protein}g protein
              </span>
              {personalised && fits(item) && (
                <span className="mt-1.5 inline-block rounded-full bg-positive px-2 py-0.5 text-[0.6875rem] type-display leading-4 text-positive-ink">
                  Fits today
                </span>
              )}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

const TIME_ORDER = ["Breakfast", "Lunch", "Dinner", "Snacks", "Desserts"];

/** The Cards view's rows: one per time of day, then up to four tags with at least two dishes. */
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

function ResultRows({ items, personalised }: { items: DiscoverItem[]; personalised: boolean }) {
  return (
    <div className="flex flex-col gap-7">
      {resultSections(items).map(([title, hits]) => (
        <section key={title} aria-label={title}>
          <div className="flex items-center justify-between gap-3 pb-2.5">
            <h3 className="min-w-0 truncate text-[1.125rem] type-section-title leading-6 tracking-[-0.81px] text-brand-navy">
              {title}
            </h3>
            <span className="text-[0.8125rem] type-meta text-text-secondary">{hits.length}</span>
          </div>
          <CardRail
            items={hits.map((i) => ({ ...i, description: i.orderSummary ?? i.description }))}
            personalised={personalised}
            label={`${title} dishes`}
          />
        </section>
      ))}
    </div>
  );
}

/** Every remaining dish, as the List or the Cards the person chose. */
export function PhoneResults({
  items,
  personalised,
  view,
  label,
}: {
  items: DiscoverItem[];
  personalised: boolean;
  view: PhoneView;
  label: string;
}) {
  return (
    <div data-testid="catalogue-results">
      {view === "list" ? (
        <ResultList items={items} personalised={personalised} label={label} />
      ) : (
        <ResultRows items={items} personalised={personalised} />
      )}
    </div>
  );
}

/** A filtered HackThis! in the Cards view: each card carries the order itself. */
function OrderCards({
  items,
  personalised,
  label,
}: {
  items: DiscoverItem[];
  personalised: boolean;
  label: string;
}) {
  return (
    <ul aria-label={label} className="flex flex-col gap-2.5">
      {items.map((item) => (
        <li key={item.id} className="relative rounded-2xl border border-border-divider bg-white">
          <Link
            to={item.to}
            className="flex items-start gap-3 rounded-2xl p-2.5 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus"
          >
            <ProductCardImage
              src={item.image}
              sizes="96px"
              fit="cover"
              className="size-24 shrink-0 rounded-xl bg-food-photo-bg"
            />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[0.6875rem] type-meta leading-4 text-text-secondary">
                {item.subtitle}
              </span>
              <span className="mt-px block min-w-0 break-words text-[0.9375rem] type-section-title leading-[18px] text-text-primary">
                {item.title}
              </span>
              {item.order && (
                <span className="mt-1 line-clamp-2 text-[0.75rem] type-meta leading-4 text-primary">
                  {item.order}
                </span>
              )}
              <span className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="text-[0.6875rem] type-display leading-4 tabular-nums text-text-secondary">
                  {item.calories}kcal · {item.protein}g protein
                </span>
                {!!item.saving && (
                  <span className="rounded-full bg-accent-soft px-2 py-[3px] text-[0.6875rem] type-display leading-4 text-accent-ink">
                    {item.saving} fewer kcal
                  </span>
                )}
                {personalised && !fits(item) && (
                  <span className="text-[0.6875rem] type-section-title leading-4 text-text-secondary">
                    Over what&apos;s left today
                  </span>
                )}
              </span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/* ------------------------------------------------------- Restaurant cards */

/** Image-led restaurant menu preview, sized like the Best picks cards. */
export function RestaurantCard({
  restaurant,
  image,
  featuredDish,
  distanceMi,
  hackCount,
  to,
}: {
  restaurant: string;
  image: string;
  featuredDish: string;
  distanceMi?: number | null;
  hackCount: number;
  to: string;
}) {
  return (
    <ProductCard data-slot="restaurant-card" className="h-full w-full min-w-0 rounded-[18px]">
      <Link
        to={to}
        className="flex min-w-0 flex-1 flex-col rounded-[18px] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus"
      >
        <ProductCardImage
          src={image}
          fit={image.startsWith("/img/") ? "contain" : "cover"}
          sizes="(min-width: 768px) 320px, 256px"
          className="aspect-[4/3] w-full"
        />
        <ProductCardContent className="gap-2.5 p-3.5">
          <div className="flex min-w-0 items-center gap-2.5">
            {hasBrandMark(restaurant) && <BrandMark restaurant={restaurant} size="lg" />}
            <div className="min-w-0 flex-1">
              <ProductCardTitle className="line-clamp-none break-words text-base leading-5">
                {restaurant}
              </ProductCardTitle>
              {distanceMi != null && Number.isFinite(distanceMi) && distanceMi >= 0 && (
                <p className="mt-1 flex items-start gap-1 text-xs type-meta leading-4 text-text-secondary">
                  <Icon name="location" size={14} className="shrink-0" />
                  <span>{distanceMi} mi</span>
                </p>
              )}
            </div>
          </div>
          <p className="break-words text-xs leading-4 text-text-secondary">
            Featured dish: <span className="text-text-primary">{featuredDish}</span>
          </p>
          <span className="mt-auto flex min-h-11 items-center justify-between gap-2 border-t border-border-divider pt-2 text-sm type-button text-brand-navy">
            View {hackCount} {hackCount === 1 ? "menu hack" : "menu hacks"}
            <Icon name="chevronRight" size={18} color="currentColor" className="shrink-0" />
          </span>
        </ProductCardContent>
      </Link>
    </ProductCard>
  );
}

/** One card per restaurant, in the order the results arrive, with how many of its orders are listed. */
export function RestaurantsNearYou({
  items,
  place,
}: {
  items: DiscoverItem[];
  place: string | null;
}) {
  const first = items.filter(
    (h, i) => h.brandName && items.findIndex((x) => x.brandName === h.brandName) === i,
  );
  if (first.length === 0) return null;
  return (
    <section aria-label="Restaurants near you" className="mt-8 pt-3">
      <BrowseSectionHeader title="Restaurants near you" />
      {place && (
        <p className="mt-1.5 flex items-start gap-1.5 text-xs leading-5 text-text-secondary">
          <Icon name="location" size={16} className="mt-0.5 shrink-0" />
          <span>Near {place}.</span>
        </p>
      )}
      <ul
        aria-label="Restaurant menu previews"
        className={cn(
          "rail-scroll -mx-5 mt-3 flex snap-x items-stretch gap-3 overflow-x-auto px-5 pb-6 md:mx-0 md:grid md:overflow-visible md:px-0 md:pb-2",
          DESKTOP_CARD_GRID,
        )}
        style={{ scrollPaddingInline: 20 }}
      >
        {first.map((h) => (
          <li
            key={h.brandName}
            className="w-[clamp(208px,66vw,256px)] min-w-0 shrink-0 snap-start md:w-auto"
          >
            <RestaurantCard
              restaurant={h.brandName!}
              image={h.image ?? ""}
              featuredDish={h.title}
              distanceMi={h.distanceMi}
              hackCount={items.filter((x) => x.brandName === h.brandName).length}
              to={`/fast-hacks?${new URLSearchParams({ at: h.brandName! })}`}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}

/* --------------------------------------------------------------- Browse */

/** Best picks on either screen. */
const PICKS = 3;

/** Measure a shelf rather than guess from the viewport, so "Best picks" fills one row. */
function useShelfColumns() {
  const ref = useRef<HTMLDivElement>(null);
  const [columns, setColumns] = useState(3);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => {
      const width = el.getBoundingClientRect().width;
      if (width > 0) {
        const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
        setColumns(cardColumnCount(width, rem));
      }
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return { ref, columns };
}

/** What fits today first, then the nearest; the rest keep their order. */
function hackShelves(items: DiscoverItem[], count = PICKS) {
  const picks = [...items]
    .sort(
      (a, b) =>
        Number(fits(b)) - Number(fits(a)) || (a.distanceMi ?? 0) - (b.distanceMi ?? 0),
    )
    .slice(0, count);
  return { picks, rest: items.filter((i) => !picks.includes(i)) };
}

/** Best picks, then what the person's history suggests; each recipe on one shelf. */
function recipeShelves(items: DiscoverItem[], recommendedIds: string[], count = PICKS) {
  const recommended = recommendedIds.flatMap((id) => items.find((i) => i.id === id) ?? []);
  const candidates = items.filter((i) => !recommended.includes(i));
  const picks = [...candidates.filter(fits), ...candidates.filter((i) => !fits(i))].slice(0, count);
  return { recommended, picks, rest: candidates.filter((i) => !picks.includes(i)) };
}

/** The wide HackThis! untouched: Best picks today, then More options, as grids. */
export function WideHackBrowse({
  items,
  place,
  personalised,
}: {
  items: DiscoverItem[];
  place: string | null;
  personalised: boolean;
}) {
  const { ref, columns } = useShelfColumns();
  const { picks, rest } = hackShelves(items, columns);
  return (
    <div ref={ref} className="flex flex-col gap-8">
      <section aria-label="Best picks">
        <BrowseSectionHeader
          title="Best picks today"
          area={<AreaLine place={place} />}
          linkTo="/search?scope=hacks"
        />
        <div className="mt-3">
          <ResultsGrid items={picks} label="Best picks" personalised={personalised} />
        </div>
      </section>
      {rest.length > 0 && (
        <section aria-label="More options">
          <BrowseSectionHeader title="More options" />
          <div className="mt-3">
            <ResultsGrid items={rest} label="Hack results" personalised={personalised} />
          </div>
        </section>
      )}
    </div>
  );
}

/** The wide CookThis! untouched: picks, history, the person's own, then the rest. */
export function WideRecipeBrowse({
  items,
  recommendedIds,
  personalised,
  mine,
}: {
  items: DiscoverItem[];
  recommendedIds: string[];
  personalised: boolean;
  /** The person's own recipes section. */
  mine?: ReactNode;
}) {
  const { ref, columns } = useShelfColumns();
  const { recommended, picks, rest } = recipeShelves(items, recommendedIds, columns);
  return (
    <div ref={ref} className="flex flex-col gap-8">
      <section aria-label="Best picks">
        <BrowseSectionHeader title="Best picks today" linkTo="/search?scope=recipes" />
        <div className="mt-3">
          <ResultsGrid items={picks} label="Best picks" personalised={personalised} />
        </div>
      </section>
      {recommended.length > 0 && (
        <section aria-label="Recommended from your history">
          <BrowseSectionHeader title="Recommended from your history" />
          <div className="mt-3">
            <ResultsGrid items={recommended} label="Recommended recipes" personalised={personalised} />
          </div>
        </section>
      )}
      {mine}
      {rest.length > 0 && (
        <section aria-label="More recipes">
          <BrowseSectionHeader title="More recipes" />
          <div className="mt-3">
            <ResultsGrid items={rest} label="Recipes" personalised={personalised} />
          </div>
        </section>
      )}
    </div>
  );
}

/** The phone's HackThis!: Best picks and More options when browsing, one list once filtered. */
export function HackBrowse({
  items,
  browsing,
  personalised,
  view,
  place,
}: {
  items: DiscoverItem[];
  browsing: boolean;
  personalised: boolean;
  view: PhoneView;
  place: string | null;
}) {
  if (!browsing) {
    return (
      <div data-testid="hack-results" className={view === "cards" ? "pt-3.5" : undefined}>
        {view === "list" ? (
          <ResultList items={items} personalised={personalised} label="Hack results" />
        ) : (
          <OrderCards items={items} personalised={personalised} label="Hack results" />
        )}
      </div>
    );
  }
  const { picks, rest } = hackShelves(items);
  return (
    <div data-testid="hack-browse">
      <section aria-label="Best picks" data-testid="pick-carousel">
        <BrowseSectionHeader
          title="Best picks today"
          area={<AreaLine place={place} />}
          linkTo="/search?scope=hacks"
        />
        <div className="mt-2.5">
          <CardRail items={picks} personalised={personalised} label="Best picks" />
        </div>
      </section>
      {rest.length > 0 && (
        <section aria-label="More options" className="mt-5 pt-3">
          <BrowseSectionHeader title="More options" />
          <div className="mt-3">
            <PhoneResults items={rest} personalised={personalised} view={view} label="More options" />
          </div>
        </section>
      )}
    </div>
  );
}

/**
 * The phone's untouched CookThis!: best picks, history, the highest-protein recipes, the person's
 * own, then everything else. Each recipe sits on one shelf only.
 */
export function RecipeBrowse({
  items,
  recommendedIds,
  personalised,
  view,
  onHighProtein,
  mine,
}: {
  items: DiscoverItem[];
  recommendedIds: string[];
  personalised: boolean;
  view: PhoneView;
  onHighProtein: () => void;
  mine?: ReactNode;
}) {
  const { recommended, picks, rest: results } = recipeShelves(items, recommendedIds);
  const protein = results
    .filter((i) => i.protein >= 30)
    .sort((a, b) => b.protein - a.protein)
    .slice(0, 3);
  const rest = results.filter((i) => !protein.includes(i));
  return (
    <div data-testid="recipe-browse">
      <section aria-label="Best picks" data-testid="pick-carousel">
        <BrowseSectionHeader title="Best picks today" linkTo="/search?scope=recipes" />
        <div className="mt-1">
          <CardRail items={picks} personalised={personalised} label="Best picks" />
        </div>
      </section>
      {recommended.length > 0 && (
        <section aria-label="Recommended from your history" className="mt-5 pt-3">
          <BrowseSectionHeader title="Recommended from your history" />
          <div className="mt-2">
            <CardRail items={recommended} personalised={personalised} label="Recommended recipes" />
          </div>
        </section>
      )}
      {protein.length > 0 && (
        <section aria-label="High protein" className="pt-7">
          <BrowseSectionHeader
            title="High protein"
            subtitle="Most protein first"
            linkLabel="See all"
            onLink={onHighProtein}
          />
          <div className="mt-2.5">
            <CardRail items={protein} personalised={personalised} label="High protein recipes" />
          </div>
        </section>
      )}
      {mine && <div className="mt-7">{mine}</div>}
      {rest.length > 0 && (
        <section aria-label="More to cook" className="mt-3 pt-3">
          <BrowseSectionHeader title="More to cook" subtitle="Everything else" />
          <div className="mt-3">
            <PhoneResults items={rest} personalised={personalised} view={view} label="More to cook" />
          </div>
        </section>
      )}
    </div>
  );
}
