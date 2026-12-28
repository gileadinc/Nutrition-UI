"use client";

/**
 * Everything under the header of a Log History screen (forkthis-web
 * `TrackEntryHistoryScreen`): the last seven days at a glance, the range and
 * filters, the entries by day, and a sheet with one entry's details.
 */

import { useId, useState } from "react";
import { cn } from "@/lib/utils";
import { Icon } from "@/components/Icon";
import { SecondaryButton } from "@/components/Button";
import { Sheet } from "@/components/Sheet/Sheet";
import { useNavigate } from "@/lib/nav";
import { useFilterParams } from "@/lib/hooks";
import { isoDate } from "@/lib/nutrition";
import { HISTORY, type HistoryKind } from "./LogParts";

export interface HistoryEntry {
  id: string;
  /** `YYYY-MM-DD` (local). */
  date: string;
  /** When it happened, if known. */
  at?: string | null;
  title: string;
  summary: string;
  /** What the second filter groups by. */
  bucket: string;
  /** Adds up into the day's bar. */
  value: number;
  details: [string, string][];
}

const WEEK = {
  meals: { title: "Calories", unit: "kcal", filter: "Meal", log: ["Log a meal", "/track/log-meal"] },
  water: { title: "Water", unit: "oz", filter: "Amount", log: ["Log water", "/track/water"] },
  activity: { title: "Activity", unit: "min", filter: "Activity", log: ["Log activity", "/track/activity"] },
  medication: { title: "Medication", unit: "doses", filter: "Dose Status", log: ["View medication schedule", "/track/medication"] },
} as const;

const COLOR: Record<HistoryKind, string> = {
  meals: "var(--color-accent-graphic)",
  water: "var(--color-water)",
  activity: "var(--color-metric-teal)",
  medication: "var(--color-brand-navy)",
};

const fmt = (n: number) => Math.round(n).toLocaleString("en-US");

const shift = (days: number) => {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return isoDate(d);
};

const at = (iso: string) => new Date(`${iso}T12:00:00`);
const mediumDate = (iso: string) =>
  at(iso).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
const dayLabel = (iso: string) => (iso === shift(0) ? "Today" : iso === shift(1) ? "Yesterday" : mediumDate(iso));
const clock = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }) : "";

function Chip({
  label,
  selected,
  onTap,
  remove,
}: {
  label: string;
  selected: boolean;
  onTap: () => void;
  remove?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onTap}
      aria-pressed={remove ? undefined : selected}
      aria-label={remove ? `Remove filter: ${label}` : undefined}
      className={cn(
        "inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-[14px] px-3 text-[14px] type-button",
        selected ? "bg-brand-navy text-white" : "bg-navy-soft text-brand-navy",
      )}
    >
      {remove && <Icon name="close" size={14} color="currentColor" />}
      {label}
    </button>
  );
}

function Well({ kind, size = 40 }: { kind: HistoryKind; size?: number }) {
  return (
    <span
      className="flex shrink-0 items-center justify-center rounded-full bg-brand-warm-gray"
      style={{ width: size, height: size }}
    >
      <Icon name={HISTORY[kind].icon} size={size / 2} color={COLOR[kind]} />
    </span>
  );
}

