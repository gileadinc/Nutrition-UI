"use client";

/**
 * Entering food by hand (forkthis-web `MacrosTab`): "Macros" (name, meal, grams) and
 * "Enter by Hand" (calories, with everything else optional). The API stores calories, protein,
 * carbs and fat; portion size and the other nutrients are kept in the meal's note.
 */

import { useId, useState, type ReactNode } from "react";
import { Icon, type IconName } from "@/components/Icon";
import { PrimaryButton } from "@/components/Button";
import { MEAL_TYPES, mealApi, type MealLabel } from "@/lib/nutrition";
import { toast, useRequireAccount, useTrackingActions } from "@/lib/store";
import { dayCalories, useTrackDays } from "@/lib/track";
import { cn } from "@/lib/utils";
import { Footer, type Result } from "./LogPanels";

const CORE = ["protein", "carbs", "fat"] as const;
type Core = (typeof CORE)[number];
const LABEL: Record<Core, string> = { protein: "Protein", carbs: "Carbs", fat: "Fat" };
const KCAL_PER_G: Record<Core, number> = { protein: 4, carbs: 4, fat: 9 };
const COLOR: Record<Core, string> = {
  protein: "var(--color-brand-navy)",
  carbs: "var(--color-accent)",
  fat: "var(--color-metric-teal)",
};
const EXTRAS = [
  { key: "fiber", label: "Fiber", note: "fiber", unit: "g" },
  { key: "sugar", label: "Sugar", note: "sugar", unit: "g" },
  { key: "addedSugar", label: "Added sugar", note: "added sugar", unit: "g" },
  { key: "saturatedFat", label: "Saturated fat", note: "saturated fat", unit: "g" },
  { key: "sodium", label: "Sodium", note: "sodium", unit: "mg" },
] as const;
const UNITS = ["g", "oz", "mg", "lb", "kg", "cup", "tbsp", "tsp", "ml", "pt", "qt", "gal", "piece"];
const MEAL_ICON: Record<MealLabel, IconName> = {
  Breakfast: "mealBreakfast",
  Lunch: "mealLunch",
  Dinner: "mealDinner",
  Snack: "apple",
};
const INPUT =
  "block h-14 w-full min-w-0 rounded-2xl border bg-white px-4 text-base type-body text-text-primary focus:border-primary focus:outline-1 focus:outline-primary";

type Values = Partial<Record<Core, number>>;
type Draft = Record<string, string>;

const num = (s = ""): number | undefined => {
  if (s.trim() === "") return undefined;
  const n = Number(s);
  return Number.isFinite(n) && n >= 0 && n <= 1_000_000 ? n : undefined;
};
const bad = (s = "") => s.trim() !== "" && num(s) === undefined;
const fmt = (n: number) => Math.round(n).toLocaleString("en-US");
const grams = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 3 });
const readMacros = (d: Draft): Values =>
  Object.fromEntries(CORE.flatMap((k) => (num(d[k]) === undefined ? [] : [[k, num(d[k])]])));
const deriveCalories = (v: Values) =>
  CORE.every((k) => v[k] !== undefined)
    ? Math.round(CORE.reduce((sum, k) => sum + v[k]! * KCAL_PER_G[k], 0))
    : undefined;
const extraNotes = (extras: Draft) =>
  EXTRAS.flatMap((e) =>
    num(extras[e.key]) === undefined ? [] : [`${e.note} ${grams(num(extras[e.key])!)} ${e.unit}`],
  );
const mealForNow = (): MealLabel => {
  const h = new Date().getHours();
  return h < 11 ? "Breakfast" : h < 15 ? "Lunch" : h < 21 ? "Dinner" : "Snack";
};
const startingMeal = (initial: string | null) =>
  (initial && MEAL_TYPES.find((m) => m.toLowerCase() === initial.toLowerCase())) || mealForNow();
/** Today at "HH:MM"; now when blank; null when it is malformed or still to come. */
const entryTime = (time: string): Date | null => {
  const now = new Date();
  if (!time) return now;
  const [h, m] = time.split(":").map(Number);
  const when = new Date(now);
  when.setHours(h, m, 0, 0);
  return Number.isNaN(when.getTime()) || when > now ? null : when;
};

