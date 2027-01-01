"use client";

import { useState } from "react";
import { MacrosByMealChart } from "@/components/Charts/TodayCharts";
import { Icon } from "@/components/Icon";
import { MetricChart, shortDate } from "@/components/Track/MetricCharts";
import { isoDate } from "@/lib/nutrition";
import { useActivity } from "@/lib/store";
import {
  TRACK_METRICS,
  dayCalories,
  dayProtein,
  dayWaterOz,
  metricByLabel,
  type TrackDay,
  useTrackDays,
} from "@/lib/track";
import { cn } from "@/lib/utils";
import { useBodyLog } from "./bodyLog";
import { MEALS, WidgetCard, fmt, useToday } from "./TrackOverview";
import { useLogSheet } from "./LogSheet";
import { StackedWeek, TonalRings } from "./OverviewParts";

const MEAL_BAR: Record<(typeof MEALS)[number], string> = {
  Breakfast: "var(--color-metric-teal)",
  Lunch: "var(--color-accent)",
  Dinner: "var(--color-brand-navy)",
  Snack: "var(--color-navy-400)",
};

const FEELING_LABEL: Record<string, string> = {
  rough: "Rough",
  low: "Low",
  okay: "Okay",
  good: "Good",
  great: "Great",
};
const FEELING_LEVEL: Record<string, number> = { rough: 1, low: 2, okay: 3, good: 4, great: 5 };

function Dots({ value, color }: { value: number | undefined; color: string }) {
  return (
    <span aria-hidden className="flex gap-1">
      {[1, 2, 3, 4, 5].map((n) => (
        <span
          key={n}
          className="h-2 w-5 rounded-full"
          style={{
            backgroundColor:
              value !== undefined && n <= value ? color : "var(--color-border-divider)",
          }}
        />
      ))}
    </span>
  );
}