function WeekCard({ kind, entries, goal }: { kind: HistoryKind; entries: HistoryEntry[]; goal?: number }) {
  const { title, unit } = WEEK[kind];
  const days = Array.from({ length: 7 }, (_, i) => shift(6 - i));
  const values = days.map((d) => entries.filter((e) => e.date === d).reduce((s, e) => s + e.value, 0));
  const logged = values.filter((v) => v > 0);
  const top = Math.max(goal ?? 0, ...values, 1);
  const suffix = unit === "doses" ? " doses" : unit;
  const stats = [
    ["Today", `${fmt(values[6])}${suffix}`],
    ["Daily Average", logged.length ? `${fmt(values.reduce((a, b) => a + b, 0) / logged.length)}${suffix}` : "—"],
    ["Days Logged", `${logged.length} of 7`],
  ];
  return (
    <section aria-label="Last 7 days" className="panel p-4">
      <div className="flex items-center gap-2">
        <Well kind={kind} size={32} />
        <div>
          <p className="text-sm type-item-title leading-[18px] text-text-primary">{title}</p>
          <p className="text-xs type-meta leading-4 text-text-secondary">Last 7 days</p>
        </div>
      </div>
      {goal ? (
        <p className="mt-2 text-right text-[11px] type-button" style={{ color: COLOR[kind] }}>
          Goal {fmt(goal)}
          {unit}
        </p>
      ) : null}
      <div className="relative mt-2 flex h-20 items-end">
        {goal ? (
          <span
            aria-hidden
            className="absolute inset-x-0 border-t border-dashed opacity-60"
            style={{ bottom: `${(goal / top) * 100}%`, borderColor: COLOR[kind] }}
          />
        ) : null}
        {values.map((v, i) => (
          <span key={days[i]} className="flex h-full flex-1 items-end justify-center">
            <span
              title={`${mediumDate(days[i])}: ${fmt(v)}${suffix}`}
              className={cn("w-3.5 rounded-md", v === 0 && "opacity-25")}
              style={{ height: v === 0 ? 4 : `${Math.max(8, (v / top) * 100)}%`, backgroundColor: COLOR[kind] }}
            />
          </span>
        ))}
      </div>
      <div aria-hidden className="mt-1 flex">
        {days.map((d, i) => (
          <span
            key={d}
            className={cn("flex-1 text-center text-[11px] type-meta", i === 6 ? "text-brand-navy" : "text-text-secondary")}
          >
            {at(d).toLocaleDateString("en-US", { weekday: "narrow" })}
          </span>
        ))}
      </div>
      <dl className="mt-3 grid grid-cols-3 border-t border-border-divider pt-3">
        {stats.map(([label, value]) => (
          <div key={label} className="min-w-0 pr-1.5">
            <dt className="text-xs type-meta leading-4 text-text-secondary">{label}</dt>
            <dd className="mt-0.5 truncate text-sm type-item-title text-text-primary">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export function HistoryBody({
  kind,
  entries,
  goal,
}: {
  kind: HistoryKind;
  entries: HistoryEntry[];
  goal?: number;
}) {
  const navigate = useNavigate();
  const titleId = useId();
  const f = useFilterParams({}, ["adv"]);
  const [open, setOpen] = useState<HistoryEntry | null>(null);
  const open7 = shift(6);
  const day = f.get("day");
  const of = f.get("of");
  const allTime = f.get("range") === "all" || (day !== null && day !== undefined && day < open7);
  const filtersOpen = f.get("adv") === "1";

  const scoped = [...entries]
    .filter((e) => e.date <= shift(0) && (allTime || e.date >= open7))
    .sort((a, b) => b.date.localeCompare(a.date) || (b.at ?? "").localeCompare(a.at ?? ""));
  const shown = scoped.filter((e) => (!day || e.date === day) && (!of || e.bucket === of));
  const dayOptions = [...new Set(scoped.map((e) => e.date))];
  const buckets = [...new Set([...scoped.map((e) => e.bucket), ...(of ? [of] : [])])].sort();
  const filterCount = [day, of].filter(Boolean).length;
  const clear = () => {
    f.set("day", null);
    f.set("of", null);
  };

  const [logLabel, logPath] = WEEK[kind].log;
  const olderExists = !allTime && entries.length > 0;

  return (
    <div className="mt-4 flex flex-col gap-4">
      <WeekCard kind={kind} entries={entries} goal={goal} />

      <section aria-label="History filters" className="panel p-3.5">
        <div className="flex items-center gap-2 overflow-x-auto">
          <Chip label="Last 7 days" selected={!allTime} onTap={() => f.set("range", null)} />
          <Chip label="All time" selected={allTime} onTap={() => f.set("range", "all")} />
          <button
            type="button"
            aria-expanded={filtersOpen}
            onClick={() => f.set("adv", filtersOpen ? null : "1")}
            className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-xl px-4 text-[14px] type-button-secondary text-brand-navy hover:bg-navy-soft"
          >
            <Icon name="filterSliders" size={18} color="currentColor" />
            {filterCount ? `Filters (${filterCount})` : "Filters"}
          </button>
        </div>

        {filtersOpen && (
          <div className="mt-3 space-y-3 border-t border-border-divider pt-3">
            <div>
              <p className="mb-2 text-sm type-button text-text-primary">Day</p>
              <div className="flex gap-2 overflow-x-auto pb-0.5">
                <Chip label="Any day" selected={!day} onTap={() => f.set("day", null)} />
                {dayOptions.map((d) => (
                  <Chip key={d} label={dayLabel(d)} selected={day === d} onTap={() => f.set("day", day === d ? null : d)} />
                ))}
              </div>
            </div>
            {buckets.length > 0 && (
              <div>
                <p className="mb-2 text-sm type-button text-text-primary">{WEEK[kind].filter}</p>
                <div className="flex gap-2 overflow-x-auto pb-0.5">
                  {buckets.map((b) => (
                    <Chip key={b} label={b} selected={of === b} onTap={() => f.set("of", of === b ? null : b)} />
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {filterCount > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {day && <Chip remove label={dayLabel(day)} selected={false} onTap={() => f.set("day", null)} />}
            {of && <Chip remove label={of} selected={false} onTap={() => f.set("of", null)} />}
            <button type="button" onClick={clear} className="min-h-11 px-2 text-sm type-button text-primary">
              Clear filters
            </button>
          </div>
        )}
      </section>

      <p className="text-sm type-button text-text-primary">
        {shown.length} {shown.length === 1 ? "entry" : "entries"}
        {shown.length !== scoped.length && ` of ${scoped.length}`}
      </p>

      {shown.length === 0 ? (
        <div className="panel flex flex-col items-center p-5 text-center">
          <Well kind={kind} />
          <p className="mt-3 text-sm type-button text-text-primary">
            {filterCount ? "Nothing matches these filters" : "No entries in this period"}
          </p>
          <p className="mt-1.5 text-[15px] type-supporting leading-5 text-text-secondary">
            {filterCount
              ? "Clear the filters to see more entries."
              : olderExists
                ? "There may be entries outside the last seven days."
                : "Entries will appear here when you log them."}
          </p>
          <div className="mt-4 w-full">
            <SecondaryButton
              label={filterCount ? "Clear filters" : olderExists ? "View all time" : logLabel}
              onPress={() => (filterCount ? clear() : olderExists ? f.set("range", "all") : navigate(logPath))}
            />
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-5">
          {[...new Set(shown.map((e) => e.date))].map((date) => (
            <section key={date} aria-label={dayLabel(date)}>
              <h2 className="mb-2 flex items-baseline gap-2 px-0.5 text-sm type-item-title text-text-primary">
                {dayLabel(date)}
                {(date === shift(0) || date === shift(1)) && (
                  <span className="text-xs type-meta text-text-secondary">{mediumDate(date)}</span>
                )}
              </h2>
              <ul className="panel divide-y divide-border-divider overflow-hidden">
                {shown
                  .filter((e) => e.date === date)
                  .map((e) => (
                    <li key={e.id}>
                      <button
                        type="button"
                        onClick={() => setOpen(e)}
                        className="flex min-h-16 w-full items-center gap-3 py-3 pl-3 pr-2.5 text-left hover:bg-navy-soft/40"
                      >
                        <Well kind={kind} />
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm type-item-title text-text-primary">{e.title}</span>
                          <span className="mt-1 flex flex-wrap items-baseline gap-x-2.5 text-[15px] type-supporting leading-5 text-text-secondary">
                            {e.summary}
                            {clock(e.at) && <span className="text-xs type-meta">{clock(e.at)}</span>}
                          </span>
                        </span>
                        <Icon name="chevronRight" size={18} color="var(--color-text-secondary)" />
                      </button>
                    </li>
                  ))}
              </ul>
            </section>
          ))}
        </div>
      )}

      {open && (
        <Sheet labelledBy={titleId} closeLabel="Done" onClose={() => setOpen(null)}>
          <div className="pt-4">
            <Well kind={kind} />
            <h2 id={titleId} className="mt-3 text-lg type-section-title leading-6 text-brand-navy">
              {open.title}
            </h2>
            <p className="mt-1.5 text-[15px] type-supporting text-text-secondary">
              {mediumDate(open.date)}
              {clock(open.at) && ` · ${clock(open.at)}`}
            </p>
            <dl className="mt-4 space-y-3">
              {open.details.map(([label, value]) => (
                <div key={label} className="flex flex-wrap items-baseline gap-x-4">
                  <dt className="text-xs type-meta text-text-secondary">{label}</dt>
                  <dd className="text-sm type-item-title text-text-primary">{value}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-5">
              <SecondaryButton label="Done" onPress={() => setOpen(null)} />
            </div>
          </div>
        </Sheet>
      )}
    </div>
  );
}
