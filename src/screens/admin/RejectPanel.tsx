"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import type { AdminContentKind } from "@/lib/api";
import { Button } from "./primitives";
import { Chip, FIELD } from "./ui";

const CLARITY: Record<AdminContentKind, string> = {
  recipes: "Steps are unclear",
  "fast-hacks": "Order script is unclear",
  restaurants: "Details are incomplete",
  "menu-items": "Details are incomplete",
};

const normalise = (s: string) => s.toLowerCase().replace(/\s+/g, " ");

/** Send an item back with a note. Not modal, so the item stays readable beside it. */
export function RejectPanel({
  author,
  kind,
  note,
  onNote,
  busy,
  onSubmit,
  onClose,
}: {
  author: string;
  kind: AdminContentKind;
  note: string;
  onNote: (v: string) => void;
  busy: boolean;
  onSubmit: () => void;
  onClose: () => void;
}) {
  const [missing, setMissing] = useState(false);
  const reasons = ["Image doesn't match the dish", "Nutrition looks off", CLARITY[kind], "Brand visible in the image"];
  const said = (phrase: string) => normalise(note).includes(normalise(phrase));
  const submit = () => (note.trim() ? onSubmit() : setMissing(true));

  return (
    <div
      role="dialog"
      aria-modal="false"
      aria-labelledby="reject-title"
      onKeyDown={(e) => {
        if (e.key === "Escape") onClose();
      }}
      className="rounded-xl border border-border-default bg-white p-4 shadow-raised"
    >
      <h2 id="reject-title" className="mb-3 text-[15px] type-display text-brand-navy">
        Send back to {author === "—" ? "the author" : author}
      </h2>
      <label htmlFor="reject-note" className="text-xs font-semibold text-text-primary">
        What needs to change? <span className="text-error-ink">*</span>
      </label>
      <textarea
        id="reject-note"
        autoFocus
        rows={4}
        required
        aria-invalid={missing && !note.trim()}
        value={note}
        onChange={(e) => onNote(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
            e.preventDefault();
            submit();
          }
        }}
        className={cn(FIELD, "mt-1")}
      />
      {missing && !note.trim() && (
        <p role="alert" className="mt-1 text-xs text-error-ink">
          Say what needs to change.
        </p>
      )}
      <div role="group" aria-label="Quick reasons" className="mt-3 flex flex-wrap gap-1.5">
        {reasons.map((phrase) => (
          <Chip
            key={phrase}
            on={said(phrase)}
            onClick={() => {
              if (!said(phrase)) onNote(`${note.trimEnd()}${note.trim() ? "\n" : ""}${phrase}.`);
            }}
          >
            {phrase}
          </Chip>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Button variant="danger" size="sm" loading={busy} onClick={submit}>
          Send back
        </Button>
        <Button variant="ghost" size="sm" onClick={onClose}>
          Cancel
        </Button>
        <span className="ml-auto hidden text-[11px] text-text-secondary sm:inline">Ctrl or ⌘ + Enter to send</span>
      </div>
    </div>
  );
}
