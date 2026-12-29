"use client";

import { Icon } from "@/components/Icon";
import { cn } from "@/lib/utils";

/** The one-row step rail above a creator: where you are, what is done, and a way to jump. */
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
    <nav
      aria-label="Creation progress"
      className="flex items-center gap-3 rounded-2xl border border-border-default bg-white p-2 sm:p-3"
    >
      <ol className="grid min-w-0 flex-1 grid-cols-2 gap-1 sm:flex">
        {steps.map((name, i) => {
          const active = i + 1 === current;
          const done = !active && complete[i];
          return (
            <li key={name} className="min-w-0 sm:flex-1">
              <button
                type="button"
                aria-current={active ? "step" : undefined}
                onClick={() => onSelect(i + 1)}
                className={cn(
                  "flex min-h-10 w-full items-center justify-center gap-2 rounded-xl px-2 py-1.5 text-xs font-semibold leading-snug text-brand-navy outline-none focus-visible:ring-2 focus-visible:ring-focus",
                  active ? "bg-accent-soft text-accent-ink" : "hover:bg-navy-soft",
                )}
              >
                <span
                  aria-hidden
                  className={cn(
                    "grid size-6 shrink-0 place-items-center rounded-full text-[11px] tabular-nums",
                    active
                      ? "bg-accent-button text-white"
                      : done
                        ? "bg-brand-navy text-white"
                        : "bg-[var(--admin-icon-well)] text-text-secondary",
                  )}
                >
                  {done ? <Icon name="tick" size={13} /> : i + 1}
                </span>
                <span className="min-w-0 truncate">{name}</span>
                {done && <span className="sr-only"> completed</span>}
              </button>
            </li>
          );
        })}
      </ol>
      <span className="hidden shrink-0 rounded-full bg-accent-soft px-2.5 py-1 text-[11px] font-semibold tabular-nums text-accent-ink md:inline">
        Step {current} of {steps.length}
      </span>
      <span className="sr-only">{type} setup</span>
    </nav>
  );
}
