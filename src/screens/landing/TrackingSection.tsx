import { useId, type ReactNode } from "react";
import { cn } from "@/lib/utils";

const VIOLET = "#6b5ce7";
const BLUE = "#3b82f6";

const CARD = "rounded-3xl bg-white p-5 text-text-primary";
const LABEL = "text-sm type-meta text-text-secondary";
const TITLE = "text-base type-button";
const BODY = "text-sm type-meta text-text-secondary";

/**
 * A thick arc with a colour gradient and round ends, like the design's rings. Angles are in degrees,
 * clockwise from 12 o'clock. `dir` is the direction of the gradient across the circle (v: top to
 * bottom, h: left to right); `track` draws the pale full circle underneath.
 */
function ArcRing({
  size,
  stroke,
  start,
  sweep,
  stops,
  dir = "v",
  track,
  children,
}: {
  size: number;
  stroke: number;
  start: number;
  sweep: number;
  stops: [number, string][];
  dir?: "v" | "h";
  track?: string;
  children?: ReactNode;
}) {
  const id = useId();
  const r = (size - stroke) / 2;
  const c = size / 2;
  const pt = (deg: number) => {
    const t = (deg * Math.PI) / 180;
    return [c + r * Math.sin(t), c - r * Math.cos(t)];
  };
  const [x1, y1] = pt(start);
  const [x2, y2] = pt(start + sweep);
  const d = `M${x1} ${y1} A${r} ${r} 0 ${sweep > 180 ? 1 : 0} 1 ${x2} ${y2}`;
  return (
    <div className="relative aspect-square max-w-full shrink-0" style={{ width: size }}>
      <svg viewBox={`0 0 ${size} ${size}`} className="size-full" aria-hidden>
        <defs>
          <linearGradient
            id={id}
            gradientUnits="userSpaceOnUse"
            x1={0}
            y1={0}
            x2={dir === "h" ? size : 0}
            y2={dir === "v" ? size : 0}
          >
            {stops.map(([o, col]) => (
              <stop key={o} offset={o} stopColor={col} />
            ))}
          </linearGradient>
        </defs>
        {track && (
          <circle
            cx={c}
            cy={c}
            r={r}
            fill="none"
            stroke={track}
            strokeWidth={stroke}
            style={{ filter: "drop-shadow(0 1px 3px rgba(40,50,90,0.14))" }}
          />
        )}
        <path d={d} fill="none" stroke={`url(#${id})`} strokeWidth={stroke} strokeLinecap="round" />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">{children}</div>
    </div>
  );
}

/** The "balanced" dial: a ring of ticks, purple to blue, with the last part left unfilled. */
function TickDial({ size, filled, children }: { size: number; filled: number; children?: ReactNode }) {
  const N = 52;
  const c = size / 2;
  const R = c - 2;
  const lens = [10, 6, 8, 5, 9, 7];
  const lerp = (a: number, b: number, t: number) => Math.round(a + (b - a) * t);
  const done = Math.round(N * filled);
  return (
    <div className="relative aspect-square max-w-full shrink-0" style={{ width: size }}>
      <svg viewBox={`0 0 ${size} ${size}`} className="size-full" aria-hidden>
        {Array.from({ length: N }, (_, i) => {
          const a = ((205 + (i * 360) / N) * Math.PI) / 180;
          const r1 = R - lens[i % lens.length];
          const t = i / Math.max(1, done - 1);
          const col =
            i < done
              ? `rgb(${lerp(155, 58, t)},${lerp(108, 140, t)},${lerp(240, 255, t)})`
              : "#e3e6ef";
          return (
            <line
              key={i}
              x1={c + r1 * Math.sin(a)}
              y1={c - r1 * Math.cos(a)}
              x2={c + R * Math.sin(a)}
              y2={c - R * Math.cos(a)}
              stroke={col}
              strokeWidth={2.2}
              strokeLinecap="round"
            />
          );
        })}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">{children}</div>
    </div>
  );
}

