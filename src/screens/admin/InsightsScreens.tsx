"use client";

import { useMemo, useState } from "react";
import type { AdminContentKind } from "@/lib/api";
import * as analytics from "@/lib/api/endpoints/adminAnalytics";
import { ROUTES } from "@/lib/constants/routes";
import { useApiResource } from "@/lib/hooks";
import type { ApiResource } from "@/lib/hooks/useApiResource";
import { Link } from "@/lib/nav";
import { cn } from "@/lib/utils";
import { EmptyNote, Panel, AnalyticsFilters, pct, percent, num, sourceLabel, useRange } from "./analyticsUi";
import { Section, SectionNav } from "./analyticsSections";
import { entries, num as toNum, statusOf, useCatalogue } from "./catalogue";
import { fmt } from "./liveAnalytics";
import { ContentLeaders } from "./analytics/Highlights";
import { strongestSaveRate } from "./analytics/highlightMetrics";
import { MissingSearches } from "./analytics/MissingSearches";
import { RankList } from "./analytics/RankList";
import { useContentLeaders } from "./analytics/useContentLeaders";
import { CARD, Loading, PageHeader, SectionTitle, StatCard } from "./ui";

const ADMIN_KIND: Record<analytics.ContentKind, AdminContentKind> = {
  recipe: "recipes",
  fast_hack: "fast-hacks",
  restaurant: "restaurants",
  menu_item: "menu-items",
};
const KIND_LABEL: Record<analytics.ContentKind, string> = {
  recipe: "Recipe",
  fast_hack: "Fast hack",
  restaurant: "Restaurant",
  menu_item: "Menu item",
};
const itemLink = (i: analytics.ContentItem) => ROUTES.adminCatalogueItem(ADMIN_KIND[i.kind], i.id);

function TopItems({ title, metric, res }: { title: string; metric: "views" | "saves"; res: ApiResource<analytics.ContentAnalytics> }) {
  return (
    <Panel res={res}>
      {(d) => {
        const rows = d.items.filter((i) => i[metric] > 0).map((i) => ({ key: i.id, label: i.title, value: fmt(i[metric]), to: itemLink(i) }));
        return (
          <>
            <h3 className="mb-2 text-[15px] font-bold text-brand-navy">{title}</h3>
            {rows.length ? <RankList rows={rows} /> : <EmptyNote>Nothing was {metric === "views" ? "viewed" : "saved"} in this period.</EmptyNote>}
          </>
        );
      }}
    </Panel>
  );
}

