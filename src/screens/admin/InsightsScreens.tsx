"use client";

import { useMemo, useState } from "react";
import { Bar, BarChart, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Icon } from "@/components/Icon";
import type { AdminContentKind } from "@/lib/api";
import { ROUTES } from "@/lib/constants/routes";
import { Link } from "@/lib/nav";
import { cn } from "@/lib/utils";
import { entries, statusOf, useCatalogue, type CatalogueEntry } from "./catalogue";
import { LiveTotals } from "./liveAnalytics";
import { UsageChart } from "./Overview";
import { EMPTY_SEARCH_TERMS, peopleSample, sampleEngagement, seeded, type RangeDays } from "./sampleAnalytics";
import { BTN_DARK, CARD, CHART_COLORS, DonutWithLegend, Loading, PageHeader, SampleTag, SectionTitle, Segmented, StatCard, type Slice } from "./ui";

function PeriodPicker({ days, onChange }: { days: RangeDays; onChange: (d: RangeDays) => void }) {
  return (
    <div className="mt-3">
      <Segmented
        label="Period"
        value={String(days) as "7" | "30" | "90"}
        onChange={(v) => onChange(Number(v) as RangeDays)}
        options={[
          { value: "7", label: "7 days" },
          { value: "30", label: "30 days" },
          { value: "90", label: "90 days" },
        ]}
      />
    </div>
  );
}

