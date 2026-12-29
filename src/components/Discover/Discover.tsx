"use client";

import { useEffect, useState, type ReactNode } from "react";
import { LayoutGroup, motion } from "motion/react";
import { cn } from "@/lib/utils";
import { Link } from "@/lib/nav";
import { useIsDesktop, useReducedMotion } from "@/lib/hooks";
import { CHANGE } from "@/theme/motion";

import { Icon, type IconName } from "@/components/Icon";
import { DishCard, type DishItem } from "@/components/Cards/DishCard";
import { BrandMark, brandAccentTint, hasBrandMark } from "@/components/Cards/BrandMark";
import {
  ProductCard,
  ProductCardContent,
  ProductCardTitle,
} from "@/components/Cards/ProductCard";
import { BudgetPills, FitsTodayPill, type FitFilter } from "@/components/Filters/BudgetPills";
import { CountBadge } from "@/components/Filters/Filters";
import { DESKTOP_CARD_GRID, SectionLink } from "@/components/Layout/Layout";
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

/* -------------------------------------------------------------- Wordmark */

const WORDMARKS: Record<string, string> = {
  "HackThis!": "/assets/wordmarks/hackthis.webp",
  "CookThis!": "/assets/wordmarks/cookthis.webp",
  "LogThis!": "/assets/wordmarks/logthis.webp",
};

