"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Icon } from "@/components/Icon";
import { fitnessApi, foodsApi } from "@/lib/api";
import { cn } from "@/lib/utils";
import { Button } from "../primitives";
import { FIELD } from "../ui";
import { MOD_LABEL, orderSentence, type ModKind } from "./hackOrder";
import type { HackOrder } from "./useHackMenuItem";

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

const QUICK = ["Sweet potato", "Olive oil", "Egg", "Brown rice"];

/** Type or pick an ingredient, with its amount; food names are suggested from the food database. */
export function IngredientEntry({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [text, setText] = useState("");
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const rows = value ? value.split("\n") : [];

  useEffect(() => {
    // Suggest from the last word typed, so "2 cups lent" finds lentils.
    const term = /[a-z]{3,}$/i.exec(text)?.[0];
    let live = true;
    const timer = setTimeout(() => {
      if (!term) return setSuggestions([]);
      foodsApi
        .searchFoods({ q: term, limit: 6 })
        .then((r) => live && setSuggestions(fitnessApi.itemsOf(r).map((f) => text.slice(0, -term.length) + f.name)))
        .catch(() => live && setSuggestions([]));
    }, 300);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [text]);

  const add = (line: string) => {
    if (!line.trim()) return;
    onChange([...rows.filter((r) => r.trim()), line.trim()].join("\n"));
    setText("");
  };

  return (
    <>
      <input
        aria-label="Add an ingredient"
        list="ingredient-suggestions"
        value={text}
        placeholder="Search an ingredient, e.g. olive oil"
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key !== "Enter") return;
          e.preventDefault();
          add(text);
        }}
        className={FIELD}
      />
      <datalist id="ingredient-suggestions">
        {suggestions.map((s) => (
          <option key={s} value={s} />
        ))}
      </datalist>
      <div className="flex flex-wrap items-center gap-2 text-xs text-text-secondary">
        <span className="font-semibold">Quick add</span>
        {QUICK.map((q) => (
          <button
            key={q}
            type="button"
            onClick={() => add(q)}
            className="rounded-full bg-[var(--admin-icon-well)] px-2.5 py-1 font-semibold text-brand-navy"
          >
            + {q}
          </button>
        ))}
        <Button variant="secondary" size="sm" disabled={!text.trim()} onClick={() => add(text)} className="ml-auto">
          Add ingredient
        </Button>
      </div>
      {rows.length > 0 && (
        <ul className="flex flex-col gap-2">
          {rows.map((row, i) => (
            <li key={i} className="flex items-center gap-2">
              <input
                aria-label={`Ingredient ${i + 1}`}
                value={row}
                onChange={(e) => onChange(rows.map((r, j) => (j === i ? e.target.value : r)).join("\n"))}
                className={FIELD}
              />
              <RemoveButton label={`Remove ingredient ${i + 1}`} onClick={() => onChange(rows.filter((_, j) => j !== i).join("\n"))} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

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

/** "Build your order": the menu item and each change once; the ordering line is written from them. */
export function OrderBuilder({ order, change }: { order: HackOrder; change: (patch: Partial<HackOrder>) => void }) {
  const generated = orderSentence(order.base, order.mods);
  const update = (i: number, patch: Partial<HackOrder["mods"][number]>) =>
    change({ mods: order.mods.map((m, j) => (j === i ? { ...m, ...patch } : m)) });
  return (
    <>
      <Labelled label="What are you starting with?" htmlFor="order-base">
        <input
          id="order-base"
          value={order.base}
          placeholder="e.g. Crispy chicken sandwich"
          onChange={(e) => change({ base: e.target.value })}
          className={FIELD}
        />
        <p className="mt-1 text-xs text-text-secondary">The menu item as the restaurant names it.</p>
      </Labelled>
      {order.mods.map((m, i) => (
        <div key={i} className="flex flex-wrap items-center gap-2">
          <select aria-label={`Change ${i + 1} type`} value={m.kind} onChange={(e) => update(i, { kind: e.target.value as ModKind })} className={cn(FIELD, "w-auto")}>
            {(Object.keys(MOD_LABEL) as ModKind[]).map((k) => (
              <option key={k} value={k}>
                {MOD_LABEL[k]}
              </option>
            ))}
          </select>
          <input aria-label={`Change ${i + 1} item`} value={m.item} placeholder="Item" onChange={(e) => update(i, { item: e.target.value })} className={cn(FIELD, "w-40 flex-1")} />
          {m.kind === "swap" && (
            <input aria-label={`Change ${i + 1} replacement`} value={m.replacement} placeholder="Swap it for…" onChange={(e) => update(i, { replacement: e.target.value })} className={cn(FIELD, "w-40 flex-1")} />
          )}
          <RemoveButton label={`Remove change ${i + 1}`} onClick={() => change({ mods: order.mods.filter((_, j) => j !== i) })} />
        </div>
      ))}
      <div>
        <Button variant="secondary" size="sm" onClick={() => change({ mods: [...order.mods, { kind: "add", item: "", replacement: "" }] })}>
          Add a change
        </Button>
      </div>
      <Labelled label="Ordering line" htmlFor="order-line">
        <textarea id="order-line" rows={3} value={order.line} onChange={(e) => change({ line: e.target.value })} className={FIELD} />
        <p className="mt-1 text-xs text-text-secondary">This is what the customer is told to say. Edit it if you need to.</p>
        {generated && order.line !== generated && (
          <button type="button" onClick={() => change({ line: generated })} className="mt-1 text-xs font-semibold text-brand-navy underline">
            Write it again from the changes
          </button>
        )}
      </Labelled>
    </>
  );
}

