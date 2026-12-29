"use client";

/** The water, activity and weight flows of the quick log sheet. */

import { useEffect, useId, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { animate } from "motion/react";
import { Icon, type IconName } from "@/components/Icon";
import { AppImage } from "@/components/AppImage";
import { PrimaryButton } from "@/components/Button";
import { AppTextField } from "@/components/TextField";
import { Segmented } from "@/components/Segmented";
import { useReducedMotion } from "@/lib/hooks";
import {
  ACTIVE_MINUTES_GOAL,
  toast,
  useActivity,
  useRequireAccount,
  useTrackingActions,
  useWeight,
} from "@/lib/store";
import { dayWaterOz, useTrackDays } from "@/lib/track";
import { cn } from "@/lib/utils";

export interface Result {
  title: string;
  hero?: { value: string; unit: string };
  chips?: string[];
  progress?: { value: number; goal: number; label: string };
  milestone?: string;
  undo?: () => void;
  /** A logged meal gets the full receipt. */
  meal?: {
    timing: string;
    calories: number;
    protein?: number;
    carbs?: number;
    fat?: number;
    image?: string | null;
    byHand?: boolean;
    /** Calories already logged today, before this entry. */
    before: number;
    goal: number;
  };
}

const OZ_ML = 29.5735;
const fmt = (n: number) => Math.round(n).toLocaleString("en-US");

export function Footer({ note, children }: { note?: string; children: ReactNode }) {
  return (
    <div className="border-t border-border-divider pt-3">
      {note && (
        <p className="mb-3 text-center text-[12px] type-meta tabular-nums text-text-secondary">{note}</p>
      )}
      {children}
    </div>
  );
}

/* ------------------------------------------------------------------ water */

/** Rises from the level on screen, even on quick taps. */
function useTweened(target: number): number {
  const reduce = useReducedMotion();
  const [shown, setShown] = useState(target);
  const from = useRef(target);
  useEffect(() => {
    if (reduce || from.current === target) {
      from.current = target;
      return;
    }
    const run = animate(from.current, target, {
      duration: 0.7,
      ease: [0.215, 0.61, 0.355, 1],
      onUpdate: (v) => {
        from.current = v;
        setShown(v);
      },
    });
    return () => run.stop();
  }, [target, reduce]);
  return reduce ? target : shown;
}

export function WaterBottle({
  value,
  goal,
  size = 168,
  showValue = true,
}: {
  value: number;
  goal: number;
  size?: number;
  showValue?: boolean;
}) {
  const clipId = `water-bottle-${useId().replace(/:/g, "")}`;
  const target = goal > 0 ? Math.min(1, Math.max(0, value / goal)) : 0;
  const progress = useTweened(target);
  const bottom = 188;
  const level = bottom - (bottom - 74) * progress;
  const rise = Math.min(5, (bottom - level) / 2);
  // A wide rounded body under a collar, neck and cap, with a carry loop.
  const bottle =
    "M64 62h52a24 24 0 0 1 24 24v78a24 24 0 0 1-24 24H64a24 24 0 0 1-24-24V86a24 24 0 0 1 24-24Z";
  const wave = (y: number) =>
    `M36 ${y}C62 ${y - rise} 72 ${y + rise} 90 ${y}C110 ${y - rise * 1.6} 122 ${y + rise} 144 ${y}V192H36Z`;
  const shade = (percent: number) =>
    `color-mix(in srgb, var(--color-water) ${percent}%, white)`;

  return (
    <div
      role="img"
      aria-label={`${Math.round(value)} of ${Math.round(goal)} ounces today`}
      className="relative mx-auto shrink-0"
      style={{ width: size, height: size * 1.08 }}
    >
      <svg aria-hidden viewBox="0 0 180 194" preserveAspectRatio="none" className="size-full overflow-visible">
        <defs>
          <clipPath id={clipId}>
            <path d={bottle} />
          </clipPath>
        </defs>
        <path
          d="M120 53C142 50 163 39 164 24C164 10 149 8 139 16C128 24 120 34 112 46"
          fill="none"
          stroke="var(--color-brand-navy)"
          strokeWidth="6"
          strokeLinecap="round"
        />
        <rect x="66" y="10" width="48" height="20" rx="5" fill="var(--color-brand-navy)" />
        <path d="M73 30h34v16H73Z M58 62v-6a14 14 0 0 1 14-14h36a14 14 0 0 1 14 14v6Z" fill="var(--color-brand-navy)" />
        <path d={bottle} fill="var(--color-navy-soft)" />
        {progress > 0 && (
          <g clipPath={`url(#${clipId})`}>
            <path d={wave(level - rise)} fill={shade(35)} />
            <path d={wave(level + rise / 2)} fill={shade(60)} />
          </g>
        )}
        <rect x="49" y="90" width="7" height="78" rx="3.5" fill="white" fillOpacity="0.85" />
        <path d={bottle} fill="none" stroke="var(--color-brand-navy)" strokeWidth="2" strokeLinejoin="round" />
        {goal > 0 &&
          [1, 0.5, 0].map((mark) => {
            const y = Math.min(180, Math.max(70, bottom - (bottom - 74) * mark));
            return (
              <g key={mark}>
                <path d={`M145 ${y}h6`} stroke="var(--color-text-secondary)" strokeWidth="1.2" strokeLinecap="round" />
                <text x="154" y={y + 3} fontSize="9" fill="var(--color-text-secondary)">
                  {Math.round(goal * mark)}
                </text>
              </g>
            );
          })}
      </svg>
      {showValue && (
        <span className="pointer-events-none absolute left-1/4 right-1/4 top-[70%] flex -translate-y-[70%] flex-col items-center text-center text-brand-navy">
          <span
            className="type-row-figure leading-[1.08] tracking-[-1.2px] tabular-nums"
            style={{ fontSize: size * 0.21 }}
          >
            {fmt(value)}
          </span>
          <span className="mt-[3px] text-xs type-meta">of {fmt(goal)}oz</span>
        </span>
      )}
    </div>
  );
}

const WATER_SIZES = [
  { oz: 8, name: "Glass", art: "/brand/water-glass.svg", size: "h-[38px] w-[32px]" },
  { oz: 24, name: "Water bottle", art: "/brand/water-bottle.svg", size: "h-[52px] w-[44px]" },
  { oz: 40, name: "Tumbler", art: "/brand/water-tumbler.svg", size: "h-[64px] w-[55px]" },
];

export function WaterPanel() {
  const requireAccount = useRequireAccount();
  const { addWater, remove } = useTrackingActions();
  const { days } = useTrackDays(1);
  const day = days[days.length - 1];
  const total = day ? dayWaterOz(day) : 0;
  const goal = day?.waterGoalOz ?? 64;
  const [custom, setCustom] = useState("");
  const [open, setOpen] = useState(false);
  const n = Number(custom);
  const valid = Number.isInteger(n) && n > 0 && n <= 128;

  const add = async (oz: number) => {
    if (!requireAccount("Tracking")) return;
    try {
      const entry = await addWater(Math.round(oz * OZ_ML));
      const after = total + oz;
      toast.success(`+${oz} oz water`, {
        body:
          total < goal && after >= goal
            ? "Daily goal reached. Well done."
            : `${fmt(after)} of ${fmt(goal)} oz.`,
        action: { label: "Undo", run: () => void remove(entry.entryId) },
      });
    } catch {
      toast.error("That did not log", { body: "Nothing was added. Please try again." });
    }
  };

  return (
    <div className="flex flex-col items-center gap-6 pb-2">
      <WaterBottle value={total} goal={goal} />
      <div className="flex w-full flex-col gap-2.5">
        <p className="text-center text-[14px] type-item-title text-text-primary">What did you drink from?</p>
        <div role="group" aria-label="Add water" className="grid grid-cols-3 gap-2.5">
          {WATER_SIZES.map((s) => (
            <button
              key={s.oz}
              type="button"
              aria-label={`Add ${s.oz}oz of water`}
              onClick={() => void add(s.oz)}
              className="tap-44 relative flex flex-col items-center justify-between rounded-[18px] border border-border-divider bg-white px-2 pb-3 pt-3.5 text-center transition-colors hover:border-brand-navy hover:bg-navy-soft/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus motion-safe:active:scale-[0.96]"
            >
              <span className="flex h-16 items-end justify-center">
                <AppImage src={s.art} alt="" className={`${s.size} object-contain`} />
              </span>
              <span className="mt-2.5 block text-[13px] leading-4 type-item-title text-text-primary">{s.name}</span>
              <span className="mt-0.5 block text-[12px] type-meta text-text-secondary">{s.oz}oz</span>
            </button>
          ))}
        </div>
      </div>
      {open ? (
        <form
          className="flex w-full items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (valid) {
              void add(n);
              setCustom("");
            }
          }}
        >
          <AppTextField
            label="Another amount (oz)"
            type="number"
            value={custom}
            onChange={setCustom}
            hint="1–128oz"
            className="flex-1"
          />
          <PrimaryButton type="submit" label="Add" disabled={!valid} className="h-12 w-24 shrink-0" />
        </form>
      ) : (
        <button type="button" onClick={() => setOpen(true)} className="tap-44 relative text-[13px] type-button text-primary">
          Another amount
        </button>
      )}
    </div>
  );
}