/** The drawn "HackThis!" / "CookThis!" / "LogThis!" lockup that heads each section's page. */
export function SectionWordmark({ title, className }: { title: string; className?: string }) {
  return WORDMARKS[title] ? (
    // eslint-disable-next-line @next/next/no-img-element -- small static wordmark
    <img src={WORDMARKS[title]} alt={title} className={className ?? "h-9 w-auto md:h-10"} />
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
    <header className="flex flex-wrap items-center gap-1.5 md:gap-3">
      <div className="flex min-w-[64px] flex-1 flex-col md:flex-row md:items-center md:gap-4">
        <h1 className={cn(PAGE_TITLE, "shrink-0 break-words")}>
          <SectionWordmark title={title} />
        </h1>
        <p className={cn(META_TEXT, "min-w-0 leading-4")}>
          <span role="status" aria-live="polite" aria-label={`${count} ${countSuffix ? countSuffix(count) : `${noun}${count === 1 ? "" : "s"}`}`}>
            {count} {noun}
            {count === 1 ? "" : "s"}
          </span>
          <span className="sr-only"> · {subtitle}</span>
        </p>
      </div>
      <div className="flex max-w-full shrink-0 flex-wrap items-center gap-1.5 md:gap-2">
        {actions}
        <Link to={searchTo} aria-label={searchPlaceholder(count, noun)} className={cn(circle, "md:hidden")}>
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
            className={cn(
              circle,
              "text-brand-navy md:h-11 md:w-auto md:gap-2 md:border md:bg-white md:px-4 md:hover:bg-brand-warm-gray",
              activeCount > 0 ? "md:border-primary" : "md:border-border-default",
            )}
          >
            <span aria-hidden className={cn("flex size-8 items-center justify-center rounded-full md:size-5 md:border-0 md:bg-transparent", ring)}>
              <Icon name="filterSliders" size={16} />
            </span>
            <span className="hidden text-[13px] type-button md:inline">Filters</span>
            {activeCount > 0 && (
              <span aria-hidden className="absolute right-0.5 top-0.5 md:static">
                <CountBadge count={activeCount} />
              </span>
            )}
          </button>
        )}
        <Link to="/you" aria-label="My profile" className={cn(circle, "md:hidden")}>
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
  fitFilter,
}: {
  children: ReactNode;
  trailing?: ReactNode;
  fitFilter?: FitFilter;
}) {
  return (
    <section data-testid="catalogue-top-block" aria-label="Browse and filter">
      {children}
      <BudgetPills trailing={trailing} fitFilter={fitFilter} />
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
 * Food-category selector: a compact chip per category with its count. Desktop leaves out a category
 * with nothing in it; the phone shows it quiet and unpickable, so a tap never lands on an empty list.
 */
export function MealCategoryRail({
  selected,
  onSelect,
  countFor,
  fitFilter,
}: {
  fitFilter?: FitFilter;
  selected: MealCategory | null;
  onSelect: (value: MealCategory | null) => void;
  countFor: (value: MealCategory | null) => number;
}) {
  const desktop = useIsDesktop();
  const visible = RAIL.filter(
    ({ value }) => !desktop || value === null || selected === value || countFor(value) > 0,
  );
  return (
    <section aria-label="Browse by meal" className="mt-2 min-w-0">
      <div
        role="group"
        aria-label="Meal type"
        data-testid="meal-category-rail"
        className="rail-scroll -mx-5 flex gap-1.5 overflow-x-auto px-5 pb-1 md:mx-0 md:flex-wrap md:overflow-visible md:px-0"
      >
        {fitFilter && <FitsTodayPill filter={fitFilter} label="Fits my day" className="md:hidden" />}
        {visible.map(({ value, label, icon }) => {
          const count = countFor(value);
          const on = selected === value;
          const empty = value !== null && count === 0 && !on;
          return (
            <button
              key={label}
              type="button"
              aria-pressed={on}
              disabled={empty}
              aria-label={`${label}, ${count}`}
              onClick={() => onSelect(value)}
              className={cn(
                "ft-chip tap-44 relative flex min-h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border pl-2 pr-2.5 text-[0.8125rem] type-button-secondary transition-colors md:pl-2.5",
                on ? "border-selected bg-selected text-on-selected" : "border-border-default bg-surface-card",
                !on && (empty ? "text-text-neutral-400" : "text-primary"),
              )}
            >
              <span aria-hidden className="flex size-5 shrink-0 items-center justify-center">
                <Icon name={icon} size={16} color="currentColor" />
              </span>
              {label}
              <span
                aria-hidden
                className={cn(
                  "shrink-0 text-[0.6875rem] type-meta tabular-nums",
                  on ? "text-on-selected" : "text-text-secondary",
                )}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>
    </section>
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
        {items.map((item) => (
          <motion.li
            key={item.id}
            layout={reduce ? false : "position"}
            transition={CHANGE}
            className="min-w-0"
          >
            <DishCard item={item} layout={view === "list" ? "row" : "stack"} personalised={personalised} />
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

/** Two compact cards across: a filtered CookThis! on a phone. */
export function CardGrid({
  items,
  personalised,
  label,
  view,
}: {
  items: DiscoverItem[];
  personalised: boolean;
  label: string;
  /** "cards" is one large card per row; "list" is two small ones. */
  view: PhoneView;
}) {
  const large = view === "cards";
  return (
    <ul
      aria-label={label}
      className={cn("grid items-stretch gap-3", large ? "grid-cols-1" : "grid-cols-2")}
    >
      {items.map((item) => (
        <li key={item.id} className="min-w-0">
          <DishCard
            item={item}
            layout={large ? "stack" : "compact"}
            personalised={personalised}
            sizes={large ? "100vw" : "240px"}
          />
        </li>
      ))}
    </ul>
  );
}

/* ------------------------------------------------------- Restaurant cards */

/** A restaurant as a brand destination: its name, how many orders, and how far. */
export function RestaurantCard({
  restaurant,
  distanceMi,
  hackCount,
  to,
}: {
  restaurant: string;
  distanceMi?: number | null;
  hackCount: number;
  to: string;
}) {
  const known = distanceMi != null && Number.isFinite(distanceMi) && distanceMi >= 0;
  return (
    <ProductCard
      data-slot="restaurant-card"
      elevated={false}
      className="h-full w-full min-w-0 rounded-2xl transition-colors hover:border-brand-navy"
    >
      <Link
        to={to}
        onFocus={(event) => {
          if (event.currentTarget.matches(":focus-visible")) {
            event.currentTarget.scrollIntoView?.({ block: "nearest", inline: "nearest" });
          }
        }}
        className="flex min-w-0 flex-1 flex-col rounded-2xl focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus"
      >
        <ProductCardContent className="gap-2.5 px-3 pb-0">
          <div
            className="-mx-3 flex min-h-[64px] min-w-0 items-center gap-2 border-b border-border-divider px-3 py-3"
            style={{ backgroundColor: brandAccentTint(restaurant) }}
          >
            {hasBrandMark(restaurant) && <BrandMark restaurant={restaurant} size="lg" />}
            <ProductCardTitle className="line-clamp-none min-w-0 break-words text-sm leading-[18px] text-brand-navy">
              {restaurant}
            </ProductCardTitle>
          </div>
          <p className="flex flex-wrap items-baseline gap-x-1 text-xs leading-5 text-text-secondary tabular-nums">
            <span className="text-xl type-display leading-6 text-brand-navy">{hackCount}</span>
            <span>{hackCount === 1 ? "Fast Hack" : "Fast Hacks"}</span>
          </p>
          <span className="inline-flex w-fit max-w-full items-center gap-1 rounded-full bg-navy-soft px-1.5 py-1 text-[11px] leading-4 text-text-secondary">
            <Icon name="location" size={12} className="shrink-0" />
            <span>{known ? `${distanceMi} ${distanceMi === 1 ? "mile" : "miles"} away` : "Distance unavailable"}</span>
          </span>
          <span className="mt-auto flex min-h-11 items-center justify-between gap-1 border-t border-border-divider text-xs type-button text-brand-navy">
            View menu hacks
            <Icon name="chevronRight" size={14} color="currentColor" className="shrink-0" />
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
      <BrowseSectionHeader title="Restaurants Near You" />
      {place && (
        <p className="mt-1.5 flex items-start gap-1.5 text-xs leading-5 text-text-secondary">
          <Icon name="location" size={16} className="mt-0.5 shrink-0" />
          <span>Near {place}.</span>
        </p>
      )}
      <ul
        aria-label="Restaurant menu previews"
        className="rail-scroll -mx-5 mt-3 flex snap-x items-stretch gap-3 overflow-x-auto px-5 pb-6 md:mx-0 md:grid md:grid-cols-3 md:overflow-visible md:px-0 md:pb-2 xl:grid-cols-6"
        style={{ scrollPaddingInline: 20 }}
      >
        {first.map((h) => (
          <li
            key={h.brandName}
            className="w-[176px] min-w-0 shrink-0 snap-start md:w-auto"
          >
            <RestaurantCard
              restaurant={h.brandName!}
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

