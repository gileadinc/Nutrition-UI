"use client";

import { adminApi, type AdminAnalytics, type AdminDashboard } from "@/lib/api";
import { useApiResource } from "@/lib/hooks";
import { cn } from "@/lib/utils";
import { CARD } from "./ui";

/**
 * Real reporting from `GET /api/admin/dashboard`, falling back to `GET /api/admin/analytics/overview`
 * when the dashboard isn't available. Totals are all-time; the API has no date range.
 */
export function useAdminDashboard() {
  return useApiResource<AdminDashboard>(async () => {
    try {
      return await adminApi.dashboard();
    } catch {
      return { overview: await adminApi.analyticsOverview() };
    }
  }, []);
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

/** A number from `catalog`/`engagement`, or null when the API doesn't report it. */
function figure(section: Record<string, unknown> | undefined, key: string): number | null {
  const v = section?.[key];
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

export interface UsageFigures {
  accounts: number | null;
  /** Share (0–100) of accounts that have logged at least one entry. */
  loggingRate: number | null;
  logsPerPerson: number | null;
  savesPerPerson: number | null;
  restaurantsWithMenus: number | null;
  menuItemsPerRestaurant: number | null;
}

/** Real usage figures worked out from `GET /api/admin/dashboard` only. */
export function usageFigures(d: AdminDashboard | null | undefined): UsageFigures {
  const accounts = d?.overview?.users ?? null;
  const who = figure(d?.engagement, "usersWhoLogged");
  return {
    accounts,
    loggingRate: who !== null && accounts ? Math.min(100, Math.round((who / accounts) * 1000) / 10) : null,
    logsPerPerson: figure(d?.engagement, "averageLogsPerUser"),
    savesPerPerson: figure(d?.engagement, "savedItemsPerUser"),
    restaurantsWithMenus: figure(d?.catalog, "restaurantsWithMenus"),
    menuItemsPerRestaurant: figure(d?.catalog, "averageMenuItemsPerRestaurant"),
  };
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
}: {
  keys: { key: keyof AdminAnalytics; label: string; caption?: string }[];
  title?: string;
  /** Also list the numbers in this (undocumented) dashboard section. */
  section?: "catalog" | "engagement";
}) {
  const res = useAdminDashboard();
  const o = res.data?.overview;
  const extra = section ? numericEntries(res.data?.[section]) : [];
  return (
    <section>
      <div className="mb-3 flex items-center gap-2">
        <h2 className="text-[15px] type-display text-brand-navy">{title}</h2>
        <LiveBadge />
        <span className="text-[11px] text-text-secondary">All-time totals from the API</span>
      </div>
      {res.error ? (
        <p role="alert" className="text-xs text-error-ink">
          Couldn’t load live totals: {res.error}{" "}
          <button type="button" onClick={res.refetch} className="font-semibold underline">
            Try again
          </button>
        </p>
      ) : (
        <div className={cn("grid gap-4", keys.length >= 4 ? "sm:grid-cols-2 xl:grid-cols-4" : "sm:grid-cols-3")}>
          {keys.map((k) => (
            <div key={k.key} className={CARD}>
              <p className="text-xs text-text-secondary">{k.label}</p>
              <p className="mt-1 text-3xl type-numeral text-brand-navy">{o ? fmt(o[k.key] ?? 0) : "–"}</p>
              {k.caption && <p className="mt-1 text-[11px] text-text-secondary">{k.caption}</p>}
            </div>
          ))}
        </div>
      )}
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

/** What the admin API can't report yet, so the console shows it as missing instead of inventing it. */
export function NotTrackedYet({ title = "Not tracked yet", items }: { title?: string; items: string[] }) {
  return (
    <section className={CARD}>
      <h2 className="text-[15px] type-display text-brand-navy">{title}</h2>
      <p className="mt-1 text-xs text-text-secondary">
        The API doesn’t report these yet, so nothing is shown rather than made-up numbers. The endpoints needed are listed in
        docs/ADMIN_API_REQUIREMENTS.md.
      </p>
      <ul className="mt-3 grid gap-x-6 gap-y-1.5 text-xs text-text-primary sm:grid-cols-2 lg:grid-cols-3">
        {items.map((i) => (
          <li key={i} className="flex items-center gap-2">
            <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-border-default" />
            {i}
          </li>
        ))}
      </ul>
    </section>
  );
}
