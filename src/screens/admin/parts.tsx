"use client";

import { SELECTED_CHIP, UNSELECTED_CHIP } from "@/components/styles";
import { cn } from "@/lib/utils";
import { CONTENT_TYPES, type ContentType } from "./contentTypes";

export const INPUT =
  "w-full rounded-xl border border-border-default bg-white px-3 py-2 text-sm text-text-primary focus:border-focus focus:outline-2 focus:outline-focus";
export const BUTTON =
  "rounded-full border border-border-default bg-white px-4 py-2 text-sm type-button-secondary text-primary disabled:cursor-not-allowed disabled:opacity-50";
export const BUTTON_PRIMARY =
  "rounded-full bg-primary px-4 py-2 text-sm type-button text-white disabled:cursor-not-allowed disabled:opacity-50";

export function TypePicker({
  selected,
  onSelect,
}: {
  selected: ContentType;
  onSelect: (kind: string) => void;
}) {
  return (
    <div role="group" aria-label="Content type" className="flex flex-wrap gap-2">
      {CONTENT_TYPES.map((t) => (
        <button
          key={t.kind}
          type="button"
          aria-pressed={t.kind === selected.kind}
          onClick={() => onSelect(t.kind)}
          className={cn(
            "rounded-full border px-4 py-2 text-sm",
            t.kind === selected.kind ? SELECTED_CHIP : UNSELECTED_CHIP,
          )}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}

export function LoadError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div role="alert" className="rounded-2xl border border-border-default bg-white p-6">
      <p className="text-sm text-error-ink">{message}</p>
      <button type="button" onClick={onRetry} className={cn(BUTTON, "mt-3")}>
        Try again
      </button>
    </div>
  );
}