function RankedBars({ data, metric }: { data: { name: string; value: number; to: string }[]; metric: string }) {
  if (!data.length) return <p className="py-8 text-center text-xs text-text-secondary">Nothing live yet.</p>;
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
                <Cell key={d.name} fill={CHART_COLORS[i % CHART_COLORS.length]} />
              ))}
              <LabelList dataKey="value" position="top" style={{ fontSize: 10, fill: "var(--color-text-secondary)" }} />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <ul className="mt-3 grid gap-x-6 gap-y-1.5 text-xs sm:grid-cols-2">
        {data.map((d, i) => (
          <li key={d.name} className="flex items-center gap-2">
            <span aria-hidden className="size-2.5 shrink-0 rounded-full" style={{ background: CHART_COLORS[i % CHART_COLORS.length] }} />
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

/* ---------------- Content ---------------- */

export function ContentInsightsScreen() {
  const [days, setDays] = useState<RangeDays>(30);
  const [metric, setMetric] = useState<"views" | "saves">("views");
  const cat = useCatalogue();

  const rows = useMemo(() => {
    if (!cat.data) return [];
    return entries(cat.data, ["recipes", "fast-hacks"]).map((e) => ({ ...e, ...sampleEngagement(`${e.kind}:${e.item.id}`, days) }));
  }, [cat.data, days]);
  const live = rows.filter((r) => statusOf(r.item) === "PUBLISHED");
  const pool = live.length ? live : rows;
  const top = (kind: AdminContentKind) =>
    pool
      .filter((r) => r.kind === kind)
      .sort((a, b) => b[metric] - a[metric])
      .slice(0, 6)
      .map((r) => ({ name: r.name, value: r[metric], to: ROUTES.adminCatalogueItem(r.kind, r.item.id) }));
  const topRecipes = top("recipes");
  const topHacks = top("fast-hacks");
  const restaurants: Slice[] = (cat.data?.restaurants ?? [])
    .map((r) => ({ label: String(r.name ?? "Restaurant"), value: Math.round(5 + seeded(`${r.id}|${days}`) * 40) }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 6);
  const hacksPerRestaurant: Slice[] = useMemo(() => {
    const counts = new Map<string, number>();
    (cat.data?.["fast-hacks"] ?? []).forEach((h) => {
      const name = String(h.restaurantName ?? "") || (cat.data?.restaurants.find((r) => r.id === h.restaurantId)?.name as string) || "No restaurant";
      counts.set(name, (counts.get(name) ?? 0) + 1);
    });
    return [...counts].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value);
  }, [cat.data]);
  const emptyTotal = EMPTY_SEARCH_TERMS.reduce((n, t) => n + t.count, 0);
  const lowest = [...pool].sort((a, b) => a.views - b.views).slice(0, 5);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Content" sample subtitle="Which recipes and fast hacks people like, which they ignore, and what they look for that is not there yet.">
        <PeriodPicker days={days} onChange={setDays} />
      </PageHeader>
      <p className="-mt-3 text-[11px] text-text-secondary">
        Item names and counts of what’s live come from the catalogue. Per-item views, saves and searches are sample data — the API reports totals only.
      </p>

      <LiveTotals
        title="Catalogue and saves"
        section="catalog"
        keys={[
          { key: "recipes", label: "Recipes" },
          { key: "fastHacks", label: "Fast hacks" },
          { key: "restaurants", label: "Restaurants" },
          { key: "savedItems", label: "Saved items", caption: "Across all people" },
        ]}
      />

      <div className="grid gap-4 md:grid-cols-3">
        <StatCard label="Live in the app" value={cat.data ? live.length : "–"} caption="Recipes and fast hacks people can see" />
        <StatCard label="Never opened" value={0} caption={<>Every live item was opened · <SampleTag /></>} />
        <StatCard label="Searches that found nothing" value="19.7%" caption={<>Share of everything people searched for · <SampleTag /></>} />
      </div>

      <div className="flex items-center gap-2 text-xs text-text-secondary">
        Show
        <Segmented label="Metric" value={metric} onChange={setMetric} options={[{ value: "views", label: "Most viewed" }, { value: "saves", label: "Most saved" }]} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {[
          ["Recipes people open most", topRecipes, "Select a recipe to open it."],
          ["Fast hacks people open most", topHacks, "Select a fast hack to open it."],
        ].map(([title, data, foot]) => {
          const d = data as typeof topRecipes;
          return (
            <div key={title as string} className={CARD}>
              <p className="flex items-center gap-2 text-xs font-semibold text-text-primary">
                {title as string} <SampleTag />
              </p>
              {d[0] && (
                <p className="mt-2 text-[15px] type-display text-brand-navy">
                  {d[0].name} leads with {d[0].value} {metric}.
                </p>
              )}
              <div className="mt-3">
                <RankedBars data={d} metric={metric} />
              </div>
              <p className="mt-3 border-t border-border-divider pt-2 text-[11px] text-text-secondary">{foot as string}</p>
            </div>
          );
        })}
      </div>

      <div className={CARD}>
        <p className="mb-3 flex items-center gap-2 text-[15px] type-display text-brand-navy">
          Restaurants people search for <SampleTag />
        </p>
        {restaurants.length ? (
          <DonutWithLegend data={restaurants} centerLabel="mentions" footnote="Searches that mention a known restaurant by name. Restaurant page views aren’t counted." />
        ) : (
          <p className="text-xs text-text-secondary">No restaurants in the catalogue yet.</p>
        )}
      </div>

      <div className={cn(CARD, "overflow-x-auto p-0")}>
        <p className="flex items-center gap-2 px-5 pt-4 text-[13px] font-semibold text-text-primary">
          Least opened <SampleTag />
        </p>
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
            {lowest.map((r: CatalogueEntry & { views: number; saves: number; change: number }) => (
              <tr key={`${r.kind}:${r.item.id}`}>
                <td className="px-5 py-2">
                  <Link to={ROUTES.adminCatalogueItem(r.kind, r.item.id)} className="text-text-primary hover:underline">
                    {r.name}
                  </Link>
                </td>
                <td className="py-2 text-text-secondary">{r.kind === "recipes" ? "Recipe" : "Fast hack"}</td>
                <td className="py-2 text-right tabular-nums">{r.views}</td>
                <td className="py-2 text-right tabular-nums">{r.saves}</td>
                <td className={cn("px-5 py-2 text-right tabular-nums", r.change >= 0 ? "text-positive-ink" : "text-accent-ink")}>
                  {r.change >= 0 ? "+" : ""}
                  {r.change}%
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="px-5 py-3 text-[11px] text-text-secondary">Change compares views with the previous period.</p>
      </div>

      <section>
        <SectionTitle>What is missing</SectionTitle>
        <p className="-mt-2 mb-3 text-xs text-text-secondary">What people search for, and where the catalogue is thin.</p>
        <div className="grid gap-4 lg:grid-cols-2">
          <div className={CARD}>
            <p className="flex items-center gap-2 text-xs font-semibold text-text-primary">
              Searches that found nothing <SampleTag />
            </p>
            <p className="mt-2 text-[15px] type-display text-brand-navy">
              “{EMPTY_SEARCH_TERMS[0].term}” found nothing {EMPTY_SEARCH_TERMS[0].count} times — worth writing.
            </p>
            <ul className="mt-3 divide-y divide-border-divider text-xs">
              {EMPTY_SEARCH_TERMS.map((t) => (
                <li key={t.term} className="flex items-center justify-between py-1.5">
                  <span className="text-text-primary">{t.term}</span>
                  <span className="tabular-nums text-text-secondary">{t.count}</span>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-[11px] text-text-secondary">{emptyTotal} empty searches in this period.</p>
            <Link to={ROUTES.adminCatalogueNew("recipes")} className={cn(BTN_DARK, "mt-3")}>
              <Icon name="plusSign" size={14} /> Write a recipe
            </Link>
          </div>
          <div className={CARD}>
            <SectionTitle aside={<Link to={`${ROUTES.adminCatalogue}?type=fast-hacks`} className="text-xs type-button text-brand-navy">Catalogue</Link>}>
              Fast hacks per restaurant
            </SectionTitle>
            {hacksPerRestaurant.length ? (
              <DonutWithLegend data={hacksPerRestaurant} centerLabel="hacks" footnote="From the catalogue. Restaurants with no hacks aren’t shown." />
            ) : (
              cat.data ? <p className="text-xs text-text-secondary">No fast hacks yet.</p> : <Loading compact />
            )}
          </div>
        </div>
      </section>
    </div>
  );
}

/* ---------------- People ---------------- */

function CountryBars({ data }: { data: Slice[] }) {
  const max = Math.max(...data.map((d) => d.value), 1);
  const total = data.reduce((n, d) => n + d.value, 0);
  return (
    <ul className="grid gap-x-6 gap-y-2 text-xs sm:grid-cols-2">
      {data.map((d) => (
        <li key={d.label}>
          <div className="flex justify-between">
            <span className="text-text-primary">{d.label}</span>
            <span className="tabular-nums text-text-secondary">
              {d.value} · {Math.round((d.value / total) * 100)}%
            </span>
          </div>
          <div className="mt-1 h-1.5 rounded-full bg-navy-soft">
            <div className="h-full rounded-full bg-accent-graphic" style={{ width: `${(d.value / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

export function PeopleScreen() {
  const [days, setDays] = useState<RangeDays>(30);
  const s = useMemo(() => peopleSample(days), [days]);
  const meals = s.logged[0].value;
  const loggedTotal = s.logged.reduce((n, d) => n + d.value, 0);
  const funnelPct = Math.round((s.funnel[2].value / s.funnel[0].value) * 100);

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="People" sample subtitle="Who is arriving, coming back and using the app.">
        <PeriodPicker days={days} onChange={setDays} />
      </PageHeader>
      <LiveTotals
        title="People in the app"
        section="engagement"
        keys={[
          { key: "users", label: "Accounts", caption: "People who have signed up" },
          { key: "onboardingSessions", label: "Onboarding sessions", caption: "Including guests who didn’t sign up" },
          { key: "nutritionLogs", label: "Food logs", caption: "Meals and drinks logged" },
        ]}
      />
      <p className="-mb-2 text-[11px] text-text-secondary">
        The figures below are sample data: the API doesn’t report daily activity, sources, countries or devices yet.
      </p>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label={`Active people, last ${days} days`} value={s.active} change={s.activeChange} />
        <StatCard label="New people" value={s.newPeople} change={s.newChange} caption={`Signed up in the last ${days} days`} />
        <StatCard label="Visits" value={s.visits} change={s.visitsChange} caption={`In the last ${days} days`} />
        <StatCard label="Active people who log" value={`${s.loggingRate}%`} change={s.loggingChange} caption="Of those who used the app" />
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        <StatCard label="Returning people" value={s.returning} caption="Active people who joined before this period" />
        <StatCard label="Guest users" value="Not tracked" caption="Guest visits are not recorded in this data" />
        <StatCard label="App downloads" value="Not tracked" caption="Download figures are not connected yet" />
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <div className={CARD}>
          <p className="mb-3 text-[13px] font-semibold text-text-primary">Where visits come from</p>
          <DonutWithLegend data={s.sources} centerLabel="visits" footnote="The recorded source of each visit. One person can visit more than once." />
        </div>
        <div className={CARD}>
          <p className="mb-3 text-[13px] font-semibold text-text-primary">Where people use the app</p>
          <CountryBars data={s.countries} />
          <p className="mt-4 border-t border-border-divider pt-3 text-[11px] text-text-secondary">Countries of people active during this period.</p>
        </div>
        <div className={CARD}>
          <p className="mb-3 text-[13px] font-semibold text-text-primary">Devices people use</p>
          <DonutWithLegend data={s.devices} centerLabel="people" footnote="The device recorded for each active person." />
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <UsageChart days={days} title="Active people each day" />
        <div className={CARD}>
          <p className="flex items-center gap-2 text-xs font-semibold text-text-primary">
            From signing up to saving something <SampleTag />
          </p>
          <p className="mt-3 text-lg type-display text-brand-navy">
            {funnelPct}% of people who signed up went on to save a hack or recipe.
          </p>
          <div className="mt-4 h-60" role="img" aria-label="Sign-up funnel">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={s.funnel} margin={{ top: 28, right: 0, bottom: 0, left: 0 }}>
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: "var(--color-text-secondary)" }} tickLine={false} axisLine={false} />
                <YAxis hide />
                <Bar dataKey="value" radius={[4, 4, 0, 0]} maxBarSize={90} isAnimationActive={false}>
                  {s.funnel.map((d, i) => (
                    <Cell key={d.label} fill={i === 2 ? "#b91c1c" : "#c2410c"} />
                  ))}
                  <LabelList
                    dataKey="value"
                    position="top"
                    formatter={(v) => `${v} · ${Math.round((Number(v) / s.funnel[0].value) * 100)}%`}
                    style={{ fontSize: 11, fill: "var(--color-text-primary)", fontWeight: 600 }}
                  />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <p className="mt-3 border-t border-border-divider pt-2 text-[11px] text-text-secondary">A save means they found something they plan to order or cook.</p>
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <div className={CARD}>
          <p className="text-xs font-semibold text-text-primary">What people log</p>
          <p className="mt-2 mb-4 text-[15px] type-display text-brand-navy">
            Meals are the most logged — {Math.round((meals / loggedTotal) * 100)}% of all entries.
          </p>
          <DonutWithLegend data={s.logged} centerLabel="entries" />
        </div>
        <div className={CARD}>
          <p className="text-xs font-semibold text-text-primary">Where logged meals come from</p>
          <p className="mt-2 mb-4 text-[15px] type-display text-brand-navy">
            {Math.round(((s.mealSources[0].value + s.mealSources[2].value) / s.mealSources.reduce((n, d) => n + d.value, 0)) * 100)}% of logged meals start from a fast hack or a ForkThis recipe.
          </p>
          <DonutWithLegend data={s.mealSources} centerLabel="meals" />
        </div>
      </div>
    </div>
  );
}
