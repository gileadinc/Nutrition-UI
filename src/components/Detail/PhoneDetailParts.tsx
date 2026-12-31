"use client";

import { useId, useState, type ReactNode } from "react";
import { Icon, type IconName } from "@/components/Icon";
import { meloActions, useMeloContext } from "@/lib/melo";
import { useDayBudget } from "@/lib/store";
import { cn } from "@/lib/utils";

/**
 * The phone's detail-page sections, as in forkthis-web `PhoneDetailParts`. They replace the
 * donut, comparison card and method list below `md`; the desktop layout keeps its own.
 */

/** "3:00" for a step that names a time, so the card can show its timer. */
const durationOf = (step: string) => {
  const m = /(\d+)\s*(?:-\s*\d+\s*)?(seconds?|secs?|minutes?|mins?|hours?|hrs?)\b/i.exec(step);
  if (!m) return null;
  const unit = m[2].toLowerCase();
  return Number(m[1]) * (unit.startsWith("h") ? 3600 : unit.startsWith("s") ? 1 : 60);
};
const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
const measure = (n: number, unit: string) => `${n.toLocaleString("en-US")}${unit}`;

/** A section's name with a short line about it. */
export function PhoneSectionTitle({ title, caption }: { title: string; caption?: string }) {
  return (
    <div>
      <h2 className="text-[1.25rem] type-section-title leading-[26px] tracking-[-0.5px] text-brand-navy">
        {title}
      </h2>
      {caption && <p className="detail-meta mt-0.5 text-text-secondary">{caption}</p>}
    </div>
  );
}

/** Each macro's whole-number share of the energy; the three always add to 100. */
export function macroPercents(protein: number, carbs: number, fat: number) {
  const kcal = [protein * 4, carbs * 4, fat * 9];
  const total = kcal.reduce((a, b) => a + b, 0);
  if (total === 0) return { protein: 0, carbs: 0, fat: 0 };
  const exact = kcal.map((k) => (k * 100) / total);
  const whole = exact.map(Math.floor);
  const order = [0, 1, 2].sort((a, b) => exact[b] - whole[b] - (exact[a] - whole[a]));
  const lost = 100 - whole.reduce((a, b) => a + b, 0);
  for (let i = 0; i < lost; i++) whole[order[i]]++;
  return { protein: whole[0], carbs: whole[1], fat: whole[2] };
}

// Muted slate, sand and clay: the numbers lead, not the colour.
const SWATCH = {
  Protein: "var(--color-bento-protein)",
  Carbs: "var(--color-bento-carbs)",
  Fat: "var(--color-bento-fat)",
} as const;

export type MacroGoals = { protein: number; carbs: number; fat: number; own: boolean };

