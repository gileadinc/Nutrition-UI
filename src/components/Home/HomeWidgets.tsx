"use client";

import { useId, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Link, useNavigate } from "@/lib/nav";
import { Icon, type IconName } from "@/components/Icon";
import { Sheet } from "@/components/Sheet/Sheet";
import { DishCard } from "@/components/Cards/DishCard";
import { fitFor, fitsToday, type Budget } from "@/lib/nutrition";
import type { HackVM, RecipeVM } from "@/screens/catalog/adapt";


/* ------------------------------------------------------------ HomeBoxes */

/**
 * The three squares under the Home heading (forkthis-web `HomeBoxes`): a top-to-bottom gradient and
 * a white outline picture running off the top right.
 */
const HOME_BOXES = [
  {
    id: "today",
    title: "Log Your Day",
    note: "Eat, drink, move",
    art: "/assets/home/watermark-log.svg",
    top: "#D4ECFF",
    bottom: "#7AB6E9",
    ink: "#10346B",
    fade: 1,
  },
  {
    id: "eat",
    title: "Fast Food Hacks",
    note: "Quick picks nearby",
    art: "/assets/home/watermark-hacks.svg",
    top: "#FFF0BB",
    bottom: "#F9BF42",
    ink: "#754100",
    fade: 1,
  },
  {
    id: "cook",
    title: "Cook at Home",
    note: "Healthy recipes",
    art: "/assets/home/watermark-cook.svg",
    top: "#FFE4CD",
    bottom: "#FF7A00",
    ink: "#632A05",
    fade: 0.35,
  },
] as const;

export type HomeBox = (typeof HOME_BOXES)[number]["id"];

export function HomeBoxes({
  onPress,
  className,
}: {
  onPress: (id: HomeBox) => void;
  className?: string;
}) {
  return (
    <div data-tour="cards" className={cn("grid grid-cols-3 gap-2 md:gap-3 xl:gap-4", className)}>
      {HOME_BOXES.map((box, i) => (
        <button
          key={box.id}
          data-home-action={box.id}
          type="button"
          onClick={(event) => {
            event.currentTarget.focus();
            onPress(box.id);
          }}
          className="mind-card group relative flex h-[142px] min-w-0 flex-col justify-end overflow-hidden rounded-[16px] px-2 pb-3 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:brightness-[0.96] motion-safe:transition-[transform,filter] motion-safe:hover:-translate-y-0.5 motion-safe:active:scale-[0.97] md:h-auto md:min-h-36 md:px-4 md:pb-4 md:pt-12 lg:min-h-[168px] xl:min-h-[188px]"
          style={
            {
              "--i": i,
              color: box.ink,
              background: `radial-gradient(ellipse at 12% 0%, rgba(255,255,255,0.24), transparent 70%), linear-gradient(145deg, ${box.top} 0%, ${box.bottom} 100%)`,
            } as React.CSSProperties
          }
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- small static SVG art */}
          <img
            src={box.art}
            alt=""
            className="mind-art pointer-events-none absolute right-0.5 top-1 aspect-square w-[94%] max-w-[76px] object-contain motion-safe:transition-transform motion-safe:duration-200 motion-safe:group-hover:scale-[1.035] md:right-2 md:top-1.5 md:w-[56%] md:max-w-[100px] lg:top-2 lg:w-[115px] lg:max-w-[62%] xl:top-1.5 xl:w-[130px] xl:max-w-[58%] 2xl:right-4 2xl:top-2 2xl:w-[152px]"
            style={{ ["--fade" as string]: box.fade, opacity: box.fade } as React.CSSProperties}
          />
          <span className="relative min-w-0 max-w-full break-words text-[0.8125rem] type-display leading-[17px] tracking-[-0.3px] md:text-xl md:type-section-title md:leading-6 md:tracking-[-0.4px] xl:text-[1.375rem]">
            {box.title}
          </span>
          <span className="relative mt-0.5 min-w-0 max-w-full break-words text-[0.6875rem] type-item-title leading-[14px] tracking-[-0.1px] md:mt-[3px] md:text-sm md:type-meta md:leading-5 md:opacity-80">
            {box.note}
          </span>
        </button>
      ))}
    </div>
  );
}

/* ----------------------------------------------------- TodayProgressCard */

const figure = (n: number) =>
  n > 0 && n < 0.1 ? "<0.1" : n.toLocaleString("en-US", { maximumFractionDigits: 1 });
