"use client";

import { useState, type ReactNode } from "react";
import { Icon } from "@/components/Icon";
import { Button } from "../primitives";
import { FIELD } from "../ui";

export function Card({ title, hint, children, aside }: { title: string; hint?: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <section className="rounded-2xl border border-border-default bg-white p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-brand-navy">{title}</h2>
          {hint && <p className="mt-0.5 text-xs text-text-secondary">{hint}</p>}
        </div>
        {aside}
      </div>
      <div className="mt-4 flex flex-col gap-4">{children}</div>
    </section>
  );
}

export function Labelled({ label, htmlFor, children }: { label: string; htmlFor?: string; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-1.5 block text-xs font-semibold text-text-primary">
        {label}
      </label>
      {children}
    </div>
  );
}

const RemoveButton = ({ label, onClick }: { label: string; onClick: () => void }) => (
  <button
    type="button"
    aria-label={label}
    onClick={onClick}
    className="grid size-8 shrink-0 place-items-center rounded-lg text-text-secondary hover:bg-navy-soft"
  >
    <Icon name="close" size={14} />
  </button>
);

const lines = (value: string) => value.split("\n").filter((l) => l.trim());

/** Type a step and press Enter; each Enter starts the next one. */
export function StepEntry({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [text, setText] = useState("");
  const rows = value ? value.split("\n") : [];
  const add = () => {
    if (!text.trim()) return;
    onChange([...rows.filter((r) => r.trim()), text.trim()].join("\n"));
    setText("");
  };
  const move = (i: number, by: -1 | 1) => {
    const next = [...rows];
    [next[i], next[i + by]] = [next[i + by], next[i]];
    onChange(next.join("\n"));
  };
  const number = (n: number) => (
    <span className="grid size-7 shrink-0 place-items-center rounded-full bg-[var(--admin-icon-well)] text-xs font-semibold text-brand-navy">
      {n}
    </span>
  );
  return (
    <>
      {rows.map((row, i) => (
        <div key={i} className="flex items-center gap-2">
          {number(i + 1)}
          <input
            aria-label={`Step ${i + 1}`}
            value={row}
            onChange={(e) => onChange(rows.map((r, j) => (j === i ? e.target.value : r)).join("\n"))}
            className={FIELD}
          />
          <button type="button" aria-label={`Move step ${i + 1} up`} disabled={i === 0} onClick={() => move(i, -1)} className="text-text-secondary disabled:opacity-30">
            <Icon name="arrowUpSmall" size={14} />
          </button>
          <button type="button" aria-label={`Move step ${i + 1} down`} disabled={i === rows.length - 1} onClick={() => move(i, 1)} className="text-text-secondary disabled:opacity-30">
            <Icon name="arrowDownSmall" size={14} />
          </button>
          <RemoveButton label={`Remove step ${i + 1}`} onClick={() => onChange(rows.filter((_, j) => j !== i).join("\n"))} />
        </div>
      ))}
      <div className="flex items-center gap-2">
        {number(lines(value).length + 1)}
        <input
          aria-label="Next step"
          value={text}
          placeholder={rows.length ? "Type the next step and press Enter" : "Type the first step and press Enter"}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== "Enter") return;
            e.preventDefault();
            add();
          }}
          className={FIELD}
        />
        <Button size="sm" disabled={!text.trim()} onClick={add} className="shrink-0">
          Add step
        </Button>
      </div>
    </>
  );
}
