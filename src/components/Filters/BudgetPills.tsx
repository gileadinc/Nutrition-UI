"use client";

import {
  useCallback,
  useId,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { Icon, type IconName } from "@/components/Icon";
import { Sheet } from "@/components/Sheet/Sheet";
import { useIsDesktop } from "@/lib/hooks";
import { Link } from "@/lib/nav";
import { useDayBudget } from "@/lib/store";
import { cn } from "@/lib/utils";

type Key = "calories" | "protein" | "water";

const METRICS: { key: Key; label: string; icon: IconName; color: string; note: string }[] = [
  {
    key: "calories",
    label: "Calories",
    icon: "fire",
    color: "#f47b1a",
    note: "Left under your limit",
  },
  {
    key: "protein",
    label: "Protein",
    icon: "dumbbell",
    color: "var(--color-brand-navy)",
    note: "Left of your goal",
  },
  {
    key: "water",
    label: "Water",
    icon: "droplet",
    color: "var(--color-water)",
    note: "Left of your goal",
  },
];

const DEFAULT_KEYS: Key[] = ["calories", "protein"];
const STORE_KEY = "forkthis_budget_pills";

const isKey = (v: unknown): v is Key => METRICS.some((m) => m.key === v);

const listeners = new Set<() => void>();
const subscribe = (cb: () => void) => {
  listeners.add(cb);
  window.addEventListener("storage", cb);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", cb);
  };
};
const readRaw = () => {
  try {
    return window.localStorage.getItem(STORE_KEY);
  } catch {
    return null;
  }
};

function parseKeys(raw: string | null): Key[] {
  if (!raw) return DEFAULT_KEYS;
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter(isKey) : DEFAULT_KEYS;
  } catch {
    return DEFAULT_KEYS;
  }
}

