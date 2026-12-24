"use client";

import { useMemo, useState, useSyncExternalStore, type FormEvent } from "react";
import { cn } from "@/lib/utils";
import { Button, Field, Input } from "./primitives";
import { CARD } from "./ui";

const KEY = "forkthis-admin-allergens";
const CHANGED = "forkthis-admin-allergens-changed";

const subscribe = (notify: () => void) => {
  window.addEventListener("storage", notify);
  window.addEventListener(CHANGED, notify);
  return () => {
    window.removeEventListener("storage", notify);
    window.removeEventListener(CHANGED, notify);
  };
};

const read = () => {
  try {
    return window.localStorage.getItem(KEY) ?? "[]";
  } catch {
    return "[]";
  }
};

/** Keeps only non-empty, unrepeated names, whatever was in storage. */
const parse = (raw: string): string[] => {
  try {
    const list: unknown = JSON.parse(raw);
    if (!Array.isArray(list)) return [];
    const seen = new Set<string>();
    return list.filter((x): x is string => typeof x === "string" && !!x.trim() && !seen.has(x.toLowerCase()) && !!seen.add(x.toLowerCase()));
  } catch {
    return [];
  }
};

function save(list: string[]): boolean {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(list));
    window.dispatchEvent(new Event(CHANGED));
    return true;
  } catch {
    return false;
  }
}

/** Extra allergen names the team keeps track of. A list in this browser: the API has no place for it. */
export function CustomAllergens() {
  const raw = useSyncExternalStore(subscribe, read, () => "[]");
  const list = useMemo(() => parse(raw), [raw]);
  const [name, setName] = useState("");
  const [error, setError] = useState("");

  function add(e: FormEvent) {
    e.preventDefault();
    const value = name.trim();
    if (!value) return setError("Enter an allergen name.");
    if (list.some((x) => x.toLowerCase() === value.toLowerCase())) return setError(`${value} is already on the list.`);
    if (!save([...list, value])) return setError("This browser couldn’t save the change.");
    setName("");
    setError("");
  }

  return (
    <section id="allergens" aria-labelledby="allergens-title" className={cn(CARD, "scroll-mt-4")}>
      <h2 id="allergens-title" className="text-[15px] type-display text-brand-navy">
        Custom allergens
      </h2>
      <p className="text-xs text-text-secondary">Names your team watches for. Saved in this browser; they don’t change what the app shows.</p>
      <form onSubmit={add} noValidate className="mt-4 flex flex-wrap items-end gap-3">
        <div className="min-w-0 flex-1">
          <Field label="Allergen name" htmlFor="custom-allergen" error={error || undefined}>
            <Input
              id="custom-allergen"
              placeholder="e.g., Lupin"
              maxLength={40}
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setError("");
              }}
            />
          </Field>
        </div>
        <Button type="submit" variant="secondary">
          Add allergen
        </Button>
      </form>
      {list.length === 0 ? (
        <p className="mt-3 text-xs text-text-secondary">No custom allergens yet.</p>
      ) : (
        <ul aria-label="Custom allergen list" className="mt-3 flex flex-wrap gap-2">
          {list.map((x) => (
            <li key={x} className="inline-flex items-center gap-2 rounded-full border border-border-default py-1 pl-3 pr-1 text-xs text-text-primary">
              {x}
              <button type="button" aria-label={`Remove ${x}`} onClick={() => save(list.filter((y) => y !== x))} className="grid size-6 place-items-center rounded-full hover:bg-navy-soft">
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