const unitGap = (unit: string) => (unit === "kcal" ? " " : "");

/**
 * Home's "Today's progress" card: the recorded numbers against their goals, with no rings or bars
 * (the detailed charts are in LogThis). A reading with nothing recorded is left out.
 */
export function TodayProgressCard({
  budget,
  desktop = false,
  savedCount,
  mealCount,
}: {
  budget: Budget;
  desktop?: boolean;
  savedCount?: number;
  mealCount: number;
}) {
  const phone = !desktop;
  const calories = Math.round(budget.calories.consumed);
  const calorieGoal = Math.round(budget.calories.goal);
  const hasGoal = budget.personalised && calorieGoal > 0;
  const left = calorieGoal - calories;
  const readings = [
    {
      label: "Calories",
      color: "var(--color-accent)",
      value: mealCount > 0 ? calories : null,
      goal: hasGoal ? calorieGoal : null,
      unit: "kcal",
      missingGoal: "Set a goal",
    },
    {
      label: "Protein",
      color: "var(--color-brand-navy)",
      value: mealCount > 0 ? Math.round(budget.protein.consumed) : null,
      goal: hasGoal ? Math.round(budget.protein.goal) : null,
      unit: "g",
      missingGoal: "Not set",
    },
    {
      label: "Water",
      color: "var(--color-water)",
      value: budget.water.consumed > 0 ? Math.round(budget.water.consumed) : null,
      goal: budget.water.goal > 0 ? Math.round(budget.water.goal) : null,
      unit: "oz",
      missingGoal: "Not set",
    },
  ].flatMap((r) => (r.value === null ? [] : [{ ...r, value: r.value }]));
  if (readings.length === 0) return null;
  return (
    <section
      data-slot="today-progress-card"
      className={cn(
        "relative min-w-0 rounded-[18px] border border-border-default bg-white shadow-food-card",
        phone ? "p-3" : "px-4 py-3",
      )}
    >
      <header className={cn("flex flex-wrap items-center gap-x-2", !phone && "justify-between")}>
        <h2 className={cn("type-section-title text-brand-navy", phone ? "text-lg leading-6" : "text-base")}>
          Today’s Progress
        </h2>
        <div className="flex flex-wrap items-center gap-x-2">
          {savedCount !== undefined && (
            <Link
              to="/you/saved"
              className="inline-flex min-h-11 w-fit items-center gap-1 whitespace-nowrap rounded-xl text-xs type-button-secondary text-text-secondary hover:underline focus-visible:outline-2 focus-visible:outline-focus"
            >
              <Icon name="bookmark" size={15} color="currentColor" />
              {savedCount === 0 ? "Nothing saved yet" : `${savedCount} saved`}
            </Link>
          )}
          <Link
            to="/track"
            aria-label="Today’s Progress, view LogThis"
            className={cn(
              "flex min-h-11 shrink-0 items-center gap-1 whitespace-nowrap rounded-xl hover:underline focus-visible:outline-2 focus-visible:outline-focus",
              phone ? "px-3 text-sm type-button-secondary text-brand-navy" : "text-xs type-button text-primary",
            )}
          >
            View LogThis
            {!phone && <Icon name="chevronRight" size={15} color="currentColor" />}
          </Link>
        </div>
      </header>
      <dl
        aria-label="Today's totals"
        className={cn("mt-2 grid min-w-0 sm:gap-4", phone ? "gap-2" : "gap-1.5")}
        style={{ gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,5rem),1fr))" }}
      >
        {readings.map((r, i) => (
          <div
            key={r.label}
            data-testid={`home-reading-${r.label.toLowerCase()}`}
            className={cn(
              "min-w-0 sm:px-2",
              phone ? "px-0.5" : "px-1",
              !phone && i > 0 && "border-l border-border-divider pl-2 sm:pl-4",
            )}
          >
            <dt className="mb-1 flex items-center gap-1.5 text-xs type-item-title text-text-secondary">
              <span aria-hidden className="size-2 shrink-0 rounded-full" style={{ background: r.color }} />
              {r.label}
            </dt>
            <dd className="min-w-0">
              <p
                data-testid={r.label === "Calories" ? "home-progress-total" : undefined}
                className="break-words text-lg type-display leading-tight tracking-[-0.4px] tabular-nums text-brand-navy lg:text-xl"
              >
                {`${figure(r.value)}${unitGap(r.unit)}${r.unit}`}
              </p>
              <p className="mt-1 text-xs type-meta leading-4 text-text-secondary">
                {r.goal === null ? r.missingGoal : `of ${figure(r.goal)}${unitGap(r.unit)}${r.unit} goal`}
              </p>
              {r.label === "Calories" && hasGoal && (
                <p className="mt-1 text-xs type-item-title leading-4 text-brand-navy">
                  {figure(Math.abs(left))} kcal {left >= 0 ? "remaining" : "over"} today
                </p>
              )}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

/* ------------------------------------------------------- HomeMetricRail */

export interface HomeMetric {
  id: string;
  icon: IconName;
  label: string;
  value: string;
  unit: string;
  sub: string;
  color: string;
}

function MetricCard({ metric }: { metric: HomeMetric }) {
  const gap = metric.unit && !metric.unit.startsWith("%") ? " " : "";
  return (
    <Link
      to="/track"
      data-testid={`home-metric-${metric.id}`}
      aria-label={`${metric.label} ${metric.value}${gap}${metric.unit}, ${metric.sub}`}
      className="tap-44 relative flex min-w-0 items-center gap-2 rounded-[18px] border border-border-default bg-white p-2.5 shadow-food-card hover:border-brand-navy/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus motion-safe:transition-colors"
    >
      <span
        aria-hidden
        className="flex size-9 shrink-0 items-center justify-center rounded-full"
        style={{ backgroundColor: `color-mix(in srgb, ${metric.color} 15%, white)` }}
      >
        <Icon
          name={metric.icon}
          size={16}
          color={metric.color === "var(--color-accent)" ? "var(--color-accent-ink)" : metric.color}
        />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[0.75rem] leading-4 text-text-secondary">{metric.label}</span>
        <span className="block break-words text-lg type-numeral leading-tight tabular-nums text-brand-navy">
          {metric.value}
          {metric.unit && (
            <span className={cn("text-xs type-button text-text-secondary", gap && "ml-1")}>{metric.unit}</span>
          )}
        </span>
        <span className="block break-words text-[0.6875rem] leading-4 text-text-secondary">{metric.sub}</span>
      </span>
    </Link>
  );
}

/** Today's progress and a compact grid of only the readings actually recorded today. */
export function HomeMetricRail({
  progress,
  metrics,
  desktop = false,
}: {
  progress: ReactNode;
  metrics: HomeMetric[];
  desktop?: boolean;
}) {
  return (
    <div
      data-testid="home-progress-rail"
      className={cn("grid min-w-0 gap-2.5", !desktop && "pt-3")}
    >
      {progress ?? (
        <header className="flex min-w-0 items-center justify-between gap-2">
          <h2 className="text-base type-section-title text-brand-navy">Today’s Progress</h2>
          <Link
            to="/track"
            aria-label="Today’s Progress, view LogThis"
            className="flex min-h-11 items-center gap-1 text-xs type-button text-primary"
          >
            View LogThis <Icon name="chevronRight" size={15} />
          </Link>
        </header>
      )}
      {metrics.length > 0 && (
        <div
          aria-label="Additional daily metrics"
          className={cn(
            "grid min-w-0 grid-cols-[repeat(auto-fit,minmax(145px,1fr))] gap-2.5 md:grid-cols-[repeat(auto-fit,minmax(180px,1fr))] xl:grid-cols-[repeat(var(--home-cols),minmax(0,1fr))]",
            metrics.length === 1 && "max-w-sm",
            metrics.length === 2 && "max-w-xl",
          )}
          style={{ "--home-cols": Math.min(5, metrics.length) } as React.CSSProperties}
        >
          {metrics.map((m) => (
            <MetricCard key={m.id} metric={m} />
          ))}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------- PhoneCookChips */

/** The phone's Cook-at-home chips: one choice at a time, solid orange, no tick. */
export function PhoneCookChips({
  options,
  selected,
  onSelect,
}: {
  options: string[];
  selected: string | null;
  onSelect: (tag: string | null) => void;
}) {
  return (
    <div
      role="group"
      aria-label="Filter recipes"
      className="rail-scroll -mx-5 flex gap-2 overflow-x-auto px-5 py-1"
    >
      {options.map((tag) => {
        const all = tag === "All";
        const on = all ? selected === null : selected === tag;
        return (
          <button
            key={tag}
            type="button"
            aria-pressed={on}
            onClick={() => onSelect(all || on ? null : tag)}
            className={cn(
              "tap-44 relative flex h-[37.5px] shrink-0 items-center rounded-full border px-4 text-[0.8125rem] tracking-[-0.18px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus",
              on
                ? "border-transparent bg-accent type-button text-white"
                : "border-border-default bg-white type-button-secondary text-text-secondary",
            )}
          >
            {tag}
          </button>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------ Home mind sheets */

type Filter<T> = {
  id: string;
  label: string;
  icon: IconName;
  /** The catalogue address "See all" opens with this card on. */
  query: string;
  keep?: (item: T) => boolean;
  order?: (a: T, b: T) => number;
};

const SHOWN = 8;
type Macros = { calories: number; protein: number };

/** Orders the catalogue for the person's goal. */
function goalOrder(goal: string) {
  const density = (m: Macros) => (m.calories === 0 ? 0 : m.protein / m.calories);
  return (a: Macros, b: Macros): number => {
    if (goal === "lose" || goal === "recomp") return density(b) - density(a);
    if (goal === "gain") return b.protein - a.protein || b.calories - a.calories;
    return Math.abs(a.calories - 500) - Math.abs(b.calories - 500);
  };
}

function pick<T extends Macros>(all: T[], active: Filter<T> | undefined, goal: string | null): T[] {
  const kept = all.filter((item) => active?.keep?.(item) ?? true);
  const order = active?.order ?? (goal ? goalOrder(goal) : null);
  return (order ? [...kept].sort(order) : kept).slice(0, SHOWN);
}

function Heading({
  id,
  title,
  subtitle,
  onClose,
}: {
  id: string;
  title: string;
  subtitle: string;
  onClose: () => void;
}) {
  return (
    <header className="flex shrink-0 items-start gap-3 pt-3 md:pt-6">
      <div className="min-w-0 flex-1">
        <h2
          id={id}
          className="text-[1.5rem] type-display leading-tight tracking-[-0.7px] text-brand-navy md:text-[1.75rem]"
        >
          {title}
        </h2>
        <p className="mt-1 text-[0.875rem] type-meta leading-5 text-text-secondary">{subtitle}</p>
      </div>
      <button
        type="button"
        aria-label="Close picks"
        onClick={onClose}
        className="flex size-11 shrink-0 items-center justify-center rounded-full bg-navy-soft text-brand-navy hover:bg-border-default focus-visible:outline-2 focus-visible:outline-focus"
      >
        <Icon name="close" size={18} color="currentColor" />
      </button>
    </header>
  );
}

const PICK_GRID = "grid min-w-0 grid-cols-2 gap-3 md:grid-cols-3 md:gap-4 lg:grid-cols-4";
const PICK_CELL = "flex min-w-0 [&>article]:h-full [&>article]:w-full";

function Picks({
  title,
  seeAll,
  empty,
  children,
}: {
  title: string;
  seeAll: string;
  empty: string;
  children: ReactNode[];
}) {
  return (
    <section aria-label={title} className="flex min-h-0 flex-1 flex-col">
      <div className="flex shrink-0 items-center justify-between gap-2">
        <h3 className="min-w-0 text-[1rem] type-display leading-[22px] tracking-[-0.3px] text-brand-navy">
          {title}
        </h3>
        <Link
          to={seeAll}
          className="flex min-h-11 shrink-0 items-center gap-1 text-[0.875rem] type-section-title text-brand-navy focus-visible:outline-2 focus-visible:outline-focus"
        >
          See all <Icon name="chevronRight" size={14} color="currentColor" />
        </Link>
      </div>
      <div data-slot="home-sheet-results" className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-1 pb-2">
        {children.length === 0 ? (
          <p className="py-4 text-[0.875rem] type-meta leading-5 text-text-secondary">{empty}</p>
        ) : (
          <div className={PICK_GRID}>{children}</div>
        )}
      </div>
    </section>
  );
}

function FilterCards<T>({
  filters,
  selected,
  onTap,
}: {
  filters: Filter<T>[];
  selected: string | null;
  onTap: (id: string) => void;
}) {
  return (
    <div
      role="group"
      aria-label="Narrow these picks"
      className="rail-scroll flex items-center gap-2 overflow-x-auto py-1 md:flex-wrap md:overflow-visible"
    >
      {filters.map((f) => {
        const on = f.id === selected;
        return (
          <button
            key={f.id}
            type="button"
            aria-pressed={on}
            onClick={() => onTap(f.id)}
            className={cn(
              "flex min-h-11 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full border px-3 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus motion-safe:transition-colors",
              on
                ? "border-transparent bg-selected text-on-selected"
                : "border-border-default bg-white text-brand-navy hover:border-brand-navy/40",
            )}
          >
            <Icon name={f.icon} size={17} color={on ? "currentColor" : "var(--color-brand-navy)"} />
            <span className="text-[0.8125rem] type-section-title leading-[17px] tracking-[-0.2px]">
              {f.label}
            </span>
          </button>
        );
      })}
    </div>
  );
}

/* Browsing workspaces: search, filters and the action stay put while only the results scroll. */
const SHEET_CLASS =
  "flex h-[96dvh] max-h-[96dvh] flex-col overflow-hidden px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:h-[86dvh] md:max-h-[86dvh] md:max-w-[1100px] md:px-7 md:pb-5";

/** The drawer behind Home's "Fast food hacks" card: what are you craving, then picks. */
export function QuickMealSheet({
  hacks,
  budget,
  goal,
  onClose,
}: {
  hacks: HackVM[];
  budget: Budget;
  goal: string | null;
  onClose: () => void;
}) {
  const headingId = useId();
  const navigate = useNavigate();
  const hasGoal = budget.personalised;
  const [filter, setFilter] = useState<string | null>(null);
  const [craving, setCraving] = useState("");

  const filters: Filter<HackVM>[] = [
    {
      id: "near",
      label: "Closest to me",
      icon: "location",
      query: "sort=distance",
      order: (a, b) => (a.distanceMi ?? 99) - (b.distanceMi ?? 99),
    },
    {
      id: "protein",
      label: "High protein",
      icon: "dumbbell",
      query: "protein=30&sort=protein",
      keep: (h) => h.protein >= 30,
      order: (a, b) => b.protein - a.protein,
    },
    ...(hasGoal
      ? [
          {
            id: "fits",
            label: "Fits my day",
            icon: "target",
            query: "fits=1",
            keep: (h) => fitsToday(fitFor(h, budget)),
          } satisfies Filter<HackVM>,
        ]
      : []),
    {
      id: "light",
      label: "Fewest calories",
      icon: "leaf",
      query: "sort=calories",
      order: (a, b) => a.calories - b.calories,
    },
  ];
  const active = filters.find((f) => f.id === filter);
  const picks = pick(hacks, active, hasGoal ? goal : null);

  return (
    <Sheet
      returnFocusSelector='[data-home-action="eat"]'
      labelledBy={headingId}
      closeLabel="Dismiss picks"
      onClose={onClose}
      className={SHEET_CLASS}
    >
      <Heading
        id={headingId}
        title="What are you in the mood for?"
        subtitle="Smarter orders from places near you."
        onClose={onClose}
      />
      <form
        className="relative mb-3 mt-3 shrink-0"
        onSubmit={(event) => {
          event.preventDefault();
          const q = craving.trim();
          if (q) navigate(`/search?${new URLSearchParams({ scope: "hacks", q })}`);
        }}
      >
        <span aria-hidden className="absolute left-4 top-1/2 -translate-y-1/2">
          <Icon name="search" size={20} color="var(--color-brand-navy)" />
        </span>
        <input
          type="search"
          enterKeyHint="search"
          aria-label="I’m craving"
          placeholder="I’m craving..."
          value={craving}
          onChange={(e) => setCraving(e.target.value)}
          className="h-[54px] w-full rounded-full border border-border-default bg-navy-soft pl-[46px] pr-12 text-[1rem] type-item-title text-text-primary placeholder:type-meta placeholder:text-text-secondary focus:border-brand-navy focus:outline-none"
        />
        <button
          type="submit"
          aria-label="Search"
          className="absolute right-1 top-1/2 flex size-11 -translate-y-1/2 items-center justify-center rounded-full"
        >
          <Icon name="chevronRight" size={20} color="var(--color-brand-navy)" />
        </button>
      </form>
      <div className="mb-2 shrink-0">
        <FilterCards filters={filters} selected={filter} onTap={(id) => setFilter(filter === id ? null : id)} />
      </div>
      <Picks
        title={hasGoal ? "Best picks for you" : "Popular picks"}
        seeAll={active ? `/fast-hacks?${active.query}` : "/fast-hacks"}
        empty="Nothing matches that right now. Try another card."
      >
        {picks.map((h) => (
          <div key={h.id} className={PICK_CELL}>
            <DishCard
              layout="stack"
              personalised={hasGoal}
              item={{
                id: h.id,
                image: h.image,
                title: h.title,
                brandName: h.restaurant,
                leadingBadge: h.distanceMi !== null ? `${h.distanceMi} mi` : undefined,
                description: h.description || h.orderScript.join(" · ") || undefined,
                calories: h.calories,
                protein: h.protein,
                fit: fitFor(h, budget),
                to: `/hack/${h.id}`,
              }}
            />
          </div>
        ))}
      </Picks>
    </Sheet>
  );
}

/** The drawer behind Home's "Cook at home" card: picks for the goal, and a recipe of your own. */
export function CookSheet({
  recipes,
  budget,
  goal,
  goalPhrase,
  onClose,
}: {
  recipes: RecipeVM[];
  budget: Budget;
  goal: string | null;
  goalPhrase: string;
  onClose: () => void;
}) {
  const headingId = useId();
  const hasGoal = budget.personalised;
  const [filter, setFilter] = useState<string | null>(null);
  const meal = (r: RecipeVM, m: string) => r.category.toLowerCase() === m;

  const filters: Filter<RecipeVM>[] = [
    {
      id: "protein",
      label: "High protein",
      icon: "dumbbell",
      query: "protein=30&sort=protein",
      keep: (r) => r.protein >= 30,
      order: (a, b) => b.protein - a.protein,
    },
    {
      id: "light",
      label: "Light",
      icon: "leaf",
      query: "sort=calories",
      keep: (r) => r.calories <= 400,
      order: (a, b) => a.calories - b.calories,
    },
    ...(hasGoal
      ? [
          {
            id: "fits",
            label: "Fits my day",
            icon: "target",
            query: "fits=1",
            keep: (r) => fitsToday(fitFor(r, budget)),
          } satisfies Filter<RecipeVM>,
        ]
      : []),
    {
      id: "breakfast",
      label: "Breakfast",
      icon: "mealBreakfast",
      query: "meal=breakfast",
      keep: (r) => meal(r, "breakfast"),
    },
    { id: "lunch", label: "Lunch", icon: "mealLunch", query: "meal=lunch", keep: (r) => meal(r, "lunch") },
    {
      id: "dinner",
      label: "Dinner",
      icon: "mealDinner",
      query: "meal=dinner",
      keep: (r) => meal(r, "dinner"),
    },
  ];
  const active = filters.find((f) => f.id === filter);
  const picks = pick(recipes, active, hasGoal ? goal : null);

  return (
    <Sheet
      returnFocusSelector='[data-home-action="cook"]'
      labelledBy={headingId}
      closeLabel="Dismiss picks"
      onClose={onClose}
      className={SHEET_CLASS}
    >
      <Heading
        id={headingId}
        title="What are you in the mood for?"
        subtitle={
          hasGoal ? `Picked for your ${goalPhrase} goal:` : "Set a goal to get picks made for you."
        }
        onClose={onClose}
      />
      <div className="mb-2 mt-3 shrink-0">
        <FilterCards filters={filters} selected={filter} onTap={(id) => setFilter(filter === id ? null : id)} />
      </div>
      <Picks
        title={hasGoal ? "Picked for you" : "Popular recipes"}
        seeAll={active ? `/recipes?${active.query}` : "/recipes"}
        empty="No recipe matches that. Try another card."
      >
        {picks.map((r) => (
          <div key={r.id} className={PICK_CELL}>
            <DishCard
              layout="stack"
              personalised={hasGoal}
              item={{
                id: r.id,
                image: r.image,
                title: r.title,
                description: r.description || undefined,
                calories: r.calories,
                protein: r.protein,
                fit: fitFor(r, budget),
                to: `/recipes/${r.id}`,
              }}
            />
          </div>
        ))}
      </Picks>
      <Link
        to="/recipes/new"
        className="mt-3 flex h-[52px] w-full shrink-0 items-center justify-center gap-2 rounded-full bg-primary text-[1rem] type-section-title tracking-[-0.3px] text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
      >
        <Icon name="plusSign" size={20} color="currentColor" />
        Create your own recipe
      </Link>
    </Sheet>
  );
}