/** Calories and their share of the day, then one tile per macro. */
export function MacroBento({
  unit,
  calories,
  protein,
  carbs,
  fat,
  carbsEstimated,
  fatEstimated,
  note,
  goals,
}: {
  unit: "order" | "serving";
  calories: number;
  protein: number;
  /** Null = not known, so it is left out rather than shown as 0. */
  carbs: number | null;
  fat: number | null;
  carbsEstimated?: boolean;
  fatEstimated?: boolean;
  note?: ReactNode;
  goals?: MacroGoals;
}) {
  const { budget } = useDayBudget();
  const share = macroPercents(protein, carbs ?? 0, fat ?? 0);
  const complete = carbs !== null && fat !== null;
  const calorieGoal = budget.personalised ? budget.calories.goal : 0;
  const caption = goals ? (goals.own ? "of your daily goal" : "of a typical day") : "of macro calories";
  const macros = (["Protein", "Carbs", "Fat"] as const).flatMap((name) => {
    const key = name.toLowerCase() as "protein" | "carbs" | "fat";
    const grams = { protein, carbs, fat }[key];
    if (grams === null) return [];
    const goal = goals?.[key] ?? 0;
    // A share of the macro calories means nothing with one of the three missing.
    const percent = goals
      ? goal > 0
        ? Math.round((grams * 100) / goal)
        : 0
      : complete
        ? share[key]
        : null;
    const estimated = !!{ protein: false, carbs: carbsEstimated, fat: fatEstimated }[key];
    return [{ name, grams, percent, estimated }];
  });
  const unknown = [carbs === null && "Carbs", fat === null && "Fat"].filter(Boolean);
  const label = `Nutrition per ${unit}: ${measure(calories, "kcal")}. ${macros
    .map((m) =>
      m.percent === null
        ? `${m.name} ${m.estimated ? "about " : ""}${m.grams} grams${m.estimated ? " (estimated)" : ""}`
        : `${m.name} ${m.estimated ? "about " : ""}${m.grams} grams${m.estimated ? " (estimated)" : ""}, ${m.percent} percent ${caption}`,
    )
    .join(". ")}.`;

  return (
    <div
      data-testid="macro-bento"
      role="group"
      aria-label={label}
      className="min-w-0 overflow-hidden rounded-[20px] border border-border-divider bg-white"
    >
      <div aria-hidden className="flex flex-wrap items-end justify-between gap-2 px-4 pb-3.5 pt-4 sm:px-5">
        <div>
          <p className="text-xs type-meta text-text-secondary">Calories per {unit}</p>
          <p className="mt-1 flex items-baseline gap-1 text-brand-navy">
            <span className="text-[30px] type-display leading-tight tabular-nums tracking-[-1px]">
              {calories.toLocaleString("en-US")}
            </span>
            <span className="text-sm type-meta text-text-secondary">kcal</span>
          </p>
        </div>
        {calorieGoal > 0 && (
          <p className="max-w-[9rem] text-right text-xs type-meta leading-4 text-text-secondary">
            <strong className="block text-base type-item-title text-brand-navy">
              {Math.round((calories * 100) / calorieGoal)}%
            </strong>
            of your daily goal
          </p>
        )}
      </div>
      <div className="border-t border-border-divider px-4 pb-4 pt-3 sm:px-5">
        <p aria-hidden className="mb-2 text-sm type-item-title text-brand-navy">
          Macronutrients
        </p>
        <div aria-hidden className="grid grid-cols-[repeat(auto-fit,minmax(86px,1fr))] gap-2">
          {macros.map((m) => (
            <div key={m.name} className="flex min-w-0 flex-col gap-1 rounded-xl bg-brand-warm-gray px-2.5 py-3">
              <p className="flex items-center gap-1.5 text-xs type-item-title text-text-secondary">
                <span
                  className="size-2.5 shrink-0 rounded-full border border-border-default"
                  style={{ backgroundColor: SWATCH[m.name] }}
                />
                {m.name}
              </p>
              <p className="text-xl type-section-title tabular-nums text-brand-navy">
                {m.estimated ? `~${m.grams}g` : `${m.grams}g`}
                {m.estimated && <span className="ml-1 text-[11px] type-meta text-text-secondary">(est.)</span>}
              </p>
              {m.percent !== null && (
                <p className="text-[11px] type-meta leading-4 text-text-secondary">
                  <strong className="block text-xs type-item-title text-brand-navy">{m.percent}%</strong>
                  {caption}
                </p>
              )}
            </div>
          ))}
        </div>
        {unknown.length > 0 && (
          <p className="mt-3 text-xs type-meta leading-4 text-text-secondary">
            {unknown.join(" and ")} unavailable.
          </p>
        )}
        {note && <div className="mt-3 text-xs type-meta leading-4 text-text-secondary">{note}</div>}
      </div>
    </div>
  );
}

