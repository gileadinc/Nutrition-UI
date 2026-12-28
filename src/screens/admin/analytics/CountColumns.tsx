"use client";

import type { CSSProperties } from "react";
import { cn } from "@/lib/utils";

export interface CountRow {
  label: string;
  value: number;
}

/** A readable integer axis: at most about five ticks, always starting at a true zero. */
export function countScale(counts: number[]) {
  const maximum = Math.max(1, ...counts);
  const rawStep = maximum / 4;
  const magnitude = 10 ** Math.floor(Math.log10(rawStep));
  const step = Math.max(1, ([1, 2, 5, 10].find((n) => rawStep <= n * magnitude) ?? 10) * magnitude);
  const intervals = Math.ceil(maximum / step);
  return { ceiling: step * intervals, ticks: Array.from({ length: intervals + 1 }, (_, i) => i * step).reverse() };
}

const fmtCount = (n: number) => n.toLocaleString(undefined, { maximumFractionDigits: 1 });
const countText = (n: number, unit: { singular: string; plural: string }) => `${fmtCount(n)} ${n === 1 ? unit.singular : unit.plural}`;

/**
 * Count columns use one linear scale and a true zero floor. Values and labels never depend on colour,
 * and only this chart scrolls sideways. `scaleRows` keeps a filtered chart on the unfiltered scale.
 */
export function CountColumns({
  rows,
  label,
  unit,
  onSelect,
  selected,
  scaleRows = rows,
}: {
  rows: CountRow[];
  label: string;
  unit: { singular: string; plural: string };
  onSelect: (row: CountRow) => void;
  selected?: string;
  scaleRows?: CountRow[];
}) {
  const { ceiling, ticks } = countScale([...scaleRows, ...rows].map((r) => r.value));
  return (
    <div
      role="region"
      aria-label={`${unit.plural} chart`}
      tabIndex={0}
      className="relative overflow-x-auto rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
    >
      <div className="relative pl-9" style={{ minWidth: Math.max(300, rows.length * 76 + 36) }}>
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-6 h-36">
          {ticks.map((tick) => (
            <div key={tick} className="absolute inset-x-0 flex -translate-y-1/2 items-center gap-2" style={{ top: `${(1 - tick / ceiling) * 100}%` }}>
              <span className="w-7 shrink-0 text-right text-[10px] tabular-nums text-text-tertiary">{fmtCount(tick)}</span>
              <span className={tick === 0 ? "h-px flex-1 bg-text-tertiary" : "h-px flex-1 bg-border-divider"} />
            </div>
          ))}
        </div>
        <ol aria-label={label} className="relative m-0 grid list-none gap-1 p-0" style={{ gridTemplateColumns: `repeat(${rows.length}, minmax(0, 1fr))` }}>
          {rows.map((row) => {
            const active = selected === row.label;
            return (
              <li key={row.label} className="min-w-0">
                <button
                  type="button"
                  aria-label={`${row.label}, ${countText(row.value, unit)}`}
                  aria-pressed={selected === undefined ? undefined : active}
                  onClick={() => onSelect(row)}
                  className="group grid w-full min-w-0 grid-rows-[1.5rem_9rem_auto] rounded-md px-1 pb-2 text-center text-brand-navy focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-focus"
                >
                  <span className="self-start text-xs font-semibold tabular-nums">{fmtCount(row.value)}</span>
                  <span aria-hidden className="relative h-full">
                    <span
                      data-count-column
                      data-count={row.value}
                      data-scale-maximum={ceiling}
                      className="absolute bottom-0 left-1/2 w-[65%] max-w-12 -translate-x-1/2 rounded-t-md bg-primary group-hover:bg-selected group-focus-visible:bg-selected"
                      style={{ height: `${(row.value / ceiling) * 100}%`, backgroundColor: active ? "var(--color-accent-ink)" : undefined } as CSSProperties}
                    />
                  </span>
                  <span className={cn("min-w-0 break-words pt-2 text-[11px] font-medium leading-snug", active && "text-accent-ink underline decoration-2 underline-offset-2")}>
                    {row.label}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}
