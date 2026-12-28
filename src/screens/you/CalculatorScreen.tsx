"use client";

import { useEffect, useId, useRef, useState, type ReactNode, type RefObject } from "react";
import { PageContainer, PrimaryButton, RadialGauge } from "@/components";
import { Icon, type IconName } from "@/components/Icon";
import { CONTROL_ON, SELECTED_CHIP } from "@/components/styles";
import { getErrorMessage } from "@/lib/api";
import { Link, useNavigate } from "@/lib/nav";
import {
  ACTIVITY_HINT,
  ACTIVITY_LABEL,
  ACTIVITY_MULTIPLIER,
  BMI_BANDS,
  GOAL_CALORIE_DELTA,
  GOAL_KEYS,
  GOAL_LABEL,
  MACRO_SPLIT,
  bmr as basalRate,
  calorieTarget,
  cmToInches,
  inchesToCm,
  kgToLb,
  lbToKg,
  macroGrams,
  type ActivityKey,
  type GoalKey,
  type Sex,
} from "@/lib/nutrition";
import { toast, useAppSession, useProfile, useRequireAccount, useWeight } from "@/lib/store";
import type { UserProfile } from "@/lib/store/profile";
import { cn } from "@/lib/utils";

export type CalculatorKind = "bmi" | "tdee" | "calories";

/** Starting values shown when there is nothing on file yet. */
const EXAMPLE = { heightInches: 67, weightPounds: 165, age: 33 };

const BAND_COLORS = [
  "var(--color-status-ok)",
  "var(--color-status-good)",
  "var(--color-badge-gold)",
  "var(--color-status-low)",
];

const MACRO_COLOR = {
  protein: "var(--color-brand-navy)",
  carbs: "var(--color-accent)",
  fat: "var(--color-metric-teal)",
} as const;

const OFFERED_ACTIVITY: ActivityKey[] = [
  "mostlyInactive",
  "lightlyActive",
  "moderatelyActive",
  "veryActive",
];

const TOOLS: { id: CalculatorKind; title: string; blurb: string; icon: IconName }[] = [
  { id: "bmi", title: "BMI", blurb: "Body mass", icon: "calculator" },
  { id: "tdee", title: "TDEE", blurb: "Daily burn", icon: "activity" },
  { id: "calories", title: "Calories", blurb: "Daily target", icon: "fire" },
];

const fmt = (n: number) => Math.round(n).toLocaleString("en-US");
/** A real minus sign, so "−500" doesn't read as a range. */
const signed = (n: number) => (n > 0 ? `+${fmt(n)}` : n < 0 ? `−${fmt(Math.abs(n))}` : "±0");

export function CalculatorScreen({ kind }: { kind: CalculatorKind }) {
  if (kind === "bmi") return <Bmi />;
  return kind === "tdee" ? <Tdee /> : <Calories />;
}

/* ------------------------------------------------------------------ frame */

/** True once `ref` has scrolled off the top: the phone then shows a one-line result. */
function useScrolledAway(ref: RefObject<HTMLElement | null>) {
  const [away, setAway] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([entry]) =>
      setAway(!entry.isIntersecting && entry.boundingClientRect.top < 0),
    );
    io.observe(el);
    return () => io.disconnect();
  }, [ref]);
  return away;
}

