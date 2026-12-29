"use client";

import { useId, useRef, useState } from "react";
import { Icon } from "@/components/Icon";
import { ROUTES } from "@/lib/constants/routes";
import { Link } from "@/lib/nav";
import { cn } from "@/lib/utils";
import {
  STARTERS,
  kindLabel,
  searchTemplates,
  type CatalogTemplate,
  type StudioStarter,
  type TemplateKind,
} from "./catalogTemplates";
import type { StudioCard } from "./useCards";

const TYPES: { kind: TemplateKind; name: string; copy: string; img: string }[] = [
  { kind: "fast-hacks", name: "Fast-Food Hack", copy: "Customize a restaurant order.", img: "/img/food-cards-v2/02-turkey-sandwich-640.webp" },
  { kind: "recipes", name: "Home Recipe", copy: "Create a dish people can cook.", img: "/img/food-cards-v2/07-lemon-herb-salmon-640.webp" },
];

const FOCUS = "outline-none focus-visible:ring-2 focus-visible:ring-focus";
const CONTROL = cn("grid size-9 place-items-center rounded-full border border-border-default bg-white text-brand-navy hover:border-brand-navy", FOCUS);

/**
 * "What are you creating?": pick a format, search existing published content to copy as a template
 * (the original is never edited), start from a quick template, or pick up a recent draft.
 */
