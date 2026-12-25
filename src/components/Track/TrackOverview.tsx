"use client";

import { useId, useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import { Icon, type IconName } from "@/components/Icon";
import { Link, useNavigate } from "@/lib/nav";
import { useIsDesktop } from "@/lib/hooks";
import { useActivity, useMedications, useWeight } from "@/lib/store";
import { dayCalories, dayProtein, dayWaterOz, useTrackDays, type TrackDay } from "@/lib/track";
import { cn } from "@/lib/utils";
import { useBodyLog } from "./bodyLog";
import { CardHandle, CardOrder, dropProps, useCardOrder } from "./cardOrder";
import { IdeasButton } from "./Ideas";
import { HalfGauge, WeekColumns } from "./OverviewParts";
import { SheetFrame, useLogSheet, type LogTab } from "./LogSheet";
import {
  DonutChart,
  PieSlices,
  RingsChart,
  RunningTotalChart,
  WeightLineChart,
} from "@/components/Charts/TrackCharts";

export const fmt = (n: number) => Math.round(n).toLocaleString("en-US");

/* ----------------------------------------------------------- which widgets */

export const OVERVIEW_KEYS = [
  "calories",
  "protein",
  "water",
  "activity",
  "limits",
  "weight",
  "medication",
  "steps",
  "sleep",
  "mood",
] as const;
export type OverviewKey = (typeof OVERVIEW_KEYS)[number];
const LABEL: Record<OverviewKey, string> = {
  calories: "Calories",
  protein: "Macros",
  water: "Water",
  activity: "Activity",
  limits: "Daily limits",
  weight: "Weight",
  medication: "Medication",
  steps: "Steps",
  sleep: "Sleep",
  mood: "How do you feel?",
};
const STORE_KEY = "forkthis.track.overview";
const listeners = new Set<() => void>();

const readKeys = (): string => {
  try {
    return localStorage.getItem(STORE_KEY) ?? "";
  } catch {
    return "";
  }
};
const subscribe = (cb: () => void) => {
  listeners.add(cb);
  window.addEventListener("storage", cb);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", cb);
  };
};

/** Which overview widgets are shown (persisted in this browser). */
function useVisibleKeys(): [Set<OverviewKey>, (next: OverviewKey[]) => void] {
  const raw = useSyncExternalStore(subscribe, readKeys, () => "");
  const set = useMemo(() => {
    if (!raw) return new Set<OverviewKey>(OVERVIEW_KEYS);
    const keys = raw
      .split(",")
      .filter((k): k is OverviewKey => (OVERVIEW_KEYS as readonly string[]).includes(k));
    return new Set<OverviewKey>(keys);
  }, [raw]);
  const write = (next: OverviewKey[]) => {
    try {
      localStorage.setItem(STORE_KEY, next.join(",") || "none");
    } catch {
      /* storage unavailable: the choice just won't persist */
    }
    listeners.forEach((l) => l());
  };
  return [raw === "none" ? new Set() : set, write];
}

/* --------------------------------------------------------------- the card */

function Log({ tab, label }: { tab: LogTab; label: string }) {
  const logs = useLogSheet();
  return (
    <button
      type="button"
      onClick={() => logs.open(tab)}
      aria-label={label}
      className="tap-44 relative flex h-8 shrink-0 items-center rounded-full border border-border-default bg-white px-3 text-[12px] type-button-secondary text-text-primary hover:border-text-neutral-400"
    >
      Log
    </button>
  );
}

export interface Stat {
  label: string;
  value: string;
  unit?: string;
  note?: string;
  tone?: "warn";
}

export type StatusTone = "limit" | "goal" | "done";
export interface CardStatus {
  tone: StatusTone;
  label: string;
}
const STATUS_BORDER: Record<StatusTone, string> = {
  limit: "border-error-red/60 bg-error-soft/40",
  goal: "border-status-over/60 bg-missed-dose-surface/40",
  done: "border-teal-500/50 bg-positive/50",
};
const STATUS_BADGE: Record<StatusTone, string> = {
  limit: "bg-error-soft text-error-ink",
  goal: "bg-missed-dose-surface text-badge-apricot-text",
  done: "bg-positive text-positive-ink",
};
const STATUS_ICON: Record<StatusTone, IconName> = {
  limit: "alert",
  goal: "arrowUpSmall",
  done: "checkCircle",
};

