"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import { PageContainer } from "@/components/Layout";
import { TrackSwitch } from "@/components/Track/Dashboard";
import { HistoryHeader, HistoryPrivate } from "@/components/Track/LogParts";
import { HistoryBody, type HistoryEntry } from "@/components/Track/HistoryBody";
import { Link, useNavigate } from "@/lib/nav";
import { RangeToolbar, rangeWindow, type Range } from "@/components/Track/RangeToolbar";
import { METRICS, useReadingFor } from "@/screens/track/InsightMetricScreen";
import { useLogSheet } from "@/components/Track/LogSheet";
import { Icon, type IconName } from "@/components/Icon";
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
const pct = (a: number, b: number) => (b === 0 ? 0 : (a / b) * 100);
const mdOf = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-US", { month: "short", day: "numeric" });
};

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

const deltaOf = (m: TrackMetric, cur: TrackDay[], prev: TrackDay[]) => {
  const prevAvg = metricAverage(m, prev);
  const logged = prev.filter((d) => m.valueOf(d) > 0).length;
  return prevAvg === 0 || logged < Math.ceil(prev.length / 2)
    ? null
    : ((metricAverage(m, cur) - prevAvg) / prevAvg) * 100;
};

/* ------------------------------------------------------- Overview cards */

const CATEGORIES: { label: string; keys: string[] }[] = [
  { label: "Nutrition", keys: ["calories", "protein", "carbs"] },
  { label: "Limits", keys: ["fat"] },
  { label: "Movement", keys: ["activity", "steps"] },
  { label: "Hydration", keys: ["water"] },
  { label: "Body", keys: ["weight"] },
  { label: "Sleep & Wellbeing", keys: ["sleep"] },
  { label: "Routine", keys: ["medication"] },
];

