"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface RowAction {
  label: string;
  onSelect: () => void;
  icon: ReactNode;
  danger?: boolean;
}

/** The "⋯" menu on a row. Placed with `fixed` so the table's sideways scroll does not clip it. */
export function RowMenu({ label, actions }: { label: string; actions: RowAction[] }) {
  const [at, setAt] = useState<{ top: number; right: number } | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!at) return;
    const close = () => setAt(null);
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) close();
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
    };
  }, [at]);

  return (
    <div ref={ref} className="inline-flex">
      <button
        type="button"
        aria-label={label}
        aria-expanded={!!at}
        onClick={(e) => {
          const box = e.currentTarget.getBoundingClientRect();
          // Open upwards when there is no room below.
          const height = actions.length * 40 + 8;
          const top = box.bottom + height + 4 > window.innerHeight ? box.top - height - 4 : box.bottom + 4;
          setAt(at ? null : { top, right: window.innerWidth - box.right });
        }}
        className="grid size-11 place-items-center rounded-full text-lg font-bold leading-none text-text-secondary hover:bg-navy-soft focus-visible:outline-2 focus-visible:outline-focus"
      >
        <span aria-hidden>⋯</span>
      </button>
      {at && (
        <div className="fixed z-40 flex w-44 flex-col rounded-xl border border-border-default bg-white p-1 text-left shadow-lg" style={at}>
          {actions.map((a) => (
            <button
              key={a.label}
              type="button"
              onClick={() => {
                setAt(null);
                a.onSelect();
              }}
              className={cn(
                "flex h-10 items-center gap-2 rounded-lg px-3 text-[13px] font-semibold hover:bg-navy-soft",
                a.danger ? "text-error-ink" : "text-brand-navy",
              )}
            >
              {a.icon} {a.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
