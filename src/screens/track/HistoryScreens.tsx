"use client";

import { lockBodyScroll } from "@/lib/hooks/scrollLock";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";
import { Icon } from "@/components/Icon";
import { PageContainer } from "@/components/Layout";
import { PrimaryButton } from "@/components/Button";
import { AdvancedFilters, FacetGroup } from "@/components/Filters";
import { MiniRing } from "@/components/Charts";
import { TrackSwitch } from "@/components/Track/Dashboard";
import {
  BigNumber,
  DeltaPill,
  MetricChart,
  shortDate,
} from "@/components/Track/MetricCharts";
import {
  DayGroupedList,
  HistoryHeader,
  HistoryPrivate,
  dayGroupHeading,
  type HistoryDayGroup,
} from "@/components/Track/LogParts";
import { Link, useNavigate, useSearchParams } from "@/lib/nav";
import { useFilterParams } from "@/lib/hooks";
import { isoDate } from "@/lib/nutrition";
import {
  TRACK_METRICS,
  dayCalories,
  dayLogged,
  dayProtein,
  dayWaterOz,
  metricAverage,
  metricByLabel,
  shiftDate,
  useTrackDays,
  type TrackDay,
  type TrackMetric,
} from "@/lib/track";
import { doseStatus, useAppSession, useMedications, type Medication } from "@/lib/store";

const fmt = (n: number) => Math.round(n).toLocaleString("en-US");
const timeOf = (iso: string) =>
  new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
const pct = (a: number, b: number) => (b === 0 ? 0 : (a / b) * 100);
const mdOf = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-US", { month: "short", day: "numeric" });
};
const DOW = ["S", "M", "T", "W", "T", "F", "S"];

/* ------------------------------------------------------------- Findings */

interface Insight {
  id: string;
  title: string;
  detail: string;
  tone: "good" | "note" | "watch";
  action?: { label: string; to: string };
}

function buildInsights(
  days: TrackDay[],
  medHistory: { date: string; meds: Medication[] }[],
): Insight[] {
  const out = buildNutritionInsights(days);
  const dates = new Set(days.map((d) => d.date));
  const todayIso = isoDate(new Date());
  let unlogged = 0;
  for (const h of medHistory) {
    if (!dates.has(h.date)) continue;
    for (const m of h.meds) {
      if (m.taken) continue;
      if (h.date !== todayIso || doseStatus(m) === "Missed") unlogged += 1;
    }
  }
  if (unlogged > 0)
    out.push({
      id: "medication",
      title: `${unlogged} ${unlogged === 1 ? "dose" : "doses"} went unlogged`,
      detail: "Adherence is the one signal here where a gap in the log is a gap in the record.",
      tone: "watch",
      action: { label: "Review medication", to: "/track/medication" },
    });
  return out;
}

function buildNutritionInsights(days: TrackDay[]): Insight[] {
  const logged = days.filter(dayLogged);
  if (logged.length === 0) return [];
  const out: Insight[] = [];
  const share = pct(logged.length, days.length);
  if (days.length > 1)
    out.push(
      share >= 80
        ? {
            id: "consistency",
            title: `You logged ${logged.length} of ${days.length} days`,
            detail: "Enough of the period is covered for the rest of this to mean something.",
            tone: "good",
          }
        : {
            id: "consistency",
            title: `Logged on ${logged.length} of ${days.length} days`,
            detail:
              "The averages below are drawn from those days alone, so read them as a sample of the period.",
            tone: "note",
          },
    );
  const lowProtein = logged.filter((d) => dayProtein(d) < d.proteinGoal);
  if (lowProtein.length > 0) {
    const frac = pct(lowProtein.length, logged.length);
    const avgShort = Math.round(
      lowProtein.reduce((s, d) => s + (d.proteinGoal - dayProtein(d)), 0) / lowProtein.length,
    );
    if (frac >= 50)
      out.push({
        id: "protein",
        title: `Protein came up short on ${lowProtein.length} of ${logged.length} days`,
        detail: `An average of ${avgShort}g under on those days.`,
        tone: "watch",
        action: { label: "High-protein options", to: "/fast-hacks?protein=30" },
      });
  } else
    out.push({
      id: "protein",
      title: "Protein met its goal every logged day",
      detail: "The steadiest of your signals this period.",
      tone: "good",
    });
  const over = logged.filter((d) => dayCalories(d) > d.calorieGoal);
  if (over.length > 0) {
    const worst = [...over].sort(
      (a, b) => dayCalories(b) - b.calorieGoal - (dayCalories(a) - a.calorieGoal),
    )[0];
    out.push({
      id: "calories",
      title: `Over the calorie goal on ${over.length} of ${logged.length} days`,
      detail: `The largest was ${Math.round(dayCalories(worst) - worst.calorieGoal)} kcal over, on ${mdOf(worst.date)}.`,
      tone: "watch",
      action: { label: "Lighter options", to: "/fast-hacks?fits=1" },
    });
  }
  const wet = logged.filter((d) => dayWaterOz(d) >= d.waterGoalOz);
  if (wet.length < logged.length / 2)
    out.push({
      id: "water",
      title: `Hydration hit its goal on ${wet.length} of ${logged.length} days`,
      detail: "Water is the goal most often missed by a small margin rather than a large one.",
      tone: "watch",
      action: { label: "Log water", to: "/track/water" },
    });
  return out;
}

