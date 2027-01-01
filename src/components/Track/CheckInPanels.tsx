"use client";

/** Steps, sleep, mood & energy and body fat (forkthis-web `CheckInTab` and `BodyMeasurements`). */

import { useId, useState, type ReactNode } from "react";
import { Icon, type IconName } from "@/components/Icon";
import { PrimaryButton } from "@/components/Button";
import { cn } from "@/lib/utils";
import { useBodyLog } from "./bodyLog";
import { Footer, type Result } from "./LogPanels";

type Report = (r: Result) => void;

const STEPS_GOAL = 8000;
const STEP_BOOSTS = [1000, 2500, 5000];
const MOOD_WORDS = ["Rough", "Low", "Okay", "Good", "Great"];
const ENERGY_WORDS = ["Drained", "Low", "Okay", "Good", "Great"];
const MOOD_ICONS: IconName[] = ["faceSad", "faceSad", "faceNeutral", "faceSmile", "faceGrinning"];
const ENERGY_ICONS: IconName[] = ["moon", "leaf", "bolt", "bolt", "sparkles"];
const fmt = (n: number) => Math.round(n).toLocaleString("en-US");
const hoursLabel = (h: number) => (h === Math.round(h) ? String(h) : h.toFixed(1));
const clock = (t: string) => {
  if (!t) return "—";
  const [h, m] = t.split(":").map(Number);
  return `${h % 12 === 0 ? 12 : h % 12}:${String(m).padStart(2, "0")} ${h >= 12 ? "PM" : "AM"}`;
};
/** Hours from bed to wake, over midnight when needed; 0 if either is unset or they're equal. */
const hoursBetween = (bed: string, wake: string) => {
  if (!bed || !wake) return 0;
  const min = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
  return ((min(wake) - min(bed) + 1440) % 1440) / 60;
};

function NumberCard({
  label,
  icon,
  unit,
  value,
  onChange,
  inputMode,
  hint,
  error,
}: {
  label: string;
  icon: IconName;
  unit: string;
  value: string;
  onChange: (v: string) => void;
  inputMode: "numeric" | "decimal";
  hint: string;
  error?: string;
}) {
  const id = useId();
  return (
    <section className="rounded-2xl border border-border-divider bg-white p-3.5 md:p-4">
      <label htmlFor={id} className="flex min-w-0 items-center gap-2.5 text-sm type-item-title text-brand-navy">
        <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-xl bg-navy-soft text-primary">
          <Icon name={icon} size={22} color="currentColor" />
        </span>
        {label}
      </label>
      <div className={cn("mt-3 flex min-h-[76px] items-center gap-2 rounded-2xl border bg-white px-3", error ? "border-error-ink" : "border-border-default")}>
        <input
          id={id}
          inputMode={inputMode}
          autoComplete="off"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="0"
          aria-invalid={!!error}
          aria-describedby={`${id}-hint`}
          className="w-full min-w-0 bg-transparent py-2 text-[2.4rem] leading-none type-numeral tabular-nums tracking-[-1.2px] text-brand-navy placeholder:text-text-neutral-400 focus:outline-none"
        />
        <span aria-hidden className="shrink-0 rounded-lg bg-navy-soft px-3 py-2 text-sm type-item-title text-primary">
          {unit}
        </span>
      </div>
      <p id={`${id}-hint`} className={cn("mt-2 text-xs type-meta leading-relaxed", error ? "text-accent-ink" : "text-text-secondary")}>
        {error ?? hint}
      </p>
    </section>
  );
}

const Intro = ({ children }: { children: ReactNode }) => (
  <p className="text-sm type-meta text-text-secondary">{children}</p>
);

