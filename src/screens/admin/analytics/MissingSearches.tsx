"use client";

import { useMemo, useState } from "react";
import { Icon } from "@/components/Icon";
import { ROUTES } from "@/lib/constants/routes";
import { Link } from "@/lib/nav";
import { cn } from "@/lib/utils";
import { BTN_DARK, FIELD } from "../ui";

/** Searches that found nothing: a filter, the terms ranked, and a way to answer the selected one. */
export function MissingSearches({ terms }: { terms: { term: string; count: number }[] }) {
  const [query, setQuery] = useState("");
  const [selectedLabel, setSelectedLabel] = useState("");
  const searches = useMemo(() => terms.map((t) => ({ label: t.term, value: t.count })), [terms]);
  const filtered = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase();
    return needle ? searches.filter((s) => s.label.toLocaleLowerCase().includes(needle)) : searches;
  }, [query, searches]);
  const selected = filtered.find((s) => s.label === selectedLabel) ?? filtered[0];

  if (!searches.length) return <p className="py-3 text-sm text-text-secondary">No unanswered searches recorded for this period.</p>;

  return (
    <div>
      <div className="mb-4">
        <label className="block min-w-[10rem] sm:max-w-56">
          <span className="sr-only">Filter missing searches</span>
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Filter search terms" className={FIELD} />
        </label>
      </div>
      {selected ? (
        <>
          <ol aria-label="Missing searches ranked by frequency" className="max-h-[26rem] divide-y divide-border-divider overflow-y-auto">
            {filtered.map((s, i) => (
              <li key={s.label}>
                <button
                  type="button"
                  aria-pressed={s.label === selected.label}
                  aria-label={`${s.label}, ${s.value} no-result ${s.value === 1 ? "search" : "searches"}`}
                  onClick={() => setSelectedLabel(s.label)}
                  className={cn(
                    "grid w-full grid-cols-[2rem_minmax(0,1fr)_auto] items-center gap-3 rounded-lg px-3 py-3 text-left text-[13px]",
                    s.label === selected.label ? "bg-navy-soft" : "hover:bg-background-warm",
                  )}
                >
                  <span className="tabular-nums text-text-secondary">{i + 1}</span>
                  <span className="min-w-0 break-words text-brand-navy">{s.label}</span>
                  <span className="font-semibold tabular-nums text-brand-navy">{s.value.toLocaleString()}</span>
                </button>
              </li>
            ))}
          </ol>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-background-warm p-3">
            <p aria-live="polite" className="min-w-0 break-words text-xs text-text-secondary">
              <strong className="text-brand-navy">{selected.label}</strong> · {selected.value.toLocaleString()} no-result {selected.value === 1 ? "search" : "searches"}
            </p>
            <Link
              to={`${ROUTES.adminCatalogueNew("fast-hacks")}?title=${encodeURIComponent(selected.label)}`}
              aria-label={`Create a fast hack for ${selected.label}`}
              className={BTN_DARK}
            >
              <Icon name="plusSign" size={14} /> Create fast hack
            </Link>
          </div>
        </>
      ) : (
        <p className="py-3 text-sm text-text-secondary">No search terms match your filter.</p>
      )}
    </div>
  );
}
