"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Icon, PageContainer, SearchField } from "@/components";
import { ProductCardImage } from "@/components/Cards/ProductCard";
import { discoveryApi, getErrorMessage, type FastHack, type MenuItem, type Recipe } from "@/lib/api";
import { useDebouncedValue } from "@/lib/hooks";
import { Link, useNavigate, useSearchParams } from "@/lib/nav";
import { fitFor, fitsToday, type Budget } from "@/lib/nutrition";
import { useAllFastHacks, useAllRecipes, useDayBudget, useRecentSearches } from "@/lib/store";
import { nearParams, useUserLocation } from "@/lib/location";
import { cn } from "@/lib/utils";
import {
  humanize,
  isLimitedCheck,
  menuItemToHack,
  toHackVM,
  toRecipeVM,
  type HackVM,
  type RecipeVM,
} from "./adapt";

const QUICK_PICKS = ["Breakfast", "High protein", "Low carb", "Under 500 calories", "Under 30 minutes"];

const SUGGESTIONS = [
  "High protein under 500 calories",
  "Something nearby I can grab in 15 minutes",
  "Lower carb lunch",
];
/** The mark beside each suggestion, in the same order. */
const SUGGESTION_ART = [
  { icon: "categoryDinner", tone: "bg-[#FFF0E3] text-[#A7440A]" },
  { icon: "location", tone: "bg-navy-soft text-brand-navy" },
  { icon: "leaf", tone: "bg-navy-soft text-brand-navy" },
] as const;

/** What a free-text query asks for: loose words plus numeric / dietary limits. */
interface Parsed {
  terms: string[];
  minProtein: number | null;
  maxCalories: number | null;
  maxMinutes: number | null;
  diets: string[];
}

const FILLER = new Set(
  (
    "a an the i me my we can could would should will to for of on at in with and or but " +
    "something anything nearby near grab get find show give some want need looking " +
    "meal meals food tonight today now quick quickly cook cooking eat"
  ).split(" "),
);

function parseQuery(query: string): Parsed {
  let rest = ` ${query.toLowerCase()} `;
  const take = (re: RegExp) => {
    const m = rest.match(re);
    if (m) rest = rest.replace(re, " ");
    return m;
  };
  const out: Parsed = {
    terms: [],
    minProtein: null,
    maxCalories: null,
    maxMinutes: null,
    diets: [],
  };
  const grams = take(/\s(\d+)\s*g\+?\s*protein\s/);
  if (grams) out.minProtein = Number(grams[1]);
  else if (take(/\shigh[- ]protein\s/)) out.minProtein = 25;
  const mins = take(/\s(?:under|below|within|in|less than)\s*(\d+)\s*(?:minutes|mins|min)\s/);
  if (mins) out.maxMinutes = Number(mins[1]);
  const kcal = take(/\s(?:under|below|less than)\s*(\d+)\s*(?:calories|kcal|cal)?\s/);
  if (kcal) out.maxCalories = Number(kcal[1]);
  if (take(/\svegetarian\s/)) out.diets.push("Vegetarian");
  if (take(/\svegan\s/)) out.diets.push("Vegan");
  if (take(/\slow[- ]carb\s/)) out.diets.push("Low carb");
  out.terms = rest.split(/[^a-z0-9&-]+/).filter((w) => w.length > 1 && !FILLER.has(w));
  return out;
}


/** Does a hit satisfy the numeric / dietary limits in the query? */
function matchesLimits(h: Hit, p: Parsed) {
  if (p.minProtein != null && h.protein < p.minProtein) return false;
  if (p.maxCalories != null && !(h.calories > 0 && h.calories <= p.maxCalories)) return false;
  if (p.maxMinutes != null && h.minutes != null && h.minutes > p.maxMinutes) return false;
  for (const d of p.diets) {
    if (d === "Low carb" && !(h.carbs > 0 && h.carbs <= (h.minutes != null ? 30 : 35)))
      return false;
    if ((d === "Vegetarian" || d === "Vegan") && !h.tags.some((t) => /veg|plant/i.test(t)))
      return false;
  }
  return true;
}


