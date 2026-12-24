"use client";

import { useEffect, useId, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Link, useNavigate } from "@/lib/nav";
import { Icon, type IconName } from "@/components/Icon";
import { AppImage } from "@/components/AppImage";
import { Sheet } from "@/components/Sheet/Sheet";
import { useIsDesktop, useReducedMotion } from "@/lib/hooks";
import { fitFor, fitsToday, type Budget } from "@/lib/nutrition";
import { logCardToneForMetric } from "@/theme/logCardColors";
import type { HackVM, RecipeVM } from "@/screens/catalog/adapt";

const thousands = (n: number) => Math.round(n).toLocaleString("en-US");

/** `from` on the first frame, then `target`, so a CSS transition draws a ring in from empty. */
function useEnterValue(target: number, from = 0): number {
  const reduce = useReducedMotion();
  const [entered, setEntered] = useState(false);
  useEffect(() => {
    if (entered) return;
    let second = 0;
    const first = requestAnimationFrame(() => {
      second = requestAnimationFrame(() => setEntered(true));
    });
    return () => {
      cancelAnimationFrame(first);
      cancelAnimationFrame(second);
    };
  }, [entered]);
  return reduce || entered ? target : from;
}

/* ------------------------------------------------------------ HomeBoxes */

/**
 * The three squares under the Home heading (forkthis-web `HomeBoxes`): a top-to-bottom gradient and
 * a white outline picture running off the top right.
 */
const HOME_BOXES = [
  {
    id: "today",
    title: "Log your day",
    note: "Eat, drink, move",
    art: "/assets/home/watermark-log.svg",
    top: "#C3E1FB",
    bottom: "#91C3F2",
    ink: "#10346B",
    place: { left: "44.8%", top: "-2.9%", width: "90.5%" },
    fade: 1,
  },
  {
    id: "eat",
    title: "Fast food hacks",
    note: "Quick picks nearby",
    art: "/assets/home/watermark-hacks.svg",
    top: "#FBD77E",
    bottom: "#F2BF51",
    ink: "#754100",
    place: { left: "27.6%", top: "-7.2%", width: "94.8%" },
    fade: 1,
  },
  {
    id: "cook",
    title: "Cook at home",
    note: "Healthy recipes",
    art: "/assets/home/watermark-cook.svg",
    top: "#F9B383",
    bottom: "#EF9864",
    ink: "#6E2E07",
    place: { left: "33.6%", top: "2.2%", width: "73.3%" },
    fade: 0.42,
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
  const phone = !useIsDesktop();
  return (
    <div data-tour="cards" className={cn("grid grid-cols-3 gap-2", className)}>
      {HOME_BOXES.map((box, i) => (
        <button
          key={box.id}
          data-home-action={box.id}
          type="button"
          onClick={(event) => {
            event.currentTarget.focus();
            onPress(box.id);
          }}
          className="mind-card relative flex h-[138px] min-w-0 flex-col justify-end overflow-hidden rounded-[14px] pb-3 pl-2 pr-[7px] text-left transition-transform hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:scale-[0.97] motion-reduce:transition-none md:h-auto md:min-h-44 md:px-5 md:pb-4 md:pt-14"
          style={
            {
              "--i": i,
              color: box.ink,
              background: `linear-gradient(180deg, ${box.top}, ${box.bottom})`,
            } as React.CSSProperties
          }
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- small static SVG art */}
          <img
            src={box.art}
            alt=""
            className="mind-art pointer-events-none absolute max-w-none md:-right-2 md:top-1 md:w-32"
            style={
              { ...(phone ? box.place : {}), ["--fade" as string]: box.fade, opacity: box.fade } as React.CSSProperties
            }
          />
          <span
            aria-hidden
            className="mind-sheen pointer-events-none absolute inset-y-0 left-0 w-[45%] md:hidden"
          />
          <span className="relative min-w-0 max-w-full break-words text-[0.75rem] type-display leading-[15px] tracking-[-0.3px] md:text-lg md:type-section-title md:leading-6 md:tracking-[-0.4px]">
            {box.title}
          </span>
          <span className="relative mt-0.5 min-w-0 max-w-full break-words text-[0.625rem] type-item-title leading-3 tracking-[-0.1px] md:mt-[3px] md:text-sm md:type-meta md:leading-5 md:opacity-80">
            {box.note}
          </span>
        </button>
      ))}
    </div>
  );
}

