"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Icon } from "@/components/Icon";
import { cn } from "@/lib/utils";
import { Button } from "../primitives";
import { FIELD } from "../ui";
import { orderSentence, type Modification, type ModKind } from "../creator/hackOrder";
import type { HackOrder } from "../creator/useHackMenuItem";

const LISTS: { kind: ModKind; title: string; placeholder: string; replacement?: string }[] = [
  { kind: "add", title: "What to add", placeholder: "e.g. black beans" },
  { kind: "remove", title: "What to remove", placeholder: "e.g. sour cream" },
  { kind: "swap", title: "What to swap", placeholder: "Swap this…", replacement: "…for this" },
  { kind: "side", title: "What to ask for on the side", placeholder: "e.g. dressing" },
];

const rows = (v: string) => (v ? v.split("\n") : []);

/**
 * "Start your order": name the menu item, then list each change once; the line to say at the counter
 * is written for you. Changes are saved on the menu item behind the hack as its swaps.
 */
export function FastHackOrderStep({ order, change }: { order: HackOrder; change: (patch: Partial<HackOrder>) => void }) {
  const id = useId();
  const focusNext = useRef<string | null>(null);
  const generated = orderSentence(order.base, order.mods);
  const patchMod = (index: number, patch: Partial<Modification>) =>
    change({ mods: order.mods.map((m, j) => (j === index ? { ...m, ...patch } : m)) });
  // Kept as rows here: as text, "no rows" and "one empty row" are the same, so a new row would vanish.
  const [extras, setLocal] = useState(rows(order.extra));
  if (order.extra !== extras.join("\n")) setLocal(rows(order.extra));
  useEffect(() => {
    if (!focusNext.current) return;
    document.getElementById(focusNext.current)?.focus();
    focusNext.current = null;
  }, [order.mods.length, extras.length]);
  const setExtras = (next: string[]) => {
    setLocal(next);
    change({ extra: next.join("\n") });
  };

  return (
    <div className="flex flex-col gap-5">
      <div>
        <label htmlFor={`${id}-base`} className="mb-1.5 block text-xs font-semibold text-text-primary">
          Order name
        </label>
        <input
          id={`${id}-base`}
          value={order.base}
          maxLength={120}
          placeholder="e.g. Chicken burrito bowl"
          onChange={(e) => change({ base: e.target.value })}
          className={FIELD}
        />
        <p className="mt-1 text-xs text-text-secondary">The menu item as the restaurant names it.</p>
      </div>

      <div className="grid min-w-0 gap-3 sm:grid-cols-2">
        {LISTS.map((list) => {
          const items = order.mods.map((m, i) => ({ m, i })).filter(({ m }) => m.kind === list.kind);
          return (
            <section key={list.kind} aria-label={list.title} className="min-w-0 space-y-2 rounded-xl border border-border-default bg-white p-3">
              <h3 className="text-sm font-bold text-brand-navy">{list.title}</h3>
              {items.map(({ m, i }, n) => (
                <div key={i} className="flex items-center gap-2">
                  <input
                    id={`${id}-${list.kind}-${i}`}
                    aria-label={`${list.title}: item ${n + 1}`}
                    value={m.item}
                    maxLength={120}
                    placeholder={list.placeholder}
                    onChange={(e) => patchMod(i, { item: e.target.value })}
                    className={cn(FIELD, "min-w-0")}
                  />
                  {list.replacement && (
                    <input
                      aria-label={`${list.title}: replacement ${n + 1}`}
                      value={m.replacement}
                      maxLength={120}
                      placeholder={list.replacement}
                      onChange={(e) => patchMod(i, { replacement: e.target.value })}
                      className={cn(FIELD, "min-w-0")}
                    />
                  )}
                  <button
                    type="button"
                    aria-label={`Delete ${list.title.toLowerCase()} item ${n + 1}`}
                    onClick={() => change({ mods: order.mods.filter((_, j) => j !== i) })}
                    className="grid size-8 shrink-0 place-items-center rounded-lg text-text-secondary hover:bg-navy-soft"
                  >
                    <Icon name="trash" size={15} />
                  </button>
                </div>
              ))}
              <Button
                variant="secondary"
                size="sm"
                icon="plusSign"
                disabled={items.length >= 20}
                onClick={() => {
                  focusNext.current = `${id}-${list.kind}-${order.mods.length}`;
                  change({ mods: [...order.mods, { kind: list.kind, item: "", replacement: "" }] });
                }}
              >
                Add {list.kind === "side" ? "a side" : list.kind === "swap" ? "a swap" : list.kind === "add" ? "an addition" : "a removal"}
              </Button>
            </section>
          );
        })}
      </div>

      <div className="flex flex-col gap-2">
        <label htmlFor={`${id}-line`} className="text-sm font-bold text-brand-navy">
          Ordering line
        </label>
        <p className="text-xs text-text-secondary">Write the order the way someone would say it at the counter. It follows the changes above until you edit it.</p>
        <textarea id={`${id}-line`} rows={3} maxLength={280} value={order.line} onChange={(e) => change({ line: e.target.value })} className={FIELD} />
        {generated && order.line !== generated && (
          <button type="button" onClick={() => change({ line: generated })} className="w-fit text-xs font-semibold text-brand-navy underline">
            Write it again from the changes
          </button>
        )}
      </div>

      <div className="flex flex-col gap-2">
        <h3 className="text-sm font-bold text-brand-navy">More instructions</h3>
        {extras.map((line, i) => (
          <div key={i} className="flex items-center gap-2">
            <input
              id={`${id}-extra-${i}`}
              aria-label={`Order instruction ${i + 2}`}
              value={line}
              maxLength={280}
              placeholder="e.g. Ask for the dressing on the side"
              onChange={(e) => setExtras(extras.map((l, j) => (j === i ? e.target.value : l)))}
              className={FIELD}
            />
            <button
              type="button"
              aria-label={`Remove order instruction ${i + 2}`}
              onClick={() => setExtras(extras.filter((_, j) => j !== i))}
              className="grid size-8 shrink-0 place-items-center rounded-lg text-text-secondary hover:bg-navy-soft"
            >
              <Icon name="trash" size={15} />
            </button>
          </div>
        ))}
        <div>
          <Button
            variant="secondary"
            size="sm"
            icon="plusSign"
            disabled={extras.length >= 30}
            onClick={() => {
              focusNext.current = `${id}-extra-${extras.length}`;
              setExtras([...extras, ""]);
            }}
          >
            Add instruction
          </Button>
        </div>
      </div>

      <div>
        <label htmlFor={`${id}-tip`} className="mb-1 block text-sm font-bold text-brand-navy">
          Order tip
        </label>
        <p className="mb-1.5 text-xs text-text-secondary">Optional. One extra detail that helps someone place the order.</p>
        <textarea id={`${id}-tip`} rows={2} maxLength={280} value={order.tip} placeholder="e.g. Ask for the sauce separately." onChange={(e) => change({ tip: e.target.value })} className={FIELD} />
      </div>
    </div>
  );
}
