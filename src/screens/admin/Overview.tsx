"use client";

import { useMemo, useState, type ReactNode } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Icon, type IconName } from "@/components/Icon";
import { adminApi } from "@/lib/api";
import type { AdminContentKind, AdminItem } from "@/lib/api/endpoints/admin";
import { ROUTES } from "@/lib/constants/routes";
import { useApiResource } from "@/lib/hooks";
import { Link } from "@/lib/nav";
import { cn } from "@/lib/utils";
import { LiveTotals } from "./liveAnalytics";
import { Pagination, usePagination } from "./ui";
import {
  EMPTY_SEARCHES,
  dailyPeople,
  periodChange,
  usageMetrics,
  type RangeDays,
  type UsageMetric,
} from "./sampleAnalytics";

/** How many items per type the overview reads to count photos and statuses. */
const SCAN_LIMIT = 100;
const KINDS: AdminContentKind[] = ["recipes", "fast-hacks", "restaurants", "menu-items"];

const CARD = "rounded-2xl bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.05),0_4px_16px_rgba(16,24,40,0.05)]";
const PILL =
  "inline-flex h-7 items-center gap-1.5 rounded-full border border-border-default bg-white px-3 text-xs text-text-primary";
const DARK_BUTTON =
  "inline-flex h-8 items-center gap-1.5 rounded-lg bg-primary px-3 text-xs type-button text-white hover:bg-primary-hover";

interface CatalogueStats {
  totals: Record<AdminContentKind, number>;
  missingPhoto: number;
  /** True when a type has more items than were scanned, so counts are lower bounds. */
  partial: boolean;
  inProgress: number;
  approved: number;
}

