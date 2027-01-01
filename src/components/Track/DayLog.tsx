"use client";

import { EditMealButton } from "./EditMealButton";
import { useState } from "react";
import { Icon, type IconName } from "@/components/Icon";
import { Link } from "@/lib/nav";
import { isoDate } from "@/lib/nutrition";
import { useActivity, useMedications, useWeight } from "@/lib/store";
import { dayCalories, dayProtein, dayWaterOz, shiftDate, useTrackDays, type TrackMeal } from "@/lib/track";
import { cn } from "@/lib/utils";
import { useBodyLog } from "./bodyLog";

interface Entry {
  id: string;
  at: Date;
  icon: IconName;
  title: string;
  sub: string;
  figure: string;
  meal?: TrackMeal;
}

const MEAL_DOT: Record<string, string> = {
  Breakfast: "var(--color-metric-teal)",
  Lunch: "var(--color-accent)",
  Dinner: "var(--color-brand-navy)",
  Snack: "var(--color-navy-400)",
};

const fmt = (n: number) => Math.round(n).toLocaleString("en-US");
const clock = (d: Date) => d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
const partOfDay = (d: Date) => (d.getHours() < 12 ? "Morning" : d.getHours() < 18 ? "Afternoon" : "Evening");

/**
 * The wide-screen "Today's Log" (forkthis web deployment): a day picker, the day's totals, calories
 * by meal, everything with a time in order, and the once-a-day readings beside it.
 */
