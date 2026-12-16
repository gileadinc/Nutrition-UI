"use client";

import { useState, type ReactNode } from "react";
import { Icon, type IconName } from "@/components/Icon";
import { adminApi } from "@/lib/api";
import type { AdminContentKind, AdminItem } from "@/lib/api/endpoints/admin";
import * as analytics from "@/lib/api/endpoints/adminAnalytics";
import { ROUTES } from "@/lib/constants/routes";
import { useApiResource } from "@/lib/hooks";
import { Link } from "@/lib/nav";
import { cn } from "@/lib/utils";
import { ChangeText, DailyChart, Loaded, num, Panel, PeriodPicker, percent, RefreshButton, useRange } from "./analyticsUi";
import { LiveTotals } from "./liveAnalytics";

/** How many items per type the overview reads to count photos and statuses. */
const SCAN_LIMIT = 100;
const KINDS: AdminContentKind[] = ["recipes", "fast-hacks", "restaurants", "menu-items"];

const CARD = "rounded-2xl bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.05),0_4px_16px_rgba(16,24,40,0.05)]";
const PILL =
  "inline-flex h-7 items-center gap-1.5 rounded-full border border-border-default bg-white px-3 text-xs text-text-primary";
const DARK_BUTTON =
  "inline-flex h-8 items-center gap-1.5 rounded-lg bg-primary px-3 text-xs type-button text-white hover:bg-primary-hover";

interface CatalogueStats {
  totals: Record<AdminContentKind, number>;
  missingPhoto: number;
  /** True when a type has more items than were scanned, so counts are lower bounds. */
  partial: boolean;
  drafts: number;
  inReview: number;
  approved: number;
}

