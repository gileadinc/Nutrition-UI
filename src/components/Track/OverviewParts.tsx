/** Small charts for the LogThis! overview cards. */
import { cn } from "@/lib/utils";

/** A half-circle gauge: how much of a goal or limit has been used. */
export function HalfGauge({ value, target, color, label, children }: { value: number; target: number; color: string; label: string; children: React.ReactNode }) {
  const share = target > 0 ? Math.min(1, value / target) : 0;
  return (
    <div role="img" aria-label={label} className="relative mx-auto w-full max-w-[10rem]">
      <svg viewBox="0 0 100 56" aria-hidden className="w-full">
        <path d="M8 50a42 42 0 0 1 84 0" fill="none" stroke={color} strokeOpacity={0.18} strokeWidth={9} strokeLinecap="round" />
        {share > 0 && (
          <path d="M8 50a42 42 0 0 1 84 0" fill="none" stroke={color} strokeWidth={9} strokeLinecap="round" pathLength={100} strokeDasharray={`${share * 100} 100`} />
        )}
      </svg>
      <div className="absolute inset-x-0 bottom-0 text-center">{children}</div>
    </div>
  );
}

export interface WeekPoint {
  /** One letter under the column. */
  label: string;
  /** `null` when nothing was recorded that day. */
  value: number | null;
}

/** Seven columns against a dashed goal line, the last one (today) highlighted. */
export function WeekColumns({ points, goal, color, unit, label, min = 0 }: { points: WeekPoint[]; goal?: number; color: string; unit: string; label: string; /** Where the columns start, for readings that never near zero. */ min?: number }) {
  const max = Math.max(goal ?? 0, ...points.map((p) => p.value ?? 0), 1) * (min ? 1 : 1.15) + (min ? 1 : 0);
  const height = (v: number | null) => (v === null ? 0 : ((v - min) / (max - min)) * 100);
  return (
    <div role="img" aria-label={`${label}: ${points.map((p) => `${p.label} ${p.value === null ? "not recorded" : `${p.value} ${unit}`}`).join(", ")}`} className="flex h-full min-h-20 flex-col">
      <div className="relative flex min-h-0 flex-1 items-end gap-1">
        {!!goal && <span aria-hidden className="absolute inset-x-0 border-t border-dashed border-text-neutral-400" style={{ bottom: `${height(goal)}%` }} />}
        {points.map((p, i) => (
          <span key={i} className={cn("flex h-full flex-1 items-end rounded-t-md", i === points.length - 1 && "bg-navy-soft")}>
            <span className="w-full rounded-t-md" style={{ height: `${height(p.value)}%`, backgroundColor: color, opacity: i === points.length - 1 ? 1 : 0.55 }} />
          </span>
        ))}
      </div>
      <div aria-hidden className="mt-1 flex gap-1 text-[10px] text-text-secondary">
        {points.map((p, i) => (
          <span key={i} className={cn("flex-1 text-center", i === points.length - 1 && "font-semibold text-brand-navy")}>
            {p.label}
          </span>
        ))}
      </div>
    </div>
  );
}

export interface StackedPoint {
  label: string;
  parts: { name: string; value: number; color: string }[];
}

/** A column per day, split into its parts, against a dashed goal line. */
export function StackedWeek({ points, goal, unit, selected, onSelect }: { points: StackedPoint[]; goal: number; unit: string; selected: number; onSelect: (i: number) => void }) {
  const total = (p: StackedPoint) => p.parts.reduce((s, x) => s + x.value, 0);
  const max = Math.max(goal, ...points.map(total), 1) * 1.15;
  return (
    <div className="relative flex h-full items-stretch gap-2">
      {goal > 0 && (
        <span aria-hidden className="pointer-events-none absolute inset-x-0 border-t border-dashed border-text-neutral-400" style={{ bottom: `calc(1.25rem + (100% - 1.25rem) * ${goal / max})` }}>
          <span className="absolute -top-4 left-0 text-[10px] text-text-secondary">
            Goal {Math.round(goal).toLocaleString("en-US")} {unit}
          </span>
        </span>
      )}
      {points.map((p, i) => (
        <button
          key={i}
          type="button"
          aria-pressed={selected === i}
          aria-label={`${p.label}: ${Math.round(total(p)).toLocaleString("en-US")} ${unit}`}
          title={p.parts.map((x) => `${x.name} ${Math.round(x.value)}`).join(", ")}
          onClick={() => onSelect(i)}
          className={cn("flex min-w-0 flex-1 flex-col rounded-lg", selected === i && "bg-navy-soft")}
        >
          <span className="flex min-h-0 flex-1 flex-col-reverse items-center">
            {p.parts.map((x) => (
              <span key={x.name} className="w-1/2 max-w-8 first:rounded-b-md last:rounded-t-md" style={{ height: `${(x.value / max) * 100}%`, backgroundColor: x.color, opacity: selected === i ? 1 : 0.6 }} />
            ))}
          </span>
          <span className={cn("h-5 text-center text-[10px] leading-5", selected === i ? "font-semibold text-brand-navy" : "text-text-secondary")}>{p.label}</span>
        </button>
      ))}
    </div>
  );
}

/** Goal rings, outermost first: thick round-capped arcs on tracks tinted from their own colour. */
export function TonalRings({ rows, size, label, children }: { rows: { key: string; value: number; target: number; fill: string }[]; size: number; label: string; children?: React.ReactNode }) {
  const gap = 4;
  const stroke = Math.min(17, (size / 2 - size * 0.18) / Math.max(1, rows.length) - gap);
  const c = size / 2;
  return (
    <div role="img" aria-label={label} className="relative mx-auto shrink-0" style={{ width: size, height: size }}>
      <svg aria-hidden viewBox={`0 0 ${size} ${size}`} className="size-full -rotate-90">
        {rows.map((r, i) => {
          const radius = c - stroke / 2 - i * (stroke + gap);
          const around = 2 * Math.PI * radius;
          const share = r.target > 0 ? Math.min(1, Math.max(0, r.value / r.target)) : 0;
          return (
            <g key={r.key} fill="none" strokeWidth={stroke}>
              <circle cx={c} cy={c} r={radius} stroke={`color-mix(in srgb, ${r.fill} 18%, white)`} />
              {share > 0 && <circle cx={c} cy={c} r={radius} stroke={r.fill} strokeLinecap="round" strokeDasharray={`${share * around} ${around}`} />}
            </g>
          );
        })}
      </svg>
      <div aria-hidden className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center leading-none">{children}</div>
    </div>
  );
}