function ItemsTable({ rows }: { rows: analytics.ContentItem[] }) {
  return (
    <table className="mt-2 w-full min-w-[520px] text-left text-[13px]">
      <thead className="border-b border-border-divider text-xs text-text-secondary">
        <tr>
          <th className="px-5 py-2 font-medium">Content</th>
          <th className="py-2 font-medium">Type</th>
          <th className="py-2 text-right font-medium">Views</th>
          <th className="py-2 text-right font-medium">Saves</th>
          <th className="px-5 py-2 text-right font-medium">Change</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-border-divider">
        {rows.map((r) => {
          const change = pct(r.viewsChange);
          return (
            <tr key={`${r.kind}:${r.id}`}>
              <td className="px-5 py-2">
                <Link to={itemLink(r)} className="text-text-primary hover:underline">
                  {r.title}
                </Link>
              </td>
              <td className="py-2 text-text-secondary">{KIND_LABEL[r.kind]}</td>
              <td className="py-2 text-right tabular-nums">{r.views}</td>
              <td className="py-2 text-right tabular-nums">{r.saves}</td>
              <td className={cn("px-5 py-2 text-right tabular-nums", change === undefined ? "text-text-secondary" : change >= 0 ? "text-positive-ink" : "text-accent-ink")}>
                {change === undefined ? "–" : `${change >= 0 ? "+" : ""}${change}%`}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

export function ContentInsightsScreen() {
  const [days, setDays] = useRange(30);
  const [metric, setMetric] = useState<"views" | "saves">("views");
  const cat = useCatalogue();
  const content = useApiResource(() => analytics.contentAnalytics({ days, sort: "views", order: "desc", limit: 10 }), [days], { cacheKey: `admin.content.content.${days}` });
  const restaurants = useApiResource(() => analytics.restaurantAnalytics({ days, sort: "mentions", limit: 8 }), [days], { cacheKey: `admin.content.restaurants.${days}` });
  const empty = useApiResource(() => analytics.emptySearches({ days, limit: 30 }), [days], { cacheKey: `admin.content.empty.${days}` });
  const topRecipes = useApiResource(() => analytics.contentAnalytics({ days, kind: "recipe", sort: metric, order: "desc", limit: 6 }), [days, metric], {
    cacheKey: `admin.content.top.recipe.${metric}.${days}`,
  });
  const topFastHacks = useApiResource(() => analytics.contentAnalytics({ days, kind: "fast_hack", sort: metric, order: "desc", limit: 6 }), [days, metric], {
    cacheKey: `admin.content.top.fast_hack.${metric}.${days}`,
  });

  const sources = useApiResource(() => analytics.peopleSources({ days }), [days], { cacheKey: `admin.content.sources.${days}` });
  const recipeTotals = topRecipes.data?.totals;
  const hackTotals = topFastHacks.data?.totals;
  const dishes =
    recipeTotals && hackTotals
      ? { views: recipeTotals.views + hackTotals.views, saves: recipeTotals.saves + hackTotals.saves, neverOpened: recipeTotals.neverOpened + hackTotals.neverOpened }
      : null;
  const kinds =
    recipeTotals && hackTotals
      ? ([["Recipes", recipeTotals], ["Fast hacks", hackTotals]] as const).map(([label, t]) => ({
          label,
          views: t.views,
          saves: t.saves,
          rate: t.views ? Math.round((t.saves / t.views) * 100) : 0,
        }))
      : null;

  const live = useMemo(
    () => (cat.data ? entries(cat.data, ["recipes", "fast-hacks"]).filter((e) => statusOf(e.item) === "PUBLISHED").length : null),
    [cat.data],
  );

  /** Recipes people have rated, from the catalogue's own rating fields. */
  const rated = useMemo(
    () =>
      entries(cat.data ?? { recipes: [], "fast-hacks": [], restaurants: [], "menu-items": [] }, ["recipes"])
        .map((e) => ({
          key: e.item.id,
          name: e.name,
          to: ROUTES.adminCatalogueItem(e.kind, e.item.id),
          rating: toNum(e.item.averageRating) ?? 0,
          count: toNum(e.item.ratingCount) ?? 0,
        }))
        .filter((r) => r.count > 0)
        .sort((a, b) => b.rating - a.rating || b.count - a.count)
        .slice(0, 8),
    [cat.data],
  );

  /** Each fast hack’s restaurant, and a count per restaurant that includes restaurants with no hacks. */
  const { hackRestaurants, hacksPerRestaurant } = useMemo(() => {
    if (!cat.data) return { hackRestaurants: null, hacksPerRestaurant: [] as { label: string; value: number }[] };
    const names = new Map(cat.data.restaurants.map((r) => [r.id, String(r.name ?? "")]));
    const counts = new Map<string, number>([...names.values()].filter(Boolean).map((n) => [n, 0]));
    const byHack: Record<string, string> = {};
    cat.data["fast-hacks"].forEach((h) => {
      const name = String(h.restaurantName ?? "") || names.get(String(h.restaurantId ?? "")) || "";
      if (name) byHack[h.id] = name;
      counts.set(name || "No restaurant", (counts.get(name || "No restaurant") ?? 0) + 1);
    });
    return {
      hackRestaurants: byHack,
      hacksPerRestaurant: [...counts].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value || a.label.localeCompare(b.label)),
    };
  }, [cat.data]);
  const leaderData = useContentLeaders(days, hackRestaurants);
  const bestSave = strongestSaveRate(kinds);
  const needsLook = content.data?.leastOpened[0];
  const mentions = (restaurants.data?.items ?? [])
    .filter((r) => r.searchMentions > 0)
    .sort((a, b) => b.searchMentions - a.searchMentions)
    .map((r) => ({ label: r.name, value: r.searchMentions }));
  const mentionTotal = mentions.reduce((n, m) => n + m.value, 0);
  const named = hacksPerRestaurant.filter((r) => r.label !== "No restaurant");
  const hackTotal = hacksPerRestaurant.reduce((n, r) => n + r.value, 0);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Content analytics"
        actions={<AnalyticsFilters periodFirst days={days} onChange={setDays} resources={[cat, content, restaurants, empty, topRecipes, topFastHacks, ...leaderData.resources]} />}
      />

      <SectionNav
        items={[
          ["summary", "Summary"],
          ["readers", "Who reads and saves"],
          ["working", "What is working"],
          ["missing", "What is missing"],
        ]}
      />

      <section id="summary" aria-label="Content highlights" className="flex scroll-mt-36 flex-col gap-4">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Dish opens" value={num(dishes?.views)} caption="Recipe & fast-hack views" />
          <StatCard label="Dish saves" value={num(dishes?.saves)} caption="Save events, not unique people" />
          <StatCard label="Live items with no opens" value={num(dishes?.neverOpened)} caption={`Of ${live ?? "–"} published items`} />
          <StatCard
            label="No-result searches"
            value={percent(empty.data?.emptyRate)}
            change={pct(empty.data?.emptySearches)}
            caption={empty.data ? `${num(empty.data.emptySearches.value)} of ${num(empty.data.totalSearches.value)} searches` : "Share of all searches"}
          />
        </div>
        <ContentLeaders leaders={leaderData.leaders} restaurantReady={leaderData.restaurantReady} unavailable={!!leaderData.error}>
          <section aria-label="Strongest save rate" className="py-3">
            <h3 className="text-[13px] font-semibold text-accent-ink">Strongest save rate</h3>
            <p className="mt-1 text-sm text-text-secondary">
              {bestSave ? (
                <>
                  <strong className="text-brand-navy">
                    {bestSave.label} · {Math.round(bestSave.pct)}%
                  </strong>{" "}
                  ({fmt(bestSave.saves)} saves from {fmt(bestSave.views)} opens)
                </>
              ) : kinds ? (
                "Not enough opens to compare."
              ) : (
                "Loading…"
              )}
            </p>
          </section>
        </ContentLeaders>
      </section>

      <Section
        id="readers"
        title="Opens and saves"
        aside={<Link to={ROUTES.adminPeople} className="text-[13px] type-button text-brand-navy">See where people come from →</Link>}
      >
        <div className="grid items-start gap-4 xl:grid-cols-2">
          <div className={cn(CARD, "min-w-0")}>
            <h3 className="text-[15px] font-bold text-brand-navy">From opening to saving</h3>
            {kinds ? (
              <ul className="mt-2 divide-y divide-border-divider">
                {kinds.map((k) => (
                  <li key={k.label} className="py-3">
                    <p className="text-[13px] font-semibold text-brand-navy">{k.label}</p>
                    <p className="mt-1 flex items-baseline justify-between gap-2">
                      <span className="text-[13px] text-text-secondary">
                        <b className="text-2xl tabular-nums text-brand-navy">{fmt(k.saves)}</b> saves from{" "}
                        <b className="tabular-nums">{fmt(k.views)}</b> opens
                      </span>
                      <b className="tabular-nums text-brand-navy">{k.rate}%</b>
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <Loading compact />
            )}
          </div>
          <Panel res={sources}>
            {(d) => (
              <>
                <h3 className="text-[15px] font-bold text-brand-navy">Which sources bring people</h3>
                {d.items.length ? (
                  <table className="mt-3 w-full text-left text-[13px]">
                    <thead className="border-b border-border-divider text-xs text-text-secondary">
                      <tr>
                        <th scope="col" className="py-2 font-medium">Source</th>
                        <th scope="col" className="py-2 text-right font-medium">Visits</th>
                        <th scope="col" className="py-2 text-right font-medium">People</th>
                        <th scope="col" className="py-2 text-right font-medium">Share</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border-divider">
                      {d.items.slice(0, 8).map((i) => (
                        <tr key={i.source}>
                          <th scope="row" className="py-3 font-semibold text-brand-navy">{sourceLabel(i.source)}</th>
                          <td className="py-3 text-right tabular-nums">{num(i.visits)}</td>
                          <td className="py-3 text-right tabular-nums">{num(i.people)}</td>
                          <td className="py-3 text-right tabular-nums text-text-secondary">{Math.round(i.share)}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <EmptyNote>No visits recorded in this period.</EmptyNote>
                )}
                <p className="mt-3 border-t border-border-divider pt-2 text-[11px] text-text-secondary">
                  Which source led to a save isn’t reported yet.
                </p>
              </>
            )}
          </Panel>
        </div>
      </Section>

      <Section id="working" title="Content performance">
        <div role="group" aria-label="Metric" className="flex flex-wrap items-center gap-2 text-[13px] font-semibold text-brand-navy">
          Rank within each type
          {([["views", "Most viewed"], ["saves", "Most saved"]] as const).map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={metric === value}
              onClick={() => setMetric(value)}
              className={cn(
                "inline-flex min-h-11 items-center gap-2 rounded-full border px-5",
                metric === value ? "border-transparent bg-brand-navy text-text-on-dark" : "border-border-default bg-white text-text-secondary",
              )}
            >
              {metric === value && <span aria-hidden>✓</span>}
              {label}
            </button>
          ))}
        </div>

        <div className="grid items-start gap-4 lg:grid-cols-2 [&>*]:min-w-0">
          <TopItems title={`Recipes people ${metric === "views" ? "open" : "save"} most`} metric={metric} res={topRecipes} />
          <TopItems title={`Fast hacks people ${metric === "views" ? "open" : "save"} most`} metric={metric} res={topFastHacks} />

          <section aria-label="Needs a look" className={cn(CARD, "min-w-0")}>
            <h3 className="text-[13px] font-semibold text-accent-ink">Needs a look</h3>
            {needsLook ? (
              <p className="mt-2 text-sm text-text-secondary">
                <Link to={itemLink(needsLook)} className="font-semibold text-brand-navy underline-offset-2 hover:underline">
                  {needsLook.title}
                </Link>{" "}
                · {fmt(needsLook.views)} opens, {fmt(needsLook.saves)} saves. The least opened item that was opened at all.
              </p>
            ) : (
              <p className="mt-2 text-sm text-text-secondary">{content.data ? "No item flagged in this period." : "Loading…"}</p>
            )}
          </section>
          <Panel res={content} className="relative overflow-x-auto p-0">
            {(d) => (
              <>
                <h3 className="px-5 pt-4 text-[15px] font-bold text-brand-navy">Live items with less activity</h3>
                {d.leastOpened.length ? (
                  <ItemsTable rows={d.leastOpened.slice(0, 5)} />
                ) : (
                  <p className="px-5 py-6 text-xs text-text-secondary">Nothing has been viewed in this period.</p>
                )}
                <p className="px-5 py-3 text-[11px] text-text-secondary">
                  Items with at least one view, fewest first. Change compares views with the previous period.
                </p>
              </>
            )}
          </Panel>
        </div>

        <div className={CARD}>
          <SectionTitle>Highest rated recipes</SectionTitle>
          {!cat.data ? (
            <Loading compact />
          ) : rated.length ? (
            <ul className="divide-y divide-border-divider text-[13px]">
              {rated.map((r) => (
                <li key={r.key} className="flex items-center gap-3 py-2">
                  <Link to={r.to} className="min-w-0 flex-1 truncate text-text-primary hover:underline">
                    {r.name}
                  </Link>
                  <span className="tabular-nums text-text-secondary">
                    ★ {r.rating.toFixed(1)} · {fmt(r.count)} {r.count === 1 ? "rating" : "ratings"}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-text-secondary">No recipe has been rated yet.</p>
          )}
        </div>
      </Section>

      <Section id="missing" title="What is missing">
        <div className="grid items-start gap-4 lg:grid-cols-2 [&>*]:min-w-0">
          <Panel res={empty}>
            {(r) => (
              <>
                <h3 className="mb-3 text-[15px] font-bold text-brand-navy">Searches that found nothing</h3>
                <MissingSearches terms={r.topTerms} />
                <p className="mt-4 border-t border-border-divider pt-3 text-xs text-text-secondary">
                  Counts are no-result searches in the selected period ({num(r.emptySearches.value)} in all).
                </p>
              </>
            )}
          </Panel>
          <div className={CARD}>
            <SectionTitle aside={<Link to={`${ROUTES.adminCatalogue}?type=fast-hacks`} className="rounded-full border border-border-default px-3 py-1 text-xs type-button text-text-secondary">Catalogue</Link>}>
              Fast hacks per restaurant
            </SectionTitle>
            {named.length ? (
              <>
                <p className="mb-2 text-sm text-text-secondary">
                  <b className="text-2xl tabular-nums text-brand-navy">{named.filter((r) => r.value > 0).length}</b> of {named.length} restaurants have a fast hack
                </p>
                <RankList
                  className="max-h-[22rem] overflow-y-auto"
                  rows={hacksPerRestaurant.map((r) => ({
                    key: r.label,
                    label: r.label,
                    value: r.value,
                    to: r.label === "No restaurant" ? undefined : `${ROUTES.adminCatalogue}?type=fast-hacks&q=${encodeURIComponent(r.label)}`,
                  }))}
                />
                <p className="mt-2 text-right text-xs text-text-secondary">{fmt(hackTotal)} total fast hacks</p>
              </>
            ) : cat.data ? (
              <p className="text-xs text-text-secondary">No restaurants yet.</p>
            ) : (
              <Loading compact />
            )}

            {!restaurants.error && (
              <div className="mt-4 border-t border-border-divider pt-4">
                <h3 className="text-[15px] font-bold text-brand-navy">Restaurants people search for</h3>
                {!restaurants.data ? (
                  <Loading compact />
                ) : mentions.length ? (
                  <>
                    <p className="mt-2 text-sm text-text-secondary">
                      <b className="text-2xl tabular-nums text-brand-navy">{fmt(mentionTotal)}</b> mentions
                    </p>
                    <RankList
                      rows={mentions.map((m) => ({
                        key: m.label,
                        label: m.label,
                        value: (
                          <>
                            {fmt(m.value)} <span className="font-normal text-text-secondary">/ {fmt(mentionTotal)}</span>
                          </>
                        ),
                      }))}
                    />
                  </>
                ) : (
                  <EmptyNote>No search mentioned a restaurant in this period.</EmptyNote>
                )}
                <p className="mt-3 border-t border-border-divider pt-3 text-xs text-text-secondary">
                  Counts include restaurants with no fast hacks. Search mentions are audience activity, not catalogue inventory.
                </p>
              </div>
            )}
          </div>
        </div>
      </Section>
    </div>
  );
}
