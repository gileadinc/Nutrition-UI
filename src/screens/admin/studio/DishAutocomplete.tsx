"use client";

import { useId, useState } from "react";
import { cn } from "@/lib/utils";
import type { CatalogueEntry } from "../catalogue";
import { FIELD } from "../ui";

const squash = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
const keyOf = (d: CatalogueEntry) => `${d.kind}:${d.item.id}`;
const typeOf = (d: CatalogueEntry) => (d.kind === "fast-hacks" ? "Fast Hack" : "Recipe");

/**
 * Type-to-find over the fetched recipes and Fast Hacks. Suggestions appear only once something is typed;
 * emptying the box clears the choice. `value` is `recipes:ID` / `fast-hacks:ID`, or "".
 */
export function DishAutocomplete({
  dishes,
  value,
  onChange,
  inputId,
  loading,
}: {
  dishes: CatalogueEntry[];
  value: string;
  onChange: (key: string) => void;
  inputId: string;
  loading?: boolean;
}) {
  const listId = useId();
  /** What's being typed; null shows the chosen dish. */
  const [query, setQuery] = useState<string | null>(null);
  const [active, setActive] = useState(0);
  const chosen = dishes.find((d) => keyOf(d) === value);
  const needle = squash(query ?? "");
  const open = !!needle;
  const matches = open ? dishes.filter((d) => squash(d.name).includes(needle)) : [];
  const pick = (d: CatalogueEntry) => {
    onChange(keyOf(d));
    setQuery(null);
  };

  return (
    <div className="mt-1 font-normal">
      <input
        id={inputId}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={matches[active] ? `${listId}-${active}` : undefined}
        autoComplete="off"
        placeholder={loading ? "Loading dishes…" : "Type a recipe or Fast Hack name"}
        value={query ?? (chosen ? `${chosen.name} · ${typeOf(chosen)}` : "")}
        className={FIELD}
        onFocus={(e) => e.target.select()}
        onBlur={() => setQuery(null)}
        onChange={(e) => {
          setQuery(e.target.value);
          setActive(0);
          if (!e.target.value) onChange("");
        }}
        onKeyDown={(e) => {
          if (!open) return;
          if (e.key === "Escape") {
            e.preventDefault();
            e.stopPropagation();
            setQuery(null);
          } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            const next = Math.max(0, Math.min(matches.length - 1, active + (e.key === "ArrowDown" ? 1 : -1)));
            setActive(next);
            document.getElementById(`${listId}-${next}`)?.scrollIntoView?.({ block: "nearest" });
          } else if (e.key === "Enter" && matches[active]) {
            e.preventDefault();
            pick(matches[active]);
          }
        }}
      />
      {/* In the flow, not floating: both places it's used are scroll containers that would clip it. */}
      <ul id={listId} role="listbox" aria-label="Matching dishes" hidden={!open} className="mt-1 max-h-48 overflow-y-auto rounded-xl border border-border-default bg-white p-1">
        {matches.map((d, i) => (
          <li
            key={keyOf(d)}
            id={`${listId}-${i}`}
            role="option"
            aria-selected={i === active}
            onMouseDown={(e) => e.preventDefault()}
            onMouseEnter={() => setActive(i)}
            onClick={() => pick(d)}
            className={cn("cursor-pointer rounded-lg px-2.5 py-2 text-sm text-brand-navy", i === active && "bg-[var(--admin-icon-well)]")}
          >
            {d.name} · {typeOf(d)}
          </li>
        ))}
        {!matches.length && (
          <li role="presentation" className="px-2.5 py-2 text-xs text-text-secondary">
            {loading ? "Loading dishes…" : "No matching recipes or Fast Hacks."}
          </li>
        )}
      </ul>
    </div>
  );
}