interface EntryProps {
  initialMeal: string | null;
  report: (r: Result) => void;
}

function useSave(report: (r: Result) => void) {
  const requireAccount = useRequireAccount();
  const { log, remove } = useTrackingActions();
  const { days } = useTrackDays(1);
  const day = days[days.length - 1];
  const eaten = day ? dayCalories(day) : 0;
  const goal = day?.calorieGoal ?? 2100;
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  const save = async (entry: {
    title: string;
    meal: MealLabel;
    calories: number;
    values: Values;
    notes: string[];
    when?: Date;
  }) => {
    if (saving || !requireAccount("Tracking")) return;
    setSaving(true);
    setFailed(false);
    try {
      const saved = await log({
        mealType: mealApi(entry.meal),
        sourceType: "custom",
        calories: entry.calories,
        ...entry.values,
        loggedAt: entry.when?.toISOString(),
        notes: entry.notes.length ? `${entry.title} (${entry.notes.join(", ")})` : entry.title,
      });
      report({
        title: entry.title,
        hero: { value: fmt(entry.calories), unit: "kcal" },
        chips: [
          entry.meal,
          ...CORE.flatMap((k) =>
            entry.values[k] === undefined ? [] : [`${grams(entry.values[k]!)}g ${k}`],
          ),
        ],
        progress: { value: eaten + entry.calories, goal, label: `of ${fmt(goal)} kcal today` },
        undo: () => void remove(saved.entryId),
      });
    } catch {
      setFailed(true);
      toast.error("That did not log", { body: "Nothing was added. Please try again." });
    } finally {
      setSaving(false);
    }
  };
  return { save, saving, failed, eaten };
}

function TextInput({
  label,
  unit,
  value,
  onChange,
  type = "decimal",
  error,
  hint,
}: {
  label: string;
  unit?: string;
  value: string;
  onChange: (v: string) => void;
  type?: "decimal" | "text" | "time";
  error?: string;
  hint?: string;
}) {
  const id = useId();
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <label htmlFor={id} className="text-sm type-item-title text-text-primary">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          type={type === "time" ? "time" : "text"}
          inputMode={type === "decimal" ? "decimal" : undefined}
          autoComplete="off"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={error || hint ? `${id}-note` : undefined}
          className={cn(INPUT, unit && "pr-10", error ? "border-error-red" : "border-border-default")}
        />
        {unit && (
          <span aria-hidden className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-text-secondary">
            {unit}
          </span>
        )}
      </div>
      {(error || hint) && (
        <p id={`${id}-note`} className={cn("text-xs type-meta", error ? "text-error-ink" : "text-text-secondary")}>
          {error || hint}
        </p>
      )}
    </div>
  );
}

const invalidText = (v: string) => (bad(v) ? "Enter a non-negative number." : undefined);