/* ----------------------------------------------------- TodayProgressCard */

const RADII = [52, 40, 28];

/**
 * Home's "Today's progress" card (forkthis-web `TodayProgressCard`): calories as text with a key
 * for protein and water, and three concentric arcs beside it. The whole card opens Track.
 */
export function TodayProgressCard({
  budget,
  phone = false,
  guest = false,
}: {
  budget: Budget;
  /** The phone rail's first card: 184 tall with the full-size rings. */
  phone?: boolean;
  /** Nobody's day yet: an invitation and empty ring tracks. */
  guest?: boolean;
}) {
  const entered = useEnterValue(1);
  const calories = Math.round(budget.calories.consumed);
  const calorieGoal = Math.round(budget.calories.goal);
  const protein = Math.round(budget.protein.consumed);
  const proteinGoal = Math.round(budget.protein.goal);
  const water = Math.round(budget.water.consumed);
  const waterGoal = Math.round(budget.water.goal);
  const left = calorieGoal - calories;
  const share = (value: number, goal: number) =>
    goal === 0 ? 0 : Math.min(1, Math.max(0, value / goal));
  const colors = {
    calories: logCardToneForMetric("calories").accent,
    protein: logCardToneForMetric("protein").accent,
    water: logCardToneForMetric("water").accent,
  };
  const arcs = [
    { share: share(calories, calorieGoal), color: colors.calories },
    { share: share(protein, proteinGoal), color: colors.protein },
    { share: share(water, waterGoal), color: colors.water },
  ];

  return (
    <div
      className={cn(
        "relative flex items-center gap-3 p-[18px]",
        phone
          ? "h-[184px] rounded-[18px] border border-border-default bg-white shadow-food-card"
          : "panel min-h-[184px] shadow-[0_8px_20px_rgb(20_27_52/0.07)]",
      )}
    >
      <div className="min-w-0 flex-1">
        <h2
          className={cn(
            "whitespace-nowrap text-base type-section-title leading-6 text-brand-navy",
            phone && "tracking-[-1px]",
          )}
        >
          <Link
            to="/track"
            className="after:absolute after:inset-0 after:rounded-[inherit] focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-focus"
          >
            Today’s progress
          </Link>
        </h2>
        {guest ? (
          <p className="mt-3 text-[0.875rem] type-meta leading-[19px] tracking-[-0.2px] text-text-secondary">
            Create an account to track your day.
          </p>
        ) : (
          <>
            <p className="mt-3 text-xs leading-4 text-text-secondary">Calories</p>
            <p
              data-testid="home-progress-total"
              className={cn(
                "whitespace-nowrap leading-7 text-accent-ink",
                phone
                  ? "text-[length:min(1.375rem,5.4vw)] type-display tracking-[-1.1px]"
                  : "text-[1.125rem] type-row-figure tabular-nums tracking-[-1px] sm:text-[1.375rem] lg:text-[1.125rem] 2xl:text-[1.375rem]",
              )}
            >
              <span className="text-text-secondary">
                {thousands(calories)} / {thousands(calorieGoal)}
              </span>
              kcal
            </p>
            <p className="text-[0.8125rem] leading-[17px] text-text-secondary">
              {left >= 0
                ? `${thousands(left)}kcal remaining today`
                : `${thousands(-left)}kcal over today`}
            </p>
            <ul className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-xs type-meta leading-4 tabular-nums text-text-secondary">
              <li className="flex items-center gap-1.5">
                <span
                  aria-hidden
                  className="size-2 rounded-full"
                  style={{ background: colors.protein }}
                />
                Protein {protein}/{proteinGoal}g
              </li>
              <li className="flex items-center gap-1.5">
                <span aria-hidden className="size-2 rounded-full" style={{ background: colors.water }} />
                Water {water}/{waterGoal}oz
              </li>
            </ul>
          </>
        )}
      </div>
      <svg
        viewBox="0 0 120 120"
        role="img"
        aria-label={
          guest
            ? "No progress yet"
            : `Calories ${calories} of ${calorieGoal}, protein ${protein} of ${proteinGoal}, water ${water} of ${waterGoal}`
        }
        className={cn(
          "shrink-0 -rotate-90",
          phone ? "size-[120px]" : "size-24 sm:size-[120px] lg:size-[88px] 2xl:size-[120px]",
        )}
      >
        {arcs.map((arc, i) => {
          const length = 2 * Math.PI * RADII[i];
          if (guest)
            return (
              <circle
                key={RADII[i]}
                cx={60}
                cy={60}
                r={RADII[i]}
                fill="none"
                stroke={arc.color}
                strokeOpacity={0.14}
                strokeWidth={10}
              />
            );
          return arc.share === 0 ? null : (
            <circle
              key={RADII[i]}
              cx={60}
              cy={60}
              r={RADII[i]}
              fill="none"
              stroke={arc.color}
              strokeWidth={10}
              strokeLinecap="round"
              strokeDasharray={`${length * arc.share * entered} ${length}`}
              className="transition-[stroke-dasharray] duration-1000 ease-out motion-reduce:transition-none"
            />
          );
        })}
      </svg>
    </div>
  );
}

