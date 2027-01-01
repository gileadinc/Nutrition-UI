"use client";

import { useCallback, useState } from "react";
import { PageContainer } from "@/components/Layout";
import { PrimaryButton } from "@/components/Button";
import { Icon, type IconName } from "@/components/Icon";
import { Empty } from "@/components/Track/TrackOverview";
import { RangeToolbar, rangeWindow, type Range } from "@/components/Track/RangeToolbar";
import { InsightChart, type InsightReading } from "@/components/Charts/TrackCharts";
import { useLogSheet, type LogTab } from "@/components/Track/LogSheet";
import { useBodyLog } from "@/components/Track/bodyLog";
import { Navigate, useNavigate, useParams } from "@/lib/nav";
import { isoDate } from "@/lib/nutrition";
import { useActivity, useWeight } from "@/lib/store";
import { dayCalories, dayProtein, dayWaterOz, shiftDate, useTrackDays, type TrackDay } from "@/lib/track";
import { cn } from "@/lib/utils";

type Direction = "limit" | "target" | "floor" | "none";

export interface Metric {
  key: string;
  label: string;
  blurb: string;
  icon: IconName;
  unit: string;
  accent: string;
  direction: Direction;
  chart: "bars" | "line";
  log: LogTab;
}

export const METRICS: Record<string, Metric> = {
  calories: {
    key: "calories",
    label: "Calories",
    blurb: "What you ate each day, against your daily goal.",
    icon: "fire",
    unit: "kcal",
    accent: "var(--color-accent-graphic)",
    direction: "limit",
    chart: "bars",
    log: "meal",
  },
  protein: {
    key: "protein",
    label: "Protein",
    blurb: "Grams of protein a day, against your target.",
    icon: "dumbbell",
    unit: "g",
    accent: "var(--color-brand-navy)",
    direction: "floor",
    chart: "bars",
    log: "meal",
  },
  carbs: {
    key: "carbs",
    label: "Carbs",
    blurb: "Grams of carbohydrate a day.",
    icon: "riceBowl",
    unit: "g",
    accent: "var(--color-navy-400)",
    direction: "target",
    chart: "bars",
    log: "meal",
  },
  fat: {
    key: "fat",
    label: "Fat",
    blurb: "Grams of fat a day.",
    icon: "leaf",
    unit: "g",
    accent: "var(--color-badge-gold)",
    direction: "limit",
    chart: "bars",
    log: "meal",
  },
  water: {
    key: "water",
    label: "Water",
    blurb: "Ounces you drank each day, against your goal.",
    icon: "droplet",
    unit: "oz",
    accent: "var(--color-brand-navy)",
    direction: "floor",
    chart: "bars",
    log: "water",
  },
  activity: {
    key: "activity",
    label: "Active minutes",
    blurb: "Minutes of movement each day, against your goal.",
    icon: "walking",
    unit: "min",
    accent: "var(--color-accent-graphic)",
    direction: "floor",
    chart: "bars",
    log: "activity",
  },
  steps: {
    key: "steps",
    label: "Steps",
    blurb: "Steps a day, from what you log.",
    icon: "runningShoes",
    unit: "steps",
    accent: "var(--color-accent-graphic)",
    direction: "floor",
    chart: "bars",
    log: "steps",
  },
  sleep: {
    key: "sleep",
    label: "Sleep",
    blurb: "Hours of sleep each night.",
    icon: "moon",
    unit: "h",
    accent: "var(--color-brand-navy)",
    direction: "floor",
    chart: "bars",
    log: "sleep",
  },
  weight: {
    key: "weight",
    label: "Weight",
    blurb: "Your weigh-ins over time.",
    icon: "weightScale",
    unit: "lb",
    accent: "var(--color-brand-navy)",
    direction: "none",
    chart: "line",
    log: "weight",
  },
};

const fmt = (n: number) => (Math.round(n * 10) / 10).toLocaleString("en-US");
const dayName = (iso: string) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
const letter = (iso: string) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString("en-US", { weekday: "short" }).slice(0, 1);
const monthDay = (iso: string) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric" });

const CATEGORY: Record<string, string> = {
  calories: "Nutrition",
  protein: "Nutrition",
  carbs: "Nutrition",
  fat: "Limits",
  water: "Hydration",
  activity: "Movement",
  steps: "Movement",
  sleep: "Sleep & Wellbeing",
  weight: "Body",
};

