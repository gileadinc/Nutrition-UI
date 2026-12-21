"use client";

import { cn } from "@/lib/utils";

export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: T[];
  onChange: (v: T) => void;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="grid auto-cols-fr grid-flow-col rounded-full bg-brand-warm-gray p-1"
    >
      {options.map((o) => (
        <button
          key={o}
          type="button"
          role="radio"
          aria-checked={value === o}
          onClick={() => onChange(o)}
          className={cn(
            "tap-44 relative h-9 rounded-full text-[13px] transition-colors",
            value === o
              ? "border border-brand-navy bg-white type-button text-brand-navy"
              : "type-button-secondary text-text-secondary",
          )}
        >
          {o}
        </button>
      ))}
    </div>
  );
}