const PAGE_SIZE = 10;

/** Every match for the words, not only the first page, so counts and limits cover them all. */
async function searchAll(params: Parameters<typeof discoveryApi.searchDiscovery>[0]) {
  // 100 is the most the search endpoint returns at once.
  const page = (n: number) => discoveryApi.searchDiscovery({ ...params, page: n, limit: 100 });
  const first = await page(1);
  const pages = first.pagination?.totalPages ?? 1;
  const rest = await Promise.all(
    Array.from({ length: Math.max(0, pages - 1) }, (_, i) => page(i + 2)),
  );
  return { ...first, items: [...first.items, ...rest.flatMap((r) => r.items)] };
}

type Scope = "all" | "recipes" | "hacks";
const scopeOf = (v: string | null): Scope => (v === "recipes" || v === "hacks" ? v : "all");

const COPY: Record<Scope, { label: string; title: string; placeholder: string }> = {
  all: {
    label: "Search food and recipes",
    title: "What are you hungry for?",
    placeholder: 'Try "chicken" or "high protein under 500"',
  },
  recipes: {
    label: "Search recipes",
    title: "Find a recipe",
    placeholder: 'Try "chicken" or "vegetarian under 30 minutes"',
  },
  hacks: {
    label: "Search fast hacks",
    title: "Find a fast hack",
    placeholder: 'Try "chipotle" or "high protein under 500"',
  },
};

interface Hit {
  id: string;
  title: string;
  subtitle: string;
  image: string;
  calories: number;
  protein: number;
  carbs: number;
  /** Recipes only. */
  minutes: number | null;
  tags: string[];
  to: string;
  /** Not every ingredient could be checked against the user's allergies and diet. */
  limitedCheck: boolean;
}

const hackToHit = (h: HackVM): Hit => ({
  id: h.id,
  title: h.title,
  subtitle: [h.restaurant, h.distanceMi != null ? `${h.distanceMi} mi` : null]
    .filter(Boolean)
    .join(" · "),
  image: h.image,
  calories: h.calories,
  protein: h.protein,
  carbs: h.carbs,
  minutes: null,
  tags: h.tags,
  to: `/hack/${h.id}`,
  limitedCheck: isLimitedCheck(h),
});

const recipeToHit = (r: RecipeVM): Hit => ({
  id: r.id,
  title: r.title,
  subtitle: [r.time, r.badge].filter(Boolean).join(" · ") || "Recipe",
  image: r.image,
  calories: r.calories,
  protein: r.protein,
  carbs: r.carbs,
  minutes: r.minutes,
  tags: r.tags,
  to: `/recipes/${r.id}`,
  limitedCheck: isLimitedCheck(r),
});

function toHits(items: unknown[]): { hacks: Hit[]; recipes: Hit[] } {
  const hacks: Hit[] = [];
  const recipes: Hit[] = [];
  for (const raw of items) {
    const it = raw as { type?: string };
    if (it.type === "recipe") recipes.push(recipeToHit(toRecipeVM(raw as Recipe)));
    // Fast Hacks are named by `title`; restaurant menu items by `name`.
    else if (it.type === "fast_hack") hacks.push(hackToHit(toHackVM(raw as FastHack)));
    else if (it.type === "menu_item")
      hacks.push(hackToHit(menuItemToHack(raw as MenuItem)));
  }
  return { hacks, recipes };
}