function MealTiles({ value, onChange }: { value: MealLabel; onChange: (m: MealLabel) => void }) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 text-sm type-item-title text-brand-navy">Meal timing</legend>
      <div role="radiogroup" aria-label="Meal timing" className="grid grid-cols-4 gap-1.5 sm:gap-2">
        {MEAL_TYPES.map((m) => (
          <button
            key={m}
            type="button"
            role="radio"
            aria-checked={value === m}
            onClick={() => onChange(m)}
            className={cn(
              "flex min-h-16 flex-col items-center justify-center gap-1.5 rounded-xl border-2 px-0.5 py-2 text-[11px] type-button focus-visible:outline-2 focus-visible:outline-focus sm:text-xs",
              value === m
                ? "border-brand-navy bg-navy-soft text-brand-navy"
                : "border-border-default bg-white text-text-primary hover:bg-navy-soft",
            )}
          >
            <Icon name={MEAL_ICON[m]} size={21} color="currentColor" />
            {m}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

function Disclosure({ title, summary, children }: { title: string; summary: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <section className="min-w-0">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="flex min-h-12 w-full items-center gap-3 py-2 text-left focus-visible:outline-2 focus-visible:outline-focus"
      >
        <span className="min-w-0 flex-1">
          <span className="block text-sm type-button text-primary">{title}</span>
          <span className="block text-xs type-meta text-text-secondary">{summary}</span>
        </span>
        <Icon name={open ? "arrowUpSmall" : "arrowDownSmall"} size={18} color="currentColor" />
      </button>
      {open && <div className="pb-3 pt-1">{children}</div>}
    </section>
  );
}

function MacroFields({ typed, set }: { typed: Draft; set: (k: string) => (v: string) => void }) {
  return (
    <div className="grid min-w-0 grid-cols-3 gap-2 sm:gap-3">
      {CORE.map((k) => (
        <TextInput key={k} label={LABEL[k]} unit="g" value={typed[k] ?? ""} onChange={set(k)} error={invalidText(typed[k])} />
      ))}
    </div>
  );
}

function MoreNutrients({ extras, set }: { extras: Draft; set: (k: string) => (v: string) => void }) {
  return (
    <Disclosure
      title="More Nutrients"
      summary={
        Object.values(extras).some((v) => v.trim())
          ? "Added · edit nutrients"
          : "Fiber, sugar, saturated fat and sodium"
      }
    >
      <div className="grid grid-cols-2 gap-2 sm:gap-3">
        {EXTRAS.map((e) => (
          <TextInput key={e.key} label={e.label} unit={e.unit} value={extras[e.key] ?? ""} onChange={set(e.key)} error={invalidText(extras[e.key])} />
        ))}
      </div>
      <p className="mt-2 text-xs type-meta text-text-secondary">
        Kept in this meal&apos;s note. They don&apos;t count toward your daily limits yet.
      </p>
    </Disclosure>
  );
}

const useDraft = () => {
  const [draft, setDraft] = useState<Draft>({});
  const set = (k: string) => (v: string) => setDraft((d) => ({ ...d, [k]: v }));
  return [draft, set] as const;
};

/** Only the grams that were typed take part; nothing entered, no chart. */
function MacroSplit({ values }: { values: Values }) {
  const known = CORE.flatMap((k) => (values[k] === undefined ? [] : [{ k, value: values[k]! }]));
  const total = known.reduce((sum, i) => sum + i.value, 0);
  if (!(total > 0)) return null;
  const circumference = 2 * Math.PI * 29;
  const lengthOf = (value: number) => (value / total) * circumference;
  const sectors = known.map((i, index) => ({
    ...i,
    length: lengthOf(i.value),
    start: known.slice(0, index).reduce((sum, part) => sum + lengthOf(part.value), 0),
  }));
  return (
    <figure aria-label="Distribution of entered macro grams" className="flex flex-wrap items-center gap-3 rounded-xl bg-navy-soft p-3">
      <svg aria-hidden viewBox="0 0 76 76" className="size-[76px] shrink-0">
        {sectors.map((s) => (
          <circle key={s.k} cx="38" cy="38" r="29" fill="none" stroke={COLOR[s.k]} strokeWidth="9" strokeDasharray={`${s.length} ${circumference - s.length}`} strokeDashoffset={-s.start} transform="rotate(-90 38 38)" />
        ))}
      </svg>
      <figcaption className="min-w-0 flex-1">
        <p className="mb-1.5 text-xs type-item-title text-brand-navy">
          Entered macro split <span className="text-text-secondary">· {grams(total)}g total</span>
        </p>
        <ul className="space-y-1">
          {known.map((i) => (
            <li key={i.k} className="flex items-center justify-between gap-2 text-xs type-meta text-text-secondary">
              <span className="flex items-center gap-1.5">
                <span aria-hidden className="size-2 rounded-full" style={{ background: COLOR[i.k] }} />
                {LABEL[i.k]}
              </span>
              <span className="tabular-nums text-text-primary">{grams(i.value)}g</span>
            </li>
          ))}
        </ul>
      </figcaption>
    </figure>
  );
}

export function DirectMacros({ initialMeal, report }: EntryProps) {
  const { save, saving, failed } = useSave(report);
  const [title, setTitle] = useState("");
  const [meal, setMeal] = useState(() => startingMeal(initialMeal));
  const [typed, set] = useDraft();
  const [extras, setExtra] = useDraft();
  const [tried, setTried] = useState(false);
  const values = readMacros(typed);
  const notes = extraNotes(extras);
  const any = CORE.some((k) => values[k] !== undefined) || notes.length > 0;
  const invalid = CORE.some((k) => bad(typed[k])) || Object.values(extras).some((v) => bad(v));
  const derived = deriveCalories(values);
  const calories = derived ?? num(typed.calories);
  const ok = !!title.trim() && any && !invalid && calories !== undefined && calories <= 5000;

  return (
    <form
      noValidate
      data-testid="macro-entry-form"
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!ok) return setTried(true);
        void save({ title: title.trim(), meal, calories: Math.round(calories), values, notes });
      }}
    >
      <TextInput type="text" label="Food name" value={title} onChange={setTitle} error={tried && !title.trim() ? "Enter a food name." : undefined} />
      <MealTiles value={meal} onChange={setMeal} />
      <section aria-label="Direct macro entry" className="space-y-3 border-t border-border-divider pt-4">
        <div>
          <h3 className="text-base type-section-title text-brand-navy">Macronutrients</h3>
          <p className="mt-0.5 text-xs type-meta text-text-secondary">Enter what you know. Leave unknown amounts blank.</p>
        </div>
        <MacroFields typed={typed} set={set} />
        {!invalid && <MacroSplit values={values} />}
        <div className="rounded-xl border border-border-divider px-3.5">
          <MoreNutrients extras={extras} set={setExtra} />
        </div>
        {any && !invalid && derived !== undefined && (
          <div className="flex items-center justify-between gap-2 rounded-xl bg-navy-soft p-3">
            <span className="text-xs type-meta text-text-secondary">Calories from macros</span>
            <strong aria-live="polite" className="text-lg type-section-title tabular-nums text-brand-navy">{fmt(derived)} kcal</strong>
          </div>
        )}
        {any && !invalid && derived === undefined && (
          <TextInput label="Total calories" unit="kcal" value={typed.calories ?? ""} onChange={set("calories")} error={invalidText(typed.calories)} hint="Use the total from the food label if not all three macros are known." />
        )}
      </section>
      {tried && !ok && (
        <p role="alert" className="text-sm text-accent-ink">
          {!title.trim() ? "Enter a food name." : !any ? "Enter at least one known nutrient." : "Check your nutrition values and total calories."}
        </p>
      )}
      <Footer note={ok ? `${fmt(calories)} kcal · ${meal}` : undefined}>
        <PrimaryButton type="submit" label={saving ? "Logging..." : failed ? "Try again" : "Log macros"} disabled={!ok || saving} />
      </Footer>
    </form>
  );
}