function Segments({
  filled,
  total = 22,
  color,
}: {
  filled: number;
  total?: number;
  color: string;
}) {
  return (
    <div className="flex gap-[3px] rounded-2xl bg-white/35 p-3" aria-hidden>
      {Array.from({ length: total }, (_, i) => (
        <span
          key={i}
          className="h-12 min-w-0 flex-1 rounded-full"
          style={{ background: i < filled ? color : "#ecebe5" }}
        />
      ))}
    </div>
  );
}

const CAL_DAYS = [29, 30, ...Array.from({ length: 19 }, (_, i) => i + 1)];

const MEALS = [
  { label: "Breakfast", value: "289 · 24%", color: "var(--color-accent-graphic)", w: 87 },
  { label: "Lunch", value: "444 · 37%", color: "#06a098", w: 242 },
  { label: "Dinner", value: "461 · 39%", color: "var(--color-brand-navy)", w: 242 },
];

const LOGGED = [
  {
    tag: "Breakfast",
    tagClass: "bg-text-primary",
    text: "Chick-fil-A breakfast breakfast sandwich hack",
  },
  { tag: "Lunch", tagClass: "bg-accent", text: "a logged meal" },
  { tag: "Dinner", tagClass: "bg-text-primary", text: "incomplete" },
];

export function TrackingSection() {
  return (
    <section
      id="tracking"
      className="relative overflow-hidden rounded-t-[3rem] bg-gradient-to-b from-[#1b3a6b] via-[#1d5a86] to-teal-500 pb-24 pt-14 text-white md:rounded-t-[4rem] md:pt-24"
    >
      <div className="mx-auto w-full max-w-[1272px] px-2 md:px-8 xl:w-[84vw] xl:max-w-[2000px] xl:px-0">
        <h2 className="mx-auto max-w-2xl px-3 text-center text-[34px] md:max-w-none md:px-0 type-body leading-[1.15] tracking-tight md:text-[clamp(48px,5.8vw,112px)] md:leading-[1.18]">
          <strong className="type-display">ForkThis!</strong> keeps you on{" "}
          <br className="hidden md:inline" />
          track, all in one app.
        </h2>
        <div className="mt-10 grid grid-cols-[minmax(0,1fr)] gap-3 rounded-[2rem] bg-white/20 p-2 md:mt-14 md:grid-cols-12 md:p-3">
          <div className={cn(CARD, "md:col-span-6")}>
            <h3 className={TITLE}>Protein &amp; macro tracker</h3>
            <p className={cn(BODY, "mt-1 max-w-md text-xs")}>
              Search recipes and hacks or add your own meal, and see protein, carbs, and fat fill up
              as you go.
            </p>
            <p className={cn(LABEL, "mt-8")}>Today&apos;s food</p>
            <p className="mt-1 text-3xl type-display">1,486 kcal</p>
            <div className="mt-4 grid grid-cols-[96fr_96fr_96fr_108fr] items-start gap-2 md:gap-1">
              {[
                { v: "104g", l: "Protein", start: 225, sweep: 252, dir: "h" as const, ink: "#e8590c", stops: [[0, "#ffb866"], [1, "#f26a1b"]] as [number, string][] },
                { v: "141g", l: "Carbs", start: 0, sweep: 216, dir: "v" as const, ink: "#2fa84f", stops: [[0.1, "#2fb344"], [0.95, "#b5e86a"]] as [number, string][] },
                { v: "47g", l: "Fat", start: 0, sweep: 162, dir: "v" as const, ink: "#2b3a67", stops: [[0.05, "#6b5ce7"], [0.9, "#a9a8f2"]] as [number, string][] },
              ].map((m) => (
                <div key={m.l} className="flex min-w-0 flex-col items-center gap-2">
                  <ArcRing
                    size={96}
                    stroke={12}
                    start={m.start}
                    sweep={m.sweep}
                    dir={m.dir}
                    stops={m.stops}
                    track="#f0f1f6"
                  >
                    <span className="text-[15px] type-button" style={{ color: m.ink }}>
                      {m.v}
                    </span>
                  </ArcRing>
                  <span className="text-[10px] uppercase tracking-[0.12em] text-text-neutral-400">
                    {m.l}
                  </span>
                </div>
              ))}
              <div className="flex min-w-0 justify-center">
                <TickDial size={108} filled={0.82}>
                  <span className="text-[26px] leading-none type-display lg:text-[34px]">82</span>
                  <span className="mt-1 text-[10px] lg:text-xs" style={{ color: VIOLET }}>
                    balanced
                  </span>
                </TickDial>
              </div>
            </div>
          </div>

          <div className={cn(CARD, "md:col-span-3")}>
            <h3 className={TITLE}>Calorie goal for the Day</h3>
            <p className={cn(BODY, "mt-1 text-xs")}>
              A <strong className="font-semibold text-text-primary">calorie goal</strong> is the number of calories you aim to eat each day to lose, maintain, or gain weight. Determined by factors such as age, height, weight, activity level, and individual goals.
            </p>
            <div className="mt-6 flex justify-center">
              <ArcRing
                size={170}
                stroke={20}
                start={285}
                sweep={245}
                stops={[[0.55, "#0a3d9b"], [0.95, "#b7cdfb"]]}
                track="#eceef4"
              >
                <span className="text-[40px] type-display text-brand-navy">56%</span>
              </ArcRing>
            </div>
          </div>

          <div className={cn(CARD, "md:col-span-3")}>
            <h3 className={TITLE}>Water intake</h3>
            <p className={cn(BODY, "mt-1 text-xs")}>
              Staying hydrated supports healthy weight loss by helping your body function
              efficiently, manage hunger cues, and perform at its best.
            </p>
            <div className="mt-6 flex justify-center">
              <ArcRing
                size={170}
                stroke={22}
                start={225}
                sweep={270}
                stops={[[0, "#3b78ff"], [1, "#3b78ff"]]}
              >
                <span className="text-[18px] leading-tight type-display text-brand-navy lg:text-[24px]">1,450 ml</span>
                <span className="text-[13px]" style={{ color: BLUE }}>
                  73% complete
                </span>
              </ArcRing>
            </div>
          </div>

          <div className={cn(CARD, "md:col-span-3")}>
            <p className={LABEL}>Fri</p>
            <p className="text-3xl type-body">Oct 10</p>
            <p className="mt-1 text-[10px] uppercase tracking-wider text-accent">Next dose</p>
            <div className="mt-3 grid grid-cols-7 gap-y-1 text-center text-xs">
              {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => (
                <span key={i} className="pb-1 text-[10px] text-text-neutral-400">
                  {d}
                </span>
              ))}
              {CAL_DAYS.map((d, i) => (
                <span
                  key={i}
                  className={cn(
                    "mx-auto flex h-8 w-9 items-center justify-center rounded-full",
                    i === 0 && "bg-navy-100 text-text-neutral-500",
                    (i === 1 || (i >= 2 && d >= 10 && d <= 12)) && "bg-accent-graphic text-white type-button",
                  )}
                >
                  {d}
                </span>
              ))}
            </div>
            <h3 className={cn(TITLE, "mt-4")}>Medication tracker</h3>
            <p className={cn(BODY, "mt-1")}>
              GLP-1 and Peptide calendars with reminders, so you don&apos;t forget your next dose!
            </p>
          </div>

          <div className={cn(CARD, "md:col-span-3")}>
            <div className="flex justify-center">
              <ArcRing
                size={170}
                stroke={20}
                start={215}
                sweep={265}
                dir="h"
                stops={[[0.1, "#ffb066"], [0.9, "#f26a1b"]]}
                track="#f1f2f6"
              >
                <span className="text-4xl type-display" style={{ color: "var(--color-accent)" }}>
                  72<span className="text-xl">%</span>
                </span>
              </ArcRing>
            </div>
            <div className="mt-2 flex gap-5 text-xs text-text-neutral-500">
              <div>
                Duration
                <p className="text-lg type-button text-accent">36m</p>
              </div>
              <div>
                Energy
                <p className="text-lg type-button text-accent">
                  312 <span className="text-xs">kcal</span>
                </p>
              </div>
            </div>
            <h3 className={cn(TITLE, "mt-4")}>Movement goals</h3>
            <p className={cn(BODY, "mt-1 text-xs")}>Set a goal and track your daily progress.</p>
          </div>

          <div className="rounded-3xl bg-gradient-to-b from-[#0ecf47] via-[#5fdc8b] to-[#e3f8ea] p-5 text-white md:col-span-3">
            <p className="text-sm type-meta">Body mass index</p>
            <p className="mt-2 text-5xl type-display">24.1</p>
            <p className="mt-3 text-sm type-meta">Within the healthy range</p>
            <div className="mt-2">
              <Segments filled={15} color="#19c348" />
            </div>
            <div className="mt-2 flex justify-between text-xs text-teal-800">
              <span>−3.2 since start</span>
              <span>Goal 23</span>
            </div>
            <h3 className="mt-4 text-base type-button text-text-primary">BMI calculator</h3>
            <p className="mt-1 text-sm type-meta text-text-secondary">
              Use our BMI calculator as a simple tool to track changes over time, stay accountable,
              and measure progress along the way.
            </p>
          </div>

          <div className="rounded-3xl bg-gradient-to-b from-[#0aa39e] via-[#4ce6d8] to-[#e6fffb] p-5 text-white md:col-span-3">
            <p className="text-sm type-meta">Daily energy expenditure</p>
            <p className="mt-2 text-5xl type-display">2,240</p>
            <p className="mt-3 text-sm type-meta">Estimated calories per day</p>
            <div className="mt-2">
              <Segments filled={15} color="#00b6b0" />
            </div>
            <h3 className="mt-6 text-base type-button text-text-primary">TDEE calculator</h3>
            <p className="mt-1 text-sm type-meta text-text-secondary">
              A TDEE calculator estimates your Total Daily Energy Expenditure- the approximate
              number of calories, your body burns each day based on factors like your age, height,
              weight, sex, and activity level.
            </p>
          </div>

          <div className={cn(CARD, "md:col-span-7 md:p-8")}>
            <p className="text-[13px] type-meta text-text-secondary">Calories by meal</p>
            <p className="mt-5 flex items-baseline gap-3 md:mt-6">
              <span className="text-5xl tracking-[-0.04em] type-display">1,194</span>
              <span className="text-[13px] type-meta text-text-secondary">kcal</span>
              <span className="-ml-1 text-xs type-meta text-text-neutral-400">avg/day</span>
            </p>
            <div className="mt-7 flex gap-1 md:mt-9" aria-hidden>
              {MEALS.map((m) => (
                <span
                  key={m.label}
                  className="h-8 min-w-0 rounded-[9px]"
                  style={{ flex: `${m.w} 1 0`, background: m.color }}
                />
              ))}
            </div>
            <ul className="mt-8 space-y-[7px] text-[13px] md:mt-10">
              {MEALS.map((m) => (
                <li key={m.label} className="grid grid-cols-[48%_1fr] items-center">
                  <span className="flex items-center gap-2 text-text-secondary">
                    <span className="size-2.5 rounded-[3px]" style={{ background: m.color }} />
                    {m.label}
                  </span>
                  <span className="text-text-primary">{m.value}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className={cn(CARD, "md:col-span-5")}>
            <ul className="space-y-2">
              {LOGGED.map((m) => (
                <li key={m.tag} className="flex items-center gap-3 rounded-2xl bg-navy-soft px-4 py-3.5">
                  <span
                    className={cn(
                      "inline-block shrink-0 rounded-full px-3 py-1.5 text-[10px] uppercase tracking-[0.12em] text-white",
                      m.tagClass,
                    )}
                  >
                    {m.tag}
                  </span>
                  <p className="min-w-0 text-[13px] type-item-title">{m.text}</p>
                </li>
              ))}
            </ul>
            <h3 className={cn(TITLE, "mt-5 text-lg")}>Breakfast, lunch, dinner tracker</h3>
            <p className={cn(BODY, "mt-1")}>2 of 3 meals logged · Dinner incomplete</p>
          </div>
        </div>
      </div>
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-gradient-to-b from-transparent to-white/90 backdrop-blur-md md:h-56"
      />
    </section>
  );
}
