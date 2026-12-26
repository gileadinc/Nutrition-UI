"use client";

import { useId, useState, type ReactNode } from "react";
import { Icon, type IconName } from "@/components/Icon";
import { meloActions, useMeloContext } from "@/lib/melo";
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

// Muted slate, sand and clay: the numbers lead, not the colour (#77).
const BENTO = {
  Protein: "var(--color-bento-protein)",
  Carbs: "var(--color-bento-carbs)",
  Fat: "var(--color-bento-fat)",
} as const;
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

type Macro = { name: keyof typeof BENTO; grams: number; share: number };

export type MacroGoals = { protein: number; carbs: number; fat: number; own: boolean };

/** Calories on an outlined card, then one tile per macro sized by its share. */
export function MacroBento({
  unit,
  calories,
  protein,
  carbs,
  fat,
  note,
  goals,
}: {
  unit: "order" | "serving";
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  note?: ReactNode;
  goals?: MacroGoals;
}) {
  const share = macroPercents(protein, carbs, fat);
  const macros: Macro[] = [
    { name: "Protein", grams: protein, share: share.protein },
    { name: "Carbs", grams: carbs, share: share.carbs },
    { name: "Fat", grams: fat, share: share.fat },
  ];
  const [big, second, third] = [...macros].sort((a, b) => b.share - a.share);
  const wide = clamp(big.share / 100, 0.46, 0.58);
  const rest = second.share + third.share;
  const upper = goals || rest === 0 ? 0.5 : clamp(second.share / rest, 0.43, 0.57);
  const dailyCaption = goals ? (goals.own ? "of your daily goal" : "of a typical day") : undefined;
  const bigCaption = goals ? "of your calories" : "of calories";
  const ofDay = (m: Macro) => {
    if (!goals) return m.share;
    const g = m.name === "Protein" ? goals.protein : m.name === "Carbs" ? goals.carbs : goals.fat;
    return g <= 0 ? 0 : Math.round((m.grams * 100) / g);
  };
  const spoken = (m: Macro) =>
    `${m.name} ${m.grams} grams, ${!goals || m === big ? `${m.share} percent ${bigCaption}` : `${ofDay(m)} percent ${dailyCaption}`}`;
  const label = `Nutrition per ${unit}: ${measure(calories, "kcal")}. ${macros.map(spoken).join(". ")}.`;

  return (
    <div data-testid="macro-bento" role="group" aria-label={label} className="flex flex-col gap-2">
      <div className="rounded-[18px] border border-border-divider bg-white px-4 py-3.5">
        <p aria-hidden className="flex flex-wrap items-baseline">
          <span>
            <span className="text-[1.75rem] type-row-figure leading-8 tracking-[-1.1px] tabular-nums text-primary">
              {calories.toLocaleString("en-US")}
            </span>
            <span className="text-[0.8125rem] type-meta tracking-[-0.3px] text-text-secondary">
              kcal
            </span>
          </span>
          <span className="ml-2 text-[0.8125rem] type-meta tracking-[-0.3px] text-text-secondary">
            per {unit}
          </span>
        </p>
        {note && (
          <div className="mt-1.5 text-[0.8125rem] type-meta tracking-[-0.3px] text-text-secondary">
            {note}
          </div>
        )}
      </div>
      <div aria-hidden className={cn("flex gap-2", goals ? "h-44" : "h-36")}>
        <div style={{ width: `calc((100% - 8px) * ${wide})` }}>
          <BentoTile macro={big} share={big.share} caption={bigCaption} tall />
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <div style={{ height: `calc((${goals ? "176px" : "144px"} - 8px) * ${upper})` }}>
            <BentoTile macro={second} share={ofDay(second)} caption={dailyCaption} />
          </div>
          <div className="min-h-0 flex-1">
            <BentoTile macro={third} share={ofDay(third)} caption={dailyCaption} />
          </div>
        </div>
      </div>
    </div>
  );
}

function BentoTile({
  macro,
  share,
  caption,
  tall = false,
}: {
  macro: Macro;
  share: number;
  caption?: string;
  tall?: boolean;
}) {
  return (
    <div
      data-testid={`bento-${macro.name.toLowerCase()}`}
      className={cn(
        "flex h-full flex-col overflow-hidden rounded-[18px] px-3.5",
        tall ? "justify-end py-3.5" : "justify-center py-2",
      )}
      style={{ backgroundColor: BENTO[macro.name] }}
    >
      <span
        className={cn(
          "type-row-figure tabular-nums text-primary",
          tall
            ? "text-[1.75rem] leading-8 tracking-[-1.1px]"
            : "text-[1.0625rem] leading-[21px] tracking-[-0.7px]",
        )}
      >
        {share}%
      </span>
      {caption && (
        <span className="text-[0.75rem] leading-4 type-meta tracking-[-0.3px] text-text-secondary">
          {caption}
        </span>
      )}
      <span
        className={cn(
          "text-[0.8125rem] type-item-title tracking-[-0.3px] text-text-primary",
          tall && "mt-2",
        )}
      >
        {macro.name} {measure(macro.grams, "g")}
      </span>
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
}: {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
}) {
  const shares = macroPercents(protein, carbs, fat);
  const rows: [string, string, number | null][] = [
    ["Calories", `${measure(calories, "kcal")}`, null],
    ["Protein", `${measure(protein, "g")}`, shares.protein],
    ["Carbohydrates", `${measure(carbs, "g")}`, shares.carbs],
    ["Fat", `${measure(fat, "g")}`, shares.fat],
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
            <dd className="w-[72px] text-[0.9375rem] type-row-figure tracking-[-0.2px] tabular-nums text-brand-navy">
              {amount}
            </dd>
            <dd className="detail-meta w-12 text-right text-text-secondary">
              {share === null ? "" : `${share}%`}
            </dd>
          </div>
        ))}
      </dl>
      <p className="detail-meta mt-1.5 text-[0.75rem] text-text-secondary">
        Percentages are each one’s share of the calories.
      </p>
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