export function CreateEntry({
  onChoose,
  onTemplate,
  onStarter,
  catalog,
  catalogStatus,
  drafts = [],
}: {
  onChoose: (kind: TemplateKind) => void;
  onTemplate: (source: CatalogTemplate) => void;
  onStarter: (starter: StudioStarter) => void;
  catalog: readonly CatalogTemplate[];
  catalogStatus: "loading" | "ready" | "unavailable";
  /** Unfinished cards, newest first. */
  drafts?: StudioCard[];
}) {
  const [query, setQuery] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);
  const searchId = useId();
  const hasQuery = query.trim().length > 0;
  const matches = searchTemplates(query, catalog);

  return (
    <div className="mx-auto w-full min-w-0 max-w-5xl pb-12">
      <header className="pb-5 pt-1 text-center sm:pb-6">
        <h1 className="text-balance text-[clamp(1.65rem,3vw,2.35rem)] font-bold leading-tight tracking-tight text-brand-navy">What are you creating?</h1>
      </header>

      <div className="grid grid-cols-2 items-stretch gap-2.5 sm:gap-5">
        {TYPES.map(({ kind, name, copy, img }) => {
          const hack = kind === "fast-hacks";
          return (
            <button
              key={kind}
              type="button"
              onClick={() => onChoose(kind)}
              className={cn(
                "group flex min-w-0 flex-col items-center justify-between rounded-2xl border border-border-default bg-[#f7f7f7] px-2 pb-5 pt-2 text-center transition-colors sm:px-5 sm:pb-7",
                hack ? "hover:border-accent-button" : "hover:border-brand-navy",
                FOCUS,
              )}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- static art, sized by the card */}
              <img src={img} alt="" className="h-[clamp(7.5rem,18vw,15rem)] w-full object-contain mix-blend-multiply" width="620" height="620" />
              <span className="mt-3 flex min-w-0 flex-col items-center gap-1">
                <span className={cn("text-balance text-base font-bold sm:text-xl", hack ? "text-accent-ink" : "text-brand-navy")}>{name}</span>
                <span className="text-balance text-xs leading-snug text-text-secondary sm:text-sm">{copy}</span>
              </span>
              <span
                aria-hidden
                className={cn(
                  "mt-2 grid size-7 place-items-center rounded-full sm:size-8",
                  hack
                    ? "bg-accent-soft text-accent-ink group-hover:bg-accent-button group-hover:text-white"
                    : "bg-primary-soft text-brand-navy group-hover:bg-brand-navy group-hover:text-white",
                )}
              >
                <Icon name="chevronRight" size={16} color="currentColor" />
              </span>
            </button>
          );
        })}
      </div>

      <section aria-labelledby={`${searchId}-heading`} className="mt-7 min-w-0 sm:mt-8">
        <h2 id={`${searchId}-heading`} className="mb-2 text-lg font-bold text-brand-navy sm:text-xl">
          Start from existing content
        </h2>
        <label htmlFor={searchId} className="sr-only">
          Search recipes and Fast Hacks
        </label>
        <div role="search" aria-label="Find a template" className="relative">
          <Icon name="search" size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-secondary" />
          <input
            id={searchId}
            type="search"
            ref={searchRef}
            value={query}
            maxLength={120}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search existing content"
            className="min-h-11 w-full min-w-0 rounded-xl border border-border-strong bg-white py-2.5 pl-10 pr-11 text-sm text-brand-navy outline-none placeholder:text-text-secondary focus:ring-2 focus:ring-focus [&::-webkit-search-cancel-button]:hidden"
          />
          {query && (
            <button
              type="button"
              aria-label="Clear template search"
              onClick={() => {
                setQuery("");
                searchRef.current?.focus();
              }}
              className={cn(CONTROL, "absolute right-1.5 top-1/2 -translate-y-1/2 border-0")}
            >
              <Icon name="close" size={16} />
            </button>
          )}
        </div>
        {hasQuery && (
          <>
            <p role="status" className="mb-2 mt-3 text-xs text-text-secondary">
              {catalogStatus === "loading"
                ? "Loading published content… "
                : catalogStatus === "unavailable"
                  ? "Published content could not be loaded. Quick templates are still searchable. "
                  : ""}
              {matches.length
                ? `${matches.length} ${matches.length === 1 ? "match" : "matches"}`
                : catalogStatus !== "loading"
                  ? "No matches. Try a dish, ingredient, or restaurant."
                  : ""}
            </p>
            {matches.length > 0 && (
              <ul aria-label="Matching templates" className="flex min-w-0 gap-3 overflow-x-auto pb-3 pt-0.5">
                {matches.map((result) => {
                  const subtitle = `${kindLabel(result.kind)}${result.location ? ` · ${result.location}` : ""}${"starter" in result ? " · Quick template" : " · Published"}`;
                  return (
                    <li className="w-40 min-w-0 shrink-0 sm:w-48" key={result.id}>
                      <button
                        type="button"
                        aria-label={`Use ${result.title} as a template`}
                        onClick={() => ("source" in result ? onTemplate(result.source) : onStarter(result.starter))}
                        className={cn("flex h-full w-full min-w-0 flex-col overflow-hidden rounded-xl border border-border-default bg-[#f7f7f7] text-left hover:border-brand-navy", FOCUS)}
                      >
                        <span className="flex aspect-square w-full items-center justify-center">
                          {result.image && (
                            // eslint-disable-next-line @next/next/no-img-element -- thumbnail of an arbitrary hosted URL
                            <img src={result.image} alt="" loading="lazy" width="192" height="192" className="size-full object-contain mix-blend-multiply" />
                          )}
                        </span>
                        <span className="flex min-w-0 items-center gap-1.5 p-2.5">
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-semibold text-brand-navy" title={result.title}>{result.title}</span>
                            <span className="mt-0.5 line-clamp-2 break-words text-xs text-text-secondary" title={subtitle}>
                              {subtitle}
                            </span>
                          </span>
                          <Icon name="chevronRight" size={14} className="shrink-0 text-brand-navy" />
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </>
        )}
      </section>

      <section aria-labelledby="quick-templates-heading" className="mt-7 min-w-0 sm:mt-8">
        <h2 id="quick-templates-heading" className="mb-3 text-lg font-bold text-brand-navy sm:text-xl">
          Quick templates
        </h2>
        <div data-testid="quick-templates-rail" className="flex min-w-0 flex-wrap gap-2">
          {STARTERS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => onStarter(t)}
              title={`${t.title} · ${t.chain || "Home Recipe"}`}
              className={cn(
                "inline-flex min-h-11 items-center gap-2 rounded-full border border-border-default bg-white px-3 py-2 text-xs font-semibold text-brand-navy transition-colors hover:border-accent-button hover:bg-accent-soft sm:text-sm",
                FOCUS,
              )}
            >
              <Icon name={t.chain ? "restaurant" : "chefHat"} size={16} />
              {t.title}
            </button>
          ))}
        </div>
      </section>

      {drafts.length > 0 && (
        <details open className="mt-7 border-t border-border-default pt-4 text-[13px] text-text-secondary sm:mt-8">
          <summary className="w-fit cursor-pointer py-1">
            Recent drafts <span className="ml-1 text-[var(--admin-selected)]">{drafts.length}</span>
          </summary>
          <ul className="mt-2 divide-y divide-border-divider rounded-xl border border-border-default bg-white px-4">
            {drafts.slice(0, 5).map((d) => (
              <li key={`${d.kind}:${d.item.id}`}>
                <Link to={ROUTES.adminCatalogueItem(d.kind, d.item.id)} className="flex min-h-12 items-center justify-between gap-3 py-2 text-sm text-text-primary hover:text-primary">
                  <span className="min-w-0 truncate font-semibold">{d.name}</span>
                  <span className="shrink-0 text-xs text-text-secondary">
                    {d.kind === "recipes" ? "Recipe" : "Fast hack"}
                    {d.status === "REJECTED" && " · Changes requested"} <span aria-hidden>→</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
