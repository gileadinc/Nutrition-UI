"use client";

import { useMemo, useState } from "react";
import { Icon } from "@/components/Icon";
import { ROUTES } from "@/lib/constants/routes";
import { Link } from "@/lib/nav";
import { BTN_DARK, FIELD } from "../ui";
import { CountColumns } from "./CountColumns";

/** The most columns drawn at once; a filter narrows the list to find the rest. */
const PLOTTED = 8;

/** Searches that found nothing: a filter, the top terms as columns, and a way to answer the selected one. */
export function MissingSearches({ terms }: { terms: { term: string; count: number }[] }) {
  const [query, setQuery] = useState("");
  const [selectedLabel, setSelectedLabel] = useState("");
  const searches = useMemo(() => terms.map((t) => ({ label: t.term, value: t.count })), [terms]);
  const filtered = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase();
    return needle ? searches.filter((s) => s.label.toLocaleLowerCase().includes(needle)) : searches;
  }, [query, searches]);
  const plotted = filtered.slice(0, PLOTTED);
  const selected = plotted.find((s) => s.label === selectedLabel) ?? plotted[0];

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
          {filtered.length > plotted.length && (
            <p className="mb-2 text-xs text-text-secondary">
              Top {plotted.length} of {filtered.length} matching terms
            </p>
          )}
          <CountColumns
            rows={plotted}
            scaleRows={searches}
            label="Missing searches ranked by frequency"
            unit={{ singular: "no-result search", plural: "no-result searches" }}
            selected={selected.label}
            onSelect={(row) => setSelectedLabel(row.label)}
          />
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
