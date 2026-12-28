"use client";

import { useId, useRef, useState } from "react";
import { Icon } from "@/components/Icon";
import { cn } from "@/lib/utils";
import { FIELD } from "../ui";

export interface RestaurantOption {
  id: string;
  label: string;
}

const squash = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

/** An accessible combobox over our restaurants: type to filter, arrows and Enter to choose. */
export function RestaurantAutocomplete({
  options,
  value,
  onChange,
  inputId,
  placeholder = "Search restaurants",
  ariaLabel = "Restaurant",
  disabled,
  onAdd,
  upward,
  className,
}: {
  options: RestaurantOption[];
  value: string;
  onChange: (id: string) => void;
  inputId?: string;
  placeholder?: string;
  ariaLabel?: string;
  disabled?: boolean;
  /** Offers "Add New Restaurant" at the top of the list. */
  onAdd?: () => void;
  /** Opens the list above the field, for a field at the foot of the screen. */
  upward?: boolean;
  className?: string;
}) {
  const listId = useId();
  const ref = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const current = options.find((o) => o.id === value)?.label ?? "";
  const matches = options.filter((o) => squash(o.label).includes(squash(query)));
  const show = (on: boolean) => {
    if (on && !open) {
      setQuery("");
      setActive(0);
    }
    setOpen(on);
  };
  const pick = (o: RestaurantOption) => {
    onChange(o.id);
    setOpen(false);
    setQuery("");
    ref.current?.focus();
  };
  return (
    <div className="relative">
      <input
        id={inputId}
        ref={ref}
        role="combobox"
        aria-label={ariaLabel}
        aria-autocomplete="list"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={open && matches[active] ? `${listId}-${active}` : undefined}
        autoComplete="off"
        disabled={disabled}
        placeholder={placeholder}
        value={open ? query : current}
        className={cn(FIELD, className)}
        onClick={() => show(true)}
        onFocus={() => show(true)}
        onBlur={() => setOpen(false)}
        onChange={(e) => {
          setOpen(true);
          setActive(0);
          setQuery(e.target.value);
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape" && open) {
            e.preventDefault();
            e.stopPropagation();
            setOpen(false);
          } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            if (!open) return show(true);
            const next = Math.max(0, Math.min(matches.length - 1, active + (e.key === "ArrowDown" ? 1 : -1)));
            setActive(next);
            document.getElementById(`${listId}-${next}`)?.scrollIntoView?.({ block: "nearest" });
          } else if (e.key === "Enter" && open && matches[active]) {
            e.preventDefault();
            pick(matches[active]);
          }
        }}
      />
      <ul
        id={listId}
        role="listbox"
        aria-label="Matching restaurants"
        hidden={!open}
        className={cn("absolute inset-x-0 z-30 max-h-48 overflow-y-auto rounded-xl border border-border-default bg-white p-1 shadow-lg", upward ? "bottom-full mb-1" : "top-full mt-1")}
      >
        {onAdd && (
          <li role="presentation">
            <button
              type="button"
              tabIndex={-1}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                setOpen(false);
                ref.current?.blur();
                onAdd();
              }}
              className="flex w-full items-center gap-2 rounded-lg bg-[var(--admin-icon-well)] px-2.5 py-2 text-sm font-semibold text-brand-navy"
            >
              <Icon name="plusSign" size={14} /> Add New Restaurant
            </button>
          </li>
        )}
        {matches.map((o, i) => (
          <li
            key={o.id}
            id={`${listId}-${i}`}
            role="option"
            aria-selected={i === active}
            onMouseDown={(e) => e.preventDefault()}
            onMouseEnter={() => setActive(i)}
            onClick={() => pick(o)}
            className={cn("cursor-pointer rounded-lg px-2.5 py-2 text-sm text-brand-navy", i === active && "bg-[var(--admin-icon-well)]")}
          >
            {o.label}
          </li>
        ))}
        {!matches.length && (
          <li role="presentation" className="px-2.5 py-2 text-xs text-text-secondary">
            No matching restaurants. Try a shorter search, or add it under Restaurants &amp; menu items.
          </li>
        )}
      </ul>
    </div>
  );
}
