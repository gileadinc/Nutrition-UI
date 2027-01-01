"use client";

import { useEffect, useId, useRef, useState, type InputHTMLAttributes } from "react";
import { Icon } from "@/components/Icon";
import { fitnessApi, foodsApi, type Food } from "@/lib/api";
import { cn } from "@/lib/utils";
import { FIELD } from "../ui";

/**
 * A food's first listed portion, as an amount line fragment. Always in grams (not the portion's own
 * label, e.g. "1 breast") so it round-trips through `splitIngredient`'s unit-word list below.
 */
function defaultAmountOf(food: Food): string {
  const portion = food.portions?.[0];
  return portion ? `${portion.grams} g` : "";
}

/**
 * "Ingredients": search our food database, add the ingredient, then give its amount. A recipe stores
 * ingredients as one text line each ("150 g chicken breast"), and the nutrition step reads those
 * lines, so the amount and the name are edited apart here and joined back into the line.
 */

const AMOUNT =
  /^\s*((?:\d+(?:\.\d+)?(?:\s+\d+\/\d+|\/\d+)?|[½¼¾⅓⅔])(?:\s*(?:-|to)\s*\d+(?:\.\d+)?)?(?:\s*(?:kg|mg|g|oz|lbs?|ml|l|cups?|tbsp|tsp|tablespoons?|teaspoons?|cloves?|slices?|pieces?|cans?|pinch(?:es)?|bunch(?:es)?))?)(?:\s+|$)(.*)$/i;

/** "150 g chicken breast" -> { amount: "150 g", name: "chicken breast" }. */
export function splitIngredient(line: string): { amount: string; name: string } {
  const m = AMOUNT.exec(line);
  if (m && m[2].trim()) return { amount: m[1].trim(), name: m[2].trim() };
  // No name yet (e.g. the amount is being typed first): keep a lone amount-shaped value in the
  // amount field instead of letting it fall through and show up as the name.
  if (m && !m[2].trim() && AMOUNT.test(line.trim())) return { amount: line.trim(), name: "" };
  return { amount: "", name: line.trim() };
}

export const joinIngredient = (amount: string, name: string) => [amount.trim(), name.trim()].filter(Boolean).join(" ");

/** Keeps what is being typed (a trailing space, "1 1/2") while the stored line stays trimmed. */
function BufferedInput({ value, onChange, className, ...rest }: Omit<InputHTMLAttributes<HTMLInputElement>, "onChange" | "value"> & { value: string; onChange: (v: string) => void }) {
  const [draft, setDraft] = useState(value);
  if (value !== draft.trim()) setDraft(value);
  return (
    <input
      {...rest}
      value={draft}
      className={className}
      onChange={(e) => {
        setDraft(e.target.value);
        onChange(e.target.value);
      }}
    />
  );
}

