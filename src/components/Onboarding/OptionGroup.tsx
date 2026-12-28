"use client";

import { useId, useRef, useState, type ReactNode } from "react";
import { AppImage } from "@/components/AppImage";
import { Icon, type IconName } from "@/components/Icon";
import { useReducedMotion } from "@/lib/hooks";
import { cn } from "@/lib/utils";

const ONB = "/img/figma-2026-11/onboarding";

export type GoalChoice = "eatHealthier" | "freshIdeas" | "lose" | "trackProgress";

const GOALS: { value: GoalChoice; title: string; description: string; image: string }[] = [
  {
    value: "eatHealthier",
    title: "Eat healthier away from home",
    description: "Find low-calorie, high-protein orders at your favorite restaurants.",
    image: `${ONB}/goal-eat-out`,
  },
  {
    value: "freshIdeas",
    title: "Fresh ideas",
    description: "Find healthier recipes to cook at home.",
    image: `${ONB}/goal-cook`,
  },
  {
    value: "lose",
    title: "Lose weight",
    description: "Goal-oriented advice to help you reach your target weight.",
    image: `${ONB}/goal-lose`,
  },
  {
    value: "trackProgress",
    title: "Track your progress",
    description: "Move at your own pace. Track your meals, movement, and the habits that matter most to you.",
    image: `${ONB}/goal-track`,
  },
];

/** Multi-select goal cards (photo cards with an orange selected state). */
export function GoalCards({
  value,
  onChange,
  labelledBy,
  describedBy,
  className,
  compact,
}: {
  compact?: boolean;
  value: GoalChoice[];
  onChange: (next: GoalChoice[]) => void;
  labelledBy?: string;
  describedBy?: string;
  className?: string;
}) {
  const reduced = useReducedMotion();
  const uid = useId();
  return (
    <div
      role="group"
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
      className={cn("grid auto-rows-fr grid-cols-1 gap-4 min-[360px]:grid-cols-2", className)}
    >
      {GOALS.map((g) => {
        const on = value.includes(g.value);
        return (
          <button
            key={g.value}
            type="button"
            role="checkbox"
            aria-checked={on}
            aria-label={g.title}
            aria-describedby={`${uid}-${g.value}`}
            onClick={() => onChange(on ? value.filter((v) => v !== g.value) : [...value, g.value])}
            className={cn(
              "flex h-full w-full min-w-0 flex-col overflow-hidden rounded-2xl border bg-surface-card text-left focus-visible:-outline-offset-2",
              !reduced && "transition-colors duration-200",
              on ? "border-2 border-design-orange" : "border-border-default p-px",
            )}
          >
            <span className="block px-3.5 pb-2.5 pt-3.5">
              <span className="block type-section-title text-[16px] leading-[21px] tracking-[-0.2px] text-text-primary">{g.title}</span>
              <span id={`${uid}-${g.value}`} className="mt-1.5 block type-meta text-[10px] leading-[13px] tracking-[-0.16px] text-text-secondary">
                {g.description}
              </span>
            </span>
            <span className={cn("relative mx-1 mb-1 block flex-1 overflow-hidden rounded-xl", compact ? "min-h-20 md:min-h-24" : "min-h-28 md:min-h-40")}>
              <AppImage src={g.image} alt="" priority sizes="(min-width: 1024px) 264px, 50vw" className="absolute inset-0 size-full object-cover object-bottom" />
            </span>
          </button>
        );
      })}
    </div>
  );
}

export interface RadioOption<T extends string> {
  value: T;
  title: string;
  subtitle?: string;
  icon: IconName;
  /** Custom glyph that replaces `icon` (e.g. the runner for "Very active"). */
  glyph?: ReactNode;
}

const KEYS: Record<string, number | "first" | "last"> = {
  ArrowDown: 1,
  ArrowRight: 1,
  ArrowUp: -1,
  ArrowLeft: -1,
  Home: "first",
  End: "last",
};

/** Single-select list of large option rows with a leading text and a trailing icon. */
export function OptionRadioGroup<T extends string>({
  options,
  value,
  onChange,
  labelledBy,
  describedBy,
  className,
  settings,
}: {
  /** Account settings rows: leading icon tile and a tick mark. */
  settings?: boolean;
  options: RadioOption<T>[];
  value: T | null;
  onChange: (next: T) => void;
  labelledBy?: string;
  describedBy?: string;
  className?: string;
}) {
  const uid = useId();
  const root = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const [, setTouched] = useState<T | null>(null);
  const tabbable = options.some((o) => o.value === value) ? value : options[0]?.value;
  const pick = (v: T) => {
    setTouched(v);
    onChange(v);
  };
  return (
    <div
      ref={root}
      role="radiogroup"
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
      onKeyDown={(e) => {
        const step = KEYS[e.key];
        if (step === undefined || !root.current) return;
        const nodes = [...root.current.querySelectorAll<HTMLElement>('[role="radio"]')];
        const at = nodes.indexOf(document.activeElement as HTMLElement);
        if (at === -1) return;
        e.preventDefault();
        const n = nodes.length;
        const next = step === "first" ? 0 : step === "last" ? n - 1 : (at + step + n) % n;
        nodes[next].focus();
        pick(options[next].value);
      }}
      className={cn("flex flex-col gap-3", className)}
    >
      {options.map((o, i) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={on}
            aria-labelledby={`${uid}-${i}-title`}
            aria-describedby={`${uid}-${i}-subtitle`}
            tabIndex={o.value === tabbable ? 0 : -1}
            onClick={() => pick(o.value)}
            className={cn(
              "relative flex w-full items-center gap-3 rounded-2xl border text-left focus-visible:-outline-offset-2",
              settings
                ? "min-h-20 px-3.5 py-3 md:gap-4 md:px-5"
                : "min-h-[113px] border-transparent px-4 py-3",
              !reduced && "transition-colors",
              on
                ? cn("border-selected", settings ? "bg-accent-soft" : "bg-onboarding-choice")
                : cn("bg-surface-card", settings ? "border-border-default" : "hover:border-border-default"),
            )}
          >
            {settings && (
              <span
                aria-hidden
                className={cn(
                  "flex size-11 shrink-0 items-center justify-center rounded-xl text-primary",
                  on ? "bg-white" : "bg-navy-soft",
                )}
              >
                {o.glyph ?? <Icon name={o.icon} size={23} color="currentColor" />}
              </span>
            )}
            <span className="min-w-0 flex-1">
              <span
                id={`${uid}-${i}-title`}
                className={cn(
                  "block text-text-primary",
                  settings ? "text-base type-item-title leading-snug" : "text-[20px] type-section-title leading-6 tracking-[-1px]",
                )}
              >
                {o.title}
              </span>
              <span
                id={`${uid}-${i}-subtitle`}
                className="mt-0.5 block type-meta text-onb-meta text-text-secondary empty:hidden"
              >
                {o.subtitle}
              </span>
            </span>
            {settings ? (
              <span
                aria-hidden
                className={cn(
                  "flex size-6 shrink-0 items-center justify-center rounded-full border-[1.5px]",
                  on ? "border-selected bg-selected text-white" : "border-border-default bg-white",
                )}
              >
                {on && <Icon name="tick" size={15} color="currentColor" />}
              </span>
            ) : (
              <span
                aria-hidden
                className={cn(
                  "relative flex size-16 shrink-0 items-center justify-center",
                  on ? "text-brand-navy" : "text-text-neutral-500",
                )}
              >
                {o.glyph ?? <Icon name={o.icon} size={36} color="currentColor" />}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