/* ------------------------------------------------------- HomeMetricRail */

const RING = 48;
const STROKE = 4;
const R = (RING - STROKE) / 2;
const CIRC = 2 * Math.PI * R;

function MetricRing({
  share,
  color,
  icon,
}: {
  share: number | null;
  color: string;
  icon: IconName;
}) {
  const drawn = useEnterValue(share ?? 0);
  if (share === null) {
    return (
      <span
        aria-hidden
        className="flex items-center justify-center rounded-full"
        style={{
          width: RING,
          height: RING,
          backgroundColor: `color-mix(in srgb, ${color} 14%, transparent)`,
        }}
      >
        <Icon name={icon} size={18} color={color} />
      </span>
    );
  }
  return (
    <span
      aria-hidden
      className="relative flex items-center justify-center"
      style={{ width: RING, height: RING }}
    >
      <svg width={RING} height={RING} className="absolute inset-0 -rotate-90">
        <circle
          cx={RING / 2}
          cy={RING / 2}
          r={R}
          fill="none"
          strokeWidth={STROKE}
          stroke={color}
          opacity={0.16}
        />
        <circle
          cx={RING / 2}
          cy={RING / 2}
          r={R}
          fill="none"
          strokeWidth={STROKE}
          stroke={color}
          strokeLinecap="round"
          strokeDasharray={CIRC}
          strokeDashoffset={CIRC * (1 - Math.min(1, Math.max(0, drawn)))}
        />
      </svg>
      <Icon name={icon} size={18} color={color} />
    </span>
  );
}

export interface HomeMetric {
  id: string;
  icon: IconName;
  label: string;
  value: string;
  unit: string;
  sub: string;
  /** null when there is no goal to measure against. */
  fraction: number | null;
  color: string;
}

