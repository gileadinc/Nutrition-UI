"use client";

import { cn } from "@/lib/utils";

/**
 * The ForkThis! assistant's face (forkthis-web `AssistantMark`): three orbits in navy, brown and
 * orange with a bead on each, on a soft orange disc. `onDark` gives it a white disc; `animated`
 * turns it slowly.
 */
const T = 0.18;
const R = 46;
const ORBITS = ["var(--color-primary)", "var(--color-graphic)", "var(--color-accent)"].map(
  (color, i) => {
    const angle = T * 2 * Math.PI * (i % 2 === 0 ? 1 : -1) + i * 2.1;
    return {
      color,
      turn: (T + i / 3) * 180,
      x: 50 + Math.cos(angle) * R,
      y: 50 + Math.sin(angle) * R * 0.42,
    };
  },
);

export function AssistantMark({
  size = 40,
  animated = false,
  onDark = false,
  className,
}: {
  size?: number;
  animated?: boolean;
  onDark?: boolean;
  className?: string;
}) {
  const box = size * 0.86;
  const stroke = Math.max(100 / box, 100 / 30);
  return (
    <span
      aria-hidden
      data-assistant-mark
      data-animated={animated}
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full",
        onDark ? "bg-white" : "bg-accent-soft",
        className,
      )}
      style={{ width: size, height: size }}
    >
      <svg
        viewBox="0 0 100 100"
        width={box}
        height={box}
        className={cn(
          "overflow-visible",
          animated && "motion-safe:animate-[assistant-swirl_14s_linear_infinite]",
        )}
      >
        {ORBITS.map((o) => (
          <g key={o.color} transform={`rotate(${o.turn} 50 50)`}>
            <ellipse
              cx="50"
              cy="50"
              rx={R}
              ry={R * 0.42}
              fill="none"
              stroke={o.color}
              strokeOpacity=".8"
              strokeWidth={stroke}
            />
            <circle cx={o.x} cy={o.y} r={stroke * 1.6} fill={o.color} />
          </g>
        ))}
      </svg>
    </span>
  );
}
