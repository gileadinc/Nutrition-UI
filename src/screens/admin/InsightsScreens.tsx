"use client";

import { useMemo, useState } from "react";
import { Bar, BarChart, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { AdminContentKind } from "@/lib/api";
import * as analytics from "@/lib/api/endpoints/adminAnalytics";
import { ROUTES } from "@/lib/constants/routes";
import { useApiResource } from "@/lib/hooks";
import type { ApiResource } from "@/lib/hooks/useApiResource";
import { Link } from "@/lib/nav";
import { cn } from "@/lib/utils";
import { BarList, EmptyNote, Panel, PeriodPicker, pct, percent, num, RefreshButton, sourceLabel, useRange } from "./analyticsUi";
import { Section, SectionNav } from "./analyticsSections";
import { entries, num as toNum, statusOf, useCatalogue } from "./catalogue";
import { fmt, LiveTotals } from "./liveAnalytics";
import { CountColumns } from "./analytics/CountColumns";
import { ContentLeaders } from "./analytics/Highlights";
import { strongestSaveRate } from "./analytics/highlightMetrics";
import { MissingSearches } from "./analytics/MissingSearches";
import { useContentLeaders } from "./analytics/useContentLeaders";
import { CARD, CHART_COLORS, CHART_OTHER, DonutWithLegend, Loading, PageHeader, SectionTitle, Segmented, StatCard, type Slice } from "./ui";

/** The four validated identity hues for the first ranks; anything past them is the neutral "other" tone. */
const rankColor = (i: number) => (i < CHART_COLORS.length ? CHART_COLORS[i] : CHART_OTHER);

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

function RankedBars({ data, metric }: { data: { name: string; value: number; to: string }[]; metric: string }) {
  if (!data.length) return <EmptyNote>Nothing was {metric === "views" ? "viewed" : "saved"} in this period.</EmptyNote>;
  return (
    <>
      <div className="h-48" role="img" aria-label={`${metric} by item`}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 18, right: 0, bottom: 0, left: 0 }}>
            <XAxis dataKey="name" hide />
            <YAxis hide />
            <Tooltip cursor={{ fill: "var(--color-navy-soft)" }} contentStyle={{ fontSize: 12, borderRadius: 8 }} />
            <Bar dataKey="value" name={metric} radius={[4, 4, 0, 0]} isAnimationActive={false} maxBarSize={44}>
              {data.map((d, i) => (
                <Cell key={d.to} fill={rankColor(i)} />
              ))}
              <LabelList dataKey="value" position="top" style={{ fontSize: 10, fill: "var(--color-text-secondary)" }} />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <ul className="mt-3 grid gap-x-6 gap-y-1.5 text-xs sm:grid-cols-2">
        {data.map((d, i) => (
          <li key={d.to} className="flex items-center gap-2">
            <span aria-hidden className="size-2.5 shrink-0 rounded-full" style={{ background: rankColor(i) }} />
            <Link to={d.to} className="flex-1 truncate text-text-primary hover:underline">
              {d.name}
            </Link>
            <span className="tabular-nums text-text-secondary">{d.value}</span>
          </li>
        ))}
      </ul>
    </>
  );
}