function MetricCard({ metric, locked }: { metric: HomeMetric; locked: boolean }) {
  const share = locked
    ? 0
    : metric.fraction === null
      ? null
      : Math.min(1, Math.max(0, metric.fraction));
  const value = locked ? "–" : metric.value;
  const unit = locked ? "" : metric.unit;
  const sub = locked ? "Create an account" : metric.sub;
  const gap = unit && !unit.startsWith("%") ? " " : "";
  return (
    <Link
      to="/track"
      data-testid={`home-metric-${metric.id}`}
      aria-label={`${metric.label} ${value}${gap}${unit}, ${sub}`.replace(/\s+/g, " ")}
      className="tap-44 relative flex h-[184px] w-[156px] shrink-0 snap-start flex-col rounded-[18px] border border-border-default bg-white p-4 shadow-food-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
    >
      <span className="flex items-start">
        <MetricRing share={share} color={metric.color} icon={metric.icon} />
        <span className="flex-1" />
        {share !== null && !locked && (
          <span
            className="text-[0.8125rem] type-button leading-4 tabular-nums"
            style={{ color: metric.color }}
          >
            {Math.round(share * 100)}%
          </span>
        )}
      </span>
      <span className="flex-1" />
      <span className="text-[0.75rem] leading-4 tracking-[0.96px] text-text-secondary">
        {metric.label}
      </span>
      <span className="mt-0.5 truncate text-[1.75rem] type-numeral leading-8 tracking-[-1.2px] tabular-nums text-brand-navy">
        {value}
        {unit && (
          <span
            className={cn(
              "text-[0.875rem] type-button tracking-[-0.3px] text-text-secondary",
              gap && "ml-1",
            )}
          >
            {unit}
          </span>
        )}
      </span>
      <span className="mt-0.5 truncate text-[0.75rem] leading-4 tracking-[-0.2px] text-text-secondary">
        {sub}
      </span>
    </Link>
  );
}

/** The progress card, then a card per metric, in one sideways row that peeks the next card. */
export function HomeMetricRail({
  progress,
  metrics,
  locked,
}: {
  progress: ReactNode;
  metrics: HomeMetric[];
  locked: boolean;
}) {
  return (
    <div
      data-testid="home-progress-rail"
      className="rail-scroll -mx-5 flex snap-x items-stretch gap-2.5 overflow-x-auto px-5 pb-4 pt-3 max-md:-mb-6 max-md:-mt-4"
      style={{ scrollPaddingInline: 20 }}
    >
      <div className="w-[min(calc(100vw-76px),360px)] min-w-[300px] shrink-0 snap-start">
        {progress}
      </div>
      {metrics.map((m) => (
        <MetricCard key={m.id} metric={m} locked={locked} />
      ))}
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

const SHOWN = 6;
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

function Heading({ id, title, subtitle }: { id: string; title: string; subtitle: string }) {
  return (
    <header className="pt-4">
      <h2
        id={id}
        className="text-[1.5rem] type-display leading-[30px] tracking-[-0.9px] text-brand-navy"
      >
        {title}
      </h2>
      <p className="mt-1 text-[0.875rem] type-meta leading-5 tracking-[-0.2px] text-text-secondary">
        {subtitle}
      </p>
    </header>
  );
}

function MiniCard({
  to,
  image,
  title,
  line,
  meta,
}: {
  to: string;
  image: string;
  title: string;
  line: string;
  meta: string;
}) {
  return (
    <Link
      to={to}
      className="block w-[148px] shrink-0 rounded-[20px] border border-border-default bg-white px-2.5 pb-3 pt-2.5 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus md:w-auto md:min-w-0 md:p-4"
    >
      <div className="mx-auto size-24 overflow-hidden bg-food-photo-bg md:size-32">
        <AppImage
          src={image}
          alt=""
          sizes="(min-width: 768px) 128px, 96px"
          className={cn(
            "size-full",
            image.startsWith("/img/") ? "object-contain mix-blend-multiply" : "object-cover",
          )}
        />
      </div>
      <span className="mt-2 block truncate text-[0.875rem] type-section-title leading-[18px] tracking-[-0.3px] text-text-primary md:overflow-visible md:whitespace-normal">
        {title}
      </span>
      <span className="block truncate text-[0.75rem] type-meta leading-4 text-text-secondary md:overflow-visible md:whitespace-normal">
        {line}
      </span>
      <span className="mt-1 block truncate text-[0.75rem] type-section-title leading-4 tracking-[-0.2px] text-brand-navy">
        {meta}
      </span>
    </Link>
  );
}

const RAIL =
  "rail-scroll -mx-5 flex overflow-x-auto px-5 md:mx-0 md:grid md:grid-cols-3 md:overflow-visible md:px-0 xl:grid-cols-4";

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
    <section aria-label={title}>
      <div className="flex items-center justify-between">
        <h3 className="text-[1rem] type-display leading-[22px] tracking-[-0.3px] text-brand-navy">
          {title}
        </h3>
        <Link
          to={seeAll}
          className="flex min-h-11 items-center text-[0.875rem] type-section-title text-brand-navy"
        >
          See all
        </Link>
      </div>
      {children.length === 0 ? (
        <p className="py-2 text-[0.875rem] type-meta leading-5 text-text-secondary">{empty}</p>
      ) : (
        <div className={cn(RAIL, "items-start gap-2.5")}>{children}</div>
      )}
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
    <div role="group" aria-label="Narrow these picks" className={cn(RAIL, "items-stretch gap-2")}>
      {filters.map((f) => {
        const on = f.id === selected;
        return (
          <button
            key={f.id}
            type="button"
            aria-pressed={on}
            onClick={() => onTap(f.id)}
            className={cn(
              "flex min-h-[76px] min-w-24 shrink-0 flex-col items-start justify-between gap-2 whitespace-nowrap rounded-[18px] p-3 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus md:min-h-28 md:min-w-0 md:p-4",
              on ? "bg-selected text-on-selected" : "bg-navy-soft text-text-primary",
            )}
          >
            <Icon
              name={f.icon}
              size={20}
              color={on ? "currentColor" : "var(--color-brand-navy)"}
            />
            <span className="text-[0.8125rem] type-section-title leading-[17px] tracking-[-0.2px]">
              {f.label}
            </span>
          </button>
        );
      })}
    </div>
  );
}

