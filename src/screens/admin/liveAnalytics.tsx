"use client";

import { adminApi, type AdminAnalytics, type AdminDashboard } from "@/lib/api";
import { useApiResource } from "@/lib/hooks";
import { cn } from "@/lib/utils";
import { useUnavailableNotice } from "./analyticsUi";
import { CARD } from "./ui";

/**
 * Real reporting from `GET /api/admin/dashboard`, falling back to `GET /api/admin/analytics/overview`
 * when the dashboard isn't available. Totals are all-time; the API has no date range.
 */
export function useAdminDashboard({ enabled = true }: { enabled?: boolean } = {}) {
  return useApiResource<AdminDashboard>(
    async () => {
      try {
        return await adminApi.dashboard();
      } catch {
        return { overview: await adminApi.analyticsOverview() };
      }
    },
    [],
    { enabled },
  );
}

const humanize = (key: string) =>
  key
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .replace(/^\w/, (c) => c.toUpperCase());

/**
 * `catalog` and `engagement` aren't described in the API docs, so show every number they contain
 * (one level of nesting), labelled from its key.
 */
export function numericEntries(obj: Record<string, unknown> | undefined): { label: string; value: number }[] {
  if (!obj) return [];
  const out: { label: string; value: number }[] = [];
  for (const [k, v] of Object.entries(obj)) {
    if (typeof v === "number" && Number.isFinite(v)) out.push({ label: humanize(k), value: v });
    else if (v && typeof v === "object" && !Array.isArray(v)) {
      for (const [k2, v2] of Object.entries(v as Record<string, unknown>)) {
        if (typeof v2 === "number" && Number.isFinite(v2)) out.push({ label: `${humanize(k)} · ${humanize(k2)}`, value: v2 });
      }
    }
  }
  return out;
}

export const fmt = (n: number) => (Number.isInteger(n) ? n.toLocaleString() : n.toLocaleString(undefined, { maximumFractionDigits: 1 }));

export function LiveBadge() {
  return (
    <span className="shrink-0 whitespace-nowrap rounded-full bg-brand-teal-soft px-2 py-0.5 text-[10px] font-semibold text-positive-ink">
      Live
    </span>
  );
}

export function LiveTotals({
  keys,
  title = "Across the app",
  section,
  res: provided,
}: {
  keys: { key: keyof AdminAnalytics; label: string; caption?: string }[];
  title?: string;
  /** Also list the numbers in this (undocumented) dashboard section. */
  section?: "catalog" | "engagement";
  /** Reuse a dashboard report the screen already loaded instead of requesting it again. */
  res?: ReturnType<typeof useAdminDashboard>;
}) {
  const own = useAdminDashboard({ enabled: !provided });
  const res = provided ?? own;
  const o = res.data?.overview;
  useUnavailableNotice(res.error);
  const extra = section ? numericEntries(res.data?.[section]) : [];
  if (res.error) return null;
  return (
    <section>
      <div className="mb-3 flex items-center gap-2">
        <h2 className="text-[15px] type-display text-brand-navy">{title}</h2>
        <LiveBadge />
        <span className="text-[11px] text-text-secondary">All-time totals from the API</span>
      </div>
      <div className={cn("grid gap-4", keys.length >= 4 ? "sm:grid-cols-2 xl:grid-cols-4" : "sm:grid-cols-3")}>
        {keys.map((k) => (
          <div key={k.key} className={CARD}>
            <p className="text-xs text-text-secondary">{k.label}</p>
            <p className="mt-1 text-3xl type-numeral text-brand-navy">{o ? fmt(o[k.key] ?? 0) : "–"}</p>
            {k.caption && <p className="mt-1 text-[11px] text-text-secondary">{k.caption}</p>}
          </div>
        ))}
      </div>
      {extra.length > 0 && (
        <dl className={cn(CARD, "mt-4 grid gap-x-6 gap-y-3 sm:grid-cols-2 lg:grid-cols-4")}>
          {extra.map((e) => (
            <div key={e.label}>
              <dt className="text-[11px] text-text-secondary">{e.label}</dt>
              <dd className="text-lg font-semibold tabular-nums text-text-primary">{fmt(e.value)}</dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  );
}