/** Why the order works, one reason a card, then what it does for the goal (Flutter `HackReasons`). */
export function HackReasons({ reasons, benefits }: { reasons: string[]; benefits: string[] }) {
  return (
    <div className="flex flex-col gap-2">
      {reasons.length > 0 && (
        <section data-testid="hack-why-it-works" className="flex flex-col">
          <PhoneSectionTitle title="Why It Works" caption="What the changes do" />
          <ol className="mt-3 flex flex-col gap-2">
            {reasons.map((reason, i) => (
              <li
                key={reason}
                className="flex items-start gap-3.5 rounded-2xl border border-border-default bg-white p-3.5"
              >
                <span
                  aria-hidden
                  className="text-[1.25rem] type-display leading-6 tracking-[-0.2px] tabular-nums text-accent-ink"
                >
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span className="detail-body min-w-0 flex-1 text-[0.9375rem] leading-[22px] text-brand-navy">
                  {reason}
                </span>
              </li>
            ))}
          </ol>
        </section>
      )}
      {benefits.length > 0 && (
        <section
          data-testid="hack-goal-benefits"
          className="mt-2 rounded-2xl bg-brand-teal-soft p-4"
        >
          <h3 className="text-base type-section-title tracking-[-0.2px] text-brand-navy">
            Goal-Aligned Benefits
          </h3>
          <ul className="mt-2.5 flex flex-col gap-2.5">
            {benefits.map((line) => (
              <li key={line} className="detail-meta flex items-start gap-2.5 text-text-primary">
                <span className="shrink-0 pt-0.5">
                  <Icon name="checkCircle" size={16} color="var(--color-brand-navy)" />
                </span>
                {line}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

/** Two side-by-side comparison cards with no bars (Flutter 2026-12-21). */
export function HackCompare({
  restaurant,
  yours,
  usual,
}: {
  restaurant: string;
  yours: { name: string; calories: number; protein: number };
  usual: { name: string; calories: number; protein: number };
}) {
  const saved = usual.calories - yours.calories;
  const proteinDiff = yours.protein - usual.protein;
  const proteinLine =
    proteinDiff === 0
      ? "Same protein as the usual."
      : `${measure(Math.abs(proteinDiff), "g")} ${proteinDiff > 0 ? "more" : "less"} protein than the usual.`;

  const cards = [
    { key: "compare-usual", tag: "The Usual", ...usual, ours: false },
    { key: "compare-yours", tag: "Your Order", ...yours, ours: true },
  ] as const;

  return (
    <section data-testid="hack-comparison" className="flex flex-col">
      <PhoneSectionTitle
        title="How It Compares"
        caption={
          restaurant ? `With what most people get at ${restaurant}` : "With what most people get"
        }
      />
      <p
        data-testid="compare-headline"
        className="mt-4 text-[1.625rem] type-display leading-[1.15] tracking-[-0.9px] text-accent-ink"
      >
        {saved === 0
          ? "Same calories"
          : `${measure(Math.abs(saved), "kcal")} ${saved > 0 ? "fewer" : "more"}`}
      </p>
      <p data-testid="compare-protein" className="detail-meta mt-0.5 text-text-secondary">
        {proteinLine}
      </p>
      <div className="relative mt-3.5 grid grid-cols-2 items-stretch gap-3.5">
        {cards.map((c) => (
          <div
            key={c.key}
            data-testid={c.key}
            aria-label={`${c.tag}, ${c.name}: ${c.calories}kcal, ${c.protein}g protein`}
            className={cn(
              "flex flex-col justify-between rounded-[18px] border p-3.5",
              c.ours
                ? "border-primary bg-primary text-white"
                : "border-border-default bg-white text-text-primary",
            )}
          >
            <div>
              <p
                className={cn(
                  "text-[0.8125rem] leading-[calc(17/13)] type-display tracking-normal",
                  c.ours ? "text-white" : "text-text-secondary",
                )}
              >
                {c.tag}
              </p>
              <p className={cn("detail-meta mt-1", c.ours ? "text-white" : "text-text-primary")}>
                {c.name}
              </p>
            </div>
            <div className="mt-3.5">
              <p
                className={cn(
                  "whitespace-nowrap text-[1.625rem] min-[390px]:text-[2rem] leading-[1.1] tracking-[-1.2px] tabular-nums type-display",
                  c.ours ? "text-white" : "text-text-primary",
                )}
              >
                {c.calories.toLocaleString("en-US")}
                <span className="text-[0.8125rem] type-meta">kcal</span>
              </p>
              <p
                className={cn(
                  "mt-2 text-[0.8125rem] leading-[calc(17/13)] type-button tracking-normal",
                  c.ours ? "text-white" : "text-text-primary",
                )}
              >
                {measure(c.protein, "g")} protein
              </p>
            </div>
          </div>
        ))}
        <span
          aria-hidden
          className="pointer-events-none absolute left-1/2 top-1/2 flex size-7 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-border-default bg-white text-accent-ink"
        >
          <Icon name="arrowBack" size={16} color="currentColor" className="rotate-180" />
        </span>
      </div>
    </section>
  );
}

const QUESTIONS = [
  { text: "Is this a good choice for my goal?", icon: "askGoal" },
  { text: "How could I make it lighter?", icon: "askLighter" },
  { text: "What should I pair it with?", icon: "askPairing" },
] as const;

/** Three questions as a sideways row of pills; each asks the assistant with the dish named. */
export function AskPills({ subject }: { subject: string }) {
  const ctx = useMeloContext();
  const ask = (question: string) => {
    meloActions.open();
    meloActions.send(`${question} (${subject})`, ctx.get());
  };
  return (
    <section data-testid="ask-pills" aria-label="Ask ForkThis!" className="flex flex-col gap-3">
      <PhoneSectionTitle
        title="Not Sure About This One?"
        caption="Ask ForkThis! before you commit"
      />
      <ul className="rail-scroll -mx-5 flex gap-2 overflow-x-auto px-5 pb-1">
        {QUESTIONS.map((q) => (
          <li key={q.text} className="shrink-0">
            <button
              type="button"
              aria-haspopup="dialog"
              onClick={() => ask(q.text)}
              className="tap-44 relative flex min-h-12 items-center gap-2 rounded-full border border-border-default bg-white py-2 pl-3.5 pr-4 text-[0.8125rem] type-item-title tracking-normal text-text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
            >
              <Icon name={q.icon} size={16} color="var(--color-accent-ink)" />
              {q.text}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** How many steps show before "Show more". */
export const STEPS_SHOWN = 3;

/** The method in one card, steps split by hairlines; past three the next fades and "Show more" opens the rest. */
export function StepCard({ steps }: { steps: string[] }) {
  const [all, setAll] = useState(false);
  const regionId = useId();
  const seconds = steps.map((s) => durationOf(s));
  const total = seconds.reduce<number>((a, b) => a + (b ?? 0), 0);
  const more = steps.length - STEPS_SHOWN;
  const shown = all || more <= 0 ? steps.length : STEPS_SHOWN;

  return (
    <section
      data-testid="recipe-method"
      aria-label="How to Make It"
      className="flex flex-col gap-3"
    >
      <PhoneSectionTitle
        title="How to Make It"
        caption={`${steps.length} ${steps.length === 1 ? "step" : "steps"}${total > 0 ? ` · ${measure(Math.round(total / 60), "min")} timed` : ""}`}
      />
      <div
        data-testid="steps-card"
        className="overflow-hidden rounded-[18px] border border-border-default bg-white"
      >
        <ol id={regionId}>
          {steps.slice(0, shown).map((line, i) => (
            <li
              key={`${i}-${line}`}
              className={i > 0 ? "border-t border-border-divider" : undefined}
            >
              <StepRow number={i + 1} of={steps.length} text={line} seconds={seconds[i]} />
            </li>
          ))}
        </ol>
        {shown < steps.length && (
          <div
            aria-hidden
            data-testid="steps-peek"
            className="pointer-events-none h-10 overflow-hidden border-t border-border-divider [mask-image:linear-gradient(to_bottom,black,transparent)]"
          >
            <StepRow
              number={shown + 1}
              of={steps.length}
              text={steps[shown]}
              seconds={seconds[shown]}
            />
          </div>
        )}
        {more > 0 && (
          <button
            type="button"
            aria-expanded={all}
            aria-controls={regionId}
            aria-label={all ? "Show less" : `Show ${more} more ${more === 1 ? "step" : "steps"}`}
            onClick={() => setAll((v) => !v)}
            className="flex min-h-12 w-full items-center justify-center gap-1 text-[0.8125rem] type-button tracking-normal text-primary focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus"
          >
            {all ? "Show less" : "Show more"}
            <span aria-hidden className={cn("flex", all ? "-rotate-90" : "rotate-90")}>
              <Icon name="chevronRight" size={14} color="currentColor" />
            </span>
          </button>
        )}
      </div>
    </section>
  );
}

function StepRow({
  number,
  of,
  text,
  seconds,
}: {
  number: number;
  of: number;
  text: string;
  seconds: number | null;
}) {
  return (
    <div
      className="flex items-start gap-3 px-3.5 py-3.5"
      aria-label={`Step ${number} of ${of}: ${text}${seconds == null ? "" : ` Timer ${clock(seconds)}`}`}
    >
      <span
        aria-hidden
        className="flex size-6 shrink-0 items-center justify-center rounded-full bg-navy-50 text-[0.8125rem] type-meta leading-none tracking-normal text-primary"
      >
        {number}
      </span>
      <div className="min-w-0 flex-1">
        <p className="detail-body text-text-primary">{text}</p>
        {seconds != null && (
          <p
            aria-hidden
            className="mt-1.5 flex items-center gap-1.5 text-[0.8125rem] leading-[calc(17/13)] type-button tracking-normal text-positive-ink"
          >
            <Icon name="timer" size={14} color="currentColor" />
            {clock(seconds)}
          </p>
        )}
      </div>
    </div>
  );
}

/** Every nutrition figure the catalogue holds for a dish, as a list (Flutter `NutritionList`). */
export function NutritionList({
  calories,
  protein,
  carbs,
  fat,
  carbsEstimated,
  fatEstimated,
}: {
  calories: number;
  protein: number;
  carbs: number | null;
  fat: number | null;
  carbsEstimated?: boolean;
  fatEstimated?: boolean;
}) {
  const shares = macroPercents(protein, carbs ?? 0, fat ?? 0);
  const complete = carbs !== null && fat !== null;
  const rows: [string, string, number | null][] = [
    ["Calories", `${measure(calories, "kcal")}`, null],
    ["Protein", `${measure(protein, "g")}`, complete ? shares.protein : null],
    ["Carbohydrates", carbs === null ? "Unavailable" : `${carbsEstimated ? "~" : ""}${measure(carbs, "g")}${carbsEstimated ? " (est.)" : ""}`, complete ? shares.carbs : null],
    ["Fat", fat === null ? "Unavailable" : `${fatEstimated ? "~" : ""}${measure(fat, "g")}${fatEstimated ? " (est.)" : ""}`, complete ? shares.fat : null],
  ];
  return (
    <section data-testid="recipe-full-nutrition" className="flex flex-col">
      <PhoneSectionTitle title="Full Nutrition" caption="Per Serving" />
      <dl className="mt-2.5 rounded-2xl border border-border-default bg-white px-3.5">
        {rows.map(([name, amount, share], i) => (
          <div
            key={name}
            className={cn(
              "flex min-h-12 items-center py-3",
              i < rows.length - 1 && "border-b border-border-divider",
            )}
          >
            <dt className="detail-body flex-1 text-[0.9375rem] text-brand-navy">{name}</dt>
            <dd className="min-w-[72px] whitespace-nowrap pr-1 text-[0.9375rem] type-row-figure tracking-[-0.2px] tabular-nums text-brand-navy">
              {amount}
            </dd>
            <dd className="detail-meta w-12 text-right text-text-secondary">
              {share === null ? "" : `${share}%`}
            </dd>
          </div>
        ))}
      </dl>
      {complete && (
        <p className="detail-meta mt-1.5 text-[0.75rem] text-text-secondary">
          Percentages are each one’s share of the calories.
        </p>
      )}
    </section>
  );
}

export type InfoTip = { key: string; icon: IconName; label: string; text: string };

/** The guidance note, behind one line. */
export const GUIDANCE_TIP: InfoTip = {
  key: "guidance-note",
  icon: "info",
  label: "General guidance, not medical advice",
  text: "General nutrition guidance, not medical advice. Check with your care team about your own situation, especially around surgery or a medical condition.",
};

/** Notes kept to one short line each; a tap opens the whole note under its line, one at a time (Flutter `InfoTips`). */
export function InfoTips({ tips }: { tips: InfoTip[] }) {
  const [open, setOpen] = useState<string | null>(null);
  const id = useId();
  return (
    <div>
      {tips.map((tip) => {
        const shown = open === tip.key;
        return (
          <div key={tip.key} data-testid={tip.key}>
            <button
              type="button"
              aria-expanded={shown}
              aria-controls={`${id}-${tip.key}`}
              onClick={() => setOpen(shown ? null : tip.key)}
              className="detail-meta flex min-h-11 max-w-full items-center gap-2 rounded-lg text-left text-text-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
            >
              <Icon name={tip.icon} size={14} color="currentColor" />
              <span className="min-w-0">
                {tip.label}
                <span
                  aria-hidden
                  className={cn(
                    "ml-1 inline-flex translate-y-px transition-transform motion-reduce:transition-none",
                    shown && "rotate-90",
                  )}
                >
                  <Icon name="chevronRight" size={12} color="currentColor" />
                </span>
              </span>
            </button>
            <div id={`${id}-${tip.key}`} aria-live="polite">
              {shown && (
                <p className="detail-meta mb-2 rounded-[10px] bg-navy-soft px-3 py-2.5 text-text-primary">
                  {tip.text}
                </p>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
