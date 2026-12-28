"use client";

import { useEffect, useState, type ReactNode } from "react";
import type { ApiResource } from "@/lib/hooks/useApiResource";
import type { Change } from "@/lib/api/endpoints/adminAnalytics";
import { withReference } from "@/lib/api/requestRef";
import { toast } from "@/lib/store/toast";
import { cn } from "@/lib/utils";
import { Button } from "./primitives";
import { Dialog } from "@/components/Collections";
import { CARD, FIELD, Loading } from "./ui";

export type RangeDays = 7 | 30 | 90;

export function useRange(initial: RangeDays = 30) {
  return useState<RangeDays>(initial);
}

/**
 * Reports are cached in localStorage for 24h (see useApiResource's cacheKey), so
 * reopening a page doesn't refetch everything. This button forces a fresh pull.
 */
export function RefreshButton({ resources }: { resources: Pick<ApiResource<unknown>, "refetch" | "isLoading">[] }) {
  const loading = resources.some((r) => r.isLoading);
  return (
    <Button variant="secondary" icon="refresh" loading={loading} loadingLabel="Refreshing…" onClick={() => resources.forEach((r) => r.refetch())}>
      Refresh
    </Button>
  );
}

export function PeriodPicker({ days, onChange }: { days: RangeDays; onChange: (d: RangeDays) => void }) {
  return (
    <div className="mt-3">
      <select
        aria-label="Period"
        value={days}
        onChange={(e) => onChange(Number(e.target.value) as RangeDays)}
        className={cn(FIELD, "h-9 w-auto rounded-full py-0 text-xs font-semibold")}
      >
        {[7, 30, 90].map((d) => (
          <option key={d} value={d}>
            Last {d} days
          </option>
        ))}
      </select>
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

/** Horizontal bars with a count and share, for lists that are too long for a donut. */
export function BarList({ rows }: { rows: { label: string; value: number; share: number }[] }) {
  if (!rows.length) return <EmptyNote>Nothing recorded in this period.</EmptyNote>;
  const max = Math.max(...rows.map((r) => r.value), 1);
  return (
    <ul className="grid gap-x-6 gap-y-2 text-xs sm:grid-cols-2">
      {rows.map((r) => (
        <li key={r.label}>
          <div className="flex justify-between gap-2">
            <span className="truncate text-text-primary">{r.label}</span>
            <span className="tabular-nums text-text-secondary">
              {num(r.value)} · {Math.round(r.share)}%
            </span>
          </div>
          <div className="mt-1 h-1.5 rounded-full bg-navy-soft">
            <div className="h-full rounded-full bg-accent-graphic" style={{ width: `${(r.value / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

/** "3m 5s" from seconds. */
export function duration(seconds: number | null | undefined): string {
  if (seconds === null || seconds === undefined) return "–";
  const s = Math.round(seconds);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ${s % 60}s`;
  return `${Math.floor(m / 60)}h ${m % 60}m`;
}

/** The credit the location database's licence requires wherever countries or cities are shown. */
export function GeoCredit({ className }: { className?: string }) {
  return (
    <p className={cn("text-[11px] text-text-secondary", className)}>
      <a href="https://db-ip.com" target="_blank" rel="noopener noreferrer" className="underline">
        IP Geolocation by DB-IP
      </a>
    </p>
  );
}

export const shortDate = (iso: string) =>
  new Date(`${iso.slice(0, 10)}T00:00:00`).toLocaleDateString(undefined, { month: "short", day: "numeric" });

const PARTIAL_DATA_MESSAGE = "Some data may not be showing at this time, please try again later.";
let lastNotice = 0;

/** A failed card is hidden; this tells the admin once (not once per card) that something is missing. */
export function useUnavailableNotice(error: string | null | undefined) {
  useEffect(() => {
    if (!error) return;
    const now = Date.now();
    if (now - lastNotice < 4000) return;
    lastNotice = now;
    toast.error(withReference(PARTIAL_DATA_MESSAGE, error.match(/Reference: (\S+)/)?.[1]), { duration: 6000 });
  }, [error]);
}

/** A card for one report. If its data fails to load the card is hidden and a snack bar explains why. */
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
  useUnavailableNotice(res.error);
  if (res.error) return null;
  return (
    <div className={cn(CARD, "min-w-0", className)}>
      {title && <p className="mb-3 text-[13px] font-semibold text-text-primary">{title}</p>}
      {!res.data ? <Loading compact /> : children(res.data)}
    </div>
  );
}

/** Same as Panel but without the card, for blocks that bring their own layout (stat grids). */
export function Loaded<T>({ res, children }: { res: ApiResource<T>; children: (data: T | null) => ReactNode }) {
  useUnavailableNotice(res.error);
  if (res.error) return null;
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

/** The Filters dialog. Nothing changes until Apply. */
function PeriodDialog({
  days,
  onApply,
  onClose,
  resources,
}: {
  days: RangeDays;
  onApply: (d: RangeDays) => void;
  onClose: () => void;
  resources: Pick<ApiResource<unknown>, "refetch" | "isLoading">[];
}) {
  const [draft, setDraft] = useState(days);
  return (
    <Dialog title="Filters" description={`Showing the last ${days} days.`} onClose={onClose} className="md:max-w-lg">
      <label className="block text-xs font-semibold text-text-primary">
        Date range
        <select value={draft} onChange={(e) => setDraft(Number(e.target.value) as RangeDays)} className={cn(FIELD, "mt-1")}>
          {([7, 30, 90] as const).map((d) => (
            <option key={d} value={d}>
              Last {d} days
            </option>
          ))}
        </select>
      </label>
      <p className="mt-4 text-xs text-text-secondary">Cuts by platform, country or goal aren’t available from the reports yet.</p>
      <div className="mt-5 flex flex-wrap items-center justify-end gap-2 border-t border-border-divider pt-4">
        <div className="mr-auto">
          <RefreshButton resources={resources} />
        </div>
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button onClick={() => onApply(draft)}>Apply</Button>
      </div>
    </Dialog>
  );
}

/**
 * The analytics pages' header controls (the handoff's compact filter bar). The reports can only be cut
 * by period, so that and a fresh pull are what the Filters sheet holds.
 */
export function AnalyticsFilters({
  days,
  onChange,
  resources,
  periodFirst = false,
}: {
  days: RangeDays;
  onChange: (d: RangeDays) => void;
  resources: Pick<ApiResource<unknown>, "refetch" | "isLoading">[];
  /** The handoff's Overview puts the period ahead of Filters; the other pages don't. */
  periodFirst?: boolean;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="flex flex-wrap items-start gap-2">
      <div className={cn("mt-3", periodFirst && "order-last")}>
        <Button variant="secondary" icon="filterSliders" aria-haspopup="dialog" onClick={() => setOpen(true)}>
          Filters
        </Button>
      </div>
      <PeriodPicker days={days} onChange={onChange} />
      {open && (
        <PeriodDialog
          days={days}
          onClose={() => setOpen(false)}
          onApply={(d) => {
            onChange(d);
            setOpen(false);
          }}
          resources={resources}
        />
      )}
    </div>
  );
}