export function DayLog({ onRemoveMeal }: { onRemoveMeal: (m: TrackMeal) => void }) {
  const today = isoDate(new Date());
  const [date, setDate] = useState(today);
  const [openId, setOpenId] = useState<string | null>(null);
  const noon = new Date(`${date}T12:00:00`);
  const { days } = useTrackDays(1, noon);
  const activity = useActivity();
  const { meds } = useMedications();
  const weight = useWeight();
  const body = useBodyLog();
  const day = days[0];
  if (!day) return null;

  const active = activity.entries.filter((e) => isoDate(new Date(e.loggedAt)) === date);
  const minutes = active.reduce((s, e) => s + e.minutes, 0);
  const entries: Entry[] = [
    ...day.meals.map((m) => ({ id: m.id, at: new Date(m.loggedAt), icon: "forkSpoon" as const, title: m.title, sub: m.mealType, figure: `${fmt(m.calories)} kcal`, meal: m })),
    ...day.hydration.map((w) => ({ id: w.id, at: new Date(w.loggedAt), icon: "droplet" as const, title: "Water", sub: "Hydration", figure: `${fmt(w.ounces)} oz` })),
    ...active.map((e) => ({ id: e.id, at: new Date(e.loggedAt), icon: "walking" as const, title: e.name, sub: "Activity", figure: `${e.minutes} min` })),
    // Doses are only known for today.
    ...(date === today ? meds : [])
      .filter((m) => m.taken && m.loggedAt)
      .map((m) => ({ id: m.key, at: new Date(m.loggedAt!), icon: "medication" as const, title: m.name, sub: `Recorded taken${m.dose ? ` · ${m.dose}` : ""}`, figure: "1 dose" })),
  ].sort((a, b) => a.at.getTime() - b.at.getTime());

  const eaten = dayCalories(day);
  const byMeal = Object.keys(MEAL_DOT).map((name) => ({
    name,
    value: day.meals.filter((m) => m.mealType === name).reduce((s, m) => s + m.calories, 0),
  }));
  const reading = body.all[date];
  const pounds = weight.readings.find((r) => r.date === date)?.pounds;
  const others = (
    [
      ["Weight", pounds === undefined ? null : `${pounds.toFixed(1)} lb`],
      ["Steps", reading?.steps ? `${fmt(reading.steps)} steps` : null],
      ["Sleep", reading?.sleepHours ? `${reading.sleepHours} h` : null],
      ["Mood", reading?.feeling ?? null],
      ["Carbs", day.meals.length ? `${fmt(day.meals.reduce((s, m) => s + m.carbs, 0))} g` : null],
      ["Fat", day.meals.length ? `${fmt(day.meals.reduce((s, m) => s + m.fat, 0))} g` : null],
    ] as [string, string | null][]
  ).filter((x): x is [string, string] => x[1] !== null);

  const tiles = [
    { label: "Calories", value: fmt(eaten), unit: "kcal", note: `${day.meals.length} ${day.meals.length === 1 ? "meal" : "meals"} logged`, dot: "bg-accent" },
    { label: "Protein", value: fmt(dayProtein(day)), unit: "g", note: "Recorded total", dot: "bg-brand-navy" },
    { label: "Water", value: fmt(dayWaterOz(day)), unit: "oz", note: `${day.hydration.length} drinks recorded`, dot: "bg-metric-teal" },
    { label: "Active Minutes", value: String(minutes), unit: "min", note: "Recorded duration", dot: "bg-metric-teal" },
  ];
  const step = (n: number) => setDate(isoDate(shiftDate(noon, n)));
  const round = "grid size-9 place-items-center rounded-full text-brand-navy hover:bg-navy-soft disabled:opacity-30";

  return (
    <section aria-labelledby="day-log-title" data-slot="day-log" className="panel min-w-0 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="day-log-title" className="text-[15px] type-section-title text-brand-navy">
            {date === today ? "Today's Log" : "Daily Log"}
          </h2>
          <p className="text-xs text-text-secondary">{noon.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })}</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 rounded-2xl border border-border-default px-2 py-1">
            <button type="button" aria-label="Previous day" onClick={() => step(-1)} className={round}>
              <Icon name="chevronLeft" size={16} color="currentColor" />
            </button>
            <input type="date" aria-label="Log date" value={date} max={today} onChange={(e) => e.target.value && setDate(e.target.value)} className="h-9 bg-transparent text-[13px] text-text-primary" />
            <button type="button" aria-label="Next day" disabled={date >= today} onClick={() => step(1)} className={round}>
              <Icon name="chevronRight" size={16} color="currentColor" />
            </button>
          </div>
          <Link to="/track/log-meal" className="inline-flex h-11 items-center gap-2 rounded-full bg-brand-navy px-4 text-[13px] type-button text-white hover:bg-primary-hover">
            <Icon name="plusSign" size={14} color="currentColor" /> Add Entry
          </Link>
        </div>
      </div>

      <dl className="mt-4 grid grid-cols-2 divide-border-divider rounded-2xl border border-border-divider lg:grid-cols-4 lg:divide-x">
        {tiles.map((t) => (
          <div key={t.label} className="p-3">
            <dt className="flex items-center gap-1.5 text-xs text-text-primary">
              <span aria-hidden className={cn("size-1.5 rounded-full", t.dot)} />
              {t.label}
            </dt>
            <dd className="text-[22px] type-numeral tabular-nums text-brand-navy">
              {t.value}
              <span className="ml-0.5 text-[11px] text-text-secondary">{t.unit}</span>
            </dd>
            <dd className="text-[11px] text-text-secondary">{t.note}</dd>
          </div>
        ))}
      </dl>

      {eaten > 0 && (
        <div className="mt-3 rounded-2xl border border-border-divider p-3">
          <div className="flex justify-between text-xs">
            <p className="type-item-title text-text-primary">Calories by Meal</p>
            <p className="text-text-secondary">{day.meals.length} meals</p>
          </div>
          <div aria-hidden className="mt-2 flex h-1.5 overflow-hidden rounded-full">
            {byMeal.map((m) => (
              <span key={m.name} style={{ width: `${(m.value / eaten) * 100}%`, backgroundColor: MEAL_DOT[m.name] }} />
            ))}
          </div>
          <ul className="mt-2 grid grid-cols-2 gap-x-6 gap-y-1 text-[11px] lg:grid-cols-4">
            {byMeal.map((m) => (
              <li key={m.name} className="flex items-center gap-1.5">
                <span aria-hidden className="size-1.5 rounded-full" style={{ backgroundColor: MEAL_DOT[m.name] }} />
                <span className="flex-1 text-text-primary">{m.name}</span>
                <span className="tabular-nums text-text-secondary">{fmt(m.value)} kcal</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className={cn("mt-3 grid items-start gap-3", others.length > 0 && "lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]")}>
        <div className="min-w-0">
          <div className="flex justify-between">
            <h3 className="text-[13px] type-section-title text-brand-navy">Recorded Entries</h3>
            <p className="text-[11px] text-text-secondary">{entries.length} timed entries</p>
          </div>
          {entries.length === 0 && <p className="mt-2 text-[13px] text-text-secondary">Nothing was logged on this day.</p>}
          {["Morning", "Afternoon", "Evening"].map((part) => {
            const list = entries.filter((e) => partOfDay(e.at) === part);
            if (!list.length) return null;
            return (
              <div key={part} className="mt-3">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-text-secondary">{part}</p>
                <ul className="divide-y divide-border-divider">
                  {list.map((e) => (
                    <li key={e.id}>
                      <div className="flex min-h-12 items-center gap-3 py-1.5">
                        <span className="w-14 shrink-0 text-[11px] tabular-nums text-text-secondary">{clock(e.at)}</span>
                        <span aria-hidden className="grid size-7 shrink-0 place-items-center rounded-full bg-navy-soft text-brand-navy">
                          <Icon name={e.icon} size={13} color="currentColor" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[13px] type-item-title text-text-primary">{e.title}</span>
                          <span className="block text-[11px] text-text-secondary">{e.sub}</span>
                        </span>
                        <span className="shrink-0 text-[13px] type-row-figure tabular-nums text-brand-navy">{e.figure}</span>
                        {e.meal ? (
                          <button type="button" aria-expanded={openId === e.id} aria-label={`Show options for ${e.title}`} onClick={() => setOpenId(openId === e.id ? null : e.id)} className={round}>
                            <Icon name="arrowDownSmall" size={14} color="currentColor" />
                          </button>
                        ) : (
                          <span aria-hidden className="w-9" />
                        )}
                      </div>
                      {e.meal && openId === e.id && (
                        <div className="flex items-center justify-between gap-3 pb-2 pl-[4.25rem] text-xs text-text-secondary">
                          <span className="mr-auto">{fmt(e.meal.protein)} g protein</span>
                          <EditMealButton meal={e.meal} className="h-9" />
                          <button type="button" onClick={() => onRemoveMeal(e.meal!)} className="inline-flex h-9 items-center gap-1.5 rounded-full px-3 hover:bg-brand-warm-gray">
                            <Icon name="trash" size={14} color="currentColor" /> Remove
                          </button>
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
        {others.length > 0 && (
          <div className="rounded-2xl border border-border-divider p-3">
            <h3 className="text-[13px] type-section-title text-brand-navy">Other Recorded Readings</h3>
            <p className="text-[11px] text-text-secondary">Daily totals or latest readings, without individual event times.</p>
            <dl className="mt-2 grid grid-cols-2 gap-x-4 text-[12px]">
              {others.map(([k, v]) => (
                <div key={k} className="flex justify-between gap-2 border-b border-border-divider py-2">
                  <dt className="text-text-secondary">{k}</dt>
                  <dd className={cn("font-semibold tabular-nums text-text-primary", k === "Mood" && "capitalize")}>{v}</dd>
                </div>
              ))}
            </dl>
          </div>
        )}
      </div>
    </section>
  );
}