export function StepsPanel({ report }: { report: Report }) {
  const log = useBodyLog();
  const [steps, setSteps] = useState(log.today.steps != null ? String(log.today.steps) : "");
  const trimmed = steps.trim();
  const typed = /^\d+$/.test(trimmed) ? Number(trimmed) : null;
  const valid = typed !== null && typed <= 1_000_000;

  return (
    <div className="flex flex-col gap-3">
      <Intro>Enter your total steps for today, or add to the number you’ve entered.</Intro>
      <NumberCard
        label="Steps today"
        icon="runningShoes"
        unit="steps"
        inputMode="numeric"
        value={steps}
        onChange={setSteps}
        hint="Enter the total from your watch, phone or pedometer."
        error={trimmed && !valid ? "Enter a whole number from 0 to 1,000,000." : undefined}
      />
      <div aria-live="polite" className="flex items-center justify-between gap-3 rounded-xl bg-navy-soft px-3.5 py-3">
        <span className="flex min-w-0 items-center gap-2 text-sm type-item-title text-brand-navy">
          <Icon name="target" size={20} color="currentColor" />
          Today’s goal
        </span>
        <span className="shrink-0 text-right text-sm tabular-nums type-item-title text-brand-navy">
          {valid ? `${fmt(typed)} / ` : ""}
          {fmt(STEPS_GOAL)} steps
        </span>
      </div>
      <fieldset className="min-w-0">
        <legend className="mb-2 text-sm type-item-title text-brand-navy">Quick add</legend>
        <div role="group" aria-label="Add steps" className="grid grid-cols-3 gap-2">
          {STEP_BOOSTS.map((boost) => (
            <button
              key={boost}
              type="button"
              aria-label={`Add ${fmt(boost)} steps`}
              disabled={(!!trimmed && !valid) || (typed ?? 0) + boost > 1_000_000}
              onClick={() => setSteps(String((typed ?? 0) + boost))}
              className="flex min-h-12 items-center justify-center rounded-xl border border-border-default bg-white px-2 text-sm type-item-title tabular-nums text-brand-navy hover:bg-navy-soft focus-visible:outline-2 focus-visible:outline-focus disabled:opacity-45"
            >
              +{fmt(boost)}
            </button>
          ))}
        </div>
      </fieldset>
      <Footer>
        <PrimaryButton
          label="Save steps"
          disabled={!valid}
          onPress={() => {
            if (!valid) return;
            const prev = log.today.steps ?? null;
            log.set({ steps: typed });
            report({
              title: "Steps saved",
              hero: { value: fmt(typed), unit: "steps" },
              progress: { value: typed, goal: STEPS_GOAL, label: `of ${fmt(STEPS_GOAL)} steps` },
              undo: () => log.set({ steps: prev }),
            });
          }}
        />
      </Footer>
    </div>
  );
}

function TimeField({ label, icon, value, onChange }: { label: string; icon: IconName; value: string; onChange: (v: string) => void }) {
  return (
    <label className="relative block min-w-0 rounded-2xl border border-border-default bg-white p-3.5 focus-within:outline-2 focus-within:outline-focus">
      <span aria-hidden className="flex items-center gap-2 text-xs type-item-title text-brand-navy">
        <Icon name={icon} size={17} color="currentColor" />
        {label}
      </span>
      <span aria-hidden className="mt-3 flex min-h-7 items-center justify-between gap-1.5">
        <span className={cn("min-w-0 type-item-title tabular-nums", value ? "text-[1.25rem] text-brand-navy" : "text-sm text-text-secondary")}>
          {value ? clock(value) : "Set time"}
        </span>
        <Icon name="arrowDownSmall" size={16} color="var(--color-text-secondary)" />
      </span>
      <input
        type="time"
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onClick={(e) => {
          try {
            e.currentTarget.showPicker();
          } catch {
            /* The field can still be typed into. */
          }
        }}
        className="absolute inset-0 size-full cursor-pointer opacity-0"
      />
    </label>
  );
}