/** Which "left today" pills to show, remembered on this device. */
function useBudgetPillKeys() {
  const raw = useSyncExternalStore(subscribe, readRaw, () => null);
  const keys = useMemo(() => parseKeys(raw), [raw]);
  const save = useCallback((next: Key[]) => {
    try {
      window.localStorage.setItem(STORE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
    listeners.forEach((l) => l());
  }, []);
  return {
    keys,
    toggle: (k: Key) => save(keys.includes(k) ? keys.filter((x) => x !== k) : [...keys, k]),
    reset: () => save(DEFAULT_KEYS),
  };
}

const fmt = (n: number) => Math.round(n).toLocaleString("en-US");

function Pill({ metric }: { metric: (typeof METRICS)[number] }) {
  const { budget } = useDayBudget();
  const line = budget[metric.key];
  const left = line.goal > 0 ? Math.max(0, line.goal - line.consumed) : 0;
  const noun = metric.key === "calories" ? "" : ` ${metric.label.toLowerCase()}`;
  return (
    <li className="budget-pill flex min-w-0 shrink-0 items-center gap-1.5">
      <span aria-hidden className="flex size-7 shrink-0 items-center justify-center rounded-full bg-navy-soft text-primary">
        <Icon name={metric.icon} size={16} color="currentColor" />
      </span>
      <span className="min-w-0 leading-tight">
        <span className="block whitespace-nowrap text-[0.8125rem] type-row-figure tabular-nums text-text-primary">
          {fmt(left)}
          {line.unit === "kcal" ? "kcal" : ` ${line.unit}`}
          {noun}
        </span>
        <span className="block text-[0.625rem] type-meta text-text-secondary">left</span>
      </span>
    </li>
  );
}

/** "Fits today": show only what still fits what's left. */
export interface FitFilter {
  active: boolean;
  count: number;
  onChange: (active: boolean) => void;
}

export function FitsTodayPill({
  filter,
  className,
  label = "Fits today",
}: {
  filter: FitFilter;
  className?: string;
  label?: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={filter.active}
      disabled={!filter.active && filter.count === 0}
      onClick={() => filter.onChange(!filter.active)}
      aria-label={`Fits today, ${filter.count} results`}
      className={cn(
        "tap-44 relative flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-2.5 text-xs type-button disabled:text-text-neutral-400",
        filter.active ? "border-selected bg-selected text-on-selected" : "border-border-default bg-white text-primary",
        className,
      )}
    >
      <Icon name="target" size={16} color="currentColor" />
      {label}
      {label === "Fits today" && (
        <span aria-hidden className="font-semibold tabular-nums">
          {filter.count}
        </span>
      )}
    </button>
  );
}

/** The phone's one line: "1,661kcal · 70g protein left". */
function BudgetLine({ keys }: { keys: Key[] }) {
  const { budget } = useDayBudget();
  const parts = keys.map((k) => {
    const line = budget[k];
    const noun = k === "calories" ? "" : ` ${line.label.toLowerCase()}`;
    const unit = line.unit === "kcal" ? "kcal" : ` ${line.unit}`;
    return `${fmt(Math.max(0, line.goal - line.consumed))}${unit}${noun}`;
  });
  const text = parts.length === 0 ? "Choose what to track" : `${parts.join(" · ")} left`;
  // One line at 13px, scaled down only when it would not fit.
  return (
    <span
      className="min-w-0 whitespace-nowrap text-left type-meta leading-tight tracking-normal text-text-primary"
      style={{ fontSize: `min(13px, calc((100cqw - 40px) / ${(text.length * 0.45).toFixed(2)}))` }}
    >
      {text}
    </span>
  );
}

function Switch({ on, label, onChange }: { on: boolean; label: string; onChange: () => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={onChange}
      className="tap-44 relative flex h-11 w-14 shrink-0 items-center justify-end focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
    >
      <span
        aria-hidden
        className={cn(
          "relative h-6 w-10 rounded-full transition-colors",
          on ? "bg-control-on" : "bg-border-default",
        )}
      >
        <span
          className={cn(
            "absolute top-0.5 left-0.5 size-5 rounded-full bg-white transition-transform motion-reduce:transition-none",
            on && "translate-x-4",
          )}
        />
      </span>
    </button>
  );
}

const PHONE_KEYS: Key[] = ["calories", "protein", "water"];

/**
 * The "left today" strip on top of HackThis! and CookThis! (forkthis-web `BudgetPills`): a white
 * panel of rings from md, one line on a phone. Without a target of the person's own there is no
 * "left" to state, so it invites them to set a goal instead.
 */
export function BudgetPills({ trailing, fitFilter }: { trailing?: ReactNode; fitFilter?: FitFilter }) {
  const pills = useBudgetPillKeys();
  const [open, setOpen] = useState(false);
  const titleId = useId();
  const desktop = useIsDesktop();
  const { budget } = useDayBudget();

  // One quiet goal action.
  if (!budget.personalised) {
    return (
      <section
        aria-label="Personalise your meal choices"
        className="mt-1 flex min-w-0 flex-wrap items-center gap-2 md:mt-1.5"
      >
        <Link
          to="/questionnaire?step=dob"
          aria-label="Set your goal to see what fits"
          className="tap-44 relative flex min-h-11 min-w-fit flex-1 items-center gap-1.5 rounded-lg text-[0.8125rem] type-button text-primary hover:text-primary-hover focus-visible:outline-2 focus-visible:outline-focus"
        >
          <Icon name="target" size={16} color="currentColor" />
          <span className="whitespace-nowrap">Set your goal</span>
          <Icon name="chevronRight" size={13} color="currentColor" />
          <span className="ml-1 hidden min-w-0 text-xs type-meta text-text-secondary md:inline">
            See what fits today.
          </span>
        </Link>
        {!desktop && trailing}
      </section>
    );
  }

  return (
    <>
      {!desktop ? (
        <div className="mt-1 flex min-h-11 items-center gap-2">
          <button
            type="button"
            onClick={() => setOpen(true)}
            data-testid="budget-line"
            className="tap-44 relative flex min-h-11 min-w-0 flex-1 items-center gap-1.5 text-left [container-type:inline-size] focus-visible:outline-2 focus-visible:outline-focus"
          >
            <Icon name="fire" size={14} color="var(--color-accent-ink)" />
            <BudgetLine keys={PHONE_KEYS.filter((k) => pills.keys.includes(k))} />
            <Icon name="chevronRight" size={14} color="var(--color-text-secondary)" />
          </button>
          {trailing}
        </div>
      ) : (
        <section
          aria-label="Today's meal budget"
          className="mt-1.5 flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1.5 rounded-lg border border-border-divider bg-white px-3 py-1.5"
        >
          <h2 className="shrink-0 text-[0.875rem] type-item-title text-brand-navy">Today’s goal</h2>
          <ul aria-label="Left of today's goals" className="flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-1">
            {METRICS.filter((m) => pills.keys.includes(m.key)).map((m) => (
              <Pill key={m.key} metric={m} />
            ))}
          </ul>
          <div className="flex flex-wrap items-center gap-2">
            {fitFilter && <FitsTodayPill filter={fitFilter} />}
            <button
              type="button"
              onClick={() => setOpen(true)}
              aria-label="Add or edit"
              className="tap-44 relative flex h-10 shrink-0 items-center gap-1.5 rounded-full px-3 text-[0.8125rem] type-button text-primary transition-colors hover:bg-navy-soft focus-visible:outline-2 focus-visible:outline-focus"
            >
              <Icon name="pencilEdit" size={15} color="currentColor" />
              Edit
            </button>
          </div>
        </section>
      )}
      {open && (
        <Sheet
          labelledBy={titleId}
          closeLabel="Close customize pills"
          testId="customize-budget-pills"
          onClose={() => setOpen(false)}
        >
          <header className="flex items-start gap-3 pt-3 md:pt-7">
            <div className="min-w-0 flex-1">
              <p className="text-[0.8125rem] type-meta text-text-secondary">
                Left of today, above the filters
              </p>
              <h2
                id={titleId}
                className="mt-1 text-xl type-section-title leading-7 tracking-[-0.9px] text-brand-navy"
              >
                Choose your pills
              </h2>
            </div>
            {desktop && (
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close"
                className="flex size-11 shrink-0 items-center justify-center rounded-full bg-brand-warm-gray hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-focus"
              >
                <Icon name="close" size={16} color="var(--color-text-primary)" />
              </button>
            )}
          </header>
          <ul className="mt-4 divide-y divide-border-divider rounded-2xl border border-border-divider bg-white">
            {METRICS.map((m) => (
              <li key={m.key} className="flex items-center gap-3 py-1 pr-1 pl-3">
                <span
                  aria-hidden
                  className="flex size-9 shrink-0 items-center justify-center rounded-full"
                  style={{ backgroundColor: `color-mix(in srgb, ${m.color} 16%, white)` }}
                >
                  <Icon name={m.icon} size={18} color={m.color} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[0.875rem] type-item-title text-text-primary">
                    {m.label}
                  </span>
                  <span className="block text-[0.75rem] type-meta text-text-secondary">{m.note}</span>
                </span>
                <Switch
                  on={pills.keys.includes(m.key)}
                  label={`Show ${m.label} left`}
                  onChange={() => pills.toggle(m.key)}
                />
              </li>
            ))}
          </ul>
          {desktop && (
            <footer className="mt-5 flex items-center justify-between pb-2">
              <button
                type="button"
                onClick={pills.reset}
                className="tap-44 relative flex min-h-11 items-center text-[0.875rem] type-button text-primary hover:underline focus-visible:outline-2 focus-visible:outline-focus"
              >
                Reset to default
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="h-[52px] w-32 rounded-full bg-primary text-sm type-button text-white transition-colors hover:bg-primary-hover"
              >
                Done
              </button>
            </footer>
          )}
        </Sheet>
      )}
    </>
  );
}