/** The "More on today" block under the overview grid. */
export function MoreOnToday() {
  const day = useToday();
  const { days } = useTrackDays(7);
  const activity = useActivity();
  const body = useBodyLog();
  const logs = useLogSheet();
  const [pick, setPick] = useState<string>("Calories");
  const [selected, setSelected] = useState<number | null>(null);
  if (!day) return null;

  const steps = body.today.steps ?? 0;
  const sleepHours = body.today.sleepHours ?? 0;
  // Only the goals that have something recorded against them.
  const goals = [
    { key: "calories", label: "Calories", value: dayCalories(day), goal: day.calorieGoal, unit: "kcal", fill: "var(--color-accent)" },
    { key: "protein", label: "Protein", value: dayProtein(day), goal: day.proteinGoal, unit: "g", fill: "var(--color-brand-navy)" },
    { key: "water", label: "Water", value: dayWaterOz(day), goal: day.waterGoalOz, unit: "oz", fill: "var(--color-water)" },
    { key: "activity", label: "Activity", value: activity.todayMinutes, goal: activity.goalMinutes, unit: "min", fill: "var(--color-navy-400)" },
    { key: "steps", label: "Steps", value: steps, goal: 8000, unit: "", fill: "var(--color-metric-teal)" },
    { key: "sleep", label: "Sleep", value: sleepHours, goal: 8, unit: "h", fill: "var(--color-badge-gold)" },
  ]
    .filter((g) => g.value > 0 && g.goal > 0)
    .map((g) => ({ ...g, pct: Math.round((g.value / g.goal) * 100) }));
  const reached = goals.filter((g) => g.pct >= 100).length;
  const closest = goals.filter((g) => g.pct < 100).sort((a, b) => b.pct - a.pct)[0];

  // Calories, protein and water come from food entries; the rest from the activity log and check-in.
  const extras = [
    { label: "Active min", unit: "min", valueOf: (d: TrackDay) => activity.entries.filter((e) => isoDate(new Date(e.loggedAt)) === d.date).reduce((t, e) => t + e.minutes, 0), goalOf: () => activity.goalMinutes },
    { label: "Steps", unit: "steps", valueOf: (d: TrackDay) => body.all[d.date]?.steps ?? 0, goalOf: () => 8000 },
    { label: "Sleep", unit: "h", valueOf: (d: TrackDay) => body.all[d.date]?.sleepHours ?? 0, goalOf: () => 8 },
  ];
  const choices = [...TRACK_METRICS, ...extras].filter((m) => days.some((d) => m.valueOf(d) > 0));
  const picked = choices.some((m) => m.label === pick) ? pick : (choices[0]?.label ?? "Calories");
  const extra = extras.find((m) => m.label === picked);
  const metric = extra ?? metricByLabel(picked);
  const letter = (date: string) => new Date(`${date}T12:00:00`).toLocaleDateString("en-US", { weekday: "short" }).slice(0, 1);
  const dayIdx = Math.min(selected ?? days.length - 1, days.length - 1);
  const focus = days[dayIdx] ?? days[days.length - 1];
  const focusValue = metric.valueOf(focus);
  const focusGoal = metric.goalOf(focus);
  const logged = days.filter((d) => metric.valueOf(d) > 0);
  const average = logged.length
    ? logged.reduce((t, d) => t + metric.valueOf(d), 0) / logged.length
    : null;
  // Calories are a target to stay within; the rest are goals to reach.
  const underIsGood = metric.label === "Calories";
  const met = logged.filter((d) =>
    underIsGood ? metric.valueOf(d) <= metric.goalOf(d) : metric.valueOf(d) >= metric.goalOf(d),
  ).length;

  const perMeal = MEALS.map((m) => {
    const rows = day.meals.filter((x) => x.mealType === m);
    const protein = Math.round(rows.reduce((s, x) => s + x.protein, 0));
    const carbs = Math.round(rows.reduce((s, x) => s + x.carbs, 0));
    const fat = Math.round(rows.reduce((s, x) => s + x.fat, 0));
    return {
      meal: m,
      protein,
      carbs,
      fat,
      calories: Math.round(rows.reduce((s, x) => s + x.calories, 0)),
    };
  });
  const mostProtein = [...perMeal].sort((a, b) => b.protein - a.protein)[0];

  const feeling = body.today.feeling ?? null;
  const hasCheckIn = sleepHours > 0 || feeling !== null;
  const moodLevel = feeling ? FEELING_LEVEL[feeling] : undefined;

  return (
    <section aria-label="More on today" data-testid="today-pulse" className="flex flex-col gap-3">
      <div>
        <h2 className="eyebrow text-[12px]">More On Today</h2>
        <p className="mt-1 text-[13px] type-meta text-text-secondary">
          Your goals, the week, nutrients and how you feel. Hover, tap or choose to explore.
        </p>
      </div>
      <div className="grid grid-cols-1 items-start gap-3 xl:grid-cols-12">
        {goals.length > 0 && (
          <WidgetCard
            title="Daily Goals"
            icon="target"
            subtitle="Your recorded goals"
            heightClass="h-auto"
            className="xl:col-span-5"
            stats={[
              { label: "Reached", value: `${reached} of ${goals.length}` },
              {
                label: "Next closest",
                value: closest ? closest.label : "–",
                note: closest ? `${closest.pct}% there` : "Nothing in progress",
              },
            ]}
          >
            <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-3">
              <TonalRings
                rows={goals.map((g) => ({ key: g.key, value: g.value, target: g.goal, fill: g.fill }))}
                size={168}
                label={`Today against each goal: ${goals.map((g) => `${g.label} ${g.pct}%`).join(", ")}`}
              >
                <span className="text-[22px] type-row-figure tabular-nums text-brand-navy">
                  {reached}/{goals.length}
                </span>
                <span className="mt-1 text-[11px] text-text-secondary">reached</span>
              </TonalRings>
              <ul aria-label="Today against each goal" className="min-w-[10rem] flex-1 space-y-2 text-[12px]">
                {goals.map((g) => (
                  <li key={g.key} className="flex items-center gap-2">
                    <span aria-hidden className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: g.fill }} />
                    <span className="min-w-0 flex-1 text-text-primary">{g.label}</span>
                    <span className="shrink-0 tabular-nums text-text-secondary">
                      {fmt(g.value)} / {fmt(g.goal)}
                      {g.unit}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </WidgetCard>
        )}

        <WidgetCard
          title="This Week"
          icon="activity"
          subtitle="Pick a metric, then a day"
          heightClass="h-[14rem]"
          className={goals.length > 0 ? "xl:col-span-7" : "xl:col-span-12"}
          stats={[
            {
              label: focus.date === isoDate(new Date()) ? "Today" : shortDate(focus.date),
              value: focusValue > 0 ? fmt(focusValue) : "–",
              unit: focusValue > 0 ? metric.unit : undefined,
              note:
                focusValue > 0 && focusGoal > 0
                  ? `${Math.round((focusValue / focusGoal) * 100)}% of ${fmt(focusGoal)}`
                  : "Not logged",
            },
            {
              label: "Average",
              value: average === null ? "–" : fmt(average),
              unit: average === null ? undefined : metric.unit,
              note: `${logged.length} of ${days.length} days`,
            },
            {
              label: underIsGood ? "Within target" : "Goal met",
              value: `${met} of ${logged.length}`,
              note: logged.length === 1 ? "logged day" : "logged days",
            },
          ]}
        >
          <div className="flex h-full flex-col gap-2">
            <div
              role="group"
              aria-label="Week metric"
              className="flex gap-1.5 overflow-x-auto pb-0.5"
            >
              {choices.map((m) => (
                <button
                  key={m.label}
                  type="button"
                  aria-pressed={picked === m.label}
                  onClick={() => setPick(m.label)}
                  className={cn(
                    "tap-44 relative flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-3 text-[12px]",
                    picked === m.label
                      ? "border-transparent bg-selected text-on-selected type-button"
                      : "border-border-default bg-white text-text-secondary type-button-secondary",
                  )}
                >
                  {picked === m.label && (
                    <Icon name="tick" size={12} color="var(--color-on-selected)" />
                  )}
                  {m.label}
                </button>
              ))}
            </div>
            {picked === "Calories" ? (
              <>
                <div className="min-h-0 flex-1">
                  <StackedWeek
                    points={days.map((d) => ({
                      label: new Date(`${d.date}T12:00:00`).toLocaleDateString("en-US", { weekday: "short" }).slice(0, 1),
                      parts: MEALS.map((m) => ({
                        name: m,
                        value: d.meals.filter((x) => x.mealType === m).reduce((t, x) => t + x.calories, 0),
                        color: MEAL_BAR[m],
                      })),
                    }))}
                    goal={focusGoal}
                    unit={metric.unit}
                    selected={dayIdx}
                    onSelect={setSelected}
                  />
                </div>
                <ul aria-label="Meals" className="flex flex-wrap gap-x-4 text-[11px] text-text-secondary">
                  {MEALS.map((m) => (
                    <li key={m} className="flex items-center gap-1.5">
                      <span aria-hidden className="size-2 rounded-full" style={{ backgroundColor: MEAL_BAR[m] }} />
                      {m}
                    </li>
                  ))}
                </ul>
              </>
            ) : extra ? (
              <div className="min-h-0 flex-1">
                <StackedWeek
                  points={days.map((d) => ({ label: letter(d.date), parts: [{ name: extra.label, value: extra.valueOf(d), color: "var(--color-metric-teal)" }] }))}
                  goal={focusGoal}
                  unit={extra.unit}
                  selected={dayIdx}
                  onSelect={setSelected}
                />
              </div>
            ) : (
              <div className="min-h-0 flex-1">
                <MetricChart
                  metric={metricByLabel(picked)}
                  days={days}
                  labels={days.map((d) =>
                    new Date(`${d.date}T12:00:00`)
                      .toLocaleDateString("en-US", { weekday: "short" })
                      .slice(0, 1),
                  )}
                  selected={dayIdx}
                  onSelect={setSelected}
                />
              </div>
            )}
          </div>
        </WidgetCard>

        {day.meals.length > 0 && (
          <WidgetCard
            title="Macros By Meal"
            icon="forkSpoon"
            subtitle="Where today’s protein, carbs and fat came from"
            heightClass="h-[13rem]"
            className={hasCheckIn ? "xl:col-span-6" : "xl:col-span-12"}
            stats={[{ label: "Most protein", value: mostProtein.meal, note: `${mostProtein.protein}g` }]}
          >
            <MacrosByMealChart data={perMeal.filter((m) => day.meals.some((x) => x.mealType === m.meal))} />
          </WidgetCard>
        )}

        {hasCheckIn && (
        <WidgetCard
          title="Check-in"
          icon="faceSmile"
          subtitle="Last night and how you feel"
          action={
            <button
              type="button"
              onClick={() => logs.open("feelings")}
              aria-label="Log a check-in"
              className="tap-44 relative flex h-8 shrink-0 items-center rounded-full border border-border-default bg-white px-3 text-[12px] type-button-secondary text-text-primary hover:border-text-neutral-400"
            >
              Log
            </button>
          }
          heightClass="h-auto min-h-[10rem]"
          className={day.meals.length > 0 ? "xl:col-span-6" : "xl:col-span-12"}
        >
            <div className="flex flex-col gap-4">
              <div>
                <div className="mb-1.5 flex items-baseline justify-between gap-2">
                  <p className="text-[12px] type-item-title text-text-primary">Sleep</p>
                  <p className="text-[12px] tabular-nums text-text-secondary">
                    {sleepHours > 0 ? `${sleepHours} h of 8 h` : "Not logged"}
                  </p>
                </div>
                {sleepHours > 0 && (
                  <div aria-hidden className="h-3 rounded-full bg-border-divider">
                    <span
                      className="block h-full rounded-full"
                      style={{
                        width: `${Math.min(100, (sleepHours / 8) * 100)}%`,
                        backgroundColor: "var(--color-navy-400)",
                      }}
                    />
                  </div>
                )}
              </div>
              <dl className="flex flex-col gap-2">
                {[
                  {
                    key: "energy",
                    label: "Energy",
                    value: undefined,
                    color: "var(--color-accent-graphic)",
                  },
                  {
                    key: "mood",
                    label: "Mood",
                    value: moodLevel,
                    color: "var(--color-badge-gold)",
                  },
                  {
                    key: "sleepQuality",
                    label: "Sleep quality",
                    value: undefined,
                    color: "var(--color-navy-400)",
                  },
                ].map((r) => (
                  <div key={r.key} className="flex items-center gap-3">
                    <dt className="w-24 shrink-0 text-[12px] type-meta text-text-secondary">
                      {r.label}
                    </dt>
                    <dd className="flex min-w-0 flex-1 items-center gap-2">
                      <Dots value={r.value} color={r.color} />
                      <span className="truncate text-[12px] text-text-primary">
                        {r.value === undefined
                          ? "Not checked in"
                          : (feeling && FEELING_LABEL[feeling]) || ""}
                      </span>
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
        </WidgetCard>
        )}
      </div>
    </section>
  );
}