function TopItems({ title, metric, res, foot }: { title: string; metric: "views" | "saves"; res: ApiResource<analytics.ContentAnalytics>; foot?: string }) {
  return (
    <Panel title={title} res={res}>
      {(d) => {
        const data = d.items.filter((i) => i[metric] > 0).map((i) => ({ name: i.title, value: i[metric], to: itemLink(i) }));
        return (
          <>
            {data[0] && (
              <p className="mb-3 text-[15px] type-display text-brand-navy">
                {data[0].name} leads with {data[0].value} {metric}.
              </p>
            )}
            <RankedBars data={data} metric={metric} />
            {foot && <p className="mt-3 border-t border-border-divider pt-2 text-[11px] text-text-secondary">{foot}</p>}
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
  const dishes = recipeTotals && hackTotals ? { views: recipeTotals.views + hackTotals.views, neverOpened: recipeTotals.neverOpened + hackTotals.neverOpened } : null;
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
    if (!cat.data) return { hackRestaurants: null, hacksPerRestaurant: [] as Slice[] };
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
  const [restaurant, setRestaurant] = useState("");
  const pickedRestaurant = hacksPerRestaurant.find((r) => r.label === restaurant);

  const mentions: Slice[] = (restaurants.data?.items ?? [])
    .filter((r) => r.searchMentions > 0)
    .map((r) => ({ label: r.name, value: r.searchMentions }));

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Content analytics"
        subtitle="Opens, saves and unmet searches."
      >
        <PeriodPicker days={days} onChange={setDays} />
        <div className="mt-3">
          <RefreshButton resources={[cat, content, restaurants, empty, topRecipes, topFastHacks, ...leaderData.resources]} />
        </div>
      </PageHeader>

      <SectionNav
        items={[
          ["summary", "Summary"],
          ["readers", "Who reads and saves"],
          ["working", "What is working"],
          ["missing", "What is missing"],
        ]}
      />

      <section id="summary" aria-label="Content highlights" className="flex scroll-mt-4 flex-col gap-4">
        <ContentLeaders leaders={leaderData.leaders} restaurantReady={leaderData.restaurantReady} unavailable={!!leaderData.error} />
        <div className="grid gap-3 sm:grid-cols-3">
          <StatCard label="Dish opens" value={num(dishes?.views)} caption="Recipes and fast hacks in this view" />
          <StatCard label="Live items with no opens" value={num(dishes?.neverOpened)} caption={`Of ${live ?? "–"} published recipes and fast hacks`} />
          <StatCard label="No-result searches" value={percent(empty.data?.emptyRate)} change={pct(empty.data?.emptySearches)} caption="Share of all searches" />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <section aria-label="Strongest save rate" className={cn(CARD, "min-w-0")}>
            <h3 className="text-xs font-semibold text-positive-ink">Strongest save rate</h3>
            {bestSave ? (
              <p className="mt-2 text-sm text-text-secondary">
                <strong className="text-brand-navy">
                  {bestSave.label} · {Math.round(bestSave.pct)}%
                </strong>{" "}
                ({fmt(bestSave.saves)} saves from {fmt(bestSave.views)} opens)
              </p>
            ) : (
              <p className="mt-2 text-sm text-text-secondary">{kinds ? "Not enough opens to compare." : "Loading…"}</p>
            )}
          </section>
          <section aria-label="Needs a look" className={cn(CARD, "min-w-0")}>
            <h3 className="text-xs font-semibold text-accent-ink">Needs a look</h3>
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
        </div>
      </section>

      <Section
        id="readers"
        title="Who reads and saves"
        aside={<Link to={ROUTES.adminPeople} className="text-xs type-button text-brand-navy">See where people come from →</Link>}
      >
        <div className="grid gap-4 xl:grid-cols-2">
          <div className={CARD}>
            <p className="text-xs font-semibold text-text-secondary">From opening to saving</p>
            {kinds ? (
              <>
                <p className="mt-2 text-base font-bold text-text-primary">
                  {kinds.map((k) => `${k.rate} saves for every 100 ${k.label.toLowerCase().replace(/s$/, "")} opens`).join("; ")}.
                </p>
                <table className="mt-3 w-full text-left text-xs">
                  <thead className="text-text-secondary">
                    <tr>
                      {["Content", "Opens", "Saves", "Per 100 opens"].map((h) => (
                        <th key={h} scope="col" className="py-1 font-medium">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-divider">
                    {kinds.map((k) => (
                      <tr key={k.label}>
                        <th scope="row" className="py-2 font-semibold text-text-primary">{k.label}</th>
                        <td className="tabular-nums">{k.views}</td>
                        <td className="tabular-nums">{k.saves}</td>
                        <td className="tabular-nums">{k.rate}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </>
            ) : (
              <Loading compact />
            )}
          </div>
          <Panel title="Which sources bring people" res={sources}>
            {(d) =>
              d.items.length ? (
                <>
                  <BarList rows={d.items.slice(0, 8).map((i) => ({ label: sourceLabel(i.source), value: i.visits, share: i.share }))} />
                  <p className="mt-3 border-t border-border-divider pt-2 text-[11px] text-text-secondary">
                    Visits by source. Which source led to a save isn’t reported yet.
                  </p>
                </>
              ) : (
                <EmptyNote>No visits recorded in this period.</EmptyNote>
              )
            }
          </Panel>
        </div>
      </Section>

      <Section id="working" title="What is working">
      <div className="flex items-center gap-2 text-xs text-text-secondary">
        Show
        <Segmented label="Metric" value={metric} onChange={setMetric} options={[{ value: "views", label: "Most viewed" }, { value: "saves", label: "Most saved" }]} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <TopItems title="Recipes people open most" metric={metric} res={topRecipes} />
        <TopItems title="Fast hacks people open most" metric={metric} res={topFastHacks} />
      </div>

      <Panel title="Restaurants people search for" res={restaurants}>
        {() =>
          mentions.length ? (
            <DonutWithLegend data={mentions} centerLabel="mentions" footnote="Searches that mention a known restaurant by name." />
          ) : (
            <EmptyNote>No search mentioned a restaurant in this period.</EmptyNote>
          )
        }
      </Panel>

      <Panel res={content} className="overflow-x-auto p-0">
        {(d) => (
          <>
            <p className="px-5 pt-4 text-[13px] font-semibold text-text-primary">Least opened</p>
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

      </Section>

      <Section id="missing" title="What is missing">
        <div className="grid gap-4 lg:grid-cols-2">
          <Panel title="Searches that found nothing" res={empty}>
            {(r) => (
              <>
                <p className="mb-3 text-[11px] text-text-secondary">
                  Counts are no-result searches in the selected period ({num(r.emptySearches.value)} in all).
                </p>
                <MissingSearches terms={r.topTerms} />
              </>
            )}
          </Panel>
          <div className={CARD}>
            <SectionTitle aside={<Link to={`${ROUTES.adminCatalogue}?type=fast-hacks`} className="text-xs type-button text-brand-navy">Catalogue</Link>}>
              Fast hacks per restaurant
            </SectionTitle>
            {hacksPerRestaurant.length ? (
              <>
                <p className="mb-3 text-[11px] text-text-secondary">Counts include restaurants with no fast hacks.</p>
                <CountColumns
                  rows={hacksPerRestaurant}
                  label="Fast hacks per restaurant"
                  unit={{ singular: "fast hack", plural: "fast hacks" }}
                  selected={pickedRestaurant?.label}
                  onSelect={(row) => setRestaurant(row.label)}
                />
                {pickedRestaurant && (
                  <p aria-live="polite" className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-background-warm p-3 text-xs text-text-secondary">
                    <span className="min-w-0 break-words">
                      <strong className="text-brand-navy">{pickedRestaurant.label}</strong> · {pickedRestaurant.value} {pickedRestaurant.value === 1 ? "fast hack" : "fast hacks"}
                    </span>
                    <Link to={`${ROUTES.adminCatalogue}?type=fast-hacks&q=${encodeURIComponent(pickedRestaurant.label)}`} className="font-semibold text-brand-navy underline underline-offset-2">
                      Open in the catalogue
                    </Link>
                  </p>
                )}
              </>
            ) : cat.data ? (
              <p className="text-xs text-text-secondary">No fast hacks yet.</p>
            ) : (
              <Loading compact />
            )}
          </div>
        </div>
      </Section>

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

      <LiveTotals
        title="Catalogue and saves"
        keys={[
          { key: "recipes", label: "Recipes" },
          { key: "fastHacks", label: "Fast hacks" },
          { key: "restaurants", label: "Restaurants" },
          { key: "savedItems", label: "Saved items", caption: "Across all people" },
        ]}
      />
    </div>
  );
}