async function loadCatalogue(): Promise<CatalogueStats> {
  const pages = await Promise.all(KINDS.map((k) => adminApi.list(k, { limit: SCAN_LIMIT })));
  const items: AdminItem[] = pages.flatMap((p) => p.items);
  const status = (i: AdminItem) => (i.status ?? "").toUpperCase();
  return {
    totals: Object.fromEntries(
      KINDS.map((k, i) => [k, pages[i].pagination?.total ?? pages[i].items.length]),
    ) as Record<AdminContentKind, number>,
    missingPhoto: items.filter((i) => !i.imageUrl).length,
    partial: pages.some((p) => (p.pagination?.total ?? 0) > p.items.length),
    inProgress: items.filter((i) => ["DRAFT", "IN_REVIEW"].includes(status(i))).length,
    approved: items.filter((i) => status(i) === "APPROVED").length,
  };
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

function SampleTag() {
  return (
    <span className="shrink-0 whitespace-nowrap rounded-full bg-navy-soft px-2 py-0.5 text-[10px] text-text-secondary">
      Sample data
    </span>
  );
}

function SectionTitle({ children }: { children: ReactNode }) {
  return <h2 className="mb-3 text-[15px] type-display text-brand-navy">{children}</h2>;
}

function WaitingCard({
  icon,
  value,
  title,
  body,
  action,
  sample,
}: {
  icon: IconName;
  value: ReactNode;
  title: string;
  body: string;
  action: ReactNode;
  sample?: boolean;
}) {
  return (
    <div className={CARD}>
      <div className="flex items-center gap-3">
        <span className="grid size-8 place-items-center rounded-lg bg-navy-soft text-brand-navy">
          <Icon name={icon} size={16} />
        </span>
        <span className="text-2xl type-numeral text-brand-navy">{value}</span>
        {sample && (
          <span className="ml-auto">
            <SampleTag />
          </span>
        )}
      </div>
      <p className="mt-3 text-[13px] font-semibold text-text-primary">{title}</p>
      <p className="mt-1 text-xs text-text-secondary">{body}</p>
      <div className="mt-4">{action}</div>
    </div>
  );
}

function MetricCard({ m }: { m: UsageMetric }) {
  return (
    <div className={cn(CARD, "flex flex-col")}>
      <p className="text-[13px] font-semibold text-text-primary">{m.title}</p>
      <p className="mt-2 text-4xl type-numeral text-brand-navy">{m.value}</p>
      <p className="mt-1 text-xs text-text-secondary">{m.caption}</p>
      {m.change !== undefined && (
        <p className="mt-2 flex items-center gap-2 text-[11px] text-text-secondary">
          <span
            className={cn(
              "rounded px-1 py-0.5 font-semibold",
              m.change >= 0 ? "bg-accent-soft text-accent-ink" : "bg-navy-soft text-text-primary",
            )}
          >
            {m.change >= 0 ? "▲" : "▼"} {Math.abs(m.change)}%
          </span>
          compared with before
        </p>
      )}
      <div className="mt-auto pt-4">
        <span
          className={cn(
            "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium",
            m.status === "good" ? "bg-brand-teal-soft text-positive-ink" : "bg-accent-soft text-accent-ink",
          )}
        >
          {m.status === "good" ? "✓ Going well" : "● Keep an eye on it"}
        </span>
        <p className="mt-2 text-[11px] text-text-secondary">{m.note}</p>
      </div>
    </div>
  );
}

const shortDate = (iso: string) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString(undefined, { month: "short", day: "numeric" });

/** Daily active people line chart with Chart/Table toggle (sample data). */
export function UsageChart({ days, title = "People using the app each day" }: { days: RangeDays; title?: string }) {
  const [view, setView] = useState<"chart" | "table">("chart");
  const [compare, setCompare] = useState(false);
  const { current, previous } = useMemo(() => dailyPeople(days), [days]);
  const change = periodChange(current, previous);
  const rows = current.map((p, i) => ({ ...p, before: previous[i]?.people }));
  const pg = usePagination(rows, `${days}`);

  return (
    <div className={cn(CARD, "flex flex-col")}>
      <div className="flex items-center justify-between gap-3">
        <p className="flex items-center gap-2 text-xs font-semibold text-text-primary">
          {title} <SampleTag />
        </p>
        <div role="group" aria-label="View" className="flex rounded-lg bg-navy-soft p-0.5 text-[11px]">
          {(["chart", "table"] as const).map((v) => (
            <button
              key={v}
              type="button"
              aria-pressed={view === v}
              onClick={() => setView(v)}
              className={cn(
                "rounded-md px-2 py-1 capitalize",
                view === v ? "bg-white font-semibold text-text-primary shadow-sm" : "text-text-secondary",
              )}
            >
              {v}
            </button>
          ))}
        </div>
      </div>
      <p className="mt-3 text-lg type-display text-brand-navy">
        People using the app are {change >= 0 ? "up" : "down"} {Math.abs(change)}% on the previous{" "}
        {days} days.
      </p>

      {view === "chart" ? (
        <div className="mt-4 h-60" aria-label={`Daily people over the last ${days} days`} role="img">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={rows} margin={{ top: 4, right: 0, bottom: 0, left: 0 }}>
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
                domain={[0, 100]}
                ticks={[0, 25, 50, 75, 100]}
                tick={{ fontSize: 10, fill: "var(--color-text-secondary)" }}
                tickLine={false}
                axisLine={false}
                width={28}
              />
              <Tooltip
                labelFormatter={(l) => shortDate(String(l))}
                contentStyle={{ fontSize: 12, borderRadius: 8 }}
              />
              {compare && (
                <Line
                  dataKey="before"
                  name="Period before"
                  stroke="var(--color-navy-300)"
                  strokeDasharray="4 4"
                  dot={false}
                  strokeWidth={1.5}
                  isAnimationActive={false}
                />
              )}
              <Line
                dataKey="people"
                name="People"
                stroke="var(--color-accent-graphic)"
                dot={false}
                strokeWidth={1.75}
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div className="mt-4">
          <table className="w-full text-left text-xs">
            <thead className="text-text-secondary">
              <tr>
                <th className="py-1.5 font-medium">Day</th>
                <th className="py-1.5 text-right font-medium">People</th>
                {compare && <th className="py-1.5 text-right font-medium">Period before</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-border-divider text-text-primary">
              {pg.pageItems.map((r) => (
                <tr key={r.date}>
                  <td className="py-1.5">{shortDate(r.date)}</td>
                  <td className="py-1.5 text-right tabular-nums">{r.people}</td>
                  {compare && <td className="py-1.5 text-right tabular-nums">{r.before}</td>}
                </tr>
              ))}
            </tbody>
          </table>
          <Pagination p={pg} label="days" className="mt-3" />
        </div>
      )}

      <div className="mt-3">
        <button type="button" aria-pressed={compare} onClick={() => setCompare((c) => !c)} className={PILL}>
          {compare ? "Hide the period before" : "Compare with the period before"}
        </button>
      </div>
    </div>
  );
}

function CatalogueCard({ stats, error, onRetry }: { stats: CatalogueStats | null; error: string | null; onRetry: () => void }) {
  const rows: { kind: AdminContentKind; label: string; icon: IconName }[] = [
    { kind: "recipes", label: "Recipes", icon: "chefHat" },
    { kind: "fast-hacks", label: "Fast hacks", icon: "bolt" },
    { kind: "restaurants", label: "Restaurants", icon: "restaurant" },
  ];
  return (
    <div className={cn(CARD, "flex flex-col")}>
      <p className="text-[15px] type-display text-brand-navy">What is in the app</p>
      <p className="mt-0.5 text-[11px] text-text-secondary">Live now, visible to everyone.</p>
      {error ? (
        <div role="alert" className="mt-4 text-xs text-error-ink">
          {error}{" "}
          <button type="button" onClick={onRetry} className="font-semibold underline">
            Try again
          </button>
        </div>
      ) : (
        <ul className="mt-3 divide-y divide-border-divider">
          {rows.map((r) => (
            <li key={r.kind} className="flex items-center gap-3 py-3 text-[13px] text-text-primary">
              <Icon name={r.icon} size={16} className="text-text-secondary" />
              <span className="flex-1">{r.label}</span>
              <span className="text-base type-numeral text-brand-navy">
                {stats ? stats.totals[r.kind] : "–"}
              </span>
            </li>
          ))}
        </ul>
      )}
      {stats && (
        <p className="mt-2 rounded-lg bg-navy-soft px-3 py-2 text-[11px] text-text-secondary">
          {plural(stats.inProgress, "draft")} in progress, {stats.approved} approved and ready to
          publish{stats.partial ? " (from the latest items)" : ""}.
        </p>
      )}
      <Link to={ROUTES.adminCatalogue} className="mt-auto pt-4 text-xs type-button text-brand-navy">
        Open the catalogue →
      </Link>
    </div>
  );
}

export function OverviewScreen() {
  const [days, setDays] = useState<RangeDays>(30);
  const [copied, setCopied] = useState(false);
  const catalogue = useApiResource(loadCatalogue, []);
  const stats = catalogue.data;
  const metrics = useMemo(() => usageMetrics(days), [days]);

  const copySummary = async () => {
    const lines = [
      `ForkThis overview (last ${days} days)`,
      ...metrics.map((m) => `- ${m.title}: ${m.value} ${m.caption}`),
      stats &&
        `- Catalogue: ${stats.totals.recipes} recipes, ${stats.totals["fast-hacks"]} fast hacks, ${stats.totals.restaurants} restaurants`,
      stats && `- ${plural(stats.missingPhoto, "item")} missing a photo`,
      "Usage figures are sample data.",
    ].filter(Boolean);
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard can be blocked; nothing useful to do.
    }
  };

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl type-display text-brand-navy">Overview</h1>
            <SampleTag />
          </div>
          <p className="mt-1 text-xs text-text-secondary">How ForkThis is doing, in plain words.</p>
          <div role="group" aria-label="Period" className="mt-3 flex gap-2">
            {([7, 30, 90] as const).map((d) => (
              <button
                key={d}
                type="button"
                aria-pressed={days === d}
                onClick={() => setDays(d)}
                className={cn(PILL, days === d && "border-brand-navy font-semibold text-brand-navy")}
              >
                {d} days
              </button>
            ))}
          </div>
        </div>
        <button type="button" onClick={() => void copySummary()} className={cn(PILL, "h-8 font-semibold")}>
          <Icon name={copied ? "tick" : "copy"} size={13} />
          {copied ? "Copied" : "Copy summary"}
        </button>
      </div>

      <LiveTotals
        keys={[
          { key: "users", label: "Accounts", caption: "People who have signed up" },
          { key: "onboardingSessions", label: "Onboarding sessions", caption: "Started the sign-up questions" },
          { key: "nutritionLogs", label: "Food logs", caption: "Meals and drinks logged" },
          { key: "savedItems", label: "Saved items", caption: "Recipes and hacks people saved" },
        ]}
      />

      <section>
        <SectionTitle>Waiting for you</SectionTitle>
        <div className="grid gap-4 md:grid-cols-2 lg:max-w-[66%]">
          <WaitingCard
            icon="image"
            value={stats ? `${stats.missingPhoto}${stats.partial ? "+" : ""}` : "–"}
            title={`${stats ? plural(stats.missingPhoto, "item") : "Items"} missing a photo`}
            body="These cannot go live until they have an image."
            action={
              <Link to={`${ROUTES.adminStudio}?tab=needs`} className={DARK_BUTTON}>
                Add photos →
              </Link>
            }
          />
          <WaitingCard
            icon="search"
            value={EMPTY_SEARCHES.count}
            title={`${EMPTY_SEARCHES.count} searches found nothing`}
            body={`People most wanted “${EMPTY_SEARCHES.top}”. Writing it would help.`}
            sample
            action={
              <Link to={ROUTES.adminCatalogueNew("recipes")} className={DARK_BUTTON}>
                Write it →
              </Link>
            }
          />
        </div>
      </section>

      <section>
        <SectionTitle>How people are using the app</SectionTitle>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {metrics.map((m) => (
            <MetricCard key={m.id} m={m} />
          ))}
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <UsageChart days={days} />
        <CatalogueCard stats={stats} error={catalogue.error} onRetry={catalogue.refetch} />
      </section>
    </div>
  );
}