/** The chart views the design offers above the average. */
const VIEWS = [
  { label: "Daily", kind: "day", weekly: false },
  { label: "7 days", kind: "week", weekly: false },
  { label: "Weekly", kind: "month", weekly: true },
  { label: "Monthly", kind: "month", weekly: false },
] as const;

/** Weeks ending on the period's last day, each the average of its recorded days. */
function byWeek(rows: Reading[]): Reading[] {
  const out: Reading[] = [];
  for (let end = rows.length; end > 0; end -= 7) {
    const week = rows.slice(Math.max(0, end - 7), end);
    const known = week.filter((r) => r.value !== null);
    const mean = known.length
      ? known.reduce((s, r) => s + (r.value as number), 0) / known.length
      : null;
    out.unshift({ date: week[0].date, value: mean, target: week[week.length - 1].target });
  }
  return out;
}

interface Reading {
  date: string;
  value: number | null;
  target: number | null;
}

/** `/track/insights/:metric`: one metric over the chosen range. */
export function InsightMetricScreen() {
  const { metric = "" } = useParams<{ metric: string }>();
  const m = METRICS[metric];
  if (metric === "medication") return <Navigate to="/track/medication" />;
  if (!m) return <Navigate to="/track/insights" />;
  return <Inner key={m.key} m={m} />;
}

/** One day's value and target for a metric. */
export function useReadingFor() {
  const activity = useActivity();
  const weight = useWeight();
  const body = useBodyLog();
  return useCallback(
    (key: string, d: TrackDay): Reading => {
      const date = d.date;
      const none = (v: number) => (v > 0 ? v : null);
      switch (key) {
        case "calories":
          return { date, value: none(dayCalories(d)), target: d.calorieGoal };
        case "protein":
          return { date, value: none(dayProtein(d)), target: d.proteinGoal };
        case "carbs":
          return {
            date,
            value: none(d.meals.reduce((s, x) => s + x.carbs, 0)),
            target: Math.round(d.calorieGoal * 0.1124),
          };
        case "fat":
          return {
            date,
            value: none(d.meals.reduce((s, x) => s + x.fat, 0)),
            target: Math.round(d.calorieGoal * 0.0371),
          };
        case "water":
          return { date, value: none(dayWaterOz(d)), target: d.waterGoalOz };
        case "activity": {
          const minutes = activity.entries
            .filter((e) => isoDate(new Date(e.loggedAt)) === date)
            .reduce((s, e) => s + e.minutes, 0);
          return { date, value: none(minutes), target: activity.goalMinutes };
        }
        case "steps":
          return { date, value: body.all[date]?.steps ?? null, target: 8000 };
        case "sleep":
          return { date, value: body.all[date]?.sleepHours ?? null, target: 7 };
        default:
          return {
            date,
            value: weight.readings.find((r) => r.date === date)?.pounds ?? null,
            target: null,
          };
      }
    },
    [activity.entries, activity.goalMinutes, weight.readings, body.all],
  );
}