async function loadCatalogue(): Promise<CatalogueStats> {
  const pages = await Promise.all(KINDS.map((k) => adminApi.list(k, { limit: SCAN_LIMIT })));
  const items: AdminItem[] = pages.flatMap((p) => p.items);
  const status = (i: AdminItem) => (i.status ?? "").toUpperCase();
  return {
    totals: Object.fromEntries(
      KINDS.map((k, i) => [k, pages[i].pagination?.total ?? pages[i].items.length]),
    ) as Record<AdminContentKind, number>,
    missingPhoto: items.filter((i) => !i.imageUrl).length,
    partial: pages.some((p) => (p.pagination?.total ?? 0) > p.items.length),
    drafts: items.filter((i) => status(i) === "DRAFT").length,
    inReview: items.filter((i) => status(i) === "IN_REVIEW").length,
    approved: items.filter((i) => status(i) === "APPROVED").length,
  };
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

function SectionTitle({ children }: { children: ReactNode }) {
  return <h2 className="mb-3 text-[15px] type-display text-brand-navy">{children}</h2>;
}

function WaitingCard({
  icon,
  value,
  title,
  body,
  action,
}: {
  icon: IconName;
  value: ReactNode;
  title: string;
  body: string;
  action: ReactNode;
}) {
  return (
    <div className={CARD}>
      <div className="flex items-center gap-3">
        <span className="grid size-8 place-items-center rounded-lg bg-navy-soft text-brand-navy">
          <Icon name={icon} size={16} />
        </span>
        <span className="text-2xl type-numeral text-brand-navy">{value}</span>
      </div>
      <p className="mt-3 text-[13px] font-semibold text-text-primary">{title}</p>
      <p className="mt-1 text-xs text-text-secondary">{body}</p>
      <div className="mt-4">{action}</div>
    </div>
  );
}

function MetricCard({
  title,
  value,
  caption,
  note,
  change,
}: {
  title: string;
  value: string;
  caption: string;
  note: string;
  change?: analytics.Change;
}) {
  return (
    <div className={cn(CARD, "flex flex-col")}>
      <p className="text-[13px] font-semibold text-text-primary">{title}</p>
      <p className="mt-2 text-4xl type-numeral text-brand-navy">{value}</p>
      <p className="mt-1 text-xs text-text-secondary">{caption}</p>
      {change && (
        <p className="mt-2">
          <ChangeText c={change} />
        </p>
      )}
      <p className="mt-auto pt-4 text-[11px] text-text-secondary">{note}</p>
    </div>
  );
}

function CatalogueCard({ stats, error, onRetry }: { stats: CatalogueStats | null; error: string | null; onRetry: () => void }) {
  const rows: { kind: AdminContentKind; label: string; icon: IconName }[] = [
    { kind: "recipes", label: "Recipes", icon: "chefHat" },
    { kind: "fast-hacks", label: "Fast hacks", icon: "bolt" },
    { kind: "restaurants", label: "Restaurants", icon: "restaurant" },
  ];
  return (
    <div className={cn(CARD, "flex flex-col")}>
      <p className="text-[15px] type-display text-brand-navy">What is in the app</p>
      <p className="mt-0.5 text-[11px] text-text-secondary">Everything in the catalogue, whatever its status.</p>
      {error ? (
        <div role="alert" className="mt-4 text-xs text-error-ink">
          {error}{" "}
          <button type="button" onClick={onRetry} className="font-semibold underline">
            Try again
          </button>
        </div>
      ) : (
        <ul className="mt-3 divide-y divide-border-divider">
          {rows.map((r) => (
            <li key={r.kind} className="flex items-center gap-3 py-3 text-[13px] text-text-primary">
              <Icon name={r.icon} size={16} className="text-text-secondary" />
              <span className="flex-1">{r.label}</span>
              <span className="text-base type-numeral text-brand-navy">
                {stats ? stats.totals[r.kind] : "–"}
              </span>
            </li>
          ))}
        </ul>
      )}
      {stats && (
        <p className="mt-2 rounded-lg bg-navy-soft px-3 py-2 text-[11px] text-text-secondary">
          {plural(stats.drafts, "draft")}, {stats.inReview} in review and {stats.approved} approved and ready to
          publish{stats.partial ? " (from the latest items)" : ""}.
        </p>
      )}
      <Link to={ROUTES.adminCatalogue} className="mt-auto pt-4 text-xs type-button text-brand-navy">
        Open the catalogue →
      </Link>
    </div>
  );
}

export function OverviewScreen() {
  const [days, setDays] = useRange(30);
  const [copied, setCopied] = useState(false);
  const catalogue = useApiResource(loadCatalogue, [], { cacheKey: "admin.overview.catalogue" });
  const summary = useApiResource(() => analytics.peopleSummary({ days }), [days], { cacheKey: `admin.overview.summary.${days}` });
  const retention = useApiResource(() => analytics.peopleRetention({ days }), [days], { cacheKey: `admin.overview.retention.${days}` });
  const daily = useApiResource(() => analytics.peopleDaily({ days }), [days], { cacheKey: `admin.overview.daily.${days}` });
  const empty = useApiResource(() => analytics.emptySearches({ days, limit: 1 }), [days], { cacheKey: `admin.overview.empty.${days}` });
  const stats = catalogue.data;
  const sm = summary.data;
  const rt = retention.data;
  const emptyCount = empty.data?.emptySearches.value ?? null;

  const metrics: { title: string; value: string; caption: string; note: string; change?: analytics.Change }[] = [
    {
      title: "People using the app",
      value: num(sm?.activePeople.value),
      caption: `in the last ${days} days`,
      change: sm?.activePeople,
      note: "Different people who opened the app.",
    },
    {
      title: "Finished setting up",
      value: percent(rt?.finishedSetup.rate),
      caption: "of new people complete the sign-up questions",
      note: "The first questions people answer when they join.",
    },
    {
      title: "Coming back",
      value: rt?.cameBackAfterWeek.eligible ? percent(rt.cameBackAfterWeek.rate) : "–",
      caption: "return the week after they join",
      note: rt && !rt.cameBackAfterWeek.eligible ? "Nobody has been signed up for a week yet." : "A good sign that the app is useful.",
    },
    {
      title: "Logging their food",
      value: percent(sm?.loggingRate.value),
      caption: "of active people log what they eat",
      change: sm?.loggingRate,
      note: "Logging is the habit the app is built around.",
    },
  ];

  const copySummary = async () => {
    const lines = [
      `ForkThis overview (last ${days} days)`,
      ...metrics.filter((m) => m.value !== "–").map((m) => `- ${m.title}: ${m.value} ${m.caption}`),
      stats &&
        `- Catalogue: ${stats.totals.recipes} recipes, ${stats.totals["fast-hacks"]} fast hacks, ${stats.totals.restaurants} restaurants`,
      stats && `- ${stats.inReview} waiting for review, ${plural(stats.missingPhoto, "item")} missing a photo`,
      emptyCount !== null && `- ${plural(emptyCount, "search", "searches")} found nothing`,
    ].filter(Boolean);
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard can be blocked; nothing useful to do.
    }
  };

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl type-display text-brand-navy">Overview</h1>
          <p className="mt-1 text-xs text-text-secondary">How ForkThis is doing, in plain words. Every figure here is live from the API.</p>
          <PeriodPicker days={days} onChange={setDays} />
        </div>
        <div className="flex items-center gap-2">
          <RefreshButton resources={[catalogue, summary, retention, daily, empty]} />
          <button type="button" onClick={() => void copySummary()} className={cn(PILL, "h-8 font-semibold")}>
            <Icon name={copied ? "tick" : "copy"} size={13} />
            {copied ? "Copied" : "Copy summary"}
          </button>
        </div>
      </div>

      <LiveTotals
        keys={[
          { key: "users", label: "Accounts", caption: "People who have signed up" },
          { key: "onboardingSessions", label: "Onboarding sessions", caption: "Started the sign-up questions" },
          { key: "nutritionLogs", label: "Food logs", caption: "Meals and drinks logged" },
          { key: "savedItems", label: "Saved items", caption: "Recipes and hacks people saved" },
        ]}
      />

      <section>
        <SectionTitle>Waiting for you</SectionTitle>
        <div className="grid gap-4 md:grid-cols-3">
          <WaitingCard
            icon="tick"
            value={stats ? stats.inReview : "–"}
            title={`${stats ? plural(stats.inReview, "item") : "Items"} waiting for review`}
            body="Approve each one or send it back with a note."
            action={
              <Link to={ROUTES.adminReview} className={DARK_BUTTON}>
                Open the review queue →
              </Link>
            }
          />
          <WaitingCard
            icon="image"
            value={stats ? `${stats.missingPhoto}${stats.partial ? "+" : ""}` : "–"}
            title={`${stats ? plural(stats.missingPhoto, "item") : "Items"} missing a photo`}
            body="These cannot go live until they have an image."
            action={
              <Link to={`${ROUTES.adminStudio}?tab=needs`} className={DARK_BUTTON}>
                Add photos →
              </Link>
            }
          />
          <WaitingCard
            icon="search"
            value={emptyCount ?? "–"}
            title={`${emptyCount === null ? "Searches" : plural(emptyCount, "search", "searches")} found nothing`}
            body={
              empty.data?.topTerms[0]
                ? `People most wanted “${empty.data.topTerms[0].term}”. Writing it would help.`
                : "Every search found something in this period."
            }
            action={
              <Link to={ROUTES.adminCatalogueNew("recipes")} className={DARK_BUTTON}>
                Write a recipe →
              </Link>
            }
          />
        </div>
      </section>

      <section>
        <SectionTitle>How people are using the app</SectionTitle>
        <Loaded res={summary}>
          {() => (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {metrics.map((m) => (
                <MetricCard key={m.title} {...m} />
              ))}
            </div>
          )}
        </Loaded>
      </section>

      <section className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Panel res={daily}>{(d) => <DailyChart items={d.items} title="People using the app each day" />}</Panel>
        <CatalogueCard stats={stats} error={catalogue.error} onRetry={catalogue.refetch} />
      </section>
    </div>
  );
}