export function SleepPanel({ report }: { report: Report }) {
  const log = useBodyLog();
  const [bed, setBed] = useState(log.today.bedtime ?? "");
  const [wake, setWake] = useState(log.today.wakeTime ?? "");
  const logged = log.today.sleepHours ?? 0;
  const minutes = logged ? Math.round(logged * 60) : null;
  const [mode, setMode] = useState<"times" | "duration">(minutes && !bed && !wake ? "duration" : "times");
  const [hour, setHour] = useState(minutes !== null ? String(Math.floor(minutes / 60)) : "");
  const [minute, setMinute] = useState(minutes !== null ? String(minutes % 60) : "");
  const durationValid =
    (hour.trim() !== "" || minute.trim() !== "") &&
    /^\d*$/.test(hour) &&
    /^\d*$/.test(minute) &&
    Number(hour) <= 23 &&
    Number(minute) <= 59 &&
    Number(hour) * 60 + Number(minute) > 0;
  const duration = durationValid ? Number(hour) + Number(minute) / 60 : null;
  const hours = mode === "times" ? hoursBetween(bed, wake) || null : duration;

  const save = () => {
    if (hours === null) return;
    const prev = {
      sleepHours: log.today.sleepHours ?? null,
      bedtime: log.today.bedtime ?? null,
      wakeTime: log.today.wakeTime ?? null,
    };
    log.set({
      sleepHours: Math.round(hours * 100) / 100,
      bedtime: mode === "times" ? bed : null,
      wakeTime: mode === "times" ? wake : null,
    });
    report({
      title: "Sleep saved",
      hero:
        mode === "times"
          ? { value: hoursLabel(hours), unit: "hours" }
          : { value: `${Number(hour)} h ${Number(minute)}`, unit: "min" },
      chips: mode === "times" ? [`${clock(bed)} to ${clock(wake)}`] : undefined,
      undo: () => log.set(prev),
    });
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-3 rounded-xl bg-navy-soft px-3.5 py-3">
        <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-xl bg-white text-primary">
          <Icon name="moon" size={22} color="currentColor" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm type-item-title text-brand-navy">
            {logged ? `${hoursLabel(logged)} h recorded` : "No sleep logged yet"}
          </p>
          <p className="mt-0.5 text-xs type-meta text-text-secondary">
            {logged && log.today.bedtime && log.today.wakeTime
              ? `${clock(log.today.bedtime)} – ${clock(log.today.wakeTime)}`
              : "Log last night’s sleep."}
          </p>
        </div>
      </div>
      <div role="group" aria-label="Sleep entry method" className="grid grid-cols-2 gap-1 rounded-xl bg-navy-soft p-1">
        {(["times", "duration"] as const).map((m) => (
          <button
            key={m}
            type="button"
            aria-pressed={mode === m}
            onClick={() => setMode(m)}
            className={cn(
              "min-h-11 rounded-lg border px-2 text-sm type-item-title focus-visible:outline-2 focus-visible:outline-focus",
              mode === m ? "border-border-divider bg-white text-primary shadow-sm" : "border-transparent text-text-secondary hover:bg-white/50",
            )}
          >
            {m === "times" ? "Bed & wake" : "Duration"}
          </button>
        ))}
      </div>
      {mode === "times" ? (
        <div role="group" aria-label="Bed and wake time" className="grid grid-cols-2 gap-2.5">
          <TimeField label="Went to bed" icon="moon" value={bed} onChange={setBed} />
          <TimeField label="Woke up" icon="history" value={wake} onChange={setWake} />
        </div>
      ) : (
        <fieldset className="min-w-0 rounded-2xl border border-border-divider bg-white p-3.5">
          <legend className="sr-only">Sleep duration</legend>
          <div className="grid grid-cols-2 gap-3">
            {(
              [
                ["Hours", hour, setHour, "0"],
                ["Minutes", minute, setMinute, "00"],
              ] as const
            ).map(([label, value, set, placeholder]) => (
              <label key={label} className="min-w-0 text-sm type-item-title text-brand-navy">
                <span>{label}</span>
                <input
                  inputMode="numeric"
                  value={value}
                  aria-label={`Sleep ${label.toLowerCase()}`}
                  onChange={(e) => set(e.target.value)}
                  placeholder={placeholder}
                  className="mt-2 h-16 w-full min-w-0 rounded-xl border border-border-default bg-white px-3 text-center text-2xl type-numeral tabular-nums text-brand-navy"
                />
              </label>
            ))}
          </div>
          <p className="mt-2 text-xs type-meta text-text-secondary">
            {log.today.bedtime && log.today.wakeTime
              ? "Saving a duration replaces the recorded bed and wake times."
              : "Enter hours and minutes (up to 23 h 59 min)."}
          </p>
        </fieldset>
      )}
      <div aria-live="polite" className="flex items-baseline justify-between gap-2 rounded-xl border border-border-divider px-3.5 py-3">
        <span className="text-sm type-item-title text-brand-navy">Sleep duration</span>
        <span className="text-sm type-item-title tabular-nums text-brand-navy">
          {hours === null
            ? mode === "times"
              ? "Set both times"
              : "Enter duration"
            : mode === "times"
              ? `${hoursLabel(hours)} hours of sleep`
              : `${Number(hour)} h ${Number(minute)} min`}
        </span>
      </div>
      {mode === "times" && bed && wake && hours === null && (
        <p className="text-xs text-accent-ink">Bed and wake time must be different.</p>
      )}
      <Footer>
        <PrimaryButton label="Log my sleep" disabled={hours === null} onPress={save} />
      </Footer>
    </div>
  );
}