export function ManualFood({ initialMeal, report }: EntryProps) {
  const { save, saving, failed, eaten } = useSave(report);
  const unitId = useId();
  const [meal, setMeal] = useState(() => startingMeal(initialMeal));
  const [fields, set] = useDraft();
  const [typed, setMacro] = useDraft();
  const [extras, setExtra] = useDraft();
  const [unit, setUnit] = useState("g");
  const [tried, setTried] = useState(false);
  const values = readMacros(typed);
  const estimate = deriveCalories(values);
  const calories = num(fields.calories);
  const when = entryTime(fields.time ?? "");
  const positive = (v = "") => v.trim() === "" || (num(v) ?? 0) > 0;
  const invalid =
    CORE.some((k) => bad(typed[k])) ||
    Object.values(extras).some((v) => bad(v)) ||
    !positive(fields.amount) ||
    !positive(fields.servings);
  const ok = calories !== undefined && Math.round(calories) > 0 && calories <= 5000 && !invalid && !!when;

  return (
    <form
      noValidate
      data-testid="manual-food-form"
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (!ok) return setTried(true);
        const portion = [
          ...(num(fields.amount) ? [`${grams(num(fields.amount)!)} ${unit}`] : []),
          ...(num(fields.servings) ? [`servings ${grams(num(fields.servings)!)}`] : []),
        ];
        void save({
          title: fields.name?.trim() || "Quick entry",
          meal,
          calories: Math.round(calories),
          values,
          notes: [...portion, ...extraNotes(extras)],
          when: fields.time ? when : undefined,
        });
      }}
    >
      <section aria-label="Meal details" className="space-y-3 rounded-2xl border border-border-divider bg-white p-3.5 sm:p-4">
        <div className="flex items-center gap-2.5">
          <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent-ink">
            <Icon name="forkSpoon" size={20} color="currentColor" />
          </span>
          <div>
            <h3 className="text-sm type-section-title text-brand-navy">Food details</h3>
            <p className="text-xs type-meta text-text-secondary">Record the food and total amount you ate.</p>
          </div>
        </div>
        <TextInput type="text" label="Food name (optional)" value={fields.name ?? ""} onChange={set("name")} />
        <MealTiles value={meal} onChange={setMeal} />
        <TextInput
          type="time"
          label="Time (optional)"
          value={fields.time ?? ""}
          onChange={set("time")}
          error={when ? undefined : "Choose a time today, no later than now."}
          hint="Defaults to now."
        />
        <div className="border-t border-border-divider pt-3">
          <h4 className="mb-2 text-sm type-item-title text-brand-navy">Portion size</h4>
          <div className="grid min-w-0 grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] items-start gap-2.5">
            <TextInput label="Amount eaten (optional)" value={fields.amount ?? ""} onChange={set("amount")} error={positive(fields.amount) ? undefined : "Enter a positive amount."} />
            <div className="flex min-w-0 flex-col gap-1">
              <label htmlFor={unitId} className="text-sm type-item-title text-text-primary">Unit</label>
              <select id={unitId} aria-label="Food measurement unit" value={unit} onChange={(e) => setUnit(e.target.value)} className={cn(INPUT, "border-border-default")}>
                {UNITS.map((u) => (
                  <option key={u}>{u}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="mt-2.5 sm:max-w-[50%]">
            <TextInput label="Servings (optional)" value={fields.servings ?? ""} onChange={set("servings")} error={positive(fields.servings) ? undefined : "Enter a positive number."} />
          </div>
          <p className="mt-2 text-xs type-meta text-text-secondary">For your reference; nutrition below is the total you ate, not per serving.</p>
        </div>
        <div className="border-t border-border-divider pt-3">
          <TextInput
            label="Calories"
            unit="kcal"
            value={fields.calories ?? ""}
            onChange={set("calories")}
            error={invalidText(fields.calories ?? "") ?? (tried && !(calories && calories > 0) ? "Enter more than zero calories." : undefined)}
            hint="Only total calories are required."
          />
          {!!estimate && (
            <div className="mt-2 rounded-xl bg-navy-soft px-3 py-2 text-xs type-meta text-text-secondary">
              <p>Entered macros add up to ≈ {fmt(estimate)} kcal.</p>
              {!fields.calories?.trim() && (
                <button type="button" className="min-h-11 text-sm type-button text-primary" onClick={() => set("calories")(String(estimate))}>
                  Fill calories: {fmt(estimate)}
                </button>
              )}
              {!!calories && Math.abs(calories - estimate) / calories > 0.2 && (
                <p role="status" className="mt-1 text-text-primary">
                  That is more than 20% away from the {fmt(calories)} kcal you entered. Check the label, or log it anyway.
                </p>
              )}
            </div>
          )}
        </div>
      </section>
      <section aria-label="Optional nutrition" className="rounded-2xl border border-border-divider bg-white px-3.5">
        <div className="py-3">
          <h3 className="text-sm type-section-title text-brand-navy">Nutrition details</h3>
          <p className="mt-0.5 text-xs type-meta text-text-secondary">Optional. Leave unknown values blank.</p>
        </div>
        <div className="divide-y divide-border-divider border-t border-border-divider">
          <Disclosure title="Macros" summary={CORE.some((k) => values[k] !== undefined) ? "Added · edit protein, carbs and fat" : "Protein, carbs and fat"}>
            <MacroFields typed={typed} set={setMacro} />
          </Disclosure>
          <MoreNutrients extras={extras} set={setExtra} />
        </div>
      </section>
      {tried && !ok && (
        <p role="alert" className="text-sm text-accent-ink">
          {!calories ? "Calories must be greater than zero." : "Check your entries before logging."}
        </p>
      )}
      <Footer note={ok ? `Today: ${fmt(eaten)} → ${fmt(eaten + calories)} kcal` : undefined}>
        <PrimaryButton type="submit" label={saving ? "Logging..." : failed ? "Try again" : ok ? `Log ${fmt(calories)} kcal` : "Log food"} disabled={saving} />
      </Footer>
    </form>
  );
}
