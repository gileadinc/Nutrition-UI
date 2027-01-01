"use client";

/** The Insights date range: previous and next around the period, then the range picker. */

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/Icon";
import { shiftDate } from "@/lib/track";
import { isoDate } from "@/lib/nutrition";
import { cn } from "@/lib/utils";

/* ------------------------------------------------------ DateRangePicker */

export type Range = { kind: "day" | "week" | "month" } | { kind: "custom"; start: string; end: string };

const PRESETS = [
  { kind: "day" as const, label: "Today", days: 1 },
  { kind: "week" as const, label: "Last 7 days", days: 7 },
  { kind: "month" as const, label: "Last 30 days", days: 30 },
];
const span = (a: string, b: string) =>
  Math.round(
    (new Date(`${b}T12:00:00`).getTime() - new Date(`${a}T12:00:00`).getTime()) / 86400000,
  ) + 1;
const rangeLabel = (r: Range) =>
  r.kind === "custom" ? "Custom range" : (PRESETS.find((p) => p.kind === r.kind)?.label ?? "");

function DateRangePicker({
  value,
  onChange,
  today,
}: {
  value: Range;
  onChange: (r: Range) => void;
  today: string;
}) {
  const [open, setOpen] = useState(false);
  const [start, setStart] = useState(value.kind === "custom" ? value.start : today);
  const [end, setEnd] = useState(value.kind === "custom" ? value.end : today);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const down = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    const key = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", down);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", down);
      document.removeEventListener("keydown", key);
    };
  }, [open]);
  const n = start && end ? span(start, end) : 0;
  const error =
    !start || !end
      ? "Pick both dates."
      : n < 1
        ? "The start date must be on or before the end date."
        : n > 90
          ? "Pick 90 days or fewer."
          : undefined;
  return (
    <div ref={box} className="relative">
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="tap-44 relative flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-border-default bg-white pl-3 pr-2.5 text-[13px] type-button-secondary text-text-primary transition-colors hover:border-text-neutral-400 sm:gap-2 sm:pl-3.5 sm:pr-3"
      >
        <span className="hidden sm:inline-flex">
          <Icon name="calendar" size={15} color="var(--color-text-secondary)" />
        </span>
        {rangeLabel(value)}
        <Icon name="arrowDownSmall" size={14} color="var(--color-text-secondary)" />
      </button>
      {open && (
        <div
          role="dialog"
          aria-label="Choose a date range"
          className="panel absolute right-0 top-12 z-30 w-[17rem] overflow-hidden"
        >
          <ul className="py-1.5">
            {PRESETS.map((p) => {
              const on = value.kind === p.kind;
              return (
                <li key={p.kind}>
                  <button
                    type="button"
                    aria-pressed={on}
                    onClick={() => {
                      onChange({ kind: p.kind });
                      setOpen(false);
                    }}
                    className="flex h-11 w-full items-center gap-3 px-4 text-left text-sm text-text-primary hover:bg-brand-warm-gray/70"
                  >
                    <span className={cn("flex-1", on ? "type-button" : "type-button-secondary")}>
                      {p.label}
                    </span>
                    {on && <Icon name="tick" size={16} color="var(--color-primary)" />}
                  </button>
                </li>
              );
            })}
          </ul>
          <form
            className="border-t border-border-divider px-4 pb-4 pt-3"
            onSubmit={(e) => {
              e.preventDefault();
              if (!error) {
                onChange({ kind: "custom", start, end });
                setOpen(false);
              }
            }}
          >
            <p className="flex items-center gap-2 text-[12px] type-section-title text-text-secondary">
              Custom range
              {value.kind === "custom" && (
                <Icon name="tick" size={14} color="var(--color-primary)" />
              )}
            </p>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {(
                [
                  ["From", start, setStart],
                  ["To", end, setEnd],
                ] as const
              ).map(([label, val, set]) => (
                <label key={label} className="text-[11px] type-item-title text-text-neutral-500">
                  {label}
                  <input
                    type="date"
                    value={val}
                    max={today}
                    onChange={(e) => set(e.target.value)}
                    className="mt-1 block h-11 w-full rounded-lg border border-border-default bg-white px-2 text-[13px] text-text-primary"
                  />
                </label>
              ))}
            </div>
            <p
              className={cn(
                "mt-2 text-[11px] type-meta",
                error ? "text-text-secondary" : "text-text-neutral-500",
              )}
            >
              {error ?? `${n} ${n === 1 ? "day" : "days"}`}
            </p>
            <button
              type="submit"
              disabled={!!error}
              className="mt-2.5 h-11 w-full rounded-full bg-primary text-[13px] type-button text-white disabled:cursor-not-allowed disabled:bg-primary-soft disabled:text-text-secondary"
            >
              Apply range
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

/** How many days the range covers, the last of them, and its label. */
export function rangeWindow(range: Range, offset: number) {
  const count =
    range.kind === "custom"
      ? span(range.start, range.end)
      : (PRESETS.find((p) => p.kind === range.kind)?.days ?? 7);
  const base = range.kind === "custom" ? new Date(`${range.end}T12:00:00`) : new Date();
  const end = shiftDate(base, offset * count);
  const md = (d: Date) => d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  const periodLabel = count === 1 ? md(end) : `${md(shiftDate(end, 1 - count))} – ${md(end)}`;
  return { count, end, periodLabel, canNext: isoDate(end) < isoDate(new Date()) };
}

export function RangeToolbar({
  range,
  offset,
  today,
  canNext,
  periodLabel,
  onRange,
  onOffset,
}: {
  range: Range;
  offset: number;
  today: string;
  canNext: boolean;
  periodLabel: string;
  onRange: (r: Range) => void;
  onOffset: (n: number) => void;
}) {
  return (
    <div role="toolbar" aria-label="Date range" className="flex items-center gap-2">
      <div className="flex h-10 min-w-0 flex-1 items-center rounded-full border border-border-default bg-white lg:flex-none">
        <button
          type="button"
          aria-label="Previous range"
          onClick={() => onOffset(offset - 1)}
          className="tap-44 relative flex size-9 shrink-0 items-center justify-center rounded-full hover:bg-brand-warm-gray/70 sm:size-10"
        >
          <Icon name="chevronLeft" size={16} color="var(--color-text-primary)" />
        </button>
        <p
          aria-live="polite"
          className="min-w-0 flex-1 whitespace-nowrap text-center text-[12px] type-item-title tabular-nums text-text-primary sm:text-[13px] lg:min-w-[9.5rem]"
        >
          {periodLabel}
        </p>
        <button
          type="button"
          aria-label="Next range"
          disabled={!canNext}
          onClick={() => onOffset(offset + 1)}
          className="tap-44 relative flex size-9 shrink-0 items-center justify-center rounded-full text-text-primary hover:bg-brand-warm-gray/70 disabled:cursor-not-allowed disabled:text-text-neutral-400 disabled:hover:bg-transparent sm:size-10"
        >
          <Icon name="chevronRight" size={16} color="currentColor" />
        </button>
      </div>
      <DateRangePicker
        value={range}
        today={today}
        onChange={onRange}
      />
      {offset !== 0 && (
        <button
          type="button"
          onClick={() => onOffset(0)}
          className="tap-24 tap-44 relative shrink-0 px-1 text-[13px] type-button text-primary"
        >
          Latest
        </button>
      )}
    </div>
  );
}