const SHEET_CLASS =
  "[&>span:first-child]:w-8 [&>span:first-child]:bg-text-secondary md:max-w-4xl md:px-8 md:pb-8 lg:max-w-5xl";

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
      />
      <form
        className="relative mb-4 mt-3"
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
      <Picks
        title={hasGoal ? "Best picks for you" : "Popular picks"}
        seeAll={active ? `/fast-hacks?${active.query}` : "/fast-hacks"}
        empty="Nothing matches that right now. Try another card."
      >
        {picks.map((h) => (
          <MiniCard
            key={h.id}
            to={`/hack/${h.id}`}
            image={h.image}
            title={h.title}
            line={h.restaurant}
            meta={`${h.calories}kcal · ${h.protein}g`}
          />
        ))}
      </Picks>
      <div className="mt-4">
        <FilterCards
          filters={filters}
          selected={filter}
          onTap={(id) => setFilter(filter === id ? null : id)}
        />
      </div>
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
      />
      <div className="mt-2">
        <Picks
          title={hasGoal ? "Picked for you" : "Popular recipes"}
          seeAll={active ? `/recipes?${active.query}` : "/recipes"}
          empty="No recipe matches that. Try another card."
        >
          {picks.map((r) => (
            <MiniCard
              key={r.id}
              to={`/recipes/${r.id}`}
              image={r.image}
              title={r.title}
              line={r.description}
              meta={`${r.calories}kcal · ${r.protein}g`}
            />
          ))}
        </Picks>
      </div>
      <div className="my-4">
        <FilterCards
          filters={filters}
          selected={filter}
          onTap={(id) => setFilter(filter === id ? null : id)}
        />
      </div>
      <Link
        to="/recipes/new"
        className="flex h-[54px] w-full items-center justify-center gap-2 rounded-full bg-primary text-[1rem] type-section-title tracking-[-0.3px] text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
      >
        <Icon name="plusSign" size={20} color="currentColor" />
        Create your own recipe
      </Link>
    </Sheet>
  );
}