/* ------------------------------------------------------ DateRangePicker */

type Range = { kind: "day" | "week" | "month" } | { kind: "custom"; start: string; end: string };

const PRESETS = [
  { kind: "day" as const, label: "Today", days: 1 },
  { kind: "week" as const, label: "Last 7 days", days: 7 },
  { kind: "month" as const, label: "Last 30 days", days: 30 },
];
const span = (a: string, b: string) =>
  Math.round(
    (new Date(`${b}T12:00:00`).getTime() - new Date(`${a}T12:00:00`).getTime()) / 86400000,
  ) + 1;
const rangeLabel = (r: Range) =>
  r.kind === "custom" ? "Custom range" : (PRESETS.find((p) => p.kind === r.kind)?.label ?? "");

function DateRangePicker({
  value,
  onChange,
  today,
}: {
  value: Range;
  onChange: (r: Range) => void;
  today: string;
}) {
  const [open, setOpen] = useState(false);
  const [start, setStart] = useState(value.kind === "custom" ? value.start : today);
  const [end, setEnd] = useState(value.kind === "custom" ? value.end : today);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const down = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    const key = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", down);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", down);
      document.removeEventListener("keydown", key);
    };
  }, [open]);
  const n = start && end ? span(start, end) : 0;
  const error =
    !start || !end
      ? "Pick both dates."
      : n < 1
        ? "The start date must be on or before the end date."
        : n > 90
          ? "Pick 90 days or fewer."
          : undefined;
  return (
    <div ref={box} className="relative">
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="tap-44 relative flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-border-default bg-white pl-3 pr-2.5 text-[13px] type-button-secondary text-text-primary transition-colors hover:border-text-neutral-400 sm:gap-2 sm:pl-3.5 sm:pr-3"
      >
        <span className="hidden sm:inline-flex">
          <Icon name="calendar" size={15} color="var(--color-text-secondary)" />
        </span>
        {rangeLabel(value)}
        <Icon name="arrowDownSmall" size={14} color="var(--color-text-secondary)" />
      </button>
      {open && (
        <div
          role="dialog"
          aria-label="Choose a date range"
          className="panel absolute right-0 top-12 z-30 w-[17rem] overflow-hidden"
        >
          <ul className="py-1.5">
            {PRESETS.map((p) => {
              const on = value.kind === p.kind;
              return (
                <li key={p.kind}>
                  <button
                    type="button"
                    aria-pressed={on}
                    onClick={() => {
                      onChange({ kind: p.kind });
                      setOpen(false);
                    }}
                    className="flex h-11 w-full items-center gap-3 px-4 text-left text-sm text-text-primary hover:bg-brand-warm-gray/70"
                  >
                    <span className={cn("flex-1", on ? "type-button" : "type-button-secondary")}>
                      {p.label}
                    </span>
                    {on && <Icon name="tick" size={16} color="var(--color-primary)" />}
                  </button>
                </li>
              );
            })}
          </ul>
          <form
            className="border-t border-border-divider px-4 pb-4 pt-3"
            onSubmit={(e) => {
              e.preventDefault();
              if (!error) {
                onChange({ kind: "custom", start, end });
                setOpen(false);
              }
            }}
          >
            <p className="flex items-center gap-2 text-[12px] type-section-title text-text-secondary">
              Custom range
              {value.kind === "custom" && (
                <Icon name="tick" size={14} color="var(--color-primary)" />
              )}
            </p>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {(
                [
                  ["From", start, setStart],
                  ["To", end, setEnd],
                ] as const
              ).map(([label, val, set]) => (
                <label key={label} className="text-[11px] type-item-title text-text-neutral-500">
                  {label}
                  <input
                    type="date"
                    value={val}
                    max={today}
                    onChange={(e) => set(e.target.value)}
                    className="mt-1 block h-11 w-full rounded-lg border border-border-default bg-white px-2 text-[13px] text-text-primary"
                  />
                </label>
              ))}
            </div>
            <p
              className={cn(
                "mt-2 text-[11px] type-meta",
                error ? "text-text-secondary" : "text-text-neutral-500",
              )}
            >
              {error ?? `${n} ${n === 1 ? "day" : "days"}`}
            </p>
            <button
              type="submit"
              disabled={!!error}
              className="mt-2.5 h-11 w-full rounded-full bg-primary text-[13px] type-button text-white disabled:cursor-not-allowed disabled:bg-primary-soft disabled:text-text-secondary"
            >
              Apply range
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------- Metric detail */

const FOCUSABLE =
  'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex="0"]';

const avgOf = metricAverage;
const deltaOf = (m: TrackMetric, cur: TrackDay[], prev: TrackDay[]) => {
  const prevAvg = avgOf(m, prev);
  const logged = prev.filter((d) => m.valueOf(d) > 0).length;
  return prevAvg === 0 || logged < Math.ceil(prev.length / 2)
    ? null
    : ((avgOf(m, cur) - prevAvg) / prevAvg) * 100;
};

function MetricDetail({
  metric,
  days,
  labels,
  periodLabel,
  periodNoun,
  previousDays,
  goalDay,
  onClose,
}: {
  metric: TrackMetric;
  days: TrackDay[];
  labels: string[];
  periodLabel: string;
  periodNoun: string;
  previousDays: TrackDay[];
  goalDay: TrackDay;
  onClose: () => void;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const values = days.map((d) => metric.valueOf(d));
  const lastLogged = values.reduce((acc, v, i) => (v > 0 ? i : acc), days.length - 1);
  const [sel, setSel] = useState(lastLogged);
  const goal = metric.goalOf(goalDay);
  const avg = avgOf(metric, days);
  const delta = deltaOf(metric, days, previousDays);
  const met = (v: number, g: number) => (metric.moreIsBetter ? v >= g : v > 0 && v <= g);
  const metCount = days.filter((d) => met(metric.valueOf(d), metric.goalOf(d))).length;
  const loggedCount = values.filter((v) => v > 0).length;
  const highest = Math.max(0, ...values);
  const pos = values.filter((v) => v > 0);
  const lowest = pos.length === 0 ? 0 : Math.min(...pos);
  const cur = days[sel] ?? days[days.length - 1];
  const curVal = metric.valueOf(cur);
  const curGoal = metric.goalOf(cur);
  const curPct = curGoal === 0 ? 0 : Math.round((curVal / curGoal) * 100);
  const withUnit = (v: number) => `${fmt(v)} ${metric.unit}`;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") return onClose();
      if (e.key !== "Tab" || !panel.current) return;
      const f = [...panel.current.querySelectorAll<HTMLElement>(FOCUSABLE)];
      if (f.length === 0) {
        e.preventDefault();
        panel.current.focus();
        return;
      }
      const first = f[0];
      const last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    const unlockScroll = lockBodyScroll();
    document.addEventListener("keydown", onKey);
    panel.current?.focus();
    return () => {
      unlockScroll();
      document.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center md:items-center md:p-8">
      <button
        type="button"
        aria-label="Close metric details"
        tabIndex={-1}
        onClick={onClose}
        className="absolute inset-0 size-full bg-black/50 motion-safe:animate-[fade-in_200ms_ease-out]"
      />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={`${metric.label} detail`}
        tabIndex={0}
        className="drawer-panel relative z-10 max-h-[92dvh] w-full overflow-y-auto rounded-t-[28px] bg-white focus:outline-none md:max-h-[min(860px,calc(100dvh-4rem))] md:max-w-5xl md:rounded-[24px] md:border md:border-border-default"
      >
        <span
          aria-hidden="true"
          className="mx-auto mt-3 block h-1 w-9 rounded-full bg-border-default md:hidden"
        />
        <header className="sticky top-0 z-10 flex items-center gap-3 bg-white px-5 pb-3 pt-3 md:px-8 md:pt-6">
          <span
            className="flex size-10 shrink-0 items-center justify-center rounded-xl"
            style={{ backgroundColor: `color-mix(in srgb, ${metric.accent} 18%, white)` }}
          >
            <Icon name={metric.icon} size={19} color="var(--color-brand-navy)" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-xl type-section-title leading-7 tracking-[-0.9px] text-brand-navy md:text-2xl">
              {metric.label} details
            </h2>
            <p className="text-[13px] type-meta text-text-secondary">{periodLabel}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex size-11 shrink-0 items-center justify-center rounded-full bg-brand-warm-gray"
          >
            <Icon name="close" size={16} color="var(--color-text-primary)" />
          </button>
        </header>
        <div className="px-5 pb-8 md:px-8 md:pb-10">
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lg:gap-8">
            <section aria-label={`${metric.label} this ${periodNoun}`} className="min-w-0">
              <div className="flex items-end gap-3">
                <div className="min-w-0 flex-1">
                  <p className="text-[12px] type-meta text-text-secondary">
                    {days.length > 1 ? "Daily average" : "Today"}
                  </p>
                  <BigNumber value={fmt(avg)} unit={metric.unit} size={40} />
                  <p className="mt-1 text-[13px] type-meta text-text-secondary">
                    Goal {withUnit(goal)}
                    {days.length > 1 && loggedCount > 0 && (
                      <>
                        {" · "}
                        <span className="type-row-figure text-text-primary">
                          met on {metCount} of {loggedCount}{" "}
                          {loggedCount === days.length ? "days" : "logged days"}
                        </span>
                      </>
                    )}
                  </p>
                </div>
                {delta !== null && (
                  <div className="shrink-0 pb-1 text-right">
                    <DeltaPill
                      delta={delta}
                      moreIsBetter={metric.moreIsBetter}
                      label={metric.label}
                    />
                    <p className="mt-1 text-[11px] type-meta text-text-secondary">
                      vs previous {periodNoun}
                    </p>
                  </div>
                )}
              </div>
              <div
                aria-live="polite"
                className="mt-5 flex items-center gap-3 rounded-2xl bg-navy-50 px-4 py-3"
              >
                {metric.chart === "ringsByDay" ? (
                  <MiniRing
                    value={curVal}
                    goal={curGoal}
                    size={36}
                    stroke={5}
                    color={metric.accent}
                    overlap
                    label=""
                  />
                ) : (
                  <span
                    aria-hidden="true"
                    className="relative h-9 w-1.5 shrink-0 overflow-hidden rounded-full bg-border-default"
                  >
                    <span
                      className="absolute inset-x-0 bottom-0 rounded-full"
                      style={{
                        height: `${Math.min(100, curPct)}%`,
                        backgroundColor: metric.accent,
                      }}
                    />
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-[12px] type-meta text-text-secondary">
                    {shortDate(cur.date)}
                    {sel === days.length - 1 && days.length > 1 ? " · latest" : ""}
                  </p>
                  <p className="text-base type-row-figure text-text-primary">{withUnit(curVal)}</p>
                </div>
                <p className="shrink-0 text-right">
                  <span className="block text-base type-row-figure text-text-primary">
                    {curPct}%
                  </span>
                  <span className="block text-[11px] type-meta text-text-secondary">of goal</span>
                </p>
              </div>
              <div
                className={cn(
                  "mt-3 rounded-2xl border border-border-default bg-white px-3 pb-3 pt-6 md:px-4",
                  metric.chart === "ringsByDay" ? "min-h-[180px]" : "h-[240px] md:h-[280px]",
                )}
              >
                <MetricChart
                  metric={metric}
                  days={days}
                  labels={labels}
                  selected={sel}
                  onSelect={setSel}
                />
              </div>
              <p className="mt-2 text-center text-[11px] type-meta text-text-secondary">
                Tap or hover a day to see its reading.
              </p>
            </section>
            <div className="min-w-0">
              <section aria-labelledby="period-summary-heading">
                <h3 id="period-summary-heading" className="eyebrow text-[13px]">
                  Period summary
                </h3>
                <dl className="mt-2.5 grid grid-cols-2 overflow-hidden rounded-2xl border border-border-default">
                  {[
                    ["Average", withUnit(avg)],
                    ["Highest", withUnit(highest)],
                    ["Lowest logged", loggedCount === 0 ? "–" : withUnit(lowest)],
                    ["Days logged", `${loggedCount} of ${days.length}`],
                  ].map(([k, v], i) => (
                    <div
                      key={k}
                      className={cn(
                        "px-4 py-3",
                        i % 2 === 1 && "border-l border-border-divider",
                        i > 1 && "border-t border-border-divider",
                      )}
                    >
                      <dt className="text-[11px] type-meta text-text-secondary">{k}</dt>
                      <dd className="mt-0.5 text-[15px] type-row-figure tabular-nums text-text-primary">
                        {v}
                      </dd>
                    </div>
                  ))}
                </dl>
              </section>
              <section className="mt-6" aria-labelledby="period-readings-heading">
                <div className="flex items-baseline gap-3">
                  <h3 id="period-readings-heading" className="eyebrow min-w-0 flex-1 text-[13px]">
                    Period readings
                  </h3>
                  <span className="text-xs type-meta text-text-secondary">{days.length} days</span>
                </div>
                <div className="mt-2.5 overflow-hidden rounded-2xl border border-border-default">
                  <table className="w-full border-collapse text-left text-sm">
                    <caption className="sr-only">{metric.label} by day, newest first</caption>
                    <thead className="bg-brand-warm-gray text-[11px] text-text-secondary">
                      <tr>
                        <th scope="col" className="px-4 py-2 type-meta">
                          Day
                        </th>
                        <th scope="col" className="px-2 py-2 text-right type-meta">
                          Reading
                        </th>
                        <th scope="col" className="w-24 px-4 py-2 text-right type-meta">
                          Goal
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {days
                        .map((d, index) => ({ d, index }))
                        .reverse()
                        .map(({ d, index }) => {
                          const r = values[index] ?? 0;
                          const g = metric.goalOf(d);
                          const p = g === 0 ? 0 : Math.round((r / g) * 100);
                          const on = index === sel;
                          return (
                            <tr
                              key={d.date}
                              className={cn(
                                "border-t border-border-divider first:border-t-0",
                                on && "bg-navy-50",
                              )}
                            >
                              <td className="px-4 py-0">
                                <button
                                  type="button"
                                  onClick={() => setSel(index)}
                                  className={cn(
                                    "flex h-11 w-full items-center text-left text-text-primary",
                                    on ? "type-button" : "type-button-secondary",
                                  )}
                                >
                                  {shortDate(d.date)}
                                </button>
                              </td>
                              <td className="px-2 text-right type-row-figure tabular-nums text-text-primary">
                                {r === 0 ? (
                                  <span className="text-text-neutral-400">–</span>
                                ) : (
                                  withUnit(r)
                                )}
                              </td>
                              <td className="px-4">
                                <span className="flex items-center justify-end gap-2">
                                  <span
                                    aria-hidden="true"
                                    className="h-1.5 w-10 overflow-hidden rounded-full bg-border-divider"
                                  >
                                    <span
                                      className="block h-full rounded-full"
                                      style={{
                                        width: `${Math.min(100, p)}%`,
                                        backgroundColor: met(r, g)
                                          ? metric.accent
                                          : "var(--color-text-neutral-400)",
                                      }}
                                    />
                                  </span>
                                  <span className="w-9 text-right text-xs type-meta tabular-nums text-text-secondary">
                                    {r === 0 ? (
                                      <span className="text-text-neutral-400">–</span>
                                    ) : (
                                      `${p}%`
                                    )}
                                  </span>
                                </span>
                              </td>
                            </tr>
                          );
                        })}
                    </tbody>
                  </table>
                </div>
              </section>
              <p className="mt-4 text-[11px] type-meta leading-4 text-text-neutral-500">
                These describe what you logged. They are not medical advice.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}

/* ------------------------------------------------------- Overview cards */

const CATEGORIES: { label: string; metrics: TrackMetric["label"][] }[] = [
  { label: "Nutrition", metrics: ["Calories", "Protein"] },
  { label: "Hydration", metrics: ["Water"] },
];

const EYEBROW: Record<Insight["tone"], string> = {
  good: "Going Well",
  watch: "Worth a Look",
  note: "Pattern",
};

/** Which metric's days are the evidence for a finding. */
const FINDING_METRIC: Record<string, TrackMetric["label"]> = {
  calories: "Calories",
  protein: "Protein",
  water: "Water",
};

function Finding({
  finding,
  days,
  onOpen,
}: {
  finding: Insight;
  days: TrackDay[];
  onOpen: (label: string) => void;
}) {
  const label = FINDING_METRIC[finding.id];
  const metric = label ? metricByLabel(label) : null;
  const max = metric ? Math.max(1, ...days.map(metric.valueOf)) : 1;
  return (
    <li className="flex flex-col rounded-[20px] border border-border-divider bg-surface-card p-4 shadow-card">
      <p className="text-[0.8125rem] type-meta text-text-primary">{EYEBROW[finding.tone]}</p>
      <p className="mt-1.5 text-[0.875rem] type-item-title leading-[18px] text-text-primary">
        {finding.title}
      </p>
      <p className="text-[0.8125rem] type-meta text-text-primary">{finding.detail}</p>
      {metric && (
        <div aria-hidden className="mt-3 flex h-12 items-end gap-0.5">
          {days.map((d) => {
            const v = metric.valueOf(d);
            return (
              <span
                key={d.date}
                className="min-w-0 flex-1 rounded-[3px]"
                style={{
                  height: `${Math.max(3, (v / max) * 100)}%`,
                  backgroundColor: v > 0 ? metric.accent : "var(--color-border-default)",
                }}
              />
            );
          })}
        </div>
      )}
      <span className="flex flex-wrap gap-x-4">
        {label && (
          <button
            type="button"
            onClick={() => onOpen(label)}
            className="inline-flex min-h-11 items-center text-[0.875rem] type-button-secondary text-primary underline-offset-4 hover:underline"
          >
            See {label.toLowerCase()} in detail
          </button>
        )}
        {finding.action && (
          <Link
            to={finding.action.to}
            className="inline-flex min-h-11 items-center gap-0.5 text-[0.875rem] type-button-secondary text-primary underline-offset-4 hover:underline"
          >
            {finding.action.label}
          </Link>
        )}
      </span>
    </li>
  );
}

/** Water's share of the goal, drawn as a filling glass in place of a ring. */
function WaterGlass({ share, accent }: { share: number; accent: string }) {
  const top = 64 - Math.min(1, Math.max(0, share)) * 54;
  const inset = (top - 10) / 9;
  return (
    <svg aria-hidden className="absolute inset-0 size-full" viewBox="0 0 72 72">
      <path d={`M${8 + inset} ${top} H${64 - inset} L58 64 H14 Z`} fill={accent} opacity=".22" />
      <path d="M8 9H64L58 62Q58 65 54 65H18Q14 65 14 62Z" fill="none" stroke={accent} strokeWidth="3" strokeLinejoin="round" />
    </svg>
  );
}

/** One metric over the period: the average, its goal and a dot for each day. */
function MetricTile({
  metric,
  days,
  delta,
  onOpen,
}: {
  metric: TrackMetric;
  days: TrackDay[];
  delta: number | null;
  onOpen: () => void;
}) {
  const recorded = days.filter((d) => metric.valueOf(d) > 0);
  const average = metricAverage(metric, days);
  const goal = metric.goalOf(days[days.length - 1]);
  const met = (d: TrackDay) =>
    metric.moreIsBetter ? metric.valueOf(d) >= metric.goalOf(d) : metric.valueOf(d) <= metric.goalOf(d);
  const onTarget = recorded.filter(met).length;
  const share = goal > 0 ? average / goal : 0;
  const status =
    recorded.length === 0
      ? "Not recorded"
      : metric.moreIsBetter
        ? `Goal reached on ${onTarget} of ${recorded.length} days`
        : onTarget === recorded.length
          ? "Within target"
          : `Past goal on ${recorded.length - onTarget} of ${recorded.length} days`;
  return (
    <li className="min-w-0">
      <button
        type="button"
        onClick={onOpen}
        className="flex w-full flex-col gap-2 rounded-[20px] border border-border-divider bg-surface-card p-4 text-left shadow-card transition-opacity hover:opacity-95"
      >
        <span className="flex items-center gap-2">
          <span
            aria-hidden
            className="flex size-7 shrink-0 items-center justify-center rounded-full bg-brand-warm-gray"
          >
            <Icon name={metric.icon} size={14} color={metric.accent} />
          </span>
          <span className="text-[0.875rem] type-item-title text-text-primary">{metric.label}</span>
        </span>
        <span className="flex items-center gap-3">
          <span className="relative flex size-[72px] shrink-0 items-center justify-center">
            {metric.label === "Water" ? (
              <WaterGlass share={share} accent={metric.accent} />
            ) : (
              <svg viewBox="0 0 72 72" aria-hidden className="absolute inset-0 size-full -rotate-90 overflow-visible">
                <circle cx="36" cy="36" r="32" fill="none" stroke={metric.accent} strokeOpacity=".16" strokeWidth="7" />
                {share > 0 && (
                  <circle
                    cx="36"
                    cy="36"
                    r="32"
                    pathLength="100"
                    fill="none"
                    stroke={metric.accent}
                    strokeWidth="7"
                    strokeLinecap={share >= 1 ? "butt" : "round"}
                    strokeDasharray={`${Math.min(100, share * 100)} 100`}
                  />
                )}
              </svg>
            )}
            <span className="text-[0.875rem] type-item-title text-text-primary">
              {recorded.length ? `${Math.round(share * 100)}%` : "—"}
            </span>
          </span>
          <span className="min-w-0 flex-1 text-[0.8125rem] type-meta text-text-primary">
            <span className="block text-lg type-section-title leading-6 text-brand-navy">
              {recorded.length ? `${fmt(average)} ${metric.unit}` : "—"}
            </span>
            <span className="block">{days.length > 1 ? "Average per recorded day" : "Daily reading"}</span>
            <span className="block">{`Goal ${fmt(goal)} ${metric.unit}`}</span>
          </span>
        </span>
        {/* The glass already says how full the day was, so water has no dot row. */}
        <span aria-hidden className={cn("flex h-3 items-center overflow-hidden", metric.label === "Water" && "hidden")}>
          {days.map((d) => (
            <span key={d.date} className="flex min-w-0 flex-1 justify-center">
              <span
                className="size-2.5 max-w-full rounded-full border"
                style={{
                  borderColor: metric.valueOf(d) > 0 ? metric.accent : "var(--color-border-default)",
                  backgroundColor: metric.valueOf(d) > 0 && met(d) ? metric.accent : "transparent",
                }}
              />
            </span>
          ))}
        </span>
        <span className="text-[0.8125rem] type-meta text-text-primary">
          {status}
          {delta !== null && (
            <span className="block">{`${delta >= 0 ? "+" : ""}${Math.round(delta)}% vs previous period`}</span>
          )}
        </span>
      </button>
    </li>
  );
}

/* ------------------------------------------------------ Insights screen */

export function TrackInsightsScreen() {
  const [range, setRange] = useState<Range>({ kind: "week" });
  const [offset, setOffset] = useState(0);
  const [params, setParams] = useSearchParams();
  const metricParam = params.get("metric");
  const selected = TRACK_METRICS.some((m) => m.label === metricParam) ? metricParam : null;
  const setMetric = (label: string | null) => {
    const next = new URLSearchParams(params);
    if (label) next.set("metric", label);
    else next.delete("metric");
    setParams(next, { replace: true });
  };
  const today = isoDate(new Date());
  const count =
    range.kind === "custom"
      ? span(range.start, range.end)
      : (PRESETS.find((p) => p.kind === range.kind)?.days ?? 7);
  const end = (() => {
    const base = range.kind === "custom" ? new Date(`${range.end}T12:00:00`) : new Date();
    base.setDate(base.getDate() + offset * count);
    return base;
  })();
  const { history: medHistory } = useMedications({ history: true });
  const { days, isLoading } = useTrackDays(count, end);
  const { days: previous } = useTrackDays(count, shiftDate(end, -count));
  const canNext = isoDate(end) < today;
  const labels = days.map((d) => DOW[new Date(`${d.date}T12:00:00`).getDay()]);
  const periodLabel =
    days.length === 1
      ? mdOf(days[0].date)
      : `${mdOf(days[0].date)} – ${mdOf(days[days.length - 1].date)}`;
  const noun = count === 1 ? "day" : count === 7 ? "week" : count === 30 ? "month" : "period";
  const last = days[days.length - 1];
  const [compare, setCompare] = useState(true);
  const [category, setCategory] = useState("all");
  const logged = days.filter(dayLogged).length;
  const findings = buildInsights(days, medHistory);

  return (
    <PageContainer background="bg-white" className="max-w-5xl">
      <header className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex min-w-0 flex-1 flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-[1.75rem] type-display leading-8 tracking-[-0.98px] text-brand-navy">
              Insights
            </h1>
            <p className="text-[0.9375rem] leading-5 text-text-secondary">
              Every logged health signal, by range.
            </p>
          </div>
          <TrackSwitch current="insights" />
        </div>
        <div role="toolbar" aria-label="Date range" className="flex items-center gap-2">
          <div className="flex h-10 min-w-0 flex-1 items-center rounded-full border border-border-default bg-white lg:flex-none">
            <button
              type="button"
              aria-label="Previous range"
              onClick={() => setOffset((o) => o - 1)}
              className="tap-44 relative flex size-9 shrink-0 items-center justify-center rounded-full hover:bg-brand-warm-gray/70 sm:size-10"
            >
              <Icon name="chevronLeft" size={16} color="var(--color-text-primary)" />
            </button>
            <p
              aria-live="polite"
              className="min-w-0 flex-1 whitespace-nowrap text-center text-[12px] type-item-title tabular-nums text-text-primary sm:text-[13px] lg:min-w-[9.5rem]"
            >
              {periodLabel}
            </p>
            <button
              type="button"
              aria-label="Next range"
              disabled={!canNext}
              onClick={() => setOffset((o) => o + 1)}
              className="tap-44 relative flex size-9 shrink-0 items-center justify-center rounded-full text-text-primary hover:bg-brand-warm-gray/70 disabled:cursor-not-allowed disabled:text-text-neutral-400 disabled:hover:bg-transparent sm:size-10"
            >
              <Icon name="chevronRight" size={16} color="currentColor" />
            </button>
          </div>
          <DateRangePicker
            value={range}
            today={today}
            onChange={(r) => {
              setRange(r);
              setOffset(0);
            }}
          />
          {offset !== 0 && (
            <button
              type="button"
              onClick={() => setOffset(0)}
              className="tap-24 tap-44 relative shrink-0 px-1 text-[13px] type-button text-primary"
            >
              Latest
            </button>
          )}
        </div>
      </header>

      <p className="mt-[22px] text-[0.9375rem] leading-5 text-text-secondary">
        {periodLabel} · {logged} {logged === 1 ? "day" : "days"} with entries
      </p>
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
          aria-hidden="true"
          className="relative mr-1 h-[31px] w-[51px] shrink-0 rounded-full bg-border-default transition-colors after:absolute after:left-0.5 after:top-0.5 after:size-[27px] after:rounded-full after:bg-white after:transition-transform peer-checked:bg-primary peer-checked:after:translate-x-5 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-focus"
        />
      </label>

      <section aria-labelledby="worth-a-look" className="mt-[18px]">
        <h2 id="worth-a-look" className="text-lg type-section-title leading-6 text-brand-navy">
          Worth a Look
        </h2>
        <p className="text-[0.8125rem] type-meta text-text-primary">
          What stands out in this period, with the evidence beside it.
        </p>
        {findings.length === 0 ? (
          <p className="mt-3 rounded-[20px] border border-border-divider bg-surface-card p-4 text-sm text-text-primary shadow-card">
            {isLoading
              ? "Loading…"
              : "Nothing stands out yet. A few more days of entries and patterns will show up here."}
          </p>
        ) : (
          <ul className="mt-3 grid gap-2.5 lg:grid-cols-2">
            {findings.map((finding) => (
              <Finding key={finding.id} finding={finding} days={days} onOpen={setMetric} />
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="every-metric" className="mt-[34px]">
        <h2 id="every-metric" className="text-lg type-section-title leading-6 text-brand-navy">
          Every Metric
        </h2>
        <p className="text-[0.8125rem] type-meta text-text-primary">Tap any for its full detail.</p>
        <div role="group" aria-label="Metric categories" className="rail-scroll mt-3 flex gap-2 overflow-x-auto py-1">
          {["all", ...CATEGORIES.map((c) => c.label)].map((label) => {
            const on = category === label;
            return (
              <button
                key={label}
                type="button"
                aria-pressed={on}
                onClick={() => setCategory(label)}
                className={cn(
                  "tap-44 relative flex h-[38px] shrink-0 items-center gap-2 rounded-lg border px-4 text-[0.875rem] type-button-secondary",
                  on
                    ? "border-transparent bg-accent-soft text-accent-ink"
                    : "border-border-default bg-white text-text-secondary",
                )}
              >
                {on && <Icon name="tick" size={16} color="currentColor" />}
                {label === "all" ? "All" : label}
              </button>
            );
          })}
        </div>
        <div className="mt-4 flex flex-col gap-6">
          {CATEGORIES.filter((c) => category === "all" || category === c.label).map((c) => (
            <section key={c.label} aria-label={c.label}>
              <h3 className="mb-2 text-[0.875rem] type-item-title text-text-primary">{c.label}</h3>
              <ul className="grid grid-cols-1 items-start gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {c.metrics.map((label) => (
                  <MetricTile
                    key={label}
                    metric={metricByLabel(label)}
                    days={days}
                    delta={compare ? deltaOf(metricByLabel(label), days, previous) : null}
                    onOpen={() => setMetric(label)}
                  />
                ))}
              </ul>
            </section>
          ))}
        </div>
      </section>

      <p className="mt-6 text-[0.8125rem] type-meta text-text-primary">
        These are estimates, not exact measurements. This is not medical advice.
      </p>
      {selected && (
        <MetricDetail
          metric={metricByLabel(selected)}
          days={days}
          labels={labels}
          periodLabel={periodLabel}
          periodNoun={noun}
          previousDays={previous}
          goalDay={last}
          onClose={() => setMetric(null)}
        />
      )}
    </PageContainer>
  );
}

/* ------------------------------------------------- Entry history screen */

const KIND = {
  meals: { icon: "forkSpoon" as const, color: "var(--color-accent-ink)" },
  water: { icon: "droplet" as const, color: "var(--color-water)" },
};
const longDay = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-US", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
};

export function TrackEntryHistoryScreen({ kind }: { kind: "meals" | "water" }) {
  const { days } = useTrackDays(14);
  const navigate = useNavigate();
  const cfg = KIND[kind];
  const session = useAppSession();
  const signedOut = session.ready && !session.isSignedIn;
  const f = useFilterParams({}, ["adv"]);
  const adv = f.get("adv") === "1";
  const day = f.get("day");
  const of = f.get("of");
  const todayKey = isoDate(new Date());
  const newest = [...days].reverse();
  const all = newest.flatMap((d) =>
    kind === "meals"
      ? d.meals.map((m) => ({
          id: m.id,
          title: m.title,
          meta: `${m.mealType} · ${m.calories} kcal`,
          date: d.date,
          bucket: m.mealType as string,
        }))
      : d.hydration.map((w) => ({
          id: w.id,
          title: `${timeOf(w.loggedAt)} logged`,
          meta: `${w.ounces} oz logged`,
          date: d.date,
          bucket: w.ounces >= 16 ? "Large" : "Small",
        })),
  );
  const shown = all.filter((e) => (!day || e.date === day) && (!of || e.bucket === of));
  const dayOpts = newest.map((d) => ({
    value: d.date,
    label: longDay(d.date),
    count: all.filter((e) => e.date === d.date && (!of || e.bucket === of)).length,
  }));
  const bucketOpts = [...new Set(all.map((e) => e.bucket))].sort().map((b) => ({
    value: b,
    label: b,
    count: all.filter((e) => e.bucket === b && (!day || e.date === day)).length,
  }));
  const groups: HistoryDayGroup[] = newest
    .filter((d) => shown.some((e) => e.date === d.date))
    .map((d) => {
      const rows = shown
        .filter((e) => e.date === d.date)
        .map((e) => ({ id: e.id, icon: cfg.icon, iconColor: cfg.color, title: e.title, meta: e.meta }));
      const total =
        kind === "meals"
          ? dayCalories(d) > 0
            ? `${fmt(dayCalories(d))} kcal · ${d.meals.length} ${d.meals.length === 1 ? "meal" : "meals"}`
            : ""
          : dayWaterOz(d) > 0
            ? `${dayWaterOz(d)} oz`
            : "";
      return { date: d.date, heading: dayGroupHeading(d.date, todayKey), total, rows };
    });
  return (
    <PageContainer
      variant="focused"
      pathname={kind === "meals" ? "/track/meals" : "/track/water/history"}
    >
      <HistoryHeader kind={kind} />
      {signedOut ? (
        <HistoryPrivate kind={kind} />
      ) : (
      <>
      <div className="mt-4">
        <AdvancedFilters
          open={adv}
          onOpenChange={(o) => f.set("adv", o ? "1" : null)}
          activeCount={[!!day, !!of].filter(Boolean).length}
        >
          <FacetGroup
            label="Day"
            options={dayOpts}
            selected={day ? [day] : []}
            onToggle={(v) => f.set("day", day === v ? null : v)}
            onClear={() => f.set("day", null)}
          />
          <FacetGroup
            label={kind === "meals" ? "Meal" : "Kind"}
            options={bucketOpts}
            selected={of ? [of] : []}
            onToggle={(v) => f.set("of", of === v ? null : v)}
            onClear={() => f.set("of", null)}
          />
        </AdvancedFilters>
      </div>
      <p className="mt-4 text-[13px] type-meta text-text-secondary">
        <span className="type-row-figure text-text-primary">{shown.length}</span>
        {shown.length === 1 ? " entry" : " entries"}
        {shown.length !== all.length && ` of ${all.length}`}
      </p>
      {shown.length === 0 ? (
        <div className="panel mt-6 p-6 text-center">
          <Icon name="database" size={24} color="var(--color-text-secondary)" />
          <p className="mt-2 text-sm type-section-title text-text-primary">
            {all.length === 0 ? "Nothing logged yet" : "Nothing matches those filters"}
          </p>
          <div className="mt-4">
            <PrimaryButton label="Log something" onPress={() => navigate("/track")} />
          </div>
        </div>
      ) : (
        <DayGroupedList groups={groups} />
      )}
      </>
      )}
    </PageContainer>
  );
}