/* ------------------------------------------------------------- dial ruler */

const DIAL_HALF_WIDTH = 260;

/** A ruler you drag under a fixed marker; arrow keys move it too. */
function DialRuler({
  value,
  min,
  max,
  step,
  pxPerStep,
  majorEvery,
  label,
  valueText,
  onChange,
}: {
  value: number;
  min: number;
  max: number;
  step: number;
  pxPerStep: number;
  majorEvery: number;
  label: string;
  valueText: string;
  onChange: (v: number) => void;
}) {
  const drag = useRef<{ x: number; value: number } | null>(null);
  const snap = (n: number) => Math.min(max, Math.max(min, Math.round(Math.round(n / step) * step * 100) / 100));
  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture?.(e.pointerId);
    drag.current = { x: e.clientX, value };
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!drag.current) return;
    onChange(snap(drag.current.value - ((e.clientX - drag.current.x) / pxPerStep) * step));
  };
  const end = () => {
    drag.current = null;
  };
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const by = e.shiftKey ? step * majorEvery : step;
    if (e.key === "ArrowRight" || e.key === "ArrowUp") onChange(snap(value + by));
    else if (e.key === "ArrowLeft" || e.key === "ArrowDown") onChange(snap(value - by));
    else return;
    e.preventDefault();
  };
  const centre = value / step;
  const half = Math.ceil(DIAL_HALF_WIDTH / pxPerStep) + majorEvery;
  const ticks = Array.from({ length: half * 2 + 1 }, (_, i) => Math.round(centre) - half + i).filter((i) => i >= 0);

  return (
    <div
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={value}
      aria-valuetext={valueText}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={end}
      onPointerCancel={end}
      onKeyDown={onKeyDown}
      className="relative -mx-4 h-[92px] w-[calc(100%+2rem)] shrink-0 cursor-grab touch-none select-none overflow-hidden bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:cursor-grabbing"
    >
      <div aria-hidden className="pointer-events-none absolute inset-0 [mask-image:linear-gradient(90deg,transparent,#000_22%,#000_78%,transparent)]">
        {ticks.map((i) => {
          const major = i % majorEvery === 0;
          const middle = i % Math.ceil(majorEvery / 2) === 0;
          return (
            <span key={i} className="absolute top-0" style={{ left: `calc(50% + ${(i - centre) * pxPerStep}px)` }}>
              <span
                className={cn("absolute top-1.5 -translate-x-1/2 rounded-full", major ? "w-[2.5px] bg-brand-navy" : "w-0.5 bg-border-default")}
                style={{ height: major ? 46 : middle ? 34 : 24 }}
              />
              {major && (
                <span className="absolute top-[66px] -translate-x-1/2 text-[12px] leading-4 text-text-secondary">
                  {Math.round(i * step)}
                </span>
              )}
            </span>
          );
        })}
      </div>
      <span aria-hidden className="absolute left-1/2 top-0 h-[58px] w-1 -translate-x-1/2 rounded-full bg-accent-graphic" />
    </div>
  );
}