function Inner({ m }: { m: Metric }) {
  const logs = useLogSheet();
  const navigate = useNavigate();
  const [range, setRange] = useState<Range>({ kind: "week" });
  const [offset, setOffset] = useState(0);
  const [weekly, setWeekly] = useState(false);
  const [compare, setCompare] = useState(true);
  const [sel, setSel] = useState<number | null>(null);
  const { count, end, periodLabel, canNext } = rangeWindow(range, offset);
  const { days } = useTrackDays(count, end);
  const { days: before } = useTrackDays(count, shiftDate(end, -count));
  const readingFor = useReadingFor();
  const readings = days.map((d) => readingFor(m.key, d));
  const previous = before.map((d) => readingFor(m.key, d));
  const known = readings.filter((r) => r.value !== null) as (Reading & { value: number })[];
  const sorted = [...known].sort((a, b) => a.value - b.value);
  const avg = known.length ? known.reduce((s, r) => s + r.value, 0) / known.length : null;
  const median = sorted.length
    ? sorted.length % 2
      ? sorted[(sorted.length - 1) / 2].value
      : (sorted[sorted.length / 2 - 1].value + sorted[sorted.length / 2].value) / 2
    : null;
  const earlier = previous.filter((r) => r.value !== null) as (Reading & { value: number })[];
  const prevAvg = earlier.length
    ? earlier.reduce((s, r) => s + r.value, 0) / earlier.length
    : null;
  const delta = compare && avg !== null && prevAvg ? ((avg - prevAvg) / prevAvg) * 100 : null;
  const target = known.length ? (known[known.length - 1].target ?? null) : null;
  const status =
    avg === null
      ? "Not recorded"
      : target === null
        ? "Recorded"
        : m.direction === "limit"
          ? avg <= target
            ? "Within goal"
            : "Over goal"
          : avg >= target
            ? "Goal reached"
            : "Below goal";

  const grouped = weekly && count > 7;
  const shown = grouped ? byWeek(readings) : readings;
  const shownBefore = grouped ? byWeek(previous) : previous;
  const last = shown.reduce((acc, r, i) => (r.value === null ? acc : i), shown.length - 1);
  const selected = Math.max(0, Math.min(sel ?? last, shown.length - 1));
  const cur = shown[selected];
  const show = (n: number | null) => (n === null ? "—" : `${fmt(n)} ${m.unit}`);
  const logLabel =
    m.key === "calories" ? "Log Food" : m.key === "activity" ? "Log Activity" : `Log ${m.label}`;
  const reset = () => setSel(null);

  return (
    <PageContainer className="max-w-3xl">
      <header className="flex items-start gap-3">
        <span
          aria-hidden
          className="flex size-11 shrink-0 items-center justify-center rounded-full bg-icon-well text-icon-well-ink"
        >
          <Icon name={m.icon} size={22} color="currentColor" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="eyebrow text-[0.75rem] leading-4">{CATEGORY[m.key]} · insight</p>
          <h1 className="mt-1 text-[1.625rem] type-display leading-8 tracking-[-1.2px] text-brand-navy sm:text-[1.875rem]">
            {m.label}
          </h1>
          <p className="mt-1 text-sm text-text-secondary">{periodLabel}</p>
        </div>
        <button
          type="button"
          aria-label="Close"
          onClick={() => navigate("/track/insights")}
          className="flex size-11 shrink-0 items-center justify-center rounded-full bg-brand-warm-gray text-text-primary focus-visible:outline-2 focus-visible:outline-focus"
        >
          <Icon name="close" size={16} color="currentColor" />
        </button>
      </header>

      <div className="mt-[18px]">
        <RangeToolbar
          range={range}
          offset={offset}
          today={isoDate(new Date())}
          canNext={canNext}
          periodLabel={periodLabel}
          onRange={(r) => {
            setRange(r);
            setOffset(0);
            setWeekly(false);
            reset();
          }}
          onOffset={(n) => {
            setOffset(n);
            reset();
          }}
        />
      </div>
      <div role="group" aria-label="Chart view" className="mt-2 flex flex-wrap gap-1.5">
        {VIEWS.map((v) => {
          const on = range.kind === v.kind && weekly === v.weekly;
          return (
            <button
              key={v.label}
              type="button"
              aria-pressed={on}
              onClick={() => {
                setRange({ kind: v.kind });
                setWeekly(v.weekly);
                setOffset(0);
                reset();
              }}
              className={cn(
                "min-h-10 rounded-full border px-3 text-xs type-button focus-visible:outline-2 focus-visible:outline-focus",
                on
                  ? "border-brand-navy bg-brand-navy text-white"
                  : "border-border-default bg-white text-brand-navy",
              )}
            >
              {v.label}
            </button>
          );
        })}
      </div>
      <label className="flex min-h-14 cursor-pointer items-center justify-between gap-4 text-[0.8125rem] type-meta text-text-primary">
        Compare with the period before
        <input
          type="checkbox"
          role="switch"
          checked={compare}
          onChange={(e) => setCompare(e.target.checked)}
          className="peer sr-only"
        />
        <span
          aria-hidden
          className="relative mr-1 h-[31px] w-[51px] shrink-0 rounded-full bg-border-default transition-colors after:absolute after:left-0.5 after:top-0.5 after:size-[27px] after:rounded-full after:bg-white after:transition-transform peer-checked:bg-primary peer-checked:after:translate-x-5 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-focus"
        />
      </label>

      <section aria-label="Standing" className="panel mt-3 p-4">
        <p className="flex flex-wrap items-baseline gap-x-1.5 text-brand-navy">
          <span className="text-[2.5rem] type-numeral leading-none tabular-nums">
            {avg === null ? "—" : fmt(avg)}
          </span>
          {avg !== null && <span className="text-base text-text-secondary">{m.unit}</span>}
          <span className="ml-1 text-xs type-meta text-text-secondary">
            {count === 1 ? "daily reading" : "average per recorded day"}
          </span>
        </p>
        <ul className="mt-2 flex flex-wrap gap-1.5 text-xs type-item-title">
          <li className="rounded-full bg-primary px-3 py-1 text-white">{status}</li>
          <li className="rounded-full bg-navy-soft px-3 py-1 text-brand-navy">
            {known.length} of {count} days recorded
          </li>
          {delta !== null && (
            <li className="rounded-full bg-navy-soft px-3 py-1 text-brand-navy">
              {delta >= 0 ? "▲" : "▼"} {Math.round(Math.abs(delta))}% vs previous
            </li>
          )}
        </ul>
        <h2 className="mt-5 text-lg type-section-title text-brand-navy">
          {m.label} {grouped ? "Weekly Averages" : "By Day"}
        </h2>
        <p aria-live="polite" className="mt-1 flex flex-wrap justify-between gap-x-3 text-xs text-text-secondary">
          <span>
            {cur ? `${grouped ? "Week of " : ""}${monthDay(cur.date)} · ${cur.value === null ? "Not recorded" : show(cur.value)}` : ""}
          </span>
          {target !== null && <span>Goal {show(target)}</span>}
        </p>
        <div className="mt-2 h-[15rem]">
          {known.length === 0 ? (
            <Empty icon={m.icon}>Nothing logged for {m.label.toLowerCase()} in this period yet.</Empty>
          ) : (
            <InsightChart
              data={shown.map((r, i): InsightReading => ({
                key: r.date,
                label: grouped || count > 7 ? monthDay(r.date) : letter(r.date),
                value: r.value,
                prev: shownBefore[i]?.value ?? null,
              }))}
              kind={m.chart === "line" ? "line" : "bars"}
              direction={m.direction}
              accent={m.accent}
              target={target}
              unit={m.unit}
              selected={selected}
              onSelect={setSel}
              compare={compare}
              manyDays={!grouped && count > 14}
            />
          )}
        </div>
        {known.length < count && (
          <p className="mt-2 text-xs text-text-secondary">
            Days without a reading are excluded, not counted as zero.
          </p>
        )}
      </section>

      <div className="mt-3">
        <PrimaryButton label={logLabel} onPress={() => logs.open(m.log)} />
      </div>

      <details className="panel mt-4 p-4">
        <summary className="cursor-pointer text-sm type-section-title text-brand-navy focus-visible:outline-2 focus-visible:outline-focus">
          Breakdown &amp; Recorded History
        </summary>
        <dl className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {(
            [
              ["Daily average", avg],
              ["Median", median],
              ["Lowest", sorted[0]?.value ?? null],
              ["Highest", sorted[sorted.length - 1]?.value ?? null],
            ] as const
          ).map(([label, value]) => (
            <div key={label}>
              <dt className="text-xs type-meta text-text-secondary">{label}</dt>
              <dd className="mt-0.5 text-sm type-item-title text-brand-navy">{show(value)}</dd>
            </div>
          ))}
        </dl>
        <h2 className="mt-4 text-lg type-section-title text-brand-navy">Daily Readings</h2>
        <ul className="mt-1">
          {[...readings].reverse().map((r) => (
            <li key={r.date} className="flex min-h-12 items-center justify-between gap-3 text-[0.8125rem] text-text-primary">
              <span>{dayName(r.date)}</span>
              <span className="text-sm type-item-title tabular-nums">{show(r.value)}</span>
            </li>
          ))}
        </ul>
      </details>
      <p className="mt-4 text-[0.8125rem] type-meta text-text-primary">
        These are estimates, not exact measurements. This is not medical advice.
      </p>
    </PageContainer>
  );
}
