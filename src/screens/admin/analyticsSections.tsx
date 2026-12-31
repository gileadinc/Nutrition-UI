"use client";

import { useEffect, useState, type ReactNode } from "react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import * as analytics from "@/lib/api/endpoints/adminAnalytics";
import { useApiResource } from "@/lib/hooks";
import { cn } from "@/lib/utils";
import { ChangeText, EmptyNote, num, pct, shortDate, type RangeDays } from "./analyticsUi";
import { CARD, Segmented } from "./ui";

/** Pills that jump to the sections of a long report. */
export function SectionNav({ items }: { items: [string, string][] }) {
  const [active, setActive] = useState(items[0][0]);
  const ids = items.map(([id]) => id).join();
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        const seen = entries.find((e) => e.isIntersecting);
        if (seen) setActive(seen.target.id);
      },
      // A band near the top of the window: whichever section crosses it is the one being read.
      { rootMargin: "-25% 0px -70% 0px" },
    );
    for (const id of ids.split(",")) {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    }
    return () => observer.disconnect();
  }, [ids]);
  return (
    <nav aria-label="On this page" className="sticky top-[72px] z-10 -mx-4 flex gap-2.5 overflow-x-auto bg-background-base px-4 py-3 sm:flex-wrap lg:-mx-6 lg:px-6">
      {items.map(([id, label]) => (
        <a
          key={id}
          href={`#${id}`}
          aria-current={active === id ? "true" : undefined}
          onClick={() => setActive(id)}
          className={cn(
            "inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full border px-5 text-[13px] font-semibold",
            active === id ? "border-transparent bg-brand-navy text-text-on-dark" : "border-border-default bg-white text-text-secondary hover:text-brand-navy",
          )}
        >
          {active === id && <span aria-hidden>✓</span>}
          {label}
        </a>
      ))}
    </nav>
  );
}

export function Section({ id, title, description, aside, children }: { id: string; title: string; description?: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <section id={id} aria-label={title} className="flex scroll-mt-36 flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-2 border-b border-border-divider pb-3">
        <div>
          <h2 className="text-xl font-bold text-brand-navy">{title}</h2>
          {description && <p className="max-w-2xl text-xs text-text-secondary">{description}</p>}
        </div>
        {aside}
      </div>
      {children}
    </section>
  );
}

export type DailyMetric = "activePeople" | "newPeople" | "visits";
const METRIC: Record<DailyMetric, string> = { activePeople: "Active people", newPeople: "New people", visits: "Visits" };

const sentence = (label: string, change: number | undefined, days: number) =>
  change === undefined
    ? `${label}, last ${days} days.`
    : change === 0
      ? `${label} are level with the previous ${days} days.`
      : `${label} are ${change > 0 ? "up" : "down"} ${Math.abs(Math.round(change))}% on the previous ${days} days.`;

/** A daily series with its headline, a table view and the period before for comparison. */
export function TrendChart({
  data,
  metric,
  title,
  days,
  change,
}: {
  data: analytics.DailyPeople;
  metric: DailyMetric;
  title: string;
  days: RangeDays;
  change: analytics.Change | undefined;
}) {
  const [view, setView] = useState<"chart" | "table">("chart");
  const [compare, setCompare] = useState(false);
  const { previousFrom, previousTo } = data.period;
  const before = useApiResource(() => analytics.peopleDaily({ from: previousFrom, to: previousTo }), [previousFrom, previousTo], { enabled: compare });
  // The two periods have the same length, so they line up day for day.
  const rows = data.items.map((d, i) => ({ date: d.date, value: d[metric], before: compare ? before.data?.items[i]?.[metric] : undefined }));

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs font-semibold text-text-secondary">{title}</p>
        <Segmented label="View" value={view} onChange={setView} options={[{ value: "chart", label: "Chart" }, { value: "table", label: "Table" }]} />
      </div>
      <p className="mt-2 text-base font-bold text-text-primary">{sentence(METRIC[metric], pct(change), days)}</p>
      {!rows.length ? (
        <EmptyNote>No activity recorded in this period.</EmptyNote>
      ) : view === "chart" ? (
        <div className="mt-3 h-60" role="img" aria-label={`${METRIC[metric]} each day`}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={rows} margin={{ top: 4, right: 0, bottom: 0, left: 0 }}>
              <CartesianGrid vertical={false} stroke="var(--color-border-default)" />
              <XAxis dataKey="date" tickFormatter={shortDate} tick={{ fontSize: 10, fill: "var(--color-text-secondary)" }} tickLine={false} axisLine={false} minTickGap={40} />
              <YAxis orientation="right" allowDecimals={false} tick={{ fontSize: 10, fill: "var(--color-text-secondary)" }} tickLine={false} axisLine={false} width={32} />
              <Tooltip labelFormatter={(l) => shortDate(String(l))} contentStyle={{ fontSize: 12, borderRadius: 8 }} />
              <Line dataKey="value" name={METRIC[metric]} stroke="var(--color-accent-graphic)" dot={false} strokeWidth={1.75} isAnimationActive={false} />
              {compare && <Line dataKey="before" name="Period before" stroke="var(--color-text-secondary)" strokeDasharray="4 4" dot={false} strokeWidth={1.25} isAnimationActive={false} />}
            </LineChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div className="mt-3 max-h-60 overflow-auto">
          <table className="w-full text-left text-xs">
            <thead className="text-text-secondary">
              <tr>
                <th className="py-1 font-medium">Date</th>
                <th className="py-1 font-medium">{METRIC[metric]}</th>
                {compare && <th className="py-1 font-medium">Period before</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-border-divider">
              {rows.map((r) => (
                <tr key={r.date}>
                  <td className="py-1">{shortDate(r.date)}</td>
                  <td className="py-1 tabular-nums">{r.value}</td>
                  {compare && <td className="py-1 tabular-nums">{r.before ?? "–"}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <button type="button" aria-pressed={compare} onClick={() => setCompare(!compare)} className="mt-3 rounded-full border border-border-default px-3 py-1.5 text-xs font-semibold text-brand-navy">
        {compare ? "Hide the period before" : "Compare with the period before"}
      </button>
      {compare && before.error && (
        <p role="alert" className="mt-1 text-xs text-error-ink">
          {before.error}
        </p>
      )}
    </>
  );
}

/** Active people, new people and visits as one switchable chart. */
export function MetricExplorer({ summary, daily, days }: { summary: analytics.PeopleSummary | null; daily: analytics.DailyPeople; days: RangeDays }) {
  const [metric, setMetric] = useState<DailyMetric>("activePeople");
  return (
    <div className={cn(CARD, "p-0")}>
      <div role="tablist" aria-label="Measure" className="grid border-b border-border-divider sm:grid-cols-3">
        {(Object.keys(METRIC) as DailyMetric[]).map((k) => (
          <button key={k} type="button" role="tab" aria-selected={metric === k} onClick={() => setMetric(k)} className={cn("border-b-2 px-4 py-3 text-left", metric === k ? "border-brand-navy bg-navy-soft" : "border-transparent")}>
            <span className="block text-[11px] font-semibold text-text-secondary">{METRIC[k]}</span>
            <span className="block text-2xl type-numeral text-brand-navy">{num(summary?.[k].value)}</span>
            <ChangeText c={summary?.[k]} suffix={`vs previous ${days} days`} />
          </button>
        ))}
      </div>
      <div className="p-5">
        <TrendChart data={daily} metric={metric} title={`${METRIC[metric]}, last ${days} days`} days={days} change={summary?.[metric]} />
      </div>
    </div>
  );
}