/* --------------------------------------------------------------- activity */

const PRESETS: { title: string; minutes: number; calories: number; icon: IconName; kind: string }[] = [
  { title: "Walking", minutes: 25, calories: 140, icon: "walking", kind: "Everyday" },
  { title: "Strength training", minutes: 35, calories: 210, icon: "dumbbell", kind: "Strength" },
  { title: "Running", minutes: 20, calories: 190, icon: "runningShoes", kind: "Cardio" },
  { title: "Cycling", minutes: 30, calories: 240, icon: "bicycle", kind: "Cardio" },
  { title: "Swimming", minutes: 30, calories: 230, icon: "activity", kind: "Cardio" },
];
const INTENSITY = { Light: 0.8, Moderate: 1, Hard: 1.25 } as const;
const KINDS = ["Cardio", "Strength", "Flexibility", "Sport", "Everyday"];
const QUICK_MINUTES = [15, 30, 45, 60];
const MAX_MINUTES = 240;
const KCAL_PER_MIN = 6;
/** Older names for the same activities, so a recent entry matches its preset. */
const RENAMED: Record<string, string> = {
  "brisk walk": "Walking",
  "easy run": "Running",
  "strength workout": "Strength training",
};
const displayName = (title: string) => RENAMED[title.trim().toLowerCase()] ?? title;
const choiceTone = (on: boolean) =>
  on
    ? "border-brand-navy bg-brand-navy text-white type-button"
    : "border-border-default bg-white text-text-secondary type-button-secondary hover:border-text-neutral-400";