export function IngredientStep({
  value,
  onChange,
  disabled,
}: {
  /** One ingredient per line. */
  value: string;
  onChange: (next: string) => void;
  disabled?: boolean;
}) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const lines = value ? value.split("\n") : [];
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [results, setResults] = useState<Food[]>([]);
  const [resultQuery, setResultQuery] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const scope = query.trim();
  const visible = open && scope.length >= 2;

  useEffect(() => {
    if (scope.length < 2 || !open) return;
    let stale = false;
    const timer = window.setTimeout(() => {
      setStatus("loading");
      setResultQuery(scope);
      setResults([]);
      setActive(-1);
      foodsApi
        .searchFoods({ q: scope, limit: 6 })
        .then((r) => {
          if (stale) return;
          const seen = new Set<string>();
          setResults(fitnessApi.itemsOf(r).filter((f) => (seen.has(f.name) ? false : seen.add(f.name))));
          setStatus("ready");
        })
        .catch(() => !stale && setStatus("error"));
    }, 240);
    return () => {
      stale = true;
      window.clearTimeout(timer);
    };
  }, [scope, open]);

  const write = (next: string[]) => onChange(next.join("\n"));
  /** `food` pre-fills the amount from its first portion; free-typed text has none to pre-fill from. */
  const add = (name: string, food?: Food) => {
    const text = name.trim();
    if (!text) return;
    const line = food ? joinIngredient(defaultAmountOf(food), text) : text;
    write([...lines.filter((l) => l.trim()), line]);
    setQuery("");
    setResults([]);
    setResultQuery("");
    setStatus("idle");
    setOpen(false);
    setActive(-1);
    input.current?.focus();
  };
  const current = results[active];
  const ready = resultQuery === scope && status === "ready";
  const unmeasured = lines.filter((l) => l.trim() && !splitIngredient(l).amount).length;

  return (
    <div className="flex flex-col gap-4">
      <div>
        <div className="flex items-center justify-between gap-2">
          <label htmlFor={`${id}-input`} className="text-sm font-semibold text-brand-navy">
            Search ingredients
          </label>
          <span title="Pick a match, or press Enter to add your own line, e.g. 2 cups red lentils." className="text-text-secondary">
            <Icon name="info" size={16} />
          </span>
        </div>
        <div className="relative mt-2">
          <Icon name="search" size={16} className="pointer-events-none absolute left-3 top-3 text-text-secondary" />
          <input
            ref={input}
            id={`${id}-input`}
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={visible}
            aria-controls={`${id}-results`}
            aria-activedescendant={active >= 0 && ready && results[active] ? `${id}-result-${active}` : undefined}
            autoComplete="off"
            disabled={disabled}
            value={query}
            placeholder="Try chicken, rice or mushrooms"
            className={cn(FIELD, "pl-9")}
            onFocus={() => setOpen(true)}
            onBlur={() => {
              setOpen(false);
              setActive(-1);
            }}
            onChange={(e) => {
              setQuery(e.target.value);
              setOpen(true);
              setActive(-1);
            }}
            onKeyDown={(e) => {
              if (e.nativeEvent.isComposing) return;
              if (e.key === "Escape" && visible) {
                e.preventDefault();
                e.stopPropagation();
                setOpen(false);
                setActive(-1);
              } else if ((e.key === "ArrowDown" || e.key === "ArrowUp") && visible && ready && results.length) {
                e.preventDefault();
                setActive((p) => (e.key === "ArrowDown" ? (p + 1) % results.length : p < 0 ? results.length - 1 : (p - 1 + results.length) % results.length));
              } else if (e.key === "Enter") {
                // A highlighted match, or whatever was typed ("2 cups lentils") as it is.
                e.preventDefault();
                if (visible && ready && current) add(current.name, current);
                else add(query);
              }
            }}
          />
          <div hidden={!visible} className="mt-1 rounded-xl border border-border-default bg-white p-1">
            <ul id={`${id}-results`} role="listbox" aria-label="Ingredient matches" className="max-h-52 overflow-y-auto">
              {ready &&
                results.map((food, i) => (
                  <li
                    key={food.name}
                    id={`${id}-result-${i}`}
                    role="option"
                    aria-selected={active === i}
                    onPointerDown={(e) => e.preventDefault()}
                    onClick={() => add(food.name, food)}
                    className={cn("flex min-h-10 cursor-pointer items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm text-brand-navy hover:bg-navy-soft", active === i && "bg-navy-soft")}
                  >
                    <span className="min-w-0 break-words">{food.name}</span>
                    <Icon name="plusSign" size={14} className="shrink-0" />
                  </li>
                ))}
            </ul>
            <p role="status" className={cn("px-3 py-2 text-xs text-text-secondary", ready && results.length ? "sr-only" : "")}>
              {resultQuery !== scope || status === "idle" || status === "loading"
                ? "Searching…"
                : status === "error"
                  ? "Search unavailable. Press Enter to add what you typed."
                  : results.length
                    ? `${results.length} ingredient matches`
                    : "No matches. Press Enter to add what you typed."}
            </p>
          </div>
        </div>
        <p className="mt-1.5 text-xs text-text-secondary">Search by food name. Select a match, then set the amount below.</p>
        <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-text-secondary">
          Try
          {["Chicken", "Rice", "Mushrooms"].map((word) => (
            <button
              key={word}
              type="button"
              disabled={disabled}
              onClick={() => {
                setQuery(word);
                input.current?.focus();
              }}
              className="min-h-9 rounded-full border border-border-default bg-[var(--admin-icon-well)] px-3 font-semibold text-brand-navy disabled:opacity-40"
            >
              {word}
            </button>
          ))}
        </div>
      </div>

      <div aria-label="Added ingredients" className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm font-semibold text-brand-navy">Added ingredients</p>
          <p className="text-xs text-text-secondary">
            {lines.length} {lines.length === 1 ? "item" : "items"}
          </p>
        </div>
        {lines.length === 0 && (
          <div className="flex items-center gap-3 rounded-xl border border-dashed border-border-default bg-[var(--admin-icon-well)] p-4">
            <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-lg bg-white text-brand-navy">
              <Icon name="search" size={16} />
            </span>
            <div>
              <p className="text-sm font-semibold text-brand-navy">No ingredients added yet.</p>
              <p className="text-xs text-text-secondary">Start with a search above.</p>
            </div>
          </div>
        )}
        {lines.map((line, i) => {
          const { amount, name } = splitIngredient(line);
          return (
            <div key={i} className="flex flex-wrap items-center gap-2 rounded-xl border border-border-default bg-white p-2.5">
              <div className="min-w-0 flex-1 basis-32">
                <BufferedInput
                  aria-label={`Ingredient ${i + 1} name`}
                  value={name}
                  disabled={disabled}
                  onChange={(next) => write(lines.map((l, j) => (j === i ? joinIngredient(amount, next) : l)))}
                  className={cn(FIELD, "border-transparent px-2 font-semibold text-brand-navy")}
                />
              </div>
              <label className="flex items-center gap-2 text-xs text-text-secondary">
                <span className="sr-only">Amount for {name || `ingredient ${i + 1}`}</span>
                <BufferedInput
                  value={amount}
                  disabled={disabled}
                  placeholder="Amount, e.g. 150 g"
                  className={cn(FIELD, "w-36")}
                  onChange={(next) => write(lines.map((l, j) => (j === i ? joinIngredient(next, name) : l)))}
                />
              </label>
              <button
                type="button"
                aria-label={`Remove ${name || `ingredient ${i + 1}`}`}
                title="Remove ingredient"
                disabled={disabled}
                onClick={() => write(lines.filter((_, j) => j !== i))}
                className="grid size-9 shrink-0 place-items-center rounded-lg text-text-secondary hover:bg-navy-soft disabled:opacity-40"
              >
                <Icon name="trash" size={15} />
              </button>
            </div>
          );
        })}
        {unmeasured > 0 && (
          <p className="text-xs text-text-secondary">
            {unmeasured} {unmeasured === 1 ? "ingredient has" : "ingredients have"} no amount. Amounts make the nutrition estimate more accurate.
          </p>
        )}
      </div>
    </div>
  );
}
