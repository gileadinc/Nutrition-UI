import { useId, type ReactNode } from "react";
import { cn } from "@/lib/utils";

const VIOLET = "#6b5ce7";

/** Charts grow on desktop (CSS zoom changes layout size too, so nothing overlaps). */
const BIG = "lg:[zoom:1.35] xl:[zoom:1.6]";

const CARD = "rounded-3xl bg-white p-5 text-text-primary shadow-[0_3px_16px_-4px_rgba(40,60,120,0.2)]";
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
  className,
  children,
}: {
  size: number;
  stroke: number;
  start: number;
  sweep: number;
  stops: [number, string][];
  dir?: "v" | "h";
  track?: string;
  className?: string;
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
    <div className={cn("relative shrink-0", className)} style={{ width: size, height: size }}>
      <svg width={size} height={size} aria-hidden>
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
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} aria-hidden>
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
    <div className="flex gap-[3px]" aria-hidden>
      {Array.from({ length: total }, (_, i) => (
        <span
          key={i}
          className="h-4 min-w-0 flex-1 rounded-[3px]"
          style={{ background: i < filled ? color : "rgba(255,255,255,0.75)" }}
        />
      ))}
    </div>
  );
}

/** The water bottle: a rounded outline with a blue fill level and the design's scale marks. */
function Bottle() {
  const id = useId();
  return (
    <div className="flex items-center gap-3">
      <svg width="76" height="170" viewBox="0 0 76 170" aria-hidden>
        <defs>
          <clipPath id={id}>
            <rect x="8" y="26" width="60" height="140" rx="20" />
          </clipPath>
          <linearGradient id={`${id}w`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#4aa8ff" />
            <stop offset="1" stopColor="#1f6fe8" />
          </linearGradient>
        </defs>
        <rect x="26" y="2" width="24" height="14" rx="4" fill="#2f6bd8" />
        <rect x="30" y="14" width="16" height="14" fill="#cfe2fb" />
        <rect x="8" y="26" width="60" height="140" rx="20" fill="#eaf2ff" stroke="#2f6bd8" strokeWidth="3" />
        <g clipPath={`url(#${id})`}>
          <rect x="6" y="82" width="64" height="86" fill={`url(#${id}w)`} />
          <rect x="16" y="90" width="8" height="60" rx="4" fill="#fff" opacity="0.35" />
        </g>
      </svg>
      <ul className="flex h-[140px] flex-col justify-between pt-3 text-[9px] text-text-neutral-500" aria-hidden>
        {[64, 48, 32, 16].map((n) => (
          <li key={n}>{n}</li>
        ))}
      </ul>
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
    <section id="tracking" className="bg-white pb-24 pt-14 text-brand-navy md:pt-24">
      <div className="mx-auto w-full max-w-[1272px] px-2 md:px-8 xl:w-[84vw] xl:max-w-[2000px] xl:px-0">
        <h2 className="mx-auto max-w-2xl px-3 text-left text-[34px] md:text-center md:max-w-none md:px-0 type-body leading-[1.15] tracking-tight md:text-[clamp(48px,5.8vw,112px)] md:leading-[1.18]">
          <strong className="type-display text-brand-navy">ForkThis!</strong> keeps you on{" "}
          <br className="hidden md:inline" />
          track, all in one app.
        </h2>
        <div className="relative mt-10 md:mt-14">
          <div className="mx-0 overflow-x-auto px-1 pb-6 [scrollbar-width:none] md:mx-0 md:overflow-visible md:p-0">
          <div className="flex w-max items-stretch gap-3 rounded-[2rem] bg-white p-3 shadow-[0_24px_80px_-28px_rgba(27,58,107,0.4)] [zoom:0.72] md:block md:w-auto md:items-start md:[zoom:1]">
            <div className="grid w-[716px] grid-cols-12 gap-3 md:w-auto">
            {/* Protein & macros: rings, the balance dial and today's total. */}
            <div className={cn(CARD, "col-span-8")}>
              <h3 className={TITLE}>Protein &amp; macro tracker</h3>
              <p className={cn(BODY, "mt-1 max-w-md text-xs")}>
                Log meals by photo, barcode, or search and see protein, carbs, and fat fill up as you go.
              </p>
              <div className="mt-5 flex flex-wrap items-start justify-center gap-x-3 gap-y-4 md:flex-nowrap md:justify-between md:gap-1">
                {[
                  { v: "104g", l: "Protein", start: 225, sweep: 252, dir: "h" as const, ink: "#e8590c", stops: [[0, "#ffb866"], [1, "#f26a1b"]] as [number, string][] },
                  { v: "141g", l: "Carbs", start: 0, sweep: 216, dir: "v" as const, ink: "#2fa84f", stops: [[0.1, "#2fb344"], [0.95, "#b5e86a"]] as [number, string][] },
                  { v: "47g", l: "Fat", start: 0, sweep: 162, dir: "v" as const, ink: "#2b3a67", stops: [[0.05, "#6b5ce7"], [0.9, "#a9a8f2"]] as [number, string][] },
                ].map((m) => (
                  <div key={m.l} className={cn("flex flex-col items-center gap-2", BIG)}>
                    <ArcRing size={84} stroke={11} start={m.start} sweep={m.sweep} dir={m.dir} stops={m.stops} track="#f0f1f6">
                      <span className="text-[14px] type-button" style={{ color: m.ink }}>
                        {m.v}
                      </span>
                    </ArcRing>
                    <span className="text-[10px] uppercase tracking-[0.12em] text-text-neutral-400">{m.l}</span>
                  </div>
                ))}
                <div className={cn("flex flex-col items-center", BIG)}>
                  <TickDial size={100} filled={0.82}>
                    <span className="text-[30px] leading-none type-display">82</span>
                    <span className="mt-1 text-[11px]" style={{ color: VIOLET }}>
                      balanced
                    </span>
                  </TickDial>
                  <p className="mt-2 text-[10px] text-text-secondary">Today&apos;s food</p>
                  <p className="text-sm type-button">1,486 kcal</p>
                </div>
              </div>
            </div>

            {/* Water: tall card with the bottle, beside the two stacked cards. */}
            <div className={cn(CARD, "col-span-4 row-span-2")}>
              <h3 className={TITLE}>Water intake</h3>
              <p className={cn(BODY, "mt-1 text-xs")}>
                Staying hydrated supports healthy weight loss by helping your body function efficiently, manage
                hunger cues, and perform at its best.
              </p>
              <div className={cn("mt-5 flex flex-col items-center", BIG)}>
                <Bottle />
                <p className="mt-4 text-xl type-display">1,450 ml</p>
              </div>
            </div>

            <div className={cn(CARD, "flex items-center justify-between gap-4 col-span-8")}>
              <div>
                <h3 className={TITLE}>Calorie goal for the Day</h3>
                <p className={cn(BODY, "mt-1 max-w-xs text-xs")}>
                  A <strong className="font-semibold text-text-primary">calorie goal</strong> is the number of
                  calories you aim to eat each day to lose, maintain, or gain weight. Determined by factors such
                  as age, height, weight, activity level, and individual goals.
                </p>
              </div>
              <ArcRing className={BIG} size={84} stroke={12} start={235} sweep={235} dir="h" stops={[[0.1, "#ffb066"], [0.9, "#f26a1b"]]} track="#f1f2f6">
                <span className="text-[22px] leading-none type-display" style={{ color: "var(--color-accent)" }}>
                  104
                </span>
                <span className="text-[10px] text-text-secondary">Kcal</span>
              </ArcRing>
            </div>

            <div className="rounded-3xl bg-gradient-to-b from-[#e8690c] via-[#f58a1f] to-[#fde0c4] p-5 text-white col-span-6">
              <h3 className="text-xl type-button">TDEE calculator</h3>
              <p className="mt-2 text-xs leading-relaxed type-meta text-white/95">
                A TDEE calculator estimates your Total Daily Energy Expenditure- the approximate number of
                calories, your body burns each day based on factors like your age, height, weight, sex, and
                activity level.
              </p>
              <p className="mt-6 text-[11px] text-white/90">Daily energy expenditure</p>
              <p className="mt-1 text-4xl type-display">2,240</p>
              <p className="mt-1 text-[10px] text-white/90">Estimated calories per day</p>
              <div className="mt-4">
                <Segments filled={14} total={30} color="#b9610f" />
              </div>
            </div>

            <div className="rounded-3xl bg-gradient-to-b from-[#3fbf6a] via-[#7fd69a] to-[#e3f6e9] p-5 text-white col-span-6">
              <h3 className="text-xl type-button">BMI calculator</h3>
              <p className="mt-2 text-xs leading-relaxed type-meta text-white/95">
                Use our BMI calculator as a simple tool to track changes over time, stay accountable, and
                measure progress along the way.
              </p>
              <p className="mt-6 text-[11px] text-white/90">Body mass index</p>
              <p className="mt-1 text-4xl type-display">24.1</p>
              <p className="mt-1 text-[10px] text-white/90">Within the healthy range</p>
              <div className="mt-4">
                <Segments filled={14} total={30} color="#16a34a" />
              </div>
              <div className="mt-3 flex gap-2 text-[10px] text-[#0f6b34]">
                <span className="rounded-full bg-white/80 px-2.5 py-1">−3.2 since start</span>
                <span className="rounded-full bg-white/80 px-2.5 py-1">Goal 23</span>
              </div>
            </div>

            </div>
            {/* Last column of the sideways scroll on a phone: Medication + Movement on row 1, Calories + Breakfast on row 2. On iPad/desktop it is the original bottom row. */}
            <div className="grid w-[480px] grid-cols-6 gap-3 md:content-start md:mt-3 md:w-auto md:grid-cols-12">
            <div className={cn(CARD, "col-span-3")}>
              <h3 className={TITLE}>Medication tracker</h3>
              <p className={cn(BODY, "mt-1 text-xs")}>
                GLP-1 and Peptide calendars with reminders, so you don&apos;t forget your next dose!
              </p>
              <p className={cn(LABEL, "mt-5 text-xs")}>Fri</p>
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
                      "mx-auto flex h-8 w-full max-w-9 items-center justify-center rounded-full",
                      i === 0 && "bg-navy-100 text-text-neutral-500",
                      (i === 1 || (i >= 2 && d >= 10 && d <= 12)) && "bg-accent-graphic text-white type-button",
                    )}
                  >
                    {d}
                  </span>
                ))}
              </div>
            </div>

            <div className={cn(CARD, "col-span-3")}>
              <h3 className={TITLE}>Movement goals</h3>
              <p className={cn(BODY, "mt-1 text-xs")}>Set a goal and track your daily progress.</p>
              <div className="mt-5 flex justify-center">
                <ArcRing className={BIG} size={150} stroke={18} start={215} sweep={265} dir="h" stops={[[0.1, "#ffb066"], [0.9, "#f26a1b"]]} track="#f1f2f6">
                  <span className="text-4xl type-display" style={{ color: "var(--color-accent)" }}>
                    72<span className="text-xl">%</span>
                  </span>
                </ArcRing>
              </div>
              <div className="mt-3 flex gap-5 text-xs text-text-neutral-500">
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
            </div>

            <div className="flex flex-col gap-3 col-span-6">
              <div className={CARD}>
                <p className="text-[13px] type-meta text-text-secondary">Calories by meal</p>
                <p className="mt-3 flex items-baseline gap-3">
                  <span className="text-4xl tracking-[-0.04em] type-display">1,194</span>
                  <span className="text-[13px] type-meta text-text-secondary">kcal</span>
                  <span className="-ml-1 text-xs type-meta text-text-neutral-400">avg/day</span>
                </p>
                <div className="mt-5 flex gap-1" aria-hidden>
                  {MEALS.map((m) => (
                    <span key={m.label} className="h-7 min-w-0 rounded-[9px]" style={{ flex: `${m.w} 1 0`, background: m.color }} />
                  ))}
                </div>
                <ul className="mt-5 space-y-[7px] text-[13px]">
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
              <div className={CARD}>
                <h3 className={cn(TITLE, "text-lg")}>Breakfast, lunch, dinner tracker</h3>
                <p className={cn(BODY, "mt-1 text-xs")}>2 of 3 meals logged · Dinner incomplete</p>
                <ul className="mt-4 space-y-2">
                  {LOGGED.map((m) => (
                    <li key={m.tag} className="flex items-center gap-3 rounded-2xl bg-navy-soft px-4 py-3">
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
              </div>
            </div>
            </div>
          </div>
          </div>
          {/* The design fades the panel out at the bottom (iPad and desktop; on a phone the second page is a screen of its own). */}
          <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 hidden h-1/4 md:block rounded-b-[2rem] bg-gradient-to-t from-white via-white/85 to-transparent" />
        </div>
      </div>
    </section>
  );
}