export function ActivityPanel({ report }: { report: (r: Result) => void }) {
  const activity = useActivity();
  const [title, setTitle] = useState(PRESETS[0].title);
  const [duration, setDuration] = useState(String(PRESETS[0].minutes));
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState(PRESETS[0].kind);
  const [hard, setHard] = useState<keyof typeof INTENSITY>("Moderate");
  const [details, setDetails] = useState(false);

  const minutes = Number(duration);
  const valid = /^\d+$/.test(duration.trim()) && minutes >= 1 && minutes <= MAX_MINUTES;
  const preset = PRESETS.find((p) => p.title === title);
  const kcal = Math.round((preset ? preset.calories / preset.minutes : KCAL_PER_MIN) * minutes * INTENSITY[hard]);
  const goal = ACTIVE_MINUTES_GOAL;
  const after = activity.todayMinutes + (valid ? minutes : 0);

  const recents = activity.recents.map((a) => ({
    title: displayName(a.name),
    minutes: a.minutes,
    icon: PRESETS.find((p) => p.title === displayName(a.name))?.icon ?? ("activity" as IconName),
  }));
  const choices = [
    ...recents,
    ...PRESETS.filter((p) => !recents.some((a) => a.title === p.title)),
  ];
  const typed = query.trim();
  const same = (a: string) => a.toLowerCase() === displayName(typed).toLowerCase();
  const exact = choices.some((c) => same(c.title));
  const shown = choices.filter((c) => !typed || c.title.toLowerCase().includes(typed.toLowerCase()) || same(c.title));

  const pick = (name: string, mins: number) => {
    setTitle(name);
    setQuery("");
    setDuration(String(mins));
    setKind(PRESETS.find((p) => p.title === name)?.kind ?? kind);
  };
  const step = (by: number) =>
    setDuration(String(Math.min(MAX_MINUTES, Math.max(1, (valid ? minutes : PRESETS[0].minutes) + by))));
  const submit = () => {
    const name = title.trim();
    if (!name || !valid || typed) return;
    const before = activity.todayMinutes;
    const entry = activity.add({ name, minutes, calories: kcal });
    report({
      title: name,
      hero: { value: String(minutes), unit: "min" },
      chips: [`≈ ${kcal} kcal`, hard, kind],
      progress: { value: after, goal, label: `of ${goal} active min today` },
      milestone:
        before < goal && after >= goal
          ? "Daily active goal reached"
          : before === 0
            ? "First log of the day"
            : undefined,
      undo: () => activity.remove(entry.id),
    });
  };
  const pill = (on: boolean) =>
    cn(
      "tap-44 relative flex h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-full border bg-white px-3 text-[13px] transition-colors",
      on ? "border-[1.5px] border-brand-navy text-brand-navy" : "border-border-default text-text-primary",
    );
  const round =
    "flex size-12 shrink-0 items-center justify-center rounded-full border border-border-default bg-white text-brand-navy disabled:text-border-default";

  return (
    <div className="flex flex-col gap-3.5">
      <label className="flex h-[52px] items-center gap-2 rounded-full border border-border-default px-4 focus-within:border-focus">
        <Icon name="search" size={18} className="shrink-0 text-text-secondary" />
        <span className="sr-only">Search activity</span>
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== "Enter" || !typed) return;
            e.preventDefault();
            const match = choices.find((c) => same(c.title));
            if (match) pick(match.title, match.minutes);
            else {
              setTitle(typed);
              setQuery("");
            }
          }}
          placeholder="Search or enter an activity"
          className="min-w-0 flex-1 bg-transparent text-sm text-text-primary outline-none placeholder:text-text-neutral-400"
        />
      </label>
      <div role="radiogroup" aria-label="Activity" className="rail-scroll -my-1 flex gap-2 overflow-x-auto py-1">
        {typed && !exact && (
          <button
            type="button"
            role="radio"
            aria-checked={title === typed}
            onClick={() => {
              setTitle(typed);
              setQuery("");
            }}
            className={pill(title === typed)}
          >
            <Icon name="plusSign" size={15} color="currentColor" />
            {`Add “${typed}”`}
          </button>
        )}
        {shown.map((c) => (
          <button
            key={c.title}
            type="button"
            role="radio"
            aria-checked={title === c.title}
            onClick={() => pick(c.title, c.minutes)}
            className={pill(title === c.title)}
          >
            <Icon name={c.icon} size={16} color="currentColor" />
            {c.title}
          </button>
        ))}
      </div>
      <p className="-mt-1.5 text-xs type-meta text-text-primary" role="status">
        {typed ? "Choose a result or use your own activity name to continue." : `Selected: ${title}`}
      </p>
      <section aria-label="How long" className="rounded-2xl bg-navy-soft p-3 text-center">
        <h3 className="text-[15px] type-item-title text-brand-navy">Duration</h3>
        <div className="mt-2 flex items-center gap-1">
          <button type="button" aria-label="5 minutes less" disabled={valid && minutes <= 1} onClick={() => step(-5)} className={round}>
            <Icon name="minusSign" size={18} color="currentColor" />
          </button>
          <div className="min-w-0 flex-1">
            <label className="relative block rounded-xl border border-brand-navy/70 bg-white">
              <span aria-hidden className="absolute -top-2 left-3 bg-white px-1 text-[11px] type-meta leading-4 text-text-secondary">
                Minutes
              </span>
              <input
                inputMode="numeric"
                aria-label="Duration in minutes"
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                aria-invalid={!valid}
                className="w-full min-w-0 bg-transparent py-2 text-center text-[32px] type-numeral leading-9 tabular-nums text-brand-navy outline-none"
              />
            </label>
            <p className="mt-0.5 text-xs type-meta text-text-secondary">minutes</p>
          </div>
          <button type="button" aria-label="5 minutes more" disabled={valid && minutes >= MAX_MINUTES} onClick={() => step(5)} className={round}>
            <Icon name="plusSign" size={18} color="currentColor" />
          </button>
        </div>
        <p aria-live="polite" className={cn("mt-1.5 text-[13px] type-meta", valid ? "text-text-secondary" : "text-error-ink")}>
          {valid ? `≈ ${fmt(kcal)} kcal estimated` : `Enter whole minutes from 1 to ${MAX_MINUTES}.`}
        </p>
      </section>
      <div className="-mt-1.5 grid w-full grid-cols-4 gap-2" role="group" aria-label="Common durations">
        {QUICK_MINUTES.map((m) => (
          <button
            key={m}
            type="button"
            aria-pressed={valid && minutes === m}
            onClick={() => setDuration(String(m))}
            className={cn("tap-44 relative min-h-10 whitespace-nowrap rounded-full border text-xs tabular-nums", choiceTone(valid && minutes === m))}
          >
            {m} min
          </button>
        ))}
      </div>
      <section aria-label="Activity details">
        <button
          type="button"
          aria-expanded={details}
          onClick={() => setDetails((v) => !v)}
          className="flex min-h-14 w-full items-center gap-2 rounded-xl text-left text-brand-navy focus-visible:outline-2 focus-visible:outline-focus"
        >
          <span className="min-w-0 flex-1">
            <span className="block text-sm type-section-title">Activity details</span>
            <span className="block text-xs type-meta text-text-secondary">
              {hard} · {kind}
            </span>
          </span>
          <Icon name="chevronDown" size={18} className={cn("motion-safe:transition-transform", details && "rotate-180")} />
        </button>
        {details && (
          <div className="flex flex-col gap-3 pb-3">
            <DialRuler
              value={valid ? minutes : PRESETS[0].minutes}
              min={1}
              max={MAX_MINUTES}
              step={1}
              pxPerStep={9}
              majorEvery={10}
              label="Minutes. Drag, or use the arrow keys."
              valueText={valid ? `${minutes} minutes` : "Choose a duration"}
              onChange={(v) => setDuration(String(v))}
            />
            <Segmented
              label="How hard"
              value={hard}
              options={Object.keys(INTENSITY) as (keyof typeof INTENSITY)[]}
              onChange={setHard}
            />
            <div role="radiogroup" aria-label="Type" className="flex flex-wrap gap-2">
              {KINDS.map((k) => (
                <button
                  key={k}
                  type="button"
                  role="radio"
                  aria-checked={kind === k}
                  onClick={() => setKind(k)}
                  className={cn("tap-44 relative h-9 rounded-full border px-3.5 text-[13px]", choiceTone(kind === k))}
                >
                  {k}
                </button>
              ))}
            </div>
          </div>
        )}
      </section>
      <Footer
        note={
          typed
            ? "Confirm your activity before logging."
            : !valid
              ? "Enter a valid duration."
              : `≈ ${fmt(kcal)} kcal · ${after >= goal ? `past today’s ${goal} min goal` : `${after} of ${goal} active min today`}`
        }
      >
        <PrimaryButton
          label={valid ? `Log ${minutes} min` : "Enter duration"}
          disabled={!title.trim() || !valid || !!typed}
          onPress={submit}
        />
      </Footer>
    </div>
  );
}

