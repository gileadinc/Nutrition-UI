"use client";

import { useState, type ReactNode } from "react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { ApiResource } from "@/lib/hooks/useApiResource";
import type { Change } from "@/lib/api/endpoints/adminAnalytics";
import { cn } from "@/lib/utils";
import { BTN_LIGHT, CARD, Loading, Segmented } from "./ui";

export type RangeDays = 7 | 30 | 90;

export function useRange(initial: RangeDays = 30) {
  return useState<RangeDays>(initial);
}

export function PeriodPicker({ days, onChange }: { days: RangeDays; onChange: (d: RangeDays) => void }) {
  return (
    <div className="mt-3">
      <Segmented
        label="Period"
        value={String(days) as "7" | "30" | "90"}
        onChange={(v) => onChange(Number(v) as RangeDays)}
        options={[
          { value: "7", label: "7 days" },
          { value: "30", label: "30 days" },
          { value: "90", label: "90 days" },
        ]}
      />
    </div>
  );
}

/** Percent change for a stat card, or undefined when there is nothing to compare with. */
export const pct = (c: Change | undefined) => (c && c.changePercent !== null ? Math.round(c.changePercent * 10) / 10 : undefined);

export const num = (n: number | undefined | null) => (n === undefined || n === null ? "–" : n.toLocaleString(undefined, { maximumFractionDigits: 1 }));

export const percent = (n: number | undefined | null) => (n === undefined || n === null ? "–" : `${Math.round(n * 10) / 10}%`);

const PLATFORMS: Record<string, string> = { ios: "iPhone (iOS)", android: "Android", web: "Website" };
export const platformLabel = (p: string) => PLATFORMS[p] ?? p;

const LOGGED: Record<string, string> = {
  meals: "Meals",
  water: "Water",
  weighIns: "Weigh-ins",
  nutrients: "Nutrient entries",
  activity: "Activity",
  medication: "Medication",
};
export const loggedLabel = (t: string) => LOGGED[t] ?? t;

const MEAL_SOURCES: Record<string, string> = {
  fastHack: "A fast hack",
  foodList: "Picked from the list",
  recipe: "A ForkThis recipe",
  customRecipe: "Their own recipe",
  other: "Something else",
};
export const mealSourceLabel = (s: string) => MEAL_SOURCES[s] ?? s;

export const sourceLabel = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : "Direct");

let regionNames: Intl.DisplayNames | null | undefined;
export function countryLabel(code: string): string {
  if (regionNames === undefined) {
    try {
      regionNames = new Intl.DisplayNames(undefined, { type: "region" });
    } catch {
      regionNames = null;
    }
  }
  try {
    return regionNames?.of(code.toUpperCase()) ?? code;
  } catch {
    return code || "Unknown";
  }
}

export const shortDate = (iso: string) =>
  new Date(`${iso.slice(0, 10)}T00:00:00`).toLocaleDateString(undefined, { month: "short", day: "numeric" });

/** A card for one report: its own loading and error state, so one failing endpoint doesn't blank the page. */
export function Panel<T>({
  title,
  res,
  className,
  children,
}: {
  title?: string;
  res: ApiResource<T>;
  className?: string;
  children: (data: T) => ReactNode;
}) {
  return (
    <div className={cn(CARD, className)}>
      {title && <p className="mb-3 text-[13px] font-semibold text-text-primary">{title}</p>}
      {res.error ? (
        <div role="alert" className="text-xs text-error-ink">
          Couldn’t load this: {res.error}{" "}
          <button type="button" onClick={res.refetch} className={cn(BTN_LIGHT, "ml-1 h-7 text-xs")}>
            Try again
          </button>
        </div>
      ) : !res.data ? (
        <Loading compact />
      ) : (
        children(res.data)
      )}
    </div>
  );
}

/** Same as Panel but without the card, for blocks that bring their own layout (stat grids). */
export function Loaded<T>({ res, children }: { res: ApiResource<T>; children: (data: T | null) => ReactNode }) {
  if (res.error) {
    return (
      <p role="alert" className="text-xs text-error-ink">
        Couldn’t load this: {res.error}{" "}
        <button type="button" onClick={res.refetch} className="font-semibold underline">
          Try again
        </button>
      </p>
    );
  }
  return <>{children(res.data)}</>;
}

export function EmptyNote({ children }: { children: ReactNode }) {
  return <p className="py-6 text-center text-xs text-text-secondary">{children}</p>;
}

export function ChangeText({ c, suffix = "vs the period before" }: { c: Change | undefined; suffix?: string }) {
  const v = pct(c);
  if (v === undefined) return null;
  return (
    <span className="text-[11px] text-text-secondary">
      <b className={v >= 0 ? "text-positive-ink" : "text-accent-ink"}>
        {v >= 0 ? "▲" : "▼"} {Math.abs(v)}%
      </b>{" "}
      {suffix}
    </span>
  );
}

const SERIES = {
  activePeople: "Active people",
  newPeople: "New people",
  visits: "Visits",
} as const;

/** Daily line chart with a metric switch. */
export function DailyChart({
  items,
  title = "People each day",
}: {
  items: { date: string; activePeople: number; newPeople: number; visits: number }[];
  title?: string;
}) {
  const [metric, setMetric] = useState<keyof typeof SERIES>("activePeople");
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs font-semibold text-text-primary">{title}</p>
        <Segmented
          label="Metric"
          value={metric}
          onChange={setMetric}
          options={(Object.keys(SERIES) as (keyof typeof SERIES)[]).map((k) => ({ value: k, label: SERIES[k] }))}
        />
      </div>
      {items.length === 0 ? (
        <EmptyNote>No activity recorded in this period.</EmptyNote>
      ) : (
        <div className="mt-4 h-60" role="img" aria-label={`${SERIES[metric]} each day`}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={items} margin={{ top: 4, right: 0, bottom: 0, left: 0 }}>
              <CartesianGrid vertical={false} stroke="var(--color-border-default)" />
              <XAxis
                dataKey="date"
                tickFormatter={shortDate}
                tick={{ fontSize: 10, fill: "var(--color-text-secondary)" }}
                tickLine={false}
                axisLine={false}
                minTickGap={40}
              />
              <YAxis
                orientation="right"
                allowDecimals={false}
                tick={{ fontSize: 10, fill: "var(--color-text-secondary)" }}
                tickLine={false}
                axisLine={false}
                width={32}
              />
              <Tooltip labelFormatter={(l) => shortDate(String(l))} contentStyle={{ fontSize: 12, borderRadius: 8 }} />
              <Line dataKey={metric} name={SERIES[metric]} stroke="var(--color-accent-graphic)" dot={false} strokeWidth={1.75} isAnimationActive={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </>
  );
}