export function WidgetCard({
  title,
  icon,
  color = "var(--color-brand-navy)",
  subtitle,
  action,
  onHide,
  children,
  stats,
  className,
  heightClass = "h-[clamp(11rem,30vw,16rem)]",
  insights,
  status,
}: {
  title: string;
  icon?: IconName;
  color?: string;
  subtitle?: string;
  action?: ReactNode;
  onHide?: () => void;
  children: ReactNode;
  stats?: Stat[];
  className?: string;
  heightClass?: string;
  /** Insights metric this card opens (`/track/insights/<metric>`); adds the expand button. */
  insights?: string;
  status?: CardStatus;
}) {
  const id = useId();
  const navigate = useNavigate();
  const order = useCardOrder();
  const to = insights
    ? insights.startsWith("/")
      ? insights
      : `/track/insights/${insights}`
    : null;
  return (
    <section
      {...dropProps(order, title)}
      aria-labelledby={id}
      data-status={status?.tone}
      tabIndex={to ? 0 : undefined}
      onClick={
        to
          ? (e) => {
              if (!(e.target as HTMLElement).closest("button, a, input, select")) navigate(to);
            }
          : undefined
      }
      onKeyDown={
        to
          ? (e) => {
              if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) {
                e.preventDefault();
                navigate(to);
              }
            }
          : undefined
      }
      className={cn(
        "panel flex min-w-0 flex-col gap-3 p-4",
        status && STATUS_BORDER[status.tone],
        to && "cursor-pointer focus-visible:outline-2 focus-visible:outline-brand-navy",
        className,
      )}
    >
      <header className="flex items-center gap-2">
        {icon && (
          <span
            aria-hidden
            className="flex size-7 shrink-0 items-center justify-center rounded-full"
            style={{ backgroundColor: `color-mix(in srgb, ${color} 14%, white)` }}
          >
            <Icon name={icon} size={14} color={color} />
          </span>
        )}
        <div className="min-w-0 flex-1">
          <h3 id={id} className="break-words text-[15px] type-section-title leading-5 text-brand-navy">
            {title}
          </h3>
          {subtitle && (
            <p className="truncate text-[12px] type-meta text-text-secondary">{subtitle}</p>
          )}
        </div>
        {action}
        {order && <CardHandle title={title} to={to} onHide={onHide} />}
        {!order && to && (
          <Link
            to={to}
            aria-label={`View ${title} details`}
            className="tap-44 relative flex size-8 shrink-0 items-center justify-center rounded-full text-brand-navy hover:bg-navy-soft"
          >
            <Icon name="expand" size={16} color="currentColor" />
          </Link>
        )}
        {!order && onHide && (
          <button
            type="button"
            onClick={onHide}
            aria-label={`Hide ${title}`}
            title={`Hide ${title}`}
            className="tap-44 relative flex size-8 shrink-0 items-center justify-center rounded-full text-brand-navy hover:bg-navy-soft"
          >
            <Icon name="eye" size={16} color="currentColor" />
          </button>
        )}
      </header>
      {status && (
        <p
          data-testid="panel-status"
          className={cn(
            "flex items-center gap-2 rounded-xl px-3 py-2 text-[13px] leading-5 type-button",
            STATUS_BADGE[status.tone],
          )}
        >
          <Icon name={STATUS_ICON[status.tone]} size={15} color="currentColor" />
          {status.label}
        </p>
      )}
      <div className={cn("min-w-0", heightClass)}>{children}</div>
      {stats && stats.length > 0 && (
        <dl className="grid grid-cols-[repeat(auto-fit,minmax(5.5rem,1fr))] gap-x-4 gap-y-3 border-t border-border-divider pt-3">
          {stats.map((s) => (
            <div key={s.label} className="min-w-0">
              <dt className="truncate text-[12px] type-meta uppercase tracking-[0.04em] text-text-secondary">
                {s.label}
              </dt>
              <dd className="mt-0.5">
                <span
                  className={cn(
                    "text-[22px] leading-6 type-row-figure tabular-nums",
                    s.tone === "warn" ? "text-error-red" : "text-brand-navy",
                  )}
                >
                  {s.value}
                </span>
                {s.unit && <span className="ml-1 text-[12px] text-text-secondary">{s.unit}</span>}
                {s.note && (
                  <span className="block truncate text-[12px] type-meta text-text-secondary">
                    {s.note}
                  </span>
                )}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  );
}

export function Empty({ children, icon = "plusSign" }: { children: ReactNode; icon?: IconName }) {
  return (
    <div className="relative flex size-full min-h-36 overflow-hidden rounded-2xl border border-dashed border-border-default bg-[linear-gradient(180deg,white_0%,var(--color-brand-warm-gray)_100%)] px-4 text-center text-[13px] text-text-secondary">
      <div aria-hidden className="absolute inset-x-4 bottom-4 top-4 opacity-55">
        <span className="absolute inset-x-0 top-1/4 border-t border-border-divider" />
        <span className="absolute inset-x-0 top-1/2 border-t border-border-divider" />
        <span className="absolute inset-x-0 top-3/4 border-t border-border-divider" />
        {[
          ["10%", "24%"],
          ["27%", "42%"],
          ["44%", "31%"],
          ["61%", "56%"],
          ["78%", "38%"],
        ].map(([l, h]) => (
          <span
            key={l}
            className="absolute bottom-0 w-[9%] rounded-t-md bg-navy-100"
            style={{ left: l, height: h }}
          />
        ))}
      </div>
      <div className="relative m-auto flex max-w-[19rem] flex-col items-center gap-1 rounded-2xl border border-white/80 bg-white/90 px-4 py-3 shadow-sm backdrop-blur-[2px]">
        <span
          aria-hidden
          className="mb-1 flex size-8 items-center justify-center rounded-full bg-navy-soft text-brand-navy"
        >
          <Icon name={icon} size={14} color="currentColor" />
        </span>
        {children}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ charts */

export const MEALS = ["Breakfast", "Lunch", "Dinner", "Snack"] as const;
const MEAL_FILL: Record<(typeof MEALS)[number], string> = {
  Breakfast: "var(--color-orange-300)",
  Lunch: "var(--color-accent-graphic)",
  Dinner: "var(--color-orange-800)",
  Snack: "var(--color-orange-900)",
};
export const MACRO_FILL = {
  protein: "var(--color-brand-navy)",
  carbs: "var(--color-accent)",
  fat: "var(--color-metric-teal)",
} as const;
const ACTIVITY_FILL = [
  "var(--color-brand-navy)",
  "var(--color-brand-navy)",
  "var(--color-badge-gold)",
  "var(--color-navy-400)",
];

const hourOf = (iso: string) => {
  const d = new Date(iso);
  return d.getHours() + d.getMinutes() / 60;
};

/* --------------------------------------------------------------- the grid */

export function useToday(): TrackDay | undefined {
  const { days } = useTrackDays(1);
  return days[days.length - 1];
}

function CaloriesByMeal({
  day,
  onHide,
  status,
}: {
  day: TrackDay;
  onHide: () => void;
  status?: CardStatus;
}) {
  const eaten = dayCalories(day);
  const parts = MEALS.map((m) => ({
    key: m,
    value: day.meals.filter((x) => x.mealType === m).reduce((s, x) => s + x.calories, 0),
    fill: MEAL_FILL[m],
  }));
  return (
    <WidgetCard
      title="Calories by Meal"
      icon="fire"
      color="var(--color-accent-graphic)"
      subtitle="Today’s intake by meal"
      action={<Log tab="meal" label="Log a meal" />}
      stats={[
        { label: "Meals", value: String(day.meals.length) },
        { label: "Goal", value: fmt(day.calorieGoal), unit: "kcal" },
      ]}
      insights="calories"
      status={status}
      onHide={onHide}
      heightClass="h-auto min-h-[9.75rem] space-y-3"
      className="@5xl:col-span-3"
    >
      {eaten === 0 ? (
        <Empty>Log a meal to see how today is split.</Empty>
      ) : (
        <>
          <div className="flex flex-col items-center justify-center">
            <DonutChart
              parts={parts}
              size={118}
              thickness={17}
              unit="kcal"
              partName={(k) => k}
              overflow={{
                value: eaten,
                target: day.calorieGoal,
                color: "var(--color-accent-graphic)",
              }}
              label={`Calories by meal: ${parts
                .filter((p) => p.value > 0)
                .map((p) => `${p.key} ${fmt(p.value)} kcal`)
                .join(", ")}`}
            >
              <span className="text-[22px] leading-none type-row-figure tabular-nums text-brand-navy">
                {fmt(eaten)}
              </span>
              <span className="text-[11px] text-text-secondary">kcal</span>
            </DonutChart>
          </div>
          <ul aria-label="Calories by meal" className="mt-3 space-y-1 text-[12px]">
            {parts
              .filter((p) => p.value > 0)
              .map((p) => (
                <li key={p.key} className="flex items-center gap-2">
                  <span
                    aria-hidden
                    className="size-2 shrink-0 rounded-full"
                    style={{ backgroundColor: p.fill }}
                  />
                  <span className="min-w-0 flex-1 truncate text-text-primary">{p.key}</span>
                  <span className="shrink-0 tabular-nums text-text-secondary">
                    {fmt(p.value)} · {Math.round((p.value / eaten) * 100)}%
                  </span>
                </li>
              ))}
          </ul>
        </>
      )}
    </WidgetCard>
  );
}

function CaloriesThroughDay({
  day,
  onHide,
  status,
}: {
  day: TrackDay;
  onHide: () => void;
  status?: CardStatus;
}) {
  return (
    <WidgetCard
      title="Calories through the day"
      insights="calories"
      status={status}
      icon="fire"
      color="var(--color-accent-graphic)"
      subtitle="Running total after each meal"
      onHide={onHide}
      action={
        <>
          <IdeasButton />
          <Log tab="meal" label="Log a meal" />
        </>
      }
      heightClass="h-[9.75rem]"
      className="@2xl:order-last @2xl:col-span-2 @5xl:order-none @5xl:col-span-6"
      stats={[
        { label: "Eaten", value: fmt(dayCalories(day)), unit: "kcal" },
        { label: "Goal", value: fmt(day.calorieGoal), unit: "kcal" },
        { label: "Meals", value: String(day.meals.length) },
      ]}
    >
      {day.meals.length === 0 ? (
        <Empty>Your running total will build here as you log.</Empty>
      ) : (
        <RunningTotalChart
          events={day.meals.map((m) => ({
            t: hourOf(m.loggedAt),
            amount: m.calories,
            fill: MEAL_FILL[m.mealType as (typeof MEALS)[number]] ?? MEAL_FILL.Snack,
          }))}
          start={Math.min(6, ...day.meals.map((m) => hourOf(m.loggedAt)))}
          end={Math.max(21, ...day.meals.map((m) => hourOf(m.loggedAt)))}
          goal={day.calorieGoal}
          color="var(--color-accent-graphic)"
          unit="kcal"
          label={`Calories eaten through the day: ${fmt(dayCalories(day))} of ${fmt(day.calorieGoal)} kcal`}
        />
      )}
    </WidgetCard>
  );
}

function Macros({
  day,
  onHide,
  status,
}: {
  day: TrackDay;
  onHide: () => void;
  status?: CardStatus;
}) {
  const goals = {
    protein: day.proteinGoal,
    carbs: Math.round(day.calorieGoal * 0.1124),
    fat: Math.round(day.calorieGoal * 0.0371),
  };
  const vals = {
    protein: dayProtein(day),
    carbs: day.meals.reduce((s, m) => s + m.carbs, 0),
    fat: day.meals.reduce((s, m) => s + m.fat, 0),
  };
  const rows = (["protein", "carbs", "fat"] as const).map((k) => ({
    key: k,
    name: { protein: "Protein", carbs: "Carbs", fat: "Fat" }[k],
    value: vals[k],
    target: goals[k],
    fill: MACRO_FILL[k],
  }));
  return (
    <WidgetCard
      title="Macros"
      icon="riceBowl"
      color="var(--color-brand-navy)"
      subtitle="Against your daily goals"
      action={<Log tab="macros" label="Log macros" />}
      insights="protein"
      status={status}
      onHide={onHide}
      heightClass="h-auto min-h-[9.75rem] space-y-3"
      className="@2xl:@max-5xl:col-span-1 @5xl:col-span-3"
    >
      <div className="flex items-center justify-center">
        <RingsChart
          rows={rows}
          size={138}
          label={`Macros against goals: ${rows.map((r) => `${r.name} ${fmt(r.value)} of ${fmt(r.target)} g`).join(", ")}`}
        />
      </div>
      <ul aria-label="Macros against goals" className="mt-3 space-y-1 text-[12px]">
        {rows.map((r) => (
          <li key={r.key} className="flex items-center gap-2">
            <span
              aria-hidden
              className="size-2 shrink-0 rounded-full"
              style={{ backgroundColor: r.fill }}
            />
            <span className="flex-1 text-text-primary">{r.name}</span>
            <span className="tabular-nums text-text-secondary">
              {fmt(r.value)} / {fmt(r.target)}g
            </span>
          </li>
        ))}
      </ul>
    </WidgetCard>
  );
}

function Water({
  day,
  onHide,
  status,
}: {
  day: TrackDay;
  onHide: () => void;
  status?: CardStatus;
}) {
  const oz = dayWaterOz(day);
  const goal = day.waterGoalOz;
  const { days } = useTrackDays(7);
  const drinks = day.hydration.filter((h) => h.ounces > 0).length;
  return (
    <WidgetCard
      title="Water"
      insights="water"
      status={status}
      icon="droplet"
      color="var(--color-brand-navy)"
      subtitle="Last 7 days against your goal"
      onHide={onHide}
      action={<Log tab="water" label="Log water" />}
      heightClass="h-[8.75rem]"
      className="@5xl:col-span-5"
      stats={[
        { label: "Drank today", value: fmt(oz), unit: "oz" },
        { label: "Daily goal", value: fmt(goal), unit: "oz" },
        oz >= goal ? { label: "To goal", value: "Reached" } : { label: "To goal", value: fmt(goal - oz), unit: "oz" },
        { label: "Drinks", value: String(drinks) },
      ]}
    >
      <WeekColumns
        points={days.map((d) => ({ label: weekday(d.date), value: dayWaterOz(d) || null }))}
        goal={goal}
        color="var(--color-water)"
        unit="oz"
        label="Water over the last seven days"
      />
    </WidgetCard>
  );
}

function Activity({ onHide, status }: { onHide: () => void; status?: CardStatus }) {
  const a = useActivity();
  const slices = a.todayEntries.map((e, i) => ({
    key: `${e.id}`,
    name: e.name,
    value: e.minutes,
    fill: ACTIVITY_FILL[i % ACTIVITY_FILL.length],
  }));
  return (
    <WidgetCard
      title="Activity"
      insights="activity"
      status={status}
      icon="walking"
      color="var(--color-accent-graphic)"
      subtitle="Minutes by activity"
      onHide={onHide}
      action={<Log tab="activity" label="Log activity" />}
      heightClass="h-[8.75rem]"
      className="@5xl:col-span-4"
      stats={[
        { label: "Active", value: String(a.todayMinutes), unit: "min" },
        { label: "Burned", value: fmt(a.todayCalories), unit: "kcal" },
        { label: "Goal", value: String(a.goalMinutes), unit: "min" },
      ]}
    >
      {slices.length === 0 ? (
        <Empty icon="walking">Log an activity to see where your minutes went.</Empty>
      ) : (
        <PieSlices
          slices={slices.map((x) => ({
            key: x.key,
            name: x.name,
            value: x.value,
            fill: x.fill,
            text: `${x.value} min`,
          }))}
          label={`Active minutes by activity: ${slices.map((x) => `${x.name} ${x.value} min`).join(", ")}`}
        />
      )}
    </WidgetCard>
  );
}

function WeightWidget({ onHide, status }: { onHide: () => void; status?: CardStatus }) {
  const w = useWeight();
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    return {
      label: d.toLocaleDateString("en-US", { weekday: "short" }).slice(0, 3),
      v: w.readings.find((r) => r.date === key)?.pounds ?? null,
    };
  });
  const real = days.filter((d) => d.v !== null) as { label: string; v: number }[];
  const latest = real.length ? real[real.length - 1].v : null;
  const change = real.length > 1 ? real[real.length - 1].v - real[0].v : null;
  return (
    <WidgetCard
      title="Weight"
      insights="weight"
      status={status}
      icon="weightScale"
      color="var(--color-brand-navy)"
      subtitle="The week’s readings against their average"
      onHide={onHide}
      action={<Log tab="weight" label="Log weight" />}
      heightClass="h-[8.75rem]"
      className="@5xl:col-span-5"
      stats={[
        { label: "Latest", value: latest === null ? "—" : latest.toFixed(1), unit: "lb" },
        {
          label: "Change",
          value: change === null ? "—" : `${change > 0 ? "+" : "−"}${Math.abs(change).toFixed(1)}`,
          unit: "lb",
        },
        { label: "Weighed", value: `${real.length} of 7` },
      ]}
    >
      {real.length === 0 ? (
        <Empty icon="weightScale">Log a weigh-in to see your week here.</Empty>
      ) : (
        <WeightLineChart
          data={days.map((d) => ({ label: d.label, value: d.v }))}
          color="var(--color-brand-navy)"
          unit="lb"
          label="Weight this week"
        />
      )}
    </WidgetCard>
  );
}

function DailyLimits({
  day,
  onHide,
  status,
}: {
  day: TrackDay;
  onHide: () => void;
  status?: CardStatus;
}) {
  const fat = day.meals.reduce((s, m) => s + m.fat, 0);
  const fatGoal = Math.round(day.calorieGoal * 0.0371);
  const rows = [
    {
      key: "fat",
      label: "Fat",
      value: fat,
      limit: fatGoal,
      unit: "g",
      color: "var(--color-metric-teal)",
      known: day.meals.length > 0,
    },
    {
      key: "sugar",
      label: "Sugar",
      value: 0,
      limit: 50,
      unit: "g",
      color: "var(--color-accent)",
      known: false,
    },
    {
      key: "addedSugar",
      label: "Added sugar",
      value: 0,
      limit: 25,
      unit: "g",
      color: "var(--color-accent)",
      known: false,
    },
    {
      key: "sodium",
      label: "Sodium",
      value: 0,
      limit: 2300,
      unit: "mg",
      color: "var(--color-navy-400)",
      known: false,
    },
  ];
  return (
    <WidgetCard
      title="Daily limits"
      insights="fat"
      status={status}
      icon="shield"
      color="var(--color-brand-navy)"
      subtitle={day.meals.length === 0 ? "Waiting for your first meal" : "Within recorded limits"}
      action={<Log tab="macros" label="Log food" />}
      onHide={onHide}
      heightClass="h-auto"
      className="@2xl:col-span-2 @5xl:col-span-12"
    >
      <ul className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,11rem),1fr))] gap-2.5">
        {rows.map((r) => {
          const over = r.known && r.value > r.limit;
          return (
            <li key={r.key} className="rounded-2xl border border-border-divider p-3.5">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-[13px] type-item-title text-text-primary">{r.label}</span>
                <span className="text-[12px] type-meta tabular-nums text-text-secondary">
                  {r.known ? (over ? `${fmt(r.value - r.limit)} ${r.unit} over` : `${fmt(r.limit - r.value)} ${r.unit} left`) : "Not recorded"}
                </span>
              </div>
              <HalfGauge
                value={r.known ? r.value : 0}
                target={r.limit}
                color={over ? "var(--color-error-red)" : r.color}
                label={r.known ? `${r.label}: ${fmt(r.value)} of ${fmt(r.limit)} ${r.unit}` : `${r.label}: not recorded`}
              >
                <span className="text-[20px] leading-none type-row-figure tabular-nums text-brand-navy">{r.known ? fmt(r.value) : "—"}</span>
                {r.known && <span className="ml-0.5 text-[11px] text-text-secondary">{r.unit}</span>}
              </HalfGauge>
              <p className="mt-1.5 text-center text-[12px] text-text-secondary">
                {r.key === "fat" ? "Goal" : "Limit"} {fmt(r.limit)} {r.unit}
              </p>
            </li>
          );
        })}
      </ul>
    </WidgetCard>
  );
}