/* ----------------------------------------------------------------- weight */

const MIN_LB = 50;
const MAX_LB = 700;
const dayLabel = (iso: string) =>
  new Date(iso.length === 10 ? `${iso}T12:00:00` : iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });

export function WeightPanel({ report }: { report: (r: Result) => void }) {
  const weight = useWeight();
  const start = weight.todayReading?.pounds ?? weight.previous?.pounds ?? 0;
  // Until something is typed, the field follows the last reading (which may still be loading).
  const [typed, setTyped] = useState<string | null>(null);
  const entry = typed ?? (start > 0 ? start.toFixed(1) : "");
  const value = Number(entry);
  const valid = entry.trim() !== "" && Number.isFinite(value) && value >= MIN_LB && value <= MAX_LB;
  const previous = weight.previous;
  const since = previous ? (previous.date ? dayLabel(previous.date) : "last time") : "";
  const change = valid && previous ? value - previous.pounds : null;
  const dial = valid ? value : start > 0 ? start : 150;

  const submit = () => {
    if (!valid) return;
    const before = weight.todayReading?.pounds ?? null;
    const pounds = Math.round(value * 10) / 10;
    const delta = previous ? pounds - previous.pounds : null;
    weight.setToday(pounds);
    report({
      title: "Weigh-in saved",
      hero: { value: pounds.toFixed(1), unit: "lb" },
      chips: [
        delta === null
          ? "Your first weigh-in"
          : Math.abs(delta) < 0.05
            ? `Same as ${since}`
            : `${delta > 0 ? "+" : "−"}${Math.abs(delta).toFixed(1)} lb since ${since}`,
      ],
      milestone: before === null ? "First log of the day" : undefined,
      undo: () => weight.setToday(before),
    });
  };

  return (
    <div className="flex flex-col items-center gap-5 pt-2">
      <div className="text-center">
        <p className="text-[18px] type-section-title text-brand-navy">Enter your weight</p>
        <p className="mt-1 text-[12px] type-meta text-text-secondary">Type the number, or use the ruler to adjust.</p>
      </div>
      <label className="flex items-baseline gap-2">
        <span className="sr-only">Weight in lb</span>
        <input
          inputMode="decimal"
          value={entry}
          onChange={(e) => setTyped(e.target.value.replace(",", "."))}
          placeholder="0.0"
          aria-invalid={entry.trim() !== "" && !valid}
          className="w-48 bg-transparent text-center text-[72px] leading-none type-numeral tabular-nums tracking-[-3px] text-brand-navy outline-none"
        />
        <span className="text-[18px] type-meta text-text-secondary">lb</span>
      </label>
      <p className="text-xs text-text-secondary">
        {entry.trim() !== "" && !valid
          ? `Enter a weight from ${MIN_LB} to ${MAX_LB} lb.`
          : previous
            ? `Last recorded: ${previous.pounds.toFixed(1)} lb · ${since}`
            : "Weight in lb"}
      </p>
      <p aria-live="polite" className="rounded-full bg-navy-soft px-3.5 py-1.5 text-[13px] type-button text-brand-navy">
        {change === null
          ? previous
            ? "Set a weight to compare"
            : "Your first reading is your starting point"
          : Math.abs(change) < 0.05
            ? `Same as ${since}`
            : `${change > 0 ? "Up" : "Down"} ${Math.abs(change).toFixed(1)} lb since ${since}`}
      </p>
      <div className="w-full">
        <DialRuler
          value={dial}
          min={MIN_LB}
          max={MAX_LB}
          step={0.1}
          pxPerStep={9}
          majorEvery={10}
          label="Weight in lb. Drag, or use the arrow keys."
          valueText={`${dial.toFixed(1)} lb`}
          onChange={(v) => setTyped(v.toFixed(1))}
        />
      </div>
      <p className="-mt-3 text-center text-[12px] type-meta text-text-secondary">
        Weighing at the same time of day gives the clearest trend.
      </p>
      <div className="w-full">
        <Footer>
          <PrimaryButton label="Save weight" disabled={!valid} onPress={submit} />
        </Footer>
      </div>
    </div>
  );
}