/** A metric without its own ring: the average over the recorded days. */
function ReadingTile({
  label,
  icon,
  accent,
  figure,
  caption,
  note,
  to,
}: {
  label: string;
  icon: IconName;
  accent: string;
  figure: string;
  caption: string;
  note: string;
  to: string;
}) {
  return (
    <li className="min-w-0">
      <Link
        to={to}
        className="flex w-full flex-col gap-2 rounded-[20px] border border-border-divider bg-surface-card p-4 shadow-card transition-opacity hover:opacity-95"
      >
        <span className="flex items-center gap-2">
          <span aria-hidden className="flex size-7 shrink-0 items-center justify-center rounded-full bg-brand-warm-gray">
            <Icon name={icon} size={14} color={accent} />
          </span>
          <span className="text-[0.875rem] type-item-title text-text-primary">{label}</span>
        </span>
        <span className="text-[0.8125rem] type-meta text-text-primary">
          <span className="block text-lg type-section-title leading-6 text-brand-navy">{figure}</span>
          <span className="block">{caption}</span>
        </span>
        <span className="text-[0.8125rem] type-meta text-text-primary">{note}</span>
      </Link>
    </li>
  );
}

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
  const navigate = useNavigate();
  const openMetric = (label: string) => navigate(`/track/insights/${label.toLowerCase()}`);
  const today = isoDate(new Date());
  const { count, end, periodLabel, canNext } = rangeWindow(range, offset);
  const { history: medHistory } = useMedications({ history: true });
  const { days, isLoading } = useTrackDays(count, end);
  const { days: previous } = useTrackDays(count, shiftDate(end, -count));
  const [compare, setCompare] = useState(true);
  const [category, setCategory] = useState("all");
  const logged = days.filter(dayLogged).length;
  const logs = useLogSheet();
  const findings = buildInsights(days, medHistory);
  const readingFor = useReadingFor();
  const dates = new Set(days.map((d) => d.date));
  const doses = medHistory
    .filter((h) => dates.has(h.date))
    .reduce((t, h) => t + h.meds.filter((m) => m.taken).length, 0);
  const tileFor = (key: string) => {
    if (key === "medication")
      return doses > 0 ? (
        <ReadingTile
          key={key}
          label="Medication"
          icon="medication"
          accent="var(--color-brand-navy)"
          figure={`${doses} ${doses === 1 ? "dose" : "doses"}`}
          caption="Recorded as taken"
          note="Open your schedule"
          to="/track/medication"
        />
      ) : null;
    const m = METRICS[key];
    const values = days.map((d) => readingFor(key, d).value).filter((v): v is number => v !== null);
    if (values.length === 0) return null;
    const core = TRACK_METRICS.find((x) => x.label.toLowerCase() === key);
    if (core)
      return (
        <MetricTile
          key={key}
          metric={core}
          days={days}
          delta={compare ? deltaOf(core, days, previous) : null}
          onOpen={() => openMetric(core.label)}
        />
      );
    const average = values.reduce((t, v) => t + v, 0) / values.length;
    return (
      <ReadingTile
        key={key}
        label={m.label}
        icon={m.icon}
        accent={m.accent}
        figure={`${(Math.round(average * 10) / 10).toLocaleString("en-US")} ${m.unit}`}
        caption={days.length > 1 ? "Average per recorded day" : "Daily reading"}
        note={`${values.length} of ${days.length} ${days.length === 1 ? "day" : "days"} recorded`}
        to={`/track/insights/${key}`}
      />
    );
  };
  const groups = CATEGORIES.filter((c) => category === "all" || category === c.label)
    .map((c) => ({ label: c.label, tiles: c.keys.map(tileFor).filter(Boolean) }))
    .filter((g) => g.tiles.length > 0);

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
        <RangeToolbar
          range={range}
          offset={offset}
          today={today}
          canNext={canNext}
          periodLabel={periodLabel}
          onRange={(r) => {
            setRange(r);
            setOffset(0);
          }}
          onOffset={setOffset}
        />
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
              <Finding key={finding.id} finding={finding} days={days} onOpen={openMetric} />
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="every-metric" className="mt-[34px]">
        <h2 id="every-metric" className="text-lg type-section-title leading-6 text-brand-navy">
          Every Metric
        </h2>
        <p className="text-[0.8125rem] type-meta text-text-primary">
          Only metrics with recorded values in this range appear here. Tap any for its full detail.
        </p>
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
          {groups.length === 0 && (
            <div className="rounded-[20px] border border-border-divider bg-surface-card p-4 shadow-card">
              <p className="text-sm text-text-secondary">
                {isLoading ? "Loading…" : "No metrics recorded in this period."}
              </p>
              <div className="mt-1 flex flex-wrap gap-x-4">
                <button type="button" onClick={() => logs.open("home")} className="inline-flex min-h-11 items-center text-[0.875rem] type-button text-primary">
                  Log a metric
                </button>
                <Link to="/track" className="inline-flex min-h-11 items-center text-[0.875rem] type-button text-primary">
                  Back to LogThis!
                </Link>
              </div>
            </div>
          )}
          {groups.map((g) => (
            <section key={g.label} aria-label={g.label}>
              <h3 className="mb-2 text-[0.875rem] type-item-title text-text-primary">{g.label}</h3>
              <ul className="grid grid-cols-1 items-start gap-3 sm:grid-cols-2 lg:grid-cols-3">{g.tiles}</ul>
            </section>
          ))}
        </div>
      </section>

      <p className="mt-6 text-[0.8125rem] type-meta text-text-primary">
        These are estimates, not exact measurements. This is not medical advice.
      </p>
    </PageContainer>
  );
}

/* ------------------------------------------------- Entry history screen */

export function TrackEntryHistoryScreen({ kind }: { kind: "meals" | "water" }) {
  const { days } = useTrackDays(365);
  const session = useAppSession();
  const signedOut = session.ready && !session.isSignedIn;
  const entries: HistoryEntry[] = days.flatMap((d) =>
    kind === "meals"
      ? d.meals.map((m) => ({
          id: m.id,
          date: d.date,
          at: m.loggedAt,
          title: m.title,
          summary: `${m.calories} kcal · ${m.mealType}`,
          bucket: m.mealType,
          value: m.calories,
          details: [
            ["Meal Type", m.mealType],
            ["Calories", `${m.calories} kcal`],
            ["Protein", `${m.protein} g`],
            ["Carbs", `${m.carbs} g`],
            ["Fat", `${m.fat} g`],
          ] as [string, string][],
        }))
      : d.hydration.map((w) => ({
          id: w.id,
          date: d.date,
          at: w.loggedAt,
          title: "Water",
          summary: `${w.ounces} oz`,
          bucket: w.ounces >= 16 ? "Large" : "Small",
          value: w.ounces,
          details: [["Amount", `${w.ounces} oz`]] as [string, string][],
        })),
  );
  const today = days[days.length - 1];
  return (
    <PageContainer
      variant="focused"
      pathname={kind === "meals" ? "/track/meals" : "/track/water/history"}
    >
      <HistoryHeader kind={kind} />
      {signedOut ? (
        <HistoryPrivate kind={kind} />
      ) : (
        <HistoryBody
          kind={kind}
          entries={entries}
          goal={kind === "meals" ? today?.calorieGoal : today?.waterGoalOz}
        />
      )}
    </PageContainer>
  );
}