/** Result first on a phone, a sticky right column on a wide screen. */
function Frame({
  current,
  title,
  subtitle,
  result,
  strip,
  children,
}: {
  current: CalculatorKind;
  title: string;
  subtitle: string;
  result: ReactNode;
  strip: string | null;
  children: ReactNode;
}) {
  const navigate = useNavigate();
  const resultRef = useRef<HTMLDivElement>(null);
  const away = useScrolledAway(resultRef);
  return (
    <PageContainer className="max-w-5xl">
      <header className="flex items-center gap-3">
        <button
          type="button"
          aria-label="Go back"
          onClick={() => navigate(-1)}
          className="flex size-12 shrink-0 items-center justify-center rounded-full border border-border-default bg-white transition-colors hover:border-text-neutral-400"
        >
          <Icon name="arrowBack" size={20} color="var(--color-text-primary)" />
        </button>
        <div className="min-w-0">
          <h1 className="truncate text-[1.375rem] type-display leading-7 tracking-[-1px] text-brand-navy md:text-2xl">
            {title}
          </h1>
          <p className="type-meta text-[0.8125rem] leading-[17px] text-text-secondary">{subtitle}</p>
        </div>
      </header>

      <div className="sticky top-0 z-20 h-0 lg:hidden" aria-hidden>
        {strip && away && (
          <div className="absolute inset-x-0 top-2 flex h-11 items-center justify-between gap-3 rounded-xl bg-brand-navy px-4 text-sm type-row-figure text-white">
            <span className="min-w-0 break-words">{strip}</span>
            <Icon name="arrowUpSmall" size={16} color="var(--color-text-on-dark)" />
          </div>
        )}
      </div>

      <div className="mt-5 grid gap-6 md:mt-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start lg:gap-8 xl:grid-cols-[minmax(0,1fr)_22rem] xl:gap-10">
        <div ref={resultRef} className="lg:sticky lg:top-24 lg:order-last">
          {result}
        </div>
        <div className="min-w-0">
          {children}
          <footer className="mt-10">
            <SectionTitle>Other Health Tools</SectionTitle>
            <ul className="mt-2.5 grid grid-cols-2 gap-2">
              {TOOLS.filter((t) => t.id !== current).map((t) => (
                <li key={t.id}>
                  <Link
                    to={`/you/${t.id}`}
                    replace
                    className="flex min-h-14 items-center gap-3 rounded-xl bg-brand-warm-gray px-3.5 py-2.5 hover:bg-navy-soft"
                  >
                    <Icon name={t.icon} size={18} color="var(--color-brand-navy)" />
                    <span className="min-w-0 flex-1">
                      <span className="block text-[0.8125rem] type-item-title text-text-primary">
                        {t.title}
                      </span>
                      <span className="block break-words type-meta text-xs text-text-secondary">
                        {t.blurb}
                      </span>
                    </span>
                    <Icon name="chevronRight" size={16} color="var(--color-text-secondary)" />
                  </Link>
                </li>
              ))}
            </ul>
            <p className="mt-6 flex items-start gap-2 type-meta text-xs leading-4 text-text-secondary">
              <Icon name="info" size={14} color="var(--color-text-secondary)" />
              <span>
                An estimate from a standard formula, not a diagnosis or medical advice. Talk to a
                clinician before making changes, especially around surgery or a medical condition.
              </span>
            </p>
          </footer>
        </div>
      </div>
    </PageContainer>
  );
}

/* --------------------------------------------------------------- controls */

const SectionTitle = ({ children }: { children: ReactNode }) => (
  <h2 className="text-[0.6875rem] type-button leading-4 text-text-secondary">{children}</h2>
);