function MedicationWidget({ onHide, status }: { onHide: () => void; status?: CardStatus }) {
  const { meds } = useMedications();
  const sorted = [...meds].sort((a, b) => a.time.localeCompare(b.time));
  const taken = sorted.filter((m) => m.taken).length;
  return (
    <WidgetCard
      title="Medication"
      insights="/track/medication"
      status={status}
      icon="medication"
      color="var(--color-brand-navy)"
      subtitle="Taken and still due"
      onHide={onHide}
      action={<Log tab="medication" label="Open medication" />}
      heightClass="h-auto min-h-[8.75rem]"
      className="@5xl:col-span-4"
      stats={[
        { label: "Taken", value: `${taken} of ${sorted.length}` },
        { label: "Still due", value: String(sorted.length - taken) },
      ]}
    >
      {sorted.length === 0 ? (
        <Empty icon="medication">Add a medication to see today’s doses here.</Empty>
      ) : (
        <div className="flex w-full flex-col gap-3">
          <div
            role="img"
            aria-label={`Doses today: ${taken} of ${sorted.length} taken`}
            className="flex gap-1.5"
          >
            {sorted.map((m) => (
              <span
                key={m.key}
                className={cn("h-2 flex-1 rounded-full", m.taken ? "bg-teal-500" : "bg-navy-200")}
              />
            ))}
          </div>
          <ul className="flex flex-col gap-1.5">
            {sorted.map((m) => (
              <li
                key={m.key}
                className="grid grid-cols-[auto_1fr_auto] items-center gap-x-3 rounded-xl border border-border-divider px-3 py-2"
              >
                <span
                  aria-hidden
                  className={cn(
                    "row-span-2 flex size-8 items-center justify-center rounded-full",
                    m.taken ? "bg-teal-500" : "border border-border-default bg-white",
                  )}
                >
                  <Icon
                    name={m.taken ? "tick" : "clock"}
                    size={16}
                    color={m.taken ? "white" : "var(--color-text-secondary)"}
                  />
                </span>
                <span className="min-w-0 truncate text-[13px] type-item-title text-text-primary">
                  {m.name}
                </span>
                <span
                  className={cn(
                    "text-[12px] type-meta tabular-nums",
                    m.taken ? "text-text-secondary" : "text-brand-navy",
                  )}
                >
                  {m.taken ? `Taken · ${m.time}` : `Due · ${m.time}`}
                </span>
                <span className="col-start-2 col-end-4 truncate text-[12px] text-text-secondary">
                  {m.dose}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </WidgetCard>
  );
}

/** Every card the grid can hold, in its default order. */
const CARD_TITLES = [
  "Calories by meal",
  "Calories through the day",
  "Macros",
  "Water",
  "Activity",
  "Daily limits",
  "Weight",
  "Medication",
  "Steps",
  "Sleep",
  "How do you feel?",
];

const titlesOf = (k: OverviewKey) =>
  k === "calories" ? ["Calories by meal", "Calories through the day"] : [LABEL[k]];

const weekday = (date: string) =>
  new Date(`${date}T12:00:00`).toLocaleDateString("en-US", { weekday: "short" }).slice(0, 1);

/** A figure that is logged once a day in the check-in, with its week. */
function DailyReading({
  title,
  icon,
  unit,
  goal,
  color,
  value,
  onHide,
  tab,
}: {
  tab: LogTab;
  title: string;
  icon: IconName;
  unit: string;
  goal: number;
  color: string;
  value: (date: string) => number | null;
  onHide: () => void;
}) {
  const { days } = useTrackDays(7);
  const points = days.map((d) => ({ label: weekday(d.date), value: value(d.date) }));
  const latest = points[points.length - 1]?.value ?? null;
  return (
    <WidgetCard
      title={title}
      icon={icon}
      color={color}
      onHide={onHide}
      action={<Log tab={tab} label={`Log ${title.toLowerCase()}`} />}
      heightClass="h-[8.75rem]"
      className="@5xl:col-span-4"
    >
      <div className="flex size-full flex-col gap-2">
        <p className="text-[24px] leading-none type-numeral tabular-nums text-brand-navy">
          {latest === null ? "—" : fmt(latest)}
          <span className="ml-1 text-[12px] text-text-secondary">{unit}</span>
        </p>
        <div className="min-h-0 flex-1">
          <WeekColumns points={points} goal={goal} color={color} unit={unit} label={`${title} over the last seven days`} />
        </div>
        <p className="text-[11px] text-text-secondary">
          Goal {fmt(goal)} {unit}
        </p>
      </div>
    </WidgetCard>
  );
}

const MOODS = ["rough", "low", "okay", "good", "great"];

function MoodCard({ feeling, onHide }: { feeling: string; onHide: () => void }) {
  const level = MOODS.indexOf(feeling) + 1;
  return (
    <WidgetCard title="How do you feel?" icon="faceSmile" onHide={onHide} action={<Log tab="feelings" label="Log how you feel" />} heightClass="h-auto" className="@5xl:col-span-4">
      <p className="text-[22px] type-numeral capitalize text-brand-navy">{feeling}</p>
      {level > 0 && (
        <>
          <p className="text-[12px] text-text-secondary">Mood {level} / 5</p>
          <span aria-hidden className="mt-2 flex gap-1.5">
            {MOODS.map((m, i) => (
              <span key={m} className={cn("size-3 rounded-full", i < level ? "bg-brand-navy" : "bg-navy-100")} />
            ))}
          </span>
        </>
      )}
    </WidgetCard>
  );
}

const EMPTY_DAY: TrackDay = {
  date: "",
  meals: [],
  hydration: [],
  calorieGoal: 0,
  proteinGoal: 0,
  waterGoalOz: 0,
};

const over = (n: number, goal: number) => (goal > 0 && n > goal ? n - goal : 0);

/** "Where today stands": which cards are past a limit or goal, or have reached one. */
function useStatuses(day: TrackDay) {
  const act = useActivity();
  const eaten = dayCalories(day);
  const water = dayWaterOz(day);
  const carbs = day.meals.reduce((t, m) => t + m.carbs, 0);
  const fat = day.meals.reduce((t, m) => t + m.fat, 0);
  const carbsGoal = Math.round(day.calorieGoal * 0.1124);
  const fatGoal = Math.round(day.calorieGoal * 0.0371);
  const kcalOver = over(eaten, day.calorieGoal);
  const carbsOver = over(carbs, carbsGoal);
  const fatOver = over(fat, fatGoal);
  const waterDone = day.waterGoalOz > 0 && water >= day.waterGoalOz;
  const actDone = act.goalMinutes > 0 && act.todayMinutes >= act.goalMinutes;
  const extra = (n: number, unit: string) =>
    n > 0 ? `Goal reached, ${fmt(n)} ${unit} over` : "Goal reached";
  const s: Record<
    "calories" | "protein" | "water" | "activity" | "limits",
    CardStatus | undefined
  > = {
    calories:
      kcalOver > 0 ? { tone: "goal", label: `Past goal by ${fmt(kcalOver)} kcal` } : undefined,
    protein:
      carbsOver > 0
        ? { tone: "goal", label: `Carbs past goal by ${fmt(carbsOver)} g` }
        : day.proteinGoal > 0 && dayProtein(day) >= day.proteinGoal
          ? { tone: "done", label: "Protein goal reached" }
          : undefined,
    water: waterDone ? { tone: "done", label: extra(water - day.waterGoalOz, "oz") } : undefined,
    activity: actDone
      ? { tone: "done", label: extra(act.todayMinutes - act.goalMinutes, "min") }
      : undefined,
    limits: fatOver > 0 ? { tone: "goal", label: `Fat past goal by ${fmt(fatOver)} g` } : undefined,
  };
  return s;
}

/**
 * The header's Customize button and its sheet: an icon on phones, a labelled pill from md up.
 * `count` is how many cards are on screen, 0 on a day with nothing recorded.
 */
export function CustomizeButton({ recorded }: { recorded: boolean }) {
  const [keys, setKeys] = useVisibleKeys();
  const [open, setOpen] = useState(false);
  const count = recorded ? keys.size : 0;
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`Customize overview, ${keys.size} ${keys.size === 1 ? "metric" : "metrics"} selected, ${count} recorded`}
        className={cn(
          "relative flex size-11 shrink-0 items-center justify-center gap-2 rounded-full text-[13px] type-button text-primary transition-colors hover:bg-navy-soft md:w-auto md:border md:border-border-default md:bg-white md:px-4",
          count > 0 && "md:border-brand-navy md:bg-brand-navy md:text-white md:hover:bg-primary-hover",
        )}
      >
        <span className="flex size-8 items-center justify-center rounded-full border border-border-default bg-white md:contents">
          <Icon name="filterSliders" size={16} color="currentColor" />
        </span>
        <span className="hidden text-sm md:inline">Customize</span>
        {count > 0 && (
          <span
            aria-hidden
            className="absolute right-0 top-0 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold leading-none tabular-nums text-white md:static md:h-auto md:min-w-5 md:bg-white md:px-1.5 md:py-0.5 md:text-[11px] md:text-brand-navy"
          >
            {count}
          </span>
        )}
      </button>
      {open && <CustomizeDialog keys={keys} onChange={setKeys} onClose={() => setOpen(false)} />}
    </>
  );
}

/** The "Overview" block: the widget grid. Its Customize button is in the page header. */
export function TrackOverview() {
  const day = useToday();
  const [keys, setKeys] = useVisibleKeys();
  const hide = (k: OverviewKey) => setKeys([...keys].filter((x) => x !== k));
  const headingId = useId();
  const statuses = useStatuses(day ?? EMPTY_DAY);
  const { open: openLog } = useLogSheet();
  const { todayCalories } = useActivity();
  const meds = useMedications();
  const body = useBodyLog();
  const weight = useWeight();
  const desktop = useIsDesktop();
  if (!day) return null;
  const fresh =
    dayCalories(day) === 0 &&
    dayWaterOz(day) === 0 &&
    todayCalories === 0 &&
    meds.meds.length === 0;
  // Wide screens show a chosen card once it has something in it; phones show every chosen card.
  const recorded: Record<OverviewKey, boolean> = {
    calories: day.meals.length > 0,
    protein: day.meals.length > 0,
    water: day.hydration.length > 0,
    activity: todayCalories > 0,
    limits: day.meals.length > 0,
    weight: weight.readings.length > 0,
    medication: meds.meds.length > 0,
    steps: !!body.today.steps,
    sleep: !!body.today.sleepHours,
    mood: !!body.today.feeling,
  };
  // The check-in cards are only ever for days that have them.
  const checkIn = new Set<OverviewKey>(["steps", "sleep", "mood"]);
  const has = (k: OverviewKey) => keys.has(k) && (recorded[k] || (!desktop && !checkIn.has(k)));
  const status = statuses;
  const shown = (
    [
      has("calories") && status.calories,
      has("protein") && status.protein,
      has("water") && status.water,
      has("activity") && status.activity,
      has("limits") && status.limits,
    ] as (CardStatus | false | undefined)[]
  ).filter((x): x is CardStatus => !!x);
  const counts = {
    limit: shown.filter((x) => x.tone === "limit").length,
    goal: shown.filter((x) => x.tone === "goal").length,
    done: shown.filter((x) => x.tone === "done").length,
  };
  const jump = (tone: StatusTone) => () =>
    document
      .querySelector(`[aria-label="Today at a glance"] [data-status="${tone}"]`)
      ?.scrollIntoView({ behavior: "smooth", block: "center" });
  return (
    <section aria-labelledby={headingId} data-testid="track-overview">
      <h2 id={headingId} className="sr-only">
        Overview
      </h2>
      {fresh ? (
        <div className="panel mt-3 overflow-hidden">
          <div
            aria-hidden
            className="flex items-center justify-center gap-4 bg-brand-teal-soft py-7"
          >
            <span className="flex size-14 items-center justify-center rounded-2xl bg-white/70 text-accent-ink">
              <Icon name="forkSpoon" size={24} color="currentColor" />
            </span>
            <span className="h-px w-10 bg-border-default sm:w-14" />
            <span className="flex size-16 items-center justify-center rounded-full bg-orange-200 text-accent-ink">
              <Icon name="droplet" size={28} color="currentColor" />
            </span>
            <span className="h-px w-10 bg-border-default sm:w-14" />
            <span className="flex size-14 items-center justify-center rounded-2xl bg-navy-50 text-brand-navy">
              <Icon name="walking" size={24} color="currentColor" />
            </span>
          </div>
          <div className="p-5 sm:p-8">
            <p className="text-[13px] type-meta text-accent-ink">Ready when you are</p>
            <p className="mt-2 text-[28px] type-display leading-9 text-brand-navy">
              Your day starts here.
            </p>
            <p className="mt-2 max-w-md text-[15px] leading-6 text-text-secondary">
              A meal, a drink, a walk or a check-in. Your metrics will appear here as you go.
            </p>
            <button
              type="button"
              onClick={() => openLog("home")}
              className="mt-5 flex h-14 items-center rounded-full bg-brand-navy px-6 type-button text-white hover:bg-primary-hover"
            >
              Log something
            </button>
          </div>
        </div>
      ) : (
        <CardOrder titles={CARD_TITLES} shown={(title) => OVERVIEW_KEYS.some((k) => has(k) && titlesOf(k).includes(title))}>
        <div
          aria-label="Today at a glance"
          className="@container mt-3 grid grid-flow-dense grid-cols-1 gap-3 @2xl:grid-cols-2 @5xl:grid-cols-12"
        >
          {shown.length > 0 && (
            <ul
              style={{ order: -1 }}
              aria-label="Where today stands"
              className="flex flex-wrap items-center gap-2 @2xl:col-span-2 @5xl:col-span-12"
            >
              {(
                [
                  ["limit", "past a limit", "bg-error-soft text-error-ink", "alert"],
                  [
                    "goal",
                    "past a goal",
                    "bg-missed-dose-surface text-badge-apricot-text",
                    "arrowUpSmall",
                  ],
                  [
                    "done",
                    counts.done === 1 ? "goal reached" : "goals reached",
                    "bg-positive text-positive-ink",
                    "checkCircle",
                  ],
                ] as [StatusTone, string, string, IconName][]
              ).map(([tone, label, cls, icon]) =>
                counts[tone] > 0 ? (
                  <li key={tone}>
                    <button
                      type="button"
                      onClick={jump(tone)}
                      className={cn(
                        "tap-44 relative flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[13px] type-button transition-opacity hover:opacity-80",
                        cls,
                      )}
                    >
                      <Icon name={icon} size={14} color="currentColor" />
                      {counts[tone]} {label}
                    </button>
                  </li>
                ) : null,
              )}
            </ul>
          )}
          {has("calories") && (
            <CaloriesByMeal day={day} status={status.calories} onHide={() => hide("calories")} />
          )}
          {has("calories") && (
            <CaloriesThroughDay
              day={day}
              status={status.calories}
              onHide={() => hide("calories")}
            />
          )}
          {has("protein") && (
            <Macros day={day} status={status.protein} onHide={() => hide("protein")} />
          )}
          {has("water") && <Water day={day} status={status.water} onHide={() => hide("water")} />}
          {has("activity") && <Activity status={status.activity} onHide={() => hide("activity")} />}
          {has("limits") && (
            <DailyLimits day={day} status={status.limits} onHide={() => hide("limits")} />
          )}
          {has("weight") && <WeightWidget onHide={() => hide("weight")} />}
          {has("medication") && <MedicationWidget onHide={() => hide("medication")} />}
          {has("steps") && (
            <DailyReading tab="steps" title="Steps" icon="walking" unit="steps" goal={8000} color="var(--color-metric-teal)" value={(d) => body.all[d]?.steps ?? null} onHide={() => hide("steps")} />
          )}
          {has("sleep") && (
            <DailyReading tab="sleep" title="Sleep" icon="moon" unit="h" goal={8} color="var(--color-navy-400)" value={(d) => body.all[d]?.sleepHours ?? null} onHide={() => hide("sleep")} />
          )}
          {has("mood") && <MoodCard feeling={body.today.feeling ?? ""} onHide={() => hide("mood")} />}
          {/* Full-width slot (extra signals in the live app). Spanning 12 columns is what gives the cards above a 12-column track grid. */}
          <div style={{ order: CARD_TITLES.length }} className="@2xl:col-span-2 @5xl:col-span-12" />
        </div>
        </CardOrder>
      )}
      {keys.size === 0 && (
        <p className="mt-3 text-[13px] text-text-secondary">
          Nothing is shown. Tap Customize to bring metrics back.
        </p>
      )}
    </section>
  );
}

function CustomizeDialog({
  keys,
  onChange,
  onClose,
}: {
  keys: Set<OverviewKey>;
  onChange: (next: OverviewKey[]) => void;
  onClose: () => void;
}) {
  const id = useId();
  return (
    <SheetFrame labelledBy={id} onClose={onClose}>
      <div className="flex items-center justify-between pt-4">
        <h2 id={id} className="text-2xl type-section-title text-brand-navy">
          Choose what to show
        </h2>
        <button
          type="button"
          aria-label="Close"
          onClick={onClose}
          className="flex size-11 items-center justify-center rounded-full bg-navy-soft"
        >
          <Icon name="close" size={18} color="currentColor" />
        </button>
      </div>
      <p className="mt-2 text-sm text-text-secondary">
        Pick the cards in your overview. They stay on this device.
      </p>
      <div className="mt-5 space-y-1">
        {OVERVIEW_KEYS.map((k) => {
          const on = keys.has(k);
          return (
            <label
              key={k}
              className="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl px-3 hover:bg-navy-soft"
            >
              <input
                type="checkbox"
                checked={on}
                disabled={on && keys.size === 1}
                onChange={() => onChange(on ? [...keys].filter((x) => x !== k) : [...keys, k])}
                className="size-5 accent-brand-navy"
              />
              <span className="flex-1 text-sm text-text-primary">{LABEL[k]}</span>
              <Icon name={on ? "eye" : "eyeOff"} size={16} color="var(--color-brand-navy)" />
            </label>
          );
        })}
      </div>
    </SheetFrame>
  );
}
