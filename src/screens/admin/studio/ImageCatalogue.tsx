"use client";

import { useState } from "react";
import { AppImage } from "@/components/AppImage";
import { Icon } from "@/components/Icon";
import { ROUTES } from "@/lib/constants/routes";
import { Link } from "@/lib/nav";
import { cn } from "@/lib/utils";
import { entries, statusOf, useCatalogue, type CatalogueEntry } from "../catalogue";
import { placeholderFor, useLibrary } from "../imageLibrary";
import { FIELD, Loading, Pagination, usePagination } from "../ui";
import { ProductionNav } from "./ProductionNav";
import { STAGE_LABEL, stageOf, useReviews, type Stage } from "./studioData";

type Scope = Stage | "all";
const SCOPES: Scope[] = ["all", "missing", "review", "approved", "flagged"];
const RANK: Record<Stage, number> = { flagged: 0, missing: 1, review: 2, approved: 3 };
const mealLabel = (e: CatalogueEntry) => (e.kind === "recipes" ? "Homemade recipe" : "Fast hack");
const workspace = (e: CatalogueEntry) => `${ROUTES.adminStudio}?for=${e.kind}:${e.item.id}`;

/** Every dish and where its photo stands. */
export function ImageCatalogue() {
  const cat = useCatalogue();
  const library = useLibrary();
  const reviews = useReviews();
  const [scope, setScope] = useState<Scope>("all");
  const [meal, setMeal] = useState("all");
  const [restaurant, setRestaurant] = useState("");
  const [search, setSearch] = useState("");
  const [view, setView] = useState<"grid" | "list">("grid");
  const [progress, setProgress] = useState(false);

  const restaurantNames = new Map((cat.data?.restaurants ?? []).map((r) => [r.id, String(r.name ?? "")]));
  const rows = (cat.data ? entries(cat.data, ["recipes", "fast-hacks"]) : []).map((e) => ({
    e,
    stage: stageOf(e.item, reviews[`${e.kind}:${e.item.id}`]),
    image: (e.item.imageUrl as string | undefined) || placeholderFor(library, e.kind, e.item.id)?.src,
    restaurant: restaurantNames.get(String(e.item.restaurantId)) ?? "",
  }));
  const total = (s: Stage) => rows.filter((r) => r.stage === s).length;
  const names = [...new Set(rows.map((r) => r.restaurant).filter(Boolean))].sort();
  const terms = search.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const byPriority = [...rows].sort(
    (a, b) =>
      RANK[a.stage] - RANK[b.stage] ||
      Number(statusOf(b.e.item) === "PUBLISHED") - Number(statusOf(a.e.item) === "PUBLISHED") ||
      a.e.name.localeCompare(b.e.name),
  );
  const filtered = byPriority.filter(
    (r) =>
      (scope === "all" || r.stage === scope) &&
      (meal === "all" || r.e.kind === meal) &&
      (!restaurant || r.restaurant === restaurant) &&
      terms.every((t) => `${r.e.name} ${String(r.e.item.category ?? "")} ${r.restaurant} ${mealLabel(r.e)}`.toLowerCase().includes(t)),
  );
  const pg = usePagination(filtered, `${scope}|${meal}|${restaurant}|${search}`, 25);
  const next = byPriority.find((r) => r.stage !== "approved");
  const covered = rows.length - total("missing");
  const percent = (n: number) => (rows.length ? Math.round((n / rows.length) * 100) : 0);

  return (
    <div className="flex flex-col gap-4">
      <ProductionNav active="catalogue" />
      <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-[#1d3b2f] px-6 py-6 text-white">
        <div>
          <h1 className="text-[32px] font-bold tracking-tight">Image catalogue</h1>
          <p className="text-sm text-white/80">Choose a dish to create or review its image.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to={`${ROUTES.adminStudio}?tab=create`} className="rounded-lg border border-white/40 px-4 py-2 text-xs font-semibold">
            Freeform studio
          </Link>
          <Link to={ROUTES.adminCreate} className="rounded-lg bg-white px-4 py-2 text-xs font-semibold text-[#1d3b2f]">
            Create a recipe or fast hack
          </Link>
        </div>
      </header>

      {cat.error && (
        <p role="alert" className="text-sm text-error-ink">
          {cat.error}
        </p>
      )}
      {!cat.data && !cat.error && <Loading />}

      {next && (
        <section aria-label="Suggested next" className="flex flex-wrap items-center gap-4 rounded-2xl border border-[#cfe0d3] bg-[#eef5ef] p-3">
          {next.image ? (
            <AppImage src={next.image} alt="" className="size-14 rounded-full object-cover" />
          ) : (
            <span className="grid size-14 place-items-center rounded-full bg-white text-text-secondary">
              <Icon name="camera" size={22} />
            </span>
          )}
          <div className="min-w-0 flex-1">
            <p className="text-[11px] text-text-secondary">Suggested next</p>
            <h2 className="truncate text-sm font-bold text-text-primary">{next.e.name}</h2>
            <p className="text-xs text-text-secondary">
              {next.restaurant || mealLabel(next.e)} · {STAGE_LABEL[next.stage]}
            </p>
          </div>
          <Link to={workspace(next.e)} className="rounded-lg bg-[#1d5a3f] px-4 py-2 text-xs font-semibold text-white">
            {next.stage === "missing" ? "Create image" : "Review image"} ›
          </Link>
        </section>
      )}

      <div>
        <button type="button" aria-expanded={progress} onClick={() => setProgress(!progress)} className="text-xs font-semibold text-text-primary">
          Image progress
        </button>
        {progress && (
          <dl className="mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ["Dishes in catalogue", String(rows.length), `${rows.filter((r) => r.e.kind === "fast-hacks").length} fast hacks · ${rows.filter((r) => r.e.kind === "recipes").length} recipes`],
              ["Image coverage", `${percent(covered)}%`, `${covered} of ${rows.length} dishes have an image`],
              ["Visual sign-off", String(total("approved")), `${percent(total("approved"))}% of the catalogue approved`],
              ["Needs attention", String(total("missing") + total("flagged")), `${total("missing")} need an image · ${total("flagged")} flagged`],
            ].map(([label, value, note]) => (
              <div key={label} className="rounded-xl border border-border-default bg-white p-4">
                <dt className="text-xs text-text-secondary">{label}</dt>
                <dd className="text-2xl font-bold text-brand-navy">{value}</dd>
                <dd className="text-[11px] text-text-secondary">{note}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>

      <section aria-labelledby="all-dishes" className="rounded-2xl border border-border-default bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 id="all-dishes" className="text-base font-bold text-brand-navy">All dishes</h2>
            <p className="text-xs text-text-secondary">Find a dish and open its image workspace.</p>
          </div>
          <div role="group" aria-label="View" className="flex gap-1 rounded-lg bg-[var(--admin-icon-well)] p-1">
            {(["list", "grid"] as const).map((v) => (
              <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)} className={cn("rounded-md px-3 py-1 text-xs font-semibold text-brand-navy", view === v && "bg-white shadow-sm")}>
                {v === "list" ? "List" : "Grid"}
              </button>
            ))}
          </div>
        </div>
        <div role="group" aria-label="Image status" className="mt-4 flex flex-wrap gap-1">
          {SCOPES.map((s) => (
            <button key={s} type="button" aria-pressed={scope === s} onClick={() => setScope(s)} className={cn("rounded-lg px-3 py-1.5 text-xs", scope === s ? "bg-[var(--admin-icon-well)] font-semibold text-brand-navy" : "text-text-secondary")}>
              {s === "all" ? "All dishes" : STAGE_LABEL[s]} <span className="ml-1 text-[10px]">{s === "all" ? rows.length : total(s)}</span>
            </button>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <input type="search" aria-label="Search dishes" placeholder="Search dishes, categories, restaurants…" value={search} onChange={(e) => setSearch(e.target.value)} className={cn(FIELD, "h-9 min-w-52 flex-1")} />
          <select aria-label="Meal type" value={meal} onChange={(e) => setMeal(e.target.value)} className={cn(FIELD, "h-9 w-44 py-0")}>
            <option value="all">All meal types</option>
            <option value="fast-hacks">Fast Hacks</option>
            <option value="recipes">Homemade Recipes</option>
          </select>
          <select aria-label="Restaurant" value={restaurant} disabled={meal === "recipes"} onChange={(e) => setRestaurant(e.target.value)} className={cn(FIELD, "h-9 w-44 py-0")}>
            <option value="">All restaurants</option>
            {names.map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </div>

        {cat.data && filtered.length === 0 && (
          <p className="py-8 text-center text-sm text-text-secondary">{rows.length ? "No matching dishes." : "No dishes in the catalogue yet."}</p>
        )}
        {view === "grid" ? (
          <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {pg.pageItems.map((r) => (
              <li key={`${r.e.kind}:${r.e.item.id}`} className="overflow-hidden rounded-xl border border-border-default">
                <Link to={workspace(r.e)} aria-label={`Open workspace for ${r.e.name}`} className="block">
                  {r.image ? (
                    <AppImage src={r.image} alt={r.e.name} className="aspect-[4/3] w-full bg-brand-warm-gray object-cover" />
                  ) : (
                    <span className="grid aspect-[4/3] w-full place-items-center bg-navy-soft text-xs text-text-secondary">Ready for a new image</span>
                  )}
                </Link>
                <div className="p-3">
                  <p className="text-[11px] font-semibold text-accent-ink">{STAGE_LABEL[r.stage]}</p>
                  <h3 className="truncate text-sm font-semibold text-text-primary">{r.e.name}</h3>
                  <p className="text-xs text-text-secondary">{r.restaurant || mealLabel(r.e)}</p>
                  <Link to={workspace(r.e)} className="mt-2 inline-block text-xs font-semibold text-brand-navy">
                    {r.stage === "missing" ? "Create image" : "Review image"} ›
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-[13px]">
              <thead className="border-b border-border-divider text-xs text-text-secondary">
                <tr>
                  {["Dish", "Meal type", "Restaurant", "Image status", "Coverage"].map((h) => (
                    <th key={h} scope="col" className="py-2 font-medium">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border-divider">
                {pg.pageItems.map((r) => (
                  <tr key={`${r.e.kind}:${r.e.item.id}`}>
                    <td className="py-2.5">
                      <Link to={workspace(r.e)} className="font-medium text-text-primary hover:underline">{r.e.name}</Link>
                    </td>
                    <td className="text-text-secondary">{mealLabel(r.e)}</td>
                    <td className="text-text-secondary">{r.restaurant || "—"}</td>
                    <td className="text-text-secondary">{STAGE_LABEL[r.stage]}</td>
                    <td className="text-text-secondary">{r.stage === "missing" ? (r.image ? "Placeholder" : "No image") : "Image attached"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {filtered.length > 0 && <Pagination p={pg} label="dishes" className="mt-4" />}
      </section>
      <p className="text-xs text-text-secondary">Sign-offs and flags made here are kept in this browser.</p>
    </div>
  );
}
