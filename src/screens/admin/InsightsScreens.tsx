"use client";

import { useMemo } from "react";
import { Icon } from "@/components/Icon";
import { ROUTES } from "@/lib/constants/routes";
import { Link } from "@/lib/nav";
import { cn } from "@/lib/utils";
import { entries, num, statusOf, useCatalogue } from "./catalogue";
import { fmt, LiveTotals, NotTrackedYet, useAdminDashboard, usageFigures } from "./liveAnalytics";
import { BTN_DARK, CARD, DonutWithLegend, Loading, PageHeader, SectionTitle, StatCard, type Slice } from "./ui";

/* ---------------- Content ---------------- */

interface RatedRow {
  key: string;
  name: string;
  to: string;
  rating: number;
  count: number;
}

export function ContentInsightsScreen() {
  const cat = useCatalogue();

  const live = useMemo(
    () => (cat.data ? entries(cat.data, ["recipes", "fast-hacks"]).filter((e) => statusOf(e.item) === "PUBLISHED") : []),
    [cat.data],
  );
  const all = useMemo(() => (cat.data ? entries(cat.data, ["recipes", "fast-hacks"]) : []), [cat.data]);
  const inReview = all.filter((e) => statusOf(e.item) === "IN_REVIEW").length;
  const drafts = all.filter((e) => statusOf(e.item) === "DRAFT").length;

  /** Recipes people have rated, when the catalogue carries ratings. */
  const rated: RatedRow[] = useMemo(
    () =>
      entries(cat.data ?? { recipes: [], "fast-hacks": [], restaurants: [], "menu-items": [] }, ["recipes"])
        .map((e) => ({
          key: e.item.id,
          name: e.name,
          to: ROUTES.adminCatalogueItem(e.kind, e.item.id),
          rating: num(e.item.averageRating) ?? 0,
          count: num(e.item.ratingCount) ?? 0,
        }))
        .filter((r) => r.count > 0)
        .sort((a, b) => b.rating - a.rating || b.count - a.count)
        .slice(0, 8),
    [cat.data],
  );

  const hacksPerRestaurant: Slice[] = useMemo(() => {
    const counts = new Map<string, number>();
    (cat.data?.["fast-hacks"] ?? []).forEach((h) => {
      const name =
        String(h.restaurantName ?? "") ||
        (cat.data?.restaurants.find((r) => r.id === h.restaurantId)?.name as string) ||
        "No restaurant";
      counts.set(name, (counts.get(name) ?? 0) + 1);
    });
    return [...counts].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value);
  }, [cat.data]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Content"
        subtitle="What is in the catalogue and how it is doing. Every figure here is live from the API."
      />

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
        <StatCard label="Waiting for review" value={cat.data ? inReview : "–"} caption="Recipes and fast hacks in the review queue" />
        <StatCard label="Drafts" value={cat.data ? drafts : "–"} caption="Not yet sent for review" />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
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
        <div className={CARD}>
          <SectionTitle
            aside={
              <Link to={`${ROUTES.adminCatalogue}?type=fast-hacks`} className="text-xs type-button text-brand-navy">
                Catalogue
              </Link>
            }
          >
            Fast hacks per restaurant
          </SectionTitle>
          {hacksPerRestaurant.length ? (
            <DonutWithLegend data={hacksPerRestaurant} centerLabel="hacks" footnote="From the catalogue. Restaurants with no hacks aren’t shown." />
          ) : cat.data ? (
            <p className="text-xs text-text-secondary">No fast hacks yet.</p>
          ) : (
            <Loading compact />
          )}
        </div>
      </div>

      <NotTrackedYet
        items={[
          "Views for each recipe and hack",
          "Saves for each recipe and hack",
          "Most and least opened content",
          "Searches that found nothing",
          "Restaurants people search for",
        ]}
      />

      <div>
        <Link to={ROUTES.adminCatalogueNew("recipes")} className={cn(BTN_DARK)}>
          <Icon name="plusSign" size={14} /> Write a recipe
        </Link>
      </div>
    </div>
  );
}

/* ---------------- People ---------------- */

export function PeopleScreen() {
  const dash = useAdminDashboard();
  const f = usageFigures(dash.data);
  const o = dash.data?.overview;
  const orDash = (v: string | number | null) => (v === null ? "–" : v);

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="People" subtitle="Who is using the app. Every figure here is live from the API." />
      <LiveTotals
        title="People in the app"
        section="engagement"
        keys={[
          { key: "users", label: "Accounts", caption: "People who have signed up" },
          { key: "onboardingSessions", label: "Onboarding sessions", caption: "Including guests who didn’t sign up" },
          { key: "nutritionLogs", label: "Food logs", caption: "Meals and drinks logged" },
        ]}
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="People who log"
          value={orDash(f.loggingRate === null ? null : `${f.loggingRate}%`)}
          caption="Share of accounts that have logged something"
        />
        <StatCard label="Logs per person" value={orDash(f.logsPerPerson === null ? null : fmt(f.logsPerPerson))} caption="Average entries for each person who logs" />
        <StatCard label="Saves per person" value={orDash(f.savesPerPerson === null ? null : fmt(f.savesPerPerson))} caption="Average saved recipes and hacks" />
        <StatCard
          label="Saved items"
          value={o ? fmt(o.savedItems) : "–"}
          caption="Across all people"
        />
      </div>

      <NotTrackedYet
        items={[
          "Active and new people over time",
          "Returning people",
          "Visits and where they come from",
          "Countries",
          "Devices (iPhone, Android, website)",
          "Guest users and app downloads",
          "Sign-up to first save funnel",
          "What people log (meals, water, weigh-ins …)",
          "Where logged meals come from",
        ]}
      />
    </div>
  );
}
