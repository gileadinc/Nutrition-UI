"use client";

import { useState, type ReactNode } from "react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Icon, type IconName } from "@/components/Icon";
import * as analytics from "@/lib/api/endpoints/adminAnalytics";
import { useApiResource } from "@/lib/hooks";
import { Link } from "@/lib/nav";
import { cn } from "@/lib/utils";
import { BarList, ChangeText, duration, EmptyNote, num, Panel, pct, shortDate, type RangeDays } from "./analyticsUi";
import { CARD, Segmented } from "./ui";

/** Pills that jump to the sections of a long report. */
export function SectionNav({ items }: { items: [string, string][] }) {
  const [active, setActive] = useState(items[0][0]);
  return (
    <nav aria-label="On this page" className="flex flex-wrap gap-2">
      {items.map(([id, label]) => (
        <a
          key={id}
          href={`#${id}`}
          aria-current={active === id ? "true" : undefined}
          onClick={() => setActive(id)}
          className={cn(
            "rounded-full border px-4 py-1.5 text-xs font-semibold",
            active === id ? "border-transparent bg-[var(--admin-selected)] text-[var(--admin-on-selected)]" : "border-border-default bg-white text-brand-navy",
          )}
        >
          {active === id && "✓ "}
          {label}
        </a>
      ))}
    </nav>
  );
}

export function Section({ id, title, description, aside, children }: { id: string; title: string; description: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <section id={id} aria-label={title} className="flex scroll-mt-4 flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold text-brand-navy">{title}</h2>
          <p className="max-w-2xl text-xs text-text-secondary">{description}</p>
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

const area = (path: string) => (/^\/(fast-hacks|hack)(\/|$)/.test(path) ? "HackThis!" : /^\/recipes(\/|$)/.test(path) ? "CookThis!" : null);

/** HackThis and CookThis, worked out from the page views the app records. */
export function PageUse({ days }: { days: RangeDays }) {
  const pages = useApiResource(() => analytics.pageViews({ days, limit: 100 }), [days], { cacheKey: `admin.people.pages.${days}` });
  return (
    <div className="grid gap-4 xl:grid-cols-3">
      <Panel title="Which gets opened more" res={pages}>
        {(d) => {
          const rows = ["HackThis!", "CookThis!"].map((name) => {
            const mine = d.items.filter((p) => area(p.path) === name);
            return { name, views: mine.reduce((n, p) => n + p.views, 0), time: mine.reduce((n, p) => n + p.views * (p.averageTimeSeconds ?? 0), 0) };
          });
          const total = rows.reduce((n, r) => n + r.views, 0);
          return total ? (
            <BarList rows={rows.map((r) => ({ label: r.name, value: r.views, share: (r.views / total) * 100 }))} />
          ) : (
            <EmptyNote>No HackThis! or CookThis! pages were opened in this period.</EmptyNote>
          );
        }}
      </Panel>
      <Panel title="Where the time goes" res={pages}>
        {(d) => {
          const rows = d.items
            .filter((p) => p.averageTimeSeconds)
            .map((p) => ({ label: p.path, total: p.views * p.averageTimeSeconds!, average: p.averageTimeSeconds! }))
            .sort((a, b) => b.total - a.total)
            .slice(0, 6);
          return rows.length ? (
            <ul className="divide-y divide-border-divider text-xs">
              {rows.map((r) => (
                <li key={r.label} className="flex justify-between gap-3 py-1.5">
                  <span className="truncate text-text-primary">{r.label}</span>
                  <span className="shrink-0 tabular-nums text-text-secondary">{duration(r.average)} a visit</span>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyNote>No time on page recorded in this period.</EmptyNote>
          );
        }}
      </Panel>
      <Panel title="Most visited pages" res={pages}>
        {(d) =>
          d.items.length ? (
            <ul className="divide-y divide-border-divider text-xs">
              {d.items.slice(0, 6).map((p) => (
                <li key={p.path} className="flex justify-between gap-3 py-1.5">
                  <span className="truncate text-text-primary">{p.path}</span>
                  <span className="shrink-0 tabular-nums text-text-secondary">
                    {num(p.views)} views · {num(p.people)} people
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyNote>No pages viewed in this period.</EmptyNote>
          )
        }
      </Panel>
    </div>
  );
}

/** A summary of one area of the console, linking to its full page. */
export function AreaCard({
  title,
  icon,
  to,
  headline,
  metrics,
  highlights,
}: {
  title: string;
  icon: IconName;
  to: string;
  headline: string;
  metrics: { label: string; value: string; change?: analytics.Change }[];
  highlights: { label: string; detail: string; to: string }[];
}) {
  return (
    <section aria-label={`${title} summary`} className={cn(CARD, "flex h-full flex-col")}>
      <header className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span aria-hidden className="grid size-8 place-items-center rounded-lg bg-[var(--admin-icon-well)] text-[var(--admin-icon-well-ink)]">
            <Icon name={icon} size={17} />
          </span>
          <h3 className="text-[17px] font-bold text-brand-navy">{title}</h3>
        </div>
        <Link to={to} className="text-[13px] font-semibold text-text-primary hover:underline">
          Open {title} →
        </Link>
      </header>
      <p className="mt-3 text-sm font-medium leading-snug text-text-primary">{headline}</p>
      <dl className="mt-4 grid grid-cols-3 gap-3 border-y border-border-divider py-3.5">
        {metrics.map((m) => (
          <div key={m.label} className="min-w-0">
            <dt className="truncate text-xs text-text-secondary">{m.label}</dt>
            <dd className="mt-1 text-[22px] type-numeral leading-none text-text-primary">{m.value}</dd>
            <ChangeText c={m.change} suffix="vs before" />
          </div>
        ))}
      </dl>
      {highlights.length > 0 && (
        <>
          <p className="mt-3 text-[11px] font-semibold text-accent-ink">Worth a look</p>
          <ul className="divide-y divide-border-divider">
            {highlights.map((h) => (
              <li key={h.label}>
                <Link to={h.to} className="group flex items-center gap-3 py-2">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-semibold text-text-primary group-hover:underline">{h.label}</span>
                    <span className="block text-xs text-text-secondary">{h.detail}</span>
                  </span>
                  <span aria-hidden>→</span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