export function SearchScreen() {
  const navigate = useNavigate();
  const { budget } = useDayBudget();
  const { recent, remember, clear } = useRecentSearches();
  const [params] = useSearchParams();
  // The tabs change the scope in place; the route's ?scope= is where it starts.
  const [scope, setScope] = useState<Scope>(() => scopeOf(params.get("scope")));
  const copy = COPY[scope];
  const [value, setValue] = useState(() => params.get("q") ?? "");
  const [active, setActive] = useState({ forQuery: "", index: -1 });
  const input = useRef<HTMLInputElement>(null);
  const top = useRef<HTMLDivElement>(null);
  const q = value.trim();
  // Punctuation alone parses to no words and no limits, which would otherwise list everything.
  const noWords = q !== "" && !/[\p{L}\p{N}]/u.test(q);
  const parsed = useMemo(() => parseQuery(q), [q]);
  const termsKey = parsed.terms.join(" ");
  const debouncedTerms = useDebouncedValue(termsKey, 250);
  const [state, setState] = useState<{
    forQuery: string;
    hacks: Hit[];
    recipes: Hit[];
    error: string | null;
    /** The query needs a location ("near me") and none was sent. */
    locationRequired: boolean;
    /** The backend's note that these are looser matches than what was typed. */
    message: string | null;
  }>({ forQuery: "", hacks: [], recipes: [], error: null, locationRequired: false, message: null });
  const { coords, request: requestLocation } = useUserLocation();
  const latitude = coords?.latitude;
  const longitude = coords?.longitude;
  const hacksRes = useAllFastHacks(nearParams(coords));
  const recipesRes = useAllRecipes();

  // Free-text words go to the backend search; numeric and dietary limits are applied below.
  useEffect(() => {
    if (!debouncedTerms) return;
    let off = false;
    searchAll({ query: debouncedTerms, scope: "all", latitude, longitude })
      .then((res) => {
        if (!off)
          setState({
            forQuery: debouncedTerms,
            ...toHits(res.items),
            error: null,
            locationRequired: res.locationRequired === true,
            // Only a widened search needs explaining; an empty one has its own card.
            message: res.items.length ? (res.fallback?.message ?? null) : null,
          });
      })
      .catch((err) => {
        if (!off)
          setState({
            forQuery: debouncedTerms,
            hacks: [],
            recipes: [],
            error: getErrorMessage(err),
            locationRequired: false,
            message: null,
          });
      });
    return () => {
      off = true;
    };
  }, [debouncedTerms, latitude, longitude]);

  // The catalogue: used when the query has no free-text words ("high protein") and for "Fits your day".
  const catalogue = useMemo(
    () => ({
      hacks: (hacksRes.data?.items ?? []).map((raw) => hackToHit(toHackVM(raw))),
      recipes: (recipesRes.data?.items ?? []).map((raw) => recipeToHit(toRecipeVM(raw))),
    }),
    [hacksRes.data, recipesRes.data],
  );

  const byText = termsKey !== "";
  const fresh =
    q !== "" &&
    (byText
      ? state.forQuery === debouncedTerms && debouncedTerms === termsKey
      : !(hacksRes.isLoading || recipesRes.isLoading));
  const showHacks = scope !== "recipes";
  const showRecipes = scope !== "hacks";
  // Both catalogues always answer, so a tab's count never reads 0 because another is selected.
  const hacks = useMemo(() => {
    if (!fresh || noWords) return [];
    return (byText ? state.hacks : catalogue.hacks).filter((h) => matchesLimits(h, parsed));
  }, [fresh, noWords, byText, state, catalogue, parsed]);
  const recipes = useMemo(() => {
    if (!fresh || noWords) return [];
    return (byText ? state.recipes : catalogue.recipes).filter((h) => matchesLimits(h, parsed));
  }, [fresh, noWords, byText, state, catalogue, parsed]);
  const flat = useMemo(
    () => [...(showHacks ? hacks : []), ...(showRecipes ? recipes : [])],
    [hacks, recipes, showHacks, showRecipes],
  );
  const total = flat.length;
  const all = hacks.length + recipes.length;
  // A new query or tab starts again from the first page.
  const listKey = `${scope}|${q}`;
  const [paging, setPaging] = useState({ forList: "", page: 1 });
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(paging.forList === listKey ? paging.page : 1, pageCount);
  const shown = flat.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const activeKey = `${listKey}|${page}`;
  const activeIdx = active.forQuery === activeKey ? active.index : -1;
  const setIdx = (i: number) => setActive({ forQuery: activeKey, index: i });
  const goToPage = (next: number) => {
    setPaging({ forList: listKey, page: next });
    top.current?.scrollIntoView({ block: "start" });
  };

  const open = (to: string) => {
    if (q) remember(q);
    navigate(to);
  };
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (total === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setIdx((activeIdx + 1) % shown.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setIdx(activeIdx <= 0 ? shown.length - 1 : activeIdx - 1);
    } else if (e.key === "Enter" && activeIdx >= 0) {
      e.preventDefault();
      open(shown[activeIdx].to);
    } else if (e.key === "Enter" && q) remember(q);
  };
  const loading = q !== "" && !fresh;
  const activeId = activeIdx >= 0 ? shown[activeIdx].id : null;

  const tab = (key: Scope, label: string, count: number | null) => {
    const on = scope === key;
    return (
      <button
        key={key}
        type="button"
        aria-pressed={on}
        aria-label={count === null ? label : `${label}, ${count}`}
        onClick={() => setScope(key)}
        className={cn(
          "ft-chip tap-44 relative flex min-h-10 shrink-0 items-center rounded-full border px-4 text-[0.8125rem] type-item-title transition-colors",
          on
            ? "whitespace-nowrap border-transparent bg-primary text-white"
            : "border-border-default bg-surface-card text-text-primary hover:border-text-neutral-400",
        )}
      >
        {label}
        {count !== null && (
          <span
            className={cn(
              "ml-1.5 text-[0.75rem] tabular-nums",
              on ? "text-white/85" : "text-text-secondary",
            )}
          >
            {count}
          </span>
        )}
      </button>
    );
  };

  const chip = (icon: "history" | "search", label: string, onClick: () => void) => (
    <button
      key={label}
      type="button"
      onClick={onClick}
      className="ft-chip tap-44 relative flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-border-default bg-surface-card px-3.5 text-[0.8125rem] type-item-title text-text-primary hover:border-text-neutral-400"
    >
      <Icon name={icon} size={14} color="var(--color-text-neutral-600)" />
      <span className="truncate">{label}</span>
    </button>
  );

  const quickPicks = (
    <section aria-label="Quick Picks" className="mt-3">
      <h2 className="eyebrow flex min-h-11 items-center text-[0.75rem]">Quick Picks</h2>
      <div className="rail-scroll -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:flex-wrap md:overflow-visible md:px-0">
        {QUICK_PICKS.map((p) => chip("search", p, () => setValue(p)))}
      </div>
    </section>
  );

  return (
    <PageContainer variant="focused" pathname="/search" className="max-md:px-4 max-md:pt-2">
      <div ref={top} className="mx-auto w-full max-w-[1080px] scroll-mt-24">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            aria-label="Go back"
            onClick={() => navigate(-1)}
            className="tap-44 relative flex size-11 shrink-0 items-center justify-center rounded-full border border-border-default bg-surface-card"
          >
            <Icon name="arrowBack" size={20} color="var(--color-text-primary)" />
          </button>
          <SearchField
            id="search"
            inputRef={input}
            label={copy.label}
            size="lg"
            autoFocus
            value={value}
            onChange={setValue}
            onKeyDown={onKeyDown}
            role="combobox"
            aria-expanded={total > 0}
            aria-controls="search-results"
            aria-activedescendant={activeIdx >= 0 ? `result-${shown[activeIdx].id}` : undefined}
            placeholder={copy.placeholder}
            className="min-w-0 flex-1"
            inputClassName="text-ellipsis text-[0.9375rem] type-body placeholder:text-text-neutral-400"
          />
        </div>

        <div
          role="group"
          aria-label="Show"
          className="rail-scroll -mx-4 mt-3 flex gap-2 overflow-x-auto px-4 md:mx-0 md:px-0"
        >
          {tab("all", "All", q && fresh ? all : null)}
          {tab("hacks", "Fast Hacks", q && fresh ? hacks.length : null)}
          {tab("recipes", "Recipes", q && fresh ? recipes.length : null)}
        </div>

        {!q ? (
          <div className="pb-6">
            {recent.length > 0 && (
              <section aria-label="Recent Searches" className="mt-3">
                <div className="flex min-h-11 items-center">
                  <h2 className="eyebrow flex-1 text-[0.75rem]">Recent</h2>
                  <button
                    type="button"
                    onClick={clear}
                    className="tap-44 relative px-2 text-[0.75rem] type-item-title text-text-neutral-600"
                  >
                    Clear
                  </button>
                </div>
                <div className="flex flex-wrap gap-x-2">
                  {recent.map((r) => chip("history", r, () => setValue(r)))}
                </div>
              </section>
            )}
            {quickPicks}
            <section aria-label="Try Asking" className="mt-3">
              <h2 className="eyebrow flex min-h-11 items-center text-[0.75rem]">Try Asking</h2>
              <div className="flex flex-col gap-2">
                {SUGGESTIONS.map((sg, i) => (
                  <button
                    key={sg}
                    type="button"
                    onClick={() => {
                      setValue(sg);
                      input.current?.focus();
                    }}
                    className="flex min-h-14 items-center gap-3 rounded-2xl border border-border-default bg-surface-card py-2 pl-3 pr-3.5 text-left transition-colors hover:border-brand-navy"
                  >
                    <span
                      aria-hidden
                      className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${SUGGESTION_ART[i].tone}`}
                    >
                      <Icon name={SUGGESTION_ART[i].icon} size={21} />
                    </span>
                    <span className="min-w-0 flex-1 text-[0.875rem] type-item-title text-text-primary">
                      {sg}
                    </span>
                    <Icon name="chevronRight" size={16} color="var(--color-text-secondary)" />
                  </button>
                ))}
              </div>
            </section>
          </div>
        ) : loading ? (
          <p role="status" className="mt-6 text-[0.8125rem] type-meta text-text-secondary">
            Searching…
          </p>
        ) : byText && state.error ? (
          <section className="mt-5 rounded-[18px] border border-border-default bg-surface-card px-5 pb-6 pt-6 text-center">
            <Icon name="alert" size={24} color="var(--color-text-secondary)" />
            <p className="mt-2 text-[0.9375rem] type-section-title text-text-primary">
              Search isn&apos;t working right now
            </p>
            <p className="mt-1 text-[0.8125rem] type-meta text-text-secondary">{state.error}</p>
          </section>
        ) : all === 0 || total === 0 ? (
          <div className="pb-6">
            <section className="mt-5 rounded-[18px] border border-border-default bg-surface-card px-5 pb-3 pt-6 text-center">
              <span
                aria-hidden
                className="mx-auto flex size-12 items-center justify-center rounded-full bg-navy-soft"
              >
                <Icon name="search" size={22} color="var(--color-primary)" />
              </span>
              <p className="mt-3 text-[0.9375rem] type-section-title text-text-primary">
                {byText && state.locationRequired ? "Where are you?" : <>Nothing matched “{q}”</>}
              </p>
              <p className="mt-1 text-[0.8125rem] type-meta text-text-secondary">
                {byText && state.locationRequired
                  ? "This search is about places near you. Share your location and we’ll look nearby."
                  : "Check the spelling, try fewer words, or start from one of these."}
              </p>
              <div className="mt-1 flex flex-wrap justify-center gap-1">
                {byText && state.locationRequired && (
                  <button
                    type="button"
                    onClick={requestLocation}
                    className="tap-44 relative flex items-center px-3 text-[0.8125rem] type-item-title text-primary"
                  >
                    Use my location
                  </button>
                )}
                <Link
                  to="/fast-hacks"
                  className="tap-44 relative flex items-center px-3 text-[0.8125rem] type-item-title text-primary"
                >
                  Browse fast hacks
                </Link>
                <Link
                  to="/recipes"
                  className="tap-44 relative flex items-center px-3 text-[0.8125rem] type-item-title text-primary"
                >
                  Browse recipes
                </Link>
              </div>
            </section>
            {quickPicks}
          </div>
        ) : (
          <div id="search-results" className="pb-6">
            <p
              className="mt-3.5 truncate text-[0.8125rem] type-meta text-text-secondary"
              role="status"
            >
              <span className="type-item-title text-text-primary">{total}</span>
              {total === 1 ? " result for " : " results for "}
              <span className="type-item-title text-text-primary">“{q}”</span>
            </p>
            {byText && state.message && (
              <p className="mt-1 text-[0.8125rem] type-meta text-text-secondary">{state.message}</p>
            )}
            {showHacks && (
              <ResultGroup
                title="Fast Hacks"
                total={hacks.length}
                hits={shown.filter((h) => hacks.includes(h))}
                query={q}
                emptyNote="No fast hack matches this."
                activeId={activeId}
                budget={budget}
                kind="hack"
                onOpen={open}
              />
            )}
            {showRecipes && (
              <ResultGroup
                title="Recipes"
                total={recipes.length}
                hits={shown.filter((h) => recipes.includes(h))}
                query={q}
                emptyNote="No recipe matches this."
                activeId={activeId}
                budget={budget}
                kind="recipe"
                onOpen={open}
              />
            )}
            {pageCount > 1 && <Pager page={page} count={pageCount} onChange={goToPage} />}
          </div>
        )}
      </div>
    </PageContainer>
  );
}

/** First, last and the pages around the current one; a gap stands for the rest. */
function pageNumbers(page: number, count: number): (number | "gap")[] {
  const wanted = [1, page - 1, page, page + 1, count].filter((n) => n >= 1 && n <= count);
  const out: (number | "gap")[] = [];
  let last = 0;
  for (const n of [...new Set(wanted)].sort((a, b) => a - b)) {
    // A single skipped page is shown rather than replaced by a gap.
    if (n - last === 2) out.push(n - 1);
    else if (n - last > 2) out.push("gap");
    out.push(n);
    last = n;
  }
  return out;
}

function Pager({
  page,
  count,
  onChange,
}: {
  page: number;
  count: number;
  onChange: (page: number) => void;
}) {
  const base =
    "tap-44 relative flex h-10 min-w-10 items-center justify-center rounded-full border text-[0.8125rem] type-item-title tabular-nums transition-colors";
  const idle = "border-border-default bg-surface-card text-text-primary hover:border-brand-navy";
  const step = (label: string, to: number, icon: "arrowBack" | "chevronRight") => (
    <button
      type="button"
      aria-label={label}
      disabled={to < 1 || to > count}
      onClick={() => onChange(to)}
      className={cn(base, idle, "disabled:opacity-40")}
    >
      <Icon name={icon} size={16} color="var(--color-text-primary)" />
    </button>
  );
  return (
    <nav aria-label="Result pages" className="mt-5 flex flex-wrap items-center justify-center gap-1.5">
      {step("Previous page", page - 1, "arrowBack")}
      {pageNumbers(page, count).map((n, i) =>
        n === "gap" ? (
          <span key={`gap-${i}`} aria-hidden className="px-1 text-text-secondary">
            …
          </span>
        ) : (
          <button
            key={n}
            type="button"
            aria-label={`Page ${n}`}
            aria-current={n === page ? "page" : undefined}
            onClick={() => onChange(n)}
            className={cn(base, "px-2", n === page ? "border-primary bg-primary text-white" : idle)}
          >
            {n}
          </button>
        ),
      )}
      {step("Next page", page + 1, "chevronRight")}
    </nav>
  );
}

function ResultGroup({
  title,
  total,
  hits,
  query,
  emptyNote,
  activeId,
  budget,
  kind,
  onOpen,
}: {
  title: string;
  /** Matches across every page; `hits` is only this page's share. */
  total: number;
  hits: Hit[];
  query: string;
  emptyNote: string;
  activeId: string | null;
  budget: Budget;
  kind: "hack" | "recipe";
  onOpen: (to: string) => void;
}) {
  // This group's matches are all on other pages.
  if (total > 0 && hits.length === 0) return null;
  return (
    <section aria-label={title} className="mt-3">
      <h2 className="eyebrow flex min-h-11 items-center text-[0.75rem]">
        {title} · {total}
      </h2>
      {total === 0 ? (
        <p className="text-[0.8125rem] type-meta text-text-secondary">{emptyNote}</p>
      ) : (
        <ul className="grid grid-cols-1 gap-2 lg:grid-cols-2 lg:gap-3">
          {hits.map((h) => (
            <HitRow
              key={h.id}
              hit={h}
              query={query}
              kind={kind}
              fits={fitsToday(fitFor(h, budget))}
              active={activeId === h.id}
              onOpen={onOpen}
            />
          ))}
        </ul>
      )}
    </section>
  );
}

/** The title with each typed word set bold. */
function Highlighted({ text = "", query }: { text?: string; query: string }) {
  const words = query
    .toLowerCase()
    .split(/\s+/)
    .filter((w) => w.length > 1);
  if (words.length === 0) return <>{text}</>;
  const pattern = new RegExp(
    `(${words.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`,
    "ig",
  );
  return (
    <>
      {text.split(pattern).map((part, i) =>
        i % 2 === 1 ? (
          <b key={i} className="font-bold">
            {part}
          </b>
        ) : (
          part
        ),
      )}
    </>
  );
}

/** One result: a bordered row with a thumbnail, the title, a meta line, an Order / Cook tag and "Fits today". */
function HitRow({
  hit,
  query,
  kind,
  fits,
  active,
  onOpen,
}: {
  hit: Hit;
  query: string;
  kind: "hack" | "recipe";
  fits: boolean;
  active: boolean;
  onOpen: (to: string) => void;
}) {
  const isHack = kind === "hack";
  return (
    <li id={`result-${hit.id}`}>
      <button
        type="button"
        onClick={() => onOpen(hit.to)}
        aria-current={active || undefined}
        className={cn(
          "group flex h-full w-full items-center gap-3 rounded-[18px] border border-border-default bg-surface-card p-3 text-left transition-colors hover:border-brand-navy",
          active && "border-primary",
        )}
      >
        <ProductCardImage
          src={hit.image || null}
          sizes="72px"
          fit="cover"
          className="size-[72px] rounded-[14px]"
        />
        <span className="min-w-0 flex-1">
          <span title={hit.title} className="food-card-title text-[0.9375rem] type-item-title text-text-primary">
            <Highlighted text={hit.title} query={query} />
          </span>
          <span className="food-card-subtext mt-px text-[0.75rem] type-meta text-text-secondary">
            {[hit.subtitle ? humanize(hit.subtitle) : "", `${hit.calories} kcal`]
              .filter(Boolean)
              .join(" · ")}
          </span>
          <span className="mt-1.5 flex items-center gap-1.5">
            <span
              className={cn(
                "rounded-full px-2 py-[3px] text-[0.6875rem] font-semibold",
                isHack ? "bg-navy-soft text-primary" : "bg-accent-soft text-accent-ink",
              )}
            >
              {isHack ? "Order" : "Cook"}
            </span>
            {fits && (
              <span className="rounded-full bg-positive px-2 py-[3px] text-[0.6875rem] text-positive-ink">
                Fits today
              </span>
            )}
          </span>
          {hit.limitedCheck && (
            <span className="mt-1 block text-[0.75rem] type-meta text-text-secondary">
              We could not check all ingredients.
            </span>
          )}
        </span>
        <Icon name="chevronRight" size={16} color="var(--color-text-secondary)" />
      </button>
    </li>
  );
}
