"use client";

import { Icon } from "@/components/Icon";
import { cn } from "@/lib/utils";

/** The numbered step rail above a creator: where you are, what is done, and a way to jump. */
export function CreatorProgress({
  steps,
  complete,
  current,
  type,
  onSelect,
}: {
  steps: readonly string[];
  complete: readonly boolean[];
  /** 1-based. */
  current: number;
  type: string;
  onSelect: (step: number) => void;
}) {
  return (
    <nav aria-label="Creation progress" className="overflow-hidden rounded-2xl border border-border-default bg-white">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-divider px-4 py-3 sm:px-5">
        <h2 className="text-sm font-semibold text-brand-navy">{type} setup</h2>
        <span className="rounded-full bg-[var(--admin-icon-well)] px-2.5 py-1 text-[11px] font-semibold tabular-nums text-text-secondary">
          Step {current} of {steps.length}
        </span>
      </div>
      <div aria-hidden className="mx-4 mt-3 h-1 overflow-hidden rounded-full bg-[var(--admin-icon-well)] sm:hidden">
        <div className="h-full rounded-full bg-[var(--admin-indicator)] transition-[width] motion-reduce:transition-none" style={{ width: `${(current / steps.length) * 100}%` }} />
      </div>
      <ol className="grid grid-cols-2 gap-x-2 gap-y-1 p-2 sm:flex sm:gap-0 sm:p-3">
        {steps.map((name, i) => {
          const active = i + 1 === current;
          const done = !active && complete[i];
          return (
            <li key={name} className="relative min-w-0 sm:flex-1">
              <button
                type="button"
                aria-current={active ? "step" : undefined}
                onClick={() => onSelect(i + 1)}
                className={cn(
                  "relative z-[1] flex min-h-12 w-full items-center gap-2 rounded-xl px-2 py-2 text-left text-xs font-semibold leading-snug text-brand-navy outline-none focus-visible:ring-2 focus-visible:ring-focus sm:flex-col sm:justify-center sm:gap-2 sm:text-center",
                  active ? "bg-[var(--admin-icon-well)] sm:bg-transparent" : "hover:bg-navy-soft",
                )}
              >
                <span
                  aria-hidden
                  className={cn(
                    "grid size-7 shrink-0 place-items-center rounded-full border text-[11px] tabular-nums sm:size-8",
                    active
                      ? "border-[var(--admin-selected)] bg-[var(--admin-selected)] text-[var(--admin-on-selected)] ring-4 ring-[var(--admin-icon-well)]"
                      : done
                        ? "border-transparent bg-[var(--admin-icon-well)] text-[var(--admin-selected)]"
                        : "border-border-default bg-white text-text-secondary",
                  )}
                >
                  {done ? <Icon name="tick" size={14} /> : String(i + 1).padStart(2, "0")}
                </span>
                <span className={active ? "font-bold" : "text-text-secondary"}>{name}</span>
                {done && <span className="sr-only"> completed</span>}
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
