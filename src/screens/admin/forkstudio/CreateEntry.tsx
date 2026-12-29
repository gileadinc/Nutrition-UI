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

const TYPES: { kind: TemplateKind; name: string; copy: string; img: string; icon: "bolt" | "chefHat" }[] = [
  { kind: "fast-hacks", name: "Fast-Food Hack", copy: "Customize a restaurant order.", img: "/img/food-cards-v2/02-turkey-sandwich-640.webp", icon: "bolt" },
  { kind: "recipes", name: "Home Recipe", copy: "Create a dish people can cook.", img: "/img/food-cards-v2/07-lemon-herb-salmon-640.webp", icon: "chefHat" },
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
  const rail = useRef<HTMLDivElement>(null);
  const searchId = useId();
  const hasQuery = query.trim().length > 0;
  const matches = searchTemplates(query, catalog);

  function step(direction: -1 | 1) {
    const el = rail.current;
    if (!el) return;
    const [first, second] = Array.from(el.children) as HTMLElement[];
    const width = first && second ? second.offsetLeft - first.offsetLeft : el.clientWidth / 2;
    const reduce = typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollBy({ left: direction * width, behavior: reduce ? "auto" : "smooth" });
  }

  return (
    <div className="mx-auto w-full min-w-0 max-w-5xl pb-12">
      <header className="pb-5 pt-1 text-center sm:pb-6">
        <h1 className="text-balance text-[clamp(1.65rem,3vw,2.35rem)] font-bold leading-tight tracking-tight text-brand-navy">What are you creating?</h1>
      </header>

      <div className="grid grid-cols-2 items-stretch gap-2.5 sm:gap-5">
        {TYPES.map(({ kind, name, copy, img, icon }) => (
          <button
            key={kind}
            type="button"
            onClick={() => onChoose(kind)}
            className={cn("group flex min-w-0 flex-col items-center justify-between rounded-2xl border border-border-default bg-white px-2 pb-4 pt-2 text-center transition-colors hover:border-brand-navy sm:px-5 sm:pb-5", FOCUS)}
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- static art, sized by the card */}
            <img src={img} alt="" className="h-[clamp(5.7rem,16vw,11rem)] w-full object-contain" width="620" height="620" />
            <span className="mt-2 flex min-w-0 flex-col items-center gap-1">
              <span className="flex items-center gap-2 text-balance text-sm font-bold text-brand-navy sm:text-xl">
                <Icon name={icon} size={18} className="hidden sm:block" />
                {name}
              </span>
              <span className="text-balance text-[11px] leading-snug text-text-secondary sm:text-sm">{copy}</span>
            </span>
            <span aria-hidden className="mt-3 grid size-7 place-items-center rounded-full bg-background-warm text-accent-ink group-hover:bg-brand-navy group-hover:text-white sm:size-8">
              →
            </span>
          </button>
        ))}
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
            placeholder="Search recipes and Fast Hacks"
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
        {!hasQuery && <p className="mt-2 text-xs text-text-secondary">Use an existing published card as a starting point. The original stays exactly as it is.</p>}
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
              <ul aria-label="Matching templates" className="grid max-h-80 min-w-0 gap-2 overflow-y-auto rounded-xl p-0.5 sm:grid-cols-2">
                {matches.map((result) => {
                  const subtitle = `${kindLabel(result.kind)}${result.location ? ` · ${result.location}` : ""}${"starter" in result ? " · Quick template" : " · Published"}`;
                  return (
                    <li className="min-w-0" key={result.id}>
                      <button
                        type="button"
                        aria-label={`Use ${result.title} as a template`}
                        onClick={() => ("source" in result ? onTemplate(result.source) : onStarter(result.starter))}
                        className={cn("flex min-h-16 w-full min-w-0 items-center gap-3 rounded-xl border border-border-default bg-white p-2.5 text-left hover:border-brand-navy", FOCUS)}
                      >
                        {result.image && (
                          // eslint-disable-next-line @next/next/no-img-element -- small thumbnail of an arbitrary hosted URL
                          <img src={result.image} alt="" loading="lazy" width="44" height="44" className="size-11 shrink-0 rounded-lg bg-white object-contain" />
                        )}
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold text-brand-navy" title={result.title}>{result.title}</span>
                          <span className="mt-0.5 line-clamp-2 break-words text-xs text-text-secondary" title={subtitle}>
                            {subtitle}
                          </span>
                        </span>
                        <Icon name="chevronRight" size={16} className="shrink-0 text-brand-navy" />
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
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 id="quick-templates-heading" className="text-lg font-bold text-brand-navy sm:text-xl">
            Quick templates
          </h2>
          <div className="flex gap-1.5">
            <button type="button" aria-label="Previous template" onClick={() => step(-1)} className={CONTROL}>
              <Icon name="chevronLeft" size={16} />
            </button>
            <button type="button" aria-label="Next template" onClick={() => step(1)} className={CONTROL}>
              <Icon name="chevronRight" size={16} />
            </button>
          </div>
        </div>
        <div
          ref={rail}
          data-testid="quick-templates-rail"
          className="flex min-w-0 snap-x snap-mandatory gap-2.5 overflow-x-auto overscroll-x-contain rounded-xl pb-2 [scrollbar-width:none] sm:gap-3 [&::-webkit-scrollbar]:hidden"
          onKeyDown={(e) => {
            if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
              e.preventDefault();
              step(e.key === "ArrowLeft" ? -1 : 1);
            }
          }}
        >
          {STARTERS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => onStarter(t)}
              className={cn(
                "flex w-[calc((100%-.625rem)/2)] shrink-0 snap-start flex-col overflow-hidden rounded-xl border border-border-default bg-white p-2 text-left transition-colors hover:border-brand-navy sm:w-[calc((100%-1.5rem)/3)] lg:w-[calc((100%-2.25rem)/4)]",
                FOCUS,
              )}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- static art */}
              <img src={t.img} alt="" loading="lazy" width="640" height="640" className="h-24 w-full object-contain sm:h-28" />
              <span className="w-full min-w-0 px-1 pb-1 pt-2">
                <span className="block truncate text-xs font-semibold leading-snug text-brand-navy sm:text-sm" title={t.title}>{t.title}</span>
                <span className="mt-0.5 line-clamp-2 break-words text-[11px] font-medium text-text-secondary" title={t.chain || "Home Recipe"}>{t.chain || "Home Recipe"}</span>
              </span>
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