function Ratings({
  label,
  words,
  icons,
  value,
  onChange,
}: {
  label: string;
  words: string[];
  icons: IconName[];
  value: number | null;
  onChange: (v: number) => void;
}) {
  return (
    <fieldset className="min-w-0 rounded-2xl border border-border-divider bg-white p-3.5 md:p-4">
      <legend className="sr-only">{label}</legend>
      <div aria-hidden className="mb-3 flex items-baseline justify-between gap-2">
        <h3 className="text-base type-section-title text-brand-navy">{label}</h3>
        <span className="text-xs type-meta text-text-secondary">{value ? words[value - 1] : "Optional"}</span>
      </div>
      <div className="grid grid-cols-3 gap-2 min-[390px]:grid-cols-5">
        {words.map((word, i) => {
          const on = value === i + 1;
          return (
            <button
              key={word}
              type="button"
              aria-pressed={on}
              aria-label={`${label}: ${word}`}
              onClick={() => onChange(i + 1)}
              className={cn(
                "flex min-h-[74px] min-w-0 flex-col items-center justify-center gap-1.5 rounded-xl border px-1 py-2 text-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus",
                on
                  ? "border-selected bg-accent-soft text-brand-navy"
                  : "border-border-default bg-white text-text-primary hover:bg-navy-soft",
              )}
            >
              <Icon name={icons[i]} size={24} color="currentColor" />
              <span className="break-words text-[0.75rem] type-item-title leading-4">{word}</span>
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

export function FeelingsPanel({ report }: { report: Report }) {
  const log = useBodyLog();
  const savedMood = MOOD_WORDS.findIndex((w) => w.toLowerCase() === log.today.feeling);
  const [mood, setMood] = useState<number | null>(savedMood < 0 ? null : savedMood + 1);
  const [energy, setEnergy] = useState<number | null>(log.today.energy ?? null);

  return (
    <div className="flex flex-col gap-3">
      <Intro>Choose how you’re feeling today. You can log mood, energy, or both.</Intro>
      <Ratings label="Mood" words={MOOD_WORDS} icons={MOOD_ICONS} value={mood} onChange={setMood} />
      <Ratings label="Energy" words={ENERGY_WORDS} icons={ENERGY_ICONS} value={energy} onChange={setEnergy} />
      <Footer>
        <PrimaryButton
          label="Save check-in"
          disabled={!mood && !energy}
          onPress={() => {
            const prev = { feeling: log.today.feeling ?? null, energy: log.today.energy ?? null };
            log.set({
              ...(mood && { feeling: MOOD_WORDS[mood - 1].toLowerCase() }),
              ...(energy && { energy }),
            });
            report({
              title: "Check-in saved",
              chips: [
                ...(mood ? [`Mood · ${MOOD_WORDS[mood - 1]}`] : []),
                ...(energy ? [`Energy · ${ENERGY_WORDS[energy - 1]}`] : []),
              ],
              undo: () => log.set(prev),
            });
          }}
        />
      </Footer>
    </div>
  );
}

export function BodyFatPanel({ report }: { report: Report }) {
  const log = useBodyLog();
  const [value, setValue] = useState(log.today.bodyFat != null ? String(log.today.bodyFat) : "");
  const n = Number(value);
  const valid = value.trim() !== "" && Number.isFinite(n) && n > 0 && n < 100;

  return (
    <div className="flex flex-col gap-3">
      <Intro>Enter the body fat percentage measured by your scale or caliper.</Intro>
      <NumberCard
        label="Body fat"
        icon="ruler"
        unit="%"
        inputMode="decimal"
        value={value}
        onChange={setValue}
        hint="Enter a measured percentage, not an estimate."
        error={value.trim() && !valid ? "Enter a percentage between 0 and 100." : undefined}
      />
      <Footer>
        <PrimaryButton
          label="Save measurements"
          disabled={!valid}
          onPress={() => {
            const prev = log.today.bodyFat ?? null;
            log.set({ bodyFat: n });
            report({ title: "Measurements saved", hero: { value: String(n), unit: "% body fat" }, undo: () => log.set({ bodyFat: prev }) });
          }}
        />
      </Footer>
    </div>
  );
}