/** A small closed choice on native radios, so arrow keys and naming come from the platform. */
function Choice<T extends string>({
  legend,
  value,
  options,
  onChange,
  columns = 3,
  hideLegend = false,
}: {
  legend: string;
  value: T;
  options: { value: T; label: string; detail?: string }[];
  onChange: (v: T) => void;
  columns?: 2 | 3;
  hideLegend?: boolean;
}) {
  const name = useId();
  return (
    <fieldset>
      <legend className={cn("text-sm type-item-title text-text-primary", hideLegend && "sr-only")}>
        {legend}
      </legend>
      <div
        className={cn(
          "grid gap-1 rounded-2xl bg-brand-warm-gray p-1",
          !hideLegend && "mt-2",
          columns === 3 ? "grid-cols-3" : "grid-cols-2",
        )}
      >
        {options.map((o) => {
          const on = o.value === value;
          return (
            <label
              key={o.value}
              className={cn(
                "flex min-h-11 cursor-pointer flex-col items-center justify-center rounded-xl border px-2 py-1.5 text-center",
                "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-1 has-[:focus-visible]:outline-primary",
                on ? SELECTED_CHIP : "border-transparent text-text-primary hover:bg-white",
              )}
            >
              <input
                type="radio"
                name={name}
                value={o.value}
                checked={on}
                onChange={() => onChange(o.value)}
                className="sr-only"
              />
              <span className="flex items-center gap-1 text-[0.8125rem] type-button leading-4">
                {on && (
                  <span aria-hidden className="inline-flex">
                    <Icon name="tick" size={12} color="var(--color-on-selected)" />
                  </span>
                )}
                {o.label}
              </span>
              {o.detail && (
                <span
                  className={cn(
                    "mt-0.5 type-meta text-[0.75rem] leading-4",
                    on ? "text-on-selected/90" : "text-text-secondary",
                  )}
                >
                  {o.detail}
                </span>
              )}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

function NumberField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="block min-w-0 text-sm type-item-title leading-5 text-text-primary">
      {label}
      <input
        type="number"
        inputMode="decimal"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="mt-1 block h-[52px] w-full rounded-xl border border-border-default bg-white px-5 text-[0.9375rem] type-body text-text-primary focus:border-primary focus:outline-1 focus:outline-primary"
      />
    </label>
  );
}

/** Where the prefilled numbers came from, and the way back to them. */
function SourceNote({
  source,
  edited,
  onReset,
}: {
  source: "profile" | "example" | { weighIn: string };
  edited: boolean;
  onReset: () => void;
}) {
  const note = "inline-flex min-w-0 items-center gap-1.5 type-meta text-xs text-text-secondary";
  if (edited)
    return (
      <button
        type="button"
        onClick={onReset}
        className="-my-3 inline-flex min-h-11 items-center gap-1.5 text-xs type-button text-brand-navy underline underline-offset-2"
      >
        <Icon name="refresh" size={13} color="var(--color-brand-navy)" />
        {source === "profile"
          ? "Reset to profile"
          : source === "example"
            ? "Reset to example"
            : "Reset to latest weigh-in"}
      </button>
    );
  if (source === "example")
    return (
      <Link
        to="/you/personal-details"
        className="-my-3 inline-flex min-h-11 items-center type-meta text-xs text-text-secondary underline underline-offset-2"
      >
        Example values · add yours
      </Link>
    );
  return source === "profile" ? (
    <span className={note}>
      <Icon name="userCircle" size={13} color="var(--color-text-secondary)" />
      From your profile
    </span>
  ) : (
    <span className={note}>
      <Icon name="weightScale" size={13} color="var(--color-text-secondary)" />
      From your latest weigh-in, {source.weighIn}
    </span>
  );
}

function HowCalculated({ children }: { children: ReactNode }) {
  return (
    <details className="group border-t border-border-divider">
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-2 px-5 text-[0.8125rem] type-section-title text-text-primary [&::-webkit-details-marker]:hidden">
        How This Is Calculated
        <span className="inline-flex transition-transform group-open:rotate-180 motion-reduce:transition-none">
          <Icon name="arrowDownSmall" size={16} color="var(--color-text-secondary)" />
        </span>
      </summary>
      <div className="space-y-2 px-5 pb-5 type-meta text-[0.8125rem] leading-5 text-text-secondary">
        {children}
      </div>
    </details>
  );
}

/** Shown in place of the result card: the one thing to fix. */
function ResultMessage({ children }: { children: ReactNode }) {
  return (
    <div className="panel p-5">
      <p
        role="alert"
        className="flex items-start gap-2.5 type-meta text-[0.8125rem] leading-5 text-text-primary"
      >
        <Icon name="alert" size={16} color="var(--color-text-secondary)" />
        <span>{children}</span>
      </p>
    </div>
  );
}

/* -------------------------------------------------------------------- BMI */

const GAUGE_MIN = 15;
const GAUGE_MAX = 40;
const gaugePct = (v: number) =>
  Math.min(100, Math.max(0, ((v - GAUGE_MIN) / (GAUGE_MAX - GAUGE_MIN)) * 100));

const round1 = (n: number) => Math.round(n * 10) / 10;

function Bmi() {
  const session = useAppSession();
  const { profile } = useProfile();
  const { readings } = useWeight();
  const [units, setUnits] = useState<"imperial" | "metric" | null>(null);
  const imperial = (units ?? (profile?.isImperial === false ? "metric" : "imperial")) === "imperial";
  // null = untouched: follow the latest weigh-in, then the profile.
  const [typedHeight, setHeight] = useState<string | null>(null);
  const [typedWeight, setWeight] = useState<string | null>(null);

  // A guest's device may hold someone else's weigh-ins, and they only count beside a real height.
  const weighIn = session.isSignedIn && profile?.heightCm ? (readings[0] ?? null) : null;
  const heightCm = profile?.heightCm ?? inchesToCm(EXAMPLE.heightInches);
  const weightKg = weighIn
    ? lbToKg(weighIn.pounds)
    : (profile?.weightKg ?? lbToKg(EXAMPLE.weightPounds));
  const baseHeight = String(Math.round(imperial ? cmToInches(heightCm) : heightCm));
  const inUnits = imperial ? kgToLb(weightKg) : weightKg;
  const baseWeight = String(weighIn ? round1(inUnits) : Math.round(inUnits));
  const height = typedHeight ?? baseHeight;
  const weight = typedWeight ?? baseWeight;
  const source = weighIn
    ? {
        weighIn: new Date(`${weighIn.date}T12:00:00`).toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
        }),
      }
    : profile?.heightCm && profile.weightKg
      ? "profile"
      : "example";

  // Switching units converts what was typed, so it stays the same body.
  const switchUnits = (next: "imperial" | "metric") => {
    if (next === (imperial ? "imperial" : "metric")) return;
    const toImperial = next === "imperial";
    if (typedHeight !== null && Number(typedHeight) > 0)
      setHeight(
        String(
          Math.round(
            toImperial ? cmToInches(Number(typedHeight)) : inchesToCm(Number(typedHeight)),
          ),
        ),
      );
    if (typedWeight !== null && Number(typedWeight) > 0)
      setWeight(
        String(Math.round(toImperial ? kgToLb(Number(typedWeight)) : lbToKg(Number(typedWeight)))),
      );
    setUnits(next);
  };

  const cm = imperial ? inchesToCm(Number(height)) : Number(height);
  const kg = imperial ? lbToKg(Number(weight)) : Number(weight);
  const error =
    !(cm > 0) || !(kg > 0)
      ? "Enter a height and weight greater than zero."
      : cm < 90 || cm > 250
        ? imperial
          ? "Height should be in inches, between about 36 and 98."
          : "Height should be in centimetres, between about 90 and 250."
        : kg < 25 || kg > 320
          ? imperial
            ? "Weight should be in pounds, between about 55 and 700."
            : "Weight should be in kilograms, between about 25 and 320."
          : null;
  const metres = cm / 100;
  const bmi = error ? null : kg / (metres * metres);
  const band = bmi === null ? -1 : BMI_BANDS.findIndex((b) => bmi < b.end);
  const unit = imperial ? "lb" : "kg";
  const toUnit = (n: number) => (imperial ? kgToLb(n) : n);
  const low = toUnit(18.5 * metres * metres);
  const high = toUnit(24.9 * metres * metres);
  const current = Number(weight);

  const result =
    bmi === null ? (
      <ResultMessage>{error}</ResultMessage>
    ) : (
      <section aria-label="BMI result" className="panel overflow-hidden">
        <div className="p-5">
          <p className="text-[0.8125rem] type-meta text-text-secondary">Your BMI</p>
          <div className="mt-3">
            <RadialGauge
              value={bmi}
              decimals={1}
              min={GAUGE_MIN}
              max={GAUGE_MAX}
              size={148}
              color={BAND_COLORS[band]}
              status="kg/m²"
              label="BMI"
              valueText={`${bmi.toFixed(1)} kg/m²`}
            />
          </div>
          <div
            role="img"
            aria-label={`BMI ${bmi.toFixed(1)} on a scale of ${GAUGE_MIN} to ${GAUGE_MAX}; cut-offs at 18.5, 25 and 30.`}
            className="mt-6"
          >
            <div className="relative">
              <div className="flex h-3 gap-0.5 overflow-hidden rounded-full">
                {BMI_BANDS.map((b, i) => (
                  <span
                    key={b.label}
                    style={{
                      backgroundColor: BAND_COLORS[i],
                      width: `${gaugePct(b.end) - gaugePct(b.start)}%`,
                      opacity: i === band ? 1 : 0.35,
                    }}
                  />
                ))}
              </div>
              <span
                className="absolute top-1/2 h-6 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-brand-navy"
                style={{ left: `${gaugePct(bmi)}%` }}
              />
            </div>
            <div className="relative mt-1.5 h-4 text-[0.75rem] type-meta tabular-nums text-text-neutral-500">
              {[18.5, 25, 30].map((t) => (
                <span key={t} className="absolute -translate-x-1/2" style={{ left: `${gaugePct(t)}%` }}>
                  {t}
                </span>
              ))}
            </div>
          </div>
        </div>
        <div className="border-t border-border-divider px-5 py-4">
          <p className="type-meta text-[0.8125rem] text-text-secondary">
            Healthy Weight for This Height
          </p>
          <p className="mt-0.5 text-lg type-row-figure tabular-nums text-text-primary">
            {`${Math.round(low)}–${Math.round(high)}${unit}`}
          </p>
          <p className="mt-0.5 type-meta text-xs text-text-secondary">
            {current > high
              ? `${fmt(current - high)}${unit} above this range`
              : current < low
                ? `${fmt(low - current)}${unit} below this range`
                : "You’re within this range"}
          </p>
        </div>
        <HowCalculated>
          <p>BMI is weight in kilograms divided by height in metres squared (kg ÷ m²).</p>
          <p>
            The strip marks the standard adult cut-offs at 18.5, 25 and 30. BMI doesn&apos;t tell
            muscle from fat, so it reads high for very muscular people.
          </p>
        </HowCalculated>
      </section>
    );

  return (
    <Frame
      current="bmi"
      title="BMI Calculator"
      subtitle="Body mass index from your height and weight."
      result={result}
      strip={bmi === null ? null : `BMI ${bmi.toFixed(1)}`}
    >
      <div className="flex min-h-5 items-center justify-between gap-3">
        <SectionTitle>Your Measurements</SectionTitle>
        <SourceNote
          source={source}
          edited={height !== baseHeight || weight !== baseWeight}
          onReset={() => {
            setHeight(null);
            setWeight(null);
          }}
        />
      </div>
      <div className="mt-3">
        <Choice
          legend="Unit system"
          hideLegend
          columns={2}
          value={imperial ? "imperial" : "metric"}
          onChange={switchUnits}
          options={[
            { value: "imperial", label: "US customary units", detail: "in, lb" },
            { value: "metric", label: "Metric", detail: "cm, kg" },
          ]}
        />
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3">
        <NumberField label={imperial ? "Height (in)" : "Height (cm)"} value={height} onChange={setHeight} />
        <NumberField label={imperial ? "Weight (lb)" : "Weight (kg)"} value={weight} onChange={setWeight} />
      </div>
    </Frame>
  );
}

/* --------------------------------------------------------- TDEE, Calories */

function baselineOf(profile: UserProfile | null) {
  const inches = Math.round(
    profile?.heightCm ? cmToInches(profile.heightCm) : EXAMPLE.heightInches,
  );
  return {
    feet: String(Math.floor(inches / 12)),
    inches: String(inches % 12),
    weight: String(Math.round(profile?.weightKg ? kgToLb(profile.weightKg) : EXAMPLE.weightPounds)),
    age: String(profile?.age ?? EXAMPLE.age),
    sex: (profile?.sex === "male" || profile?.sex === "female" ? profile.sex : "other") as Sex,
    activity: (profile?.activityLevel === "extremelyActive"
      ? "veryActive"
      : (profile?.activityLevel ?? "moderatelyActive")) as ActivityKey,
    fromProfile: !!(profile?.heightCm && profile.weightKg && profile.age),
  };
}

/** The body inputs the TDEE and calorie calculators share (feet, inches and pounds). */
function useEnergyInputs(profile: UserProfile | null) {
  const base = baselineOf(profile);
  // Only what has been typed over; everything else follows the profile as it loads.
  const [typed, setTyped] = useState<Partial<typeof base>>({});
  const v = { ...base, ...typed };
  const set =
    <K extends keyof typeof base>(key: K) =>
    (value: (typeof base)[K]) =>
      setTyped((t) => ({ ...t, [key]: value }));
  const edited = (["feet", "inches", "weight", "age", "activity"] as const).some(
    (k) => v[k] !== base[k],
  );

  // An empty inches box means 0, so "5 ft" alone is a valid height.
  const inchesN = Number(v.inches || 0);
  const totalInches = Number(v.feet) * 12 + inchesN;
  const heightCm = inchesToCm(totalInches);
  const weightKg = lbToKg(Number(v.weight));
  const age = Number(v.age);
  const error =
    !v.feet.trim() || !v.weight.trim() || !v.age.trim()
      ? "Enter your height, weight and age to see a figure."
      : !(inchesN >= 0 && inchesN < 12)
        ? "Inches should be between 0 and 11."
        : !(heightCm >= 90 && heightCm <= 250)
          ? "Height should be between about 3 ft and 8 ft 2 in."
          : !(weightKg >= 25 && weightKg <= 320)
            ? "Weight should be between about 55 and 700 lb."
            : !(age >= 18 && age <= 120)
              ? "These estimates are for adults, ages 18 to 120."
              : null;
  const bmr = error ? null : basalRate({ weightKg, heightCm, age, sex: v.sex });
  const tdee = bmr === null ? null : Math.round(bmr * ACTIVITY_MULTIPLIER[v.activity]);

  return {
    ...v,
    set,
    reset: () => setTyped({}),
    edited,
    error,
    bmr,
    tdee,
    heightCm,
    weightKg,
    ageYears: age,
    fromProfile: base.fromProfile,
  };
}

type Energy = ReturnType<typeof useEnergyInputs>;

function EnergyFields({ i }: { i: Energy }) {
  const name = useId();
  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4">
        <NumberField label="Height (ft)" value={i.feet} onChange={i.set("feet")} />
        <NumberField label="Height (in)" value={i.inches} onChange={i.set("inches")} />
        <NumberField label="Weight (lb)" value={i.weight} onChange={i.set("weight")} />
        <NumberField label="Age" value={i.age} onChange={i.set("age")} />
      </div>
      <Choice
        legend="Sex"
        value={i.sex}
        onChange={i.set("sex")}
        options={[
          { value: "female", label: "Female" },
          { value: "male", label: "Male" },
          { value: "other", label: "Other / prefer not to say" },
        ]}
      />
      <fieldset>
        <legend className="text-sm type-item-title text-text-primary">Your typical activity</legend>
        <p className="mt-1 type-meta text-[0.8125rem] leading-[17px] text-text-secondary">
          Choose a typical week, including work and exercise. Your estimate updates as you choose.
        </p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {OFFERED_ACTIVITY.map((level) => {
            const on = level === i.activity;
            return (
              <label
                key={level}
                className={cn(
                  "flex min-h-[100px] cursor-pointer items-center gap-3 rounded-2xl border px-4 py-4",
                  "has-[:focus-visible]:outline-2 has-[:focus-visible]:-outline-offset-2 has-[:focus-visible]:outline-primary",
                  on
                    ? "border-brand-navy bg-navy-soft"
                    : "border-border-default bg-white hover:bg-brand-cream",
                )}
              >
                <input
                  type="radio"
                  name={name}
                  value={level}
                  checked={on}
                  onChange={() => i.set("activity")(level)}
                  className="sr-only"
                />
                <span
                  aria-hidden
                  className={cn(
                    "flex size-5 shrink-0 items-center justify-center rounded-full border-2",
                    on ? "border-control-on" : "border-border-default",
                  )}
                >
                  {on && <span className={cn("size-2.5 rounded-full", CONTROL_ON)} />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block break-words text-sm type-item-title text-text-primary">
                    {ACTIVITY_LABEL[level]}
                  </span>
                  <span className="block break-words type-meta text-xs leading-4 text-text-secondary">
                    {ACTIVITY_HINT[level]}
                  </span>
                </span>
                <span className="shrink-0 text-[0.8125rem] type-button tabular-nums text-text-primary">
                  ×{ACTIVITY_MULTIPLIER[level]}
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>
    </div>
  );
}

function Formula() {
  return (
    <>
      <p>
        Resting burn (BMR) uses Mifflin-St Jeor: 10 × weight (kg) + 6.25 × height (cm) − 5 × age,
        then +5 (male) or −161 (female). The formula has no third constant, so “Other / prefer not
        to say” uses the midpoint, −78.
      </p>
      <p>That is multiplied by your activity level (×1.2 to ×1.725) to estimate a full day.</p>
    </>
  );
}

function Tdee() {
  const { profile } = useProfile();
  const i = useEnergyInputs(profile);
  const factor = ACTIVITY_MULTIPLIER[i.activity];

  const result =
    i.tdee === null || i.bmr === null ? (
      <ResultMessage>{i.error}</ResultMessage>
    ) : (
      <section aria-label="TDEE result" className="panel overflow-hidden">
        <div className="p-5">
          <p className="text-sm type-item-title leading-5 text-text-primary">
            Daily Maintenance Estimate
          </p>
          <p
            aria-live="polite"
            aria-atomic="true"
            className="mt-2 text-5xl type-numeral leading-none tabular-nums tracking-[-1.4px] text-brand-navy"
          >
            {fmt(i.tdee)}
            <span className="ml-1 type-unit text-sm tracking-normal text-text-secondary">kcal/day</span>
          </p>
          <p className="mt-4 type-meta text-[0.8125rem] leading-[17px] text-text-secondary">
            The energy your body is estimated to use in a typical day. Eating around this amount
            would maintain your current weight.
          </p>
          <p className="mt-3.5 text-sm type-item-title leading-[18px] text-text-primary">
            {fmt(i.bmr)} × {factor} = {fmt(i.tdee)}kcal
          </p>
          <p className="type-meta text-[0.8125rem] leading-[17px] text-text-secondary">
            Resting burn × {ACTIVITY_LABEL[i.activity].toLowerCase()}
          </p>
          <div className="mt-5 flex h-2.5 gap-0.5 overflow-hidden rounded-full" aria-hidden>
            <span className="bg-brand-navy" style={{ width: `${(i.bmr / i.tdee) * 100}%` }} />
            <span className="flex-1 bg-accent-graphic" />
          </div>
          <dl className="mt-2.5 grid grid-cols-2 gap-3 type-meta text-[0.8125rem]">
            {[
              ["bg-brand-navy", "Resting (BMR)", `${fmt(i.bmr)}kcal`],
              ["bg-accent-graphic", `Activity ×${factor}`, `+${fmt(i.tdee - Math.round(i.bmr))}kcal`],
            ].map(([dot, label, value]) => (
              <div key={label}>
                <dt className="flex items-center gap-1.5 text-text-secondary">
                  <span className={cn("size-2 rounded-full", dot)} aria-hidden />
                  {label}
                </dt>
                <dd className="mt-0.5 type-row-figure tabular-nums text-text-primary">{value}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="border-t border-border-divider px-5 py-4">
          <h2 className="text-[0.8125rem] type-section-title text-text-primary">
            Compare Daily Goals
          </h2>
          <table className="mt-2 w-full type-meta text-[0.8125rem]">
            <caption className="sr-only">Daily calorie target for each goal</caption>
            <thead className="sr-only">
              <tr>
                <th scope="col">Goal</th>
                <th scope="col">Change</th>
                <th scope="col">kcal/day</th>
              </tr>
            </thead>
            <tbody>
              {GOAL_KEYS.map((g) => (
                <tr key={g} className="border-t border-border-divider first:border-t-0">
                  <th scope="row" className="py-2 text-left type-meta text-text-secondary">
                    {GOAL_LABEL[g]}
                    {g === profile?.goal && (
                      <span className="ml-1.5 rounded-full bg-navy-soft px-1.5 py-0.5 text-[0.6875rem] type-meta text-brand-navy">
                        Your goal
                      </span>
                    )}
                  </th>
                  <td className="py-2 text-right tabular-nums text-text-secondary">
                    {signed(GOAL_CALORIE_DELTA[g])}
                  </td>
                  <td className="w-20 py-2 text-right type-row-figure tabular-nums text-text-primary">
                    {fmt(i.tdee! + GOAL_CALORIE_DELTA[g])}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <Link
            to="/you/calories"
            className="-mb-2 mt-1 inline-flex min-h-11 items-center gap-1 text-[0.8125rem] type-button text-brand-navy underline underline-offset-2"
          >
            Set a daily target
            <Icon name="chevronRight" size={14} color="var(--color-brand-navy)" />
          </Link>
        </div>
        <HowCalculated>
          <Formula />
        </HowCalculated>
      </section>
    );

  return (
    <Frame
      current="tdee"
      title="TDEE Calculator"
      subtitle="Understand your daily energy needs, then explore your goal."
      result={result}
      strip={i.tdee === null ? null : `TDEE ${fmt(i.tdee)}kcal/day`}
    >
      <div className="mb-3 flex min-h-5 items-center justify-between gap-3">
        <SectionTitle>Your Body Details</SectionTitle>
        <SourceNote
          source={i.fromProfile ? "profile" : "example"}
          edited={i.edited}
          onReset={i.reset}
        />
      </div>
      <EnergyFields i={i} />
    </Frame>
  );
}

function Calories() {
  const { profile, update } = useProfile();
  const i = useEnergyInputs(profile);
  const requireAccount = useRequireAccount();
  const [picked, setGoal] = useState<GoalKey | null>(null);
  const goal = picked ?? profile?.goal ?? "maintain";
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const detailsId = useId();

  const target =
    i.error === null
      ? calorieTarget({
          weightKg: i.weightKg,
          heightCm: i.heightCm,
          age: i.ageYears,
          activityLevel: i.activity,
          goal,
          sex: i.sex,
        })
      : null;
  const saved = profile?.targets?.calories ? Math.round(profile.targets.calories) : null;
  const edited = i.edited || (picked !== null && picked !== (profile?.goal ?? "maintain"));

  // With a full profile the body inputs fold to one line, so the page is about the goal.
  const mustShowDetails = !i.fromProfile || i.error !== null;
  const showDetails = detailsOpen || mustShowDetails;

  const save = async () => {
    if (!requireAccount("Your daily target")) return;
    setSaving(true);
    try {
      await update({
        goal,
        activityLevel: i.activity,
        age: i.ageYears,
        heightCm: Math.round(i.heightCm * 10) / 10,
        weightKg: Math.round(i.weightKg * 10) / 10,
      });
      toast.success("Daily target updated", { body: "Today’s numbers and every day after use it." });
    } catch (err) {
      toast.error("That didn’t save", { body: getErrorMessage(err) });
    } finally {
      setSaving(false);
    }
  };

  const row = (label: string, value: string) => (
    <div className="grid grid-cols-2 items-center gap-3 py-[11px] type-meta text-[0.8125rem] leading-[17px]">
      <span className="text-text-secondary">{label}</span>
      <span className="type-button tabular-nums text-text-primary">{value}</span>
    </div>
  );

  const result =
    target === null || i.bmr === null || i.tdee === null ? (
      // Below 1,000 kcal is not a plausible recommendation, so nothing is shown.
      <ResultMessage>
        {i.error ??
          "These inputs don’t produce a target we’d be willing to show. Check your height, weight and age."}
      </ResultMessage>
    ) : (
      <section aria-label="Calorie Target" className="panel overflow-hidden">
        <div className="p-5">
          <p className="text-[0.8125rem] type-meta text-text-secondary">Daily Target</p>
          <p className="mt-1 text-5xl type-numeral leading-none tabular-nums text-brand-navy">
            {fmt(target)}
            <span className="text-base type-unit text-text-secondary">kcal/day</span>
          </p>
          <div className="mt-4">
            {row("BMR", `${fmt(i.bmr)}kcal`)}
            {row(`× activity (${ACTIVITY_MULTIPLIER[i.activity]})`, `${fmt(i.tdee)}kcal`)}
            {row(
              `Goal adjustment (${GOAL_LABEL[goal]})`,
              `${signed(GOAL_CALORIE_DELTA[goal])}kcal`,
            )}
          </div>
          <div className="mt-4">
            {saved !== null && (
              <p className="mb-3 type-meta text-[0.8125rem] text-text-secondary">
                {saved === target
                  ? "This is already your daily target."
                  : `Your target today is ${fmt(saved)}kcal — ${fmt(Math.abs(target - saved))}kcal ${target > saved ? "more" : "less"} than this.`}
              </p>
            )}
            <PrimaryButton
              label={saving ? "Saving…" : "Use this as my target"}
              size="medium"
              disabled={saving || saved === target}
              onPress={() => void save()}
            />
          </div>
        </div>
        <div className="border-t border-border-divider px-5 py-4">
          <h2 className="text-[0.8125rem] type-section-title text-text-primary">
            Macro Split (30 / 40 / 30)
          </h2>
          <div className="mt-3 flex h-2.5 gap-0.5 overflow-hidden rounded-full" aria-hidden>
            {MACRO_SPLIT.map((m) => (
              <span key={m.key} style={{ width: `${m.pct}%`, backgroundColor: MACRO_COLOR[m.key] }} />
            ))}
          </div>
          <ul className="mt-3 grid grid-cols-3 gap-2">
            {macroGrams(target).map((m) => (
              <li key={m.key}>
                <p className="flex items-center gap-1.5 type-meta text-xs text-text-secondary">
                  <span
                    className="size-2 rounded-full"
                    style={{ backgroundColor: MACRO_COLOR[m.key] }}
                    aria-hidden
                  />
                  {m.label}
                </p>
                <p className="mt-0.5 text-lg type-row-figure tabular-nums text-text-primary">
                  {m.grams}g
                </p>
                <p className="type-meta text-[0.75rem] tabular-nums text-text-secondary">{m.pct}%</p>
              </li>
            ))}
          </ul>
        </div>
        <HowCalculated>
          <Formula />
          <p>
            The goal then adjusts that: −500 kcal to lose weight, +500 to build muscle, −200 for
            body recomposition, nothing to maintain. Macros are a fixed 30% protein, 40% carbs, 30%
            fat.
          </p>
        </HowCalculated>
      </section>
    );

  return (
    <Frame
      current="calories"
      title="Calorie Calculator"
      subtitle="A daily target from your body, movement and goal."
      result={result}
      strip={target === null ? null : `Target ${fmt(target)}kcal/day`}
    >
      <div className="flex min-h-5 items-center justify-between gap-3">
        <SectionTitle>Your Goal</SectionTitle>
        <SourceNote
          source={i.fromProfile ? "profile" : "example"}
          edited={edited}
          onReset={() => {
            i.reset();
            setGoal(null);
          }}
        />
      </div>
      <div className="mt-3">
        <Choice
          legend="Goal"
          hideLegend
          columns={2}
          value={goal}
          onChange={setGoal}
          options={GOAL_KEYS.map((g) => ({
            value: g,
            label: GOAL_LABEL[g],
            detail: `${signed(GOAL_CALORIE_DELTA[g])}kcal`,
          }))}
        />
      </div>

      <div className="mt-8">
        {showDetails ? (
          <>
            <div className="mb-3 flex min-h-5 items-center justify-between gap-3">
              <SectionTitle>Your Details</SectionTitle>
              {!mustShowDetails && (
                <button
                  type="button"
                  aria-expanded
                  aria-controls={detailsId}
                  onClick={() => setDetailsOpen(false)}
                  className="-my-3 min-h-11 px-1 text-[0.8125rem] type-button text-brand-navy underline underline-offset-2"
                >
                  Done
                </button>
              )}
            </div>
            <div id={detailsId}>
              <EnergyFields i={i} />
            </div>
          </>
        ) : (
          <>
            <SectionTitle>Your Details</SectionTitle>
            <div className="panel mt-3 flex min-h-14 items-center gap-3 py-1.5 pl-4 pr-2">
              <p className="min-w-0 flex-1 text-[0.8125rem] type-item-title text-text-primary">
                {`${i.feet}′${i.inches || 0}″ · ${i.weight}lb · ${i.age} yrs · ${ACTIVITY_LABEL[i.activity]}`}
                <span className="block type-meta text-xs text-text-secondary">
                  {i.sex === "female" ? "Female" : i.sex === "male" ? "Male" : "Other / prefer not to say"}
                </span>
              </p>
              <button
                type="button"
                aria-expanded={false}
                onClick={() => setDetailsOpen(true)}
                className="min-h-11 shrink-0 rounded-full px-3 text-[0.8125rem] type-button text-brand-navy hover:bg-navy-soft"
              >
                Edit
              </button>
            </div>
          </>
        )}
      </div>
    </Frame>
  );
}
