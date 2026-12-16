"use client";

import { useState } from "react";
import { Icon, type IconName } from "@/components/Icon";
import { adminApi } from "@/lib/api";
import type { AdminContentKind, AdminItem } from "@/lib/api/endpoints/admin";
import * as analytics from "@/lib/api/endpoints/adminAnalytics";
import { ROUTES } from "@/lib/constants/routes";
import { useApiResource } from "@/lib/hooks";
import { Link } from "@/lib/nav";
import { cn } from "@/lib/utils";
import { ChangeText, Loaded, num, Panel, PeriodPicker, percent, RefreshButton, sourceLabel, useRange } from "./analyticsUi";
import { AreaCard, TrendChart } from "./analyticsSections";
import { LiveTotals } from "./liveAnalytics";

/** How many items per type the overview reads to count photos and statuses. */
const SCAN_LIMIT = 100;
const KINDS: AdminContentKind[] = ["recipes", "fast-hacks", "restaurants", "menu-items"];

const CARD = "rounded-2xl bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.05),0_4px_16px_rgba(16,24,40,0.05)]";
const PILL =
  "inline-flex h-7 items-center gap-1.5 rounded-full border border-border-default bg-white px-3 text-xs text-text-primary";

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

type Verdict = "good" | "watch" | "act";

/** At or above `good` is going well; below `act` needs help. The targets come from the design. */
const TARGETS = {
  activeGrowth: { good: 0, act: -10 },
  onboarding: { good: 60, act: 40 },
  retention: { good: 30, act: 15 },
  logging: { good: 50, act: 25 },
};

function verdictFor(value: number | null | undefined, band: { good: number; act: number }): Verdict | null {
  if (value === null || value === undefined) return null;
  return value >= band.good ? "good" : value < band.act ? "act" : "watch";
}

const VERDICT: Record<Verdict, { label: string; glyph: string; tone: string }> = {
  good: { label: "Going well", glyph: "✓", tone: "bg-positive-ink/10 text-positive-ink" },
  watch: { label: "Keep an eye on it", glyph: "●", tone: "bg-[#fef3c7] text-[#92400e]" },
  act: { label: "Needs help", glyph: "!", tone: "bg-error-red/10 text-error-red" },
};

const CHIP = "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold";

interface Attention {
  key: string;
  count: number;
  label: string;
  detail: string;
  to: string;
  cta: string;
  icon: IconName;
}

const DISMISSED_KEY = "forkthis.admin.overview-dismissed";

/**
 * What is waiting, as a slim list. A dismissal is remembered against the count at the time, so a row
 * comes back by itself when there is more to do than when it was put away.
 */
function WaitingStrip({ items }: { items: Attention[] }) {
  const [dismissed, setDismissed] = useState<Record<string, number>>(() => {
    try {
      return JSON.parse(window.localStorage.getItem(DISMISSED_KEY) ?? "{}") as Record<string, number>;
    } catch {
      return {};
    }
  });
  const save = (next: Record<string, number>) => {
    setDismissed(next);
    try {
      window.localStorage.setItem(DISMISSED_KEY, JSON.stringify(next));
    } catch {
      // Storage blocked: the dismissal lasts for this visit only.
    }
  };
  const visible = items.filter((a) => dismissed[a.key] !== a.count);
  const hidden = items.length - visible.length;
  if (items.length === 0) return null;
  return (
    <section aria-label="Waiting for you" className="rounded-2xl border border-border-default bg-white">
      <div className="flex items-center justify-between gap-3 px-4 pt-3">
        <h2 className="text-xs font-semibold text-accent-ink">Waiting for you · {visible.length}</h2>
        {hidden > 0 && (
          <button type="button" onClick={() => save({})} className="text-xs text-text-secondary underline">
            Show {hidden} dismissed
          </button>
        )}
      </div>
      <ul className="divide-y divide-border-divider pb-1">
        {visible.map((a) => (
          <li key={a.key} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-2.5">
            <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-[var(--admin-icon-well)] text-[var(--admin-icon-well-ink)]">
              <Icon name={a.icon} size={16} />
            </span>
            <p className="min-w-0 flex-1 text-[13px] text-text-secondary">
              <span className="font-semibold text-text-primary">{a.label}</span> — {a.detail}
            </p>
            <Link to={a.to} className={PILL}>
              {a.cta}
            </Link>
            <button
              type="button"
              aria-label={`Dismiss: ${a.label}`}
              onClick={() => save({ ...dismissed, [a.key]: a.count })}
              className="grid size-7 place-items-center rounded-full text-text-secondary hover:bg-navy-soft"
            >
              <Icon name="close" size={13} />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function MetricCard({
  title,
  value,
  caption,
  verdict,
  change,
}: {
  title: string;
  value: string;
  caption: string;
  verdict: Verdict | null;
  change?: analytics.Change;
}) {
  const v = verdict ? VERDICT[verdict] : null;
  return (
    <section aria-label={title} className={cn(CARD, "flex flex-col")}>
      <h3 className="text-xs font-semibold text-text-secondary">{title}</h3>
      <p className="mt-1.5 text-[32px] type-numeral leading-none text-brand-navy">{value}</p>
      <p className="mt-1.5 text-xs text-text-secondary">{caption}</p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {v ? (
          <span className={cn(CHIP, v.tone)}>
            <span aria-hidden>{v.glyph}</span>
            {v.label}
          </span>
        ) : (
          <span className="text-xs font-semibold text-text-secondary">Not enough data yet</span>
        )}
        {change && <ChangeText c={change} suffix="vs before" />}
      </div>
    </section>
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
  const sources = useApiResource(() => analytics.peopleSources({ days }), [days], { cacheKey: `admin.overview.sources.${days}` });
  const content = useApiResource(() => analytics.contentAnalytics({ days, sort: "views", order: "desc", limit: 5 }), [days], { cacheKey: `admin.overview.content.${days}` });
  const topSource = sources.data?.items.slice().sort((a, b) => b.visits - a.visits)[0];
  const stats = catalogue.data;
  const sm = summary.data;
  const rt = retention.data;
  const emptyCount = empty.data?.emptySearches.value ?? null;

  const retained = rt?.cameBackAfterWeek.eligible ? rt.cameBackAfterWeek.rate : null;
  const metrics: { title: string; value: string; caption: string; verdict: Verdict | null; change?: analytics.Change }[] = [
    {
      title: "People using the app",
      value: num(sm?.activePeople.value),
      caption: `in the last ${days} days`,
      verdict: verdictFor(sm?.activePeople.changePercent, TARGETS.activeGrowth),
      change: sm?.activePeople,
    },
    {
      title: "Finished setting up",
      value: percent(rt?.finishedSetup.rate),
      caption: "of new people complete the sign-up questions",
      verdict: verdictFor(rt?.finishedSetup.rate, TARGETS.onboarding),
    },
    {
      title: "Coming back",
      value: percent(retained),
      caption: "return the week after they join",
      verdict: verdictFor(retained, TARGETS.retention),
    },
    {
      title: "Logging their food",
      value: percent(sm?.loggingRate.value),
      caption: "of active people log what they eat",
      verdict: verdictFor(sm?.loggingRate.value, TARGETS.logging),
      change: sm?.loggingRate,
    },
  ];
  const verdicts = metrics.map((m) => m.verdict);
  const health: Verdict | null = verdicts.includes("act")
    ? "act"
    : verdicts.includes("watch")
      ? "watch"
      : verdicts.includes("good")
        ? "good"
        : null;
  const headline = {
    act: "Some things need your attention",
    watch: "Mostly on track",
    good: "ForkThis is going well",
  };

  const topTerm = empty.data?.topTerms[0]?.term;
  const attention: Attention[] = stats
    ? [
        {
          key: "review",
          count: stats.inReview,
          label: `${plural(stats.inReview, "item")} to review`,
          detail: "New recipes and hacks waiting for your OK.",
          to: ROUTES.adminReview,
          cta: "Review them",
          icon: "task" as const,
        },
        {
          key: "images",
          count: stats.missingPhoto,
          label: `${plural(stats.missingPhoto, "item")} missing a photo`,
          detail: "These cannot go live until they have an image.",
          to: `${ROUTES.adminStudio}?tab=needs`,
          cta: "Add photos",
          icon: "image" as const,
        },
        {
          key: "searches",
          count: emptyCount ?? 0,
          label: `${plural(emptyCount ?? 0, "search", "searches")} found nothing`,
          detail: topTerm ? `People most wanted “${topTerm}”. Writing it would help.` : "Writing what people look for would help.",
          to: ROUTES.adminCreate,
          cta: "Write it",
          icon: "search" as const,
        },
      ].filter((a) => a.count > 0)
    : [];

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
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-[28px] font-medium leading-tight tracking-tight text-brand-navy">Overview</h1>
          {health && (
            <span className={cn(CHIP, VERDICT[health].tone)}>
              <span aria-hidden>{VERDICT[health].glyph}</span>
              {headline[health]}
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="[&>div]:mt-0">
            <PeriodPicker days={days} onChange={setDays} />
          </div>
          <RefreshButton resources={[catalogue, summary, retention, daily, empty, sources, content]} />
          <button type="button" onClick={() => void copySummary()} className={cn(PILL, "h-8 font-semibold")}>
            <Icon name={copied ? "tick" : "copy"} size={13} />
            {copied ? "Copied" : "Copy summary"}
          </button>
        </div>
      </div>

      <WaitingStrip items={attention} />

      <Loaded res={summary}>
        {() => (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {metrics.map((m) => (
              <MetricCard key={m.title} {...m} />
            ))}
          </div>
        )}
      </Loaded>

      <section className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Panel res={daily}>
          {(d) => <TrendChart data={d} metric="activePeople" title="People using the app each day" days={days} change={sm?.activePeople} />}
        </Panel>
        <CatalogueCard stats={stats} error={catalogue.error} onRetry={catalogue.refetch} />
      </section>

      <div className="flex flex-wrap items-end justify-between gap-2">
        <h2 className="text-xl font-bold text-brand-navy">The detail behind these figures</h2>
        <p className="text-xs text-text-secondary">Each card opens the full analysis.</p>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <AreaCard
          title="People"
          icon="person"
          to={ROUTES.adminPeople}
          headline={
            topSource
              ? `${num(sm?.activePeople.value)} people used the app. Most visits came from ${sourceLabel(topSource.source)}.`
              : `${num(sm?.activePeople.value)} people used the app in the last ${days} days.`
          }
          metrics={[
            { label: "Active people", value: num(sm?.activePeople.value), change: sm?.activePeople },
            { label: "New people", value: num(sm?.newPeople.value), change: sm?.newPeople },
            { label: "Visits", value: num(sm?.visits.value), change: sm?.visits },
          ]}
          highlights={[
            ...(topSource
              ? [{ label: `${sourceLabel(topSource.source)} brings the most visits`, detail: `${Math.round(topSource.share)}% of all visits.`, to: ROUTES.adminPeople }]
              : []),
            { label: "Who they are and what they log", detail: "Countries, devices and the meals people record.", to: ROUTES.adminPeople },
          ]}
        />
        <AreaCard
          title="Content analytics"
          icon="chartBar"
          to={ROUTES.adminContent}
          headline="Which recipes and fast hacks people open, save and look for."
          metrics={[
            { label: "Views", value: num(content.data?.totals.views) },
            { label: "Saves", value: num(content.data?.totals.saves) },
            { label: "Searches with no result", value: percent(empty.data?.emptyRate) },
          ]}
          highlights={[
            ...(content.data?.mostOpened[0]
              ? [{ label: `${content.data.mostOpened[0].title} is opened most`, detail: `${content.data.mostOpened[0].views} views in this period.`, to: ROUTES.adminContent }]
              : []),
            ...(topTerm ? [{ label: `People searched “${topTerm}”`, detail: "Nothing matched. Writing it would answer a real request.", to: ROUTES.adminCreate }] : []),
          ]}
        />
      </div>

      <LiveTotals
        keys={[
          { key: "users", label: "Accounts", caption: "People who have signed up" },
          { key: "onboardingSessions", label: "Onboarding sessions", caption: "Started the sign-up questions" },
          { key: "nutritionLogs", label: "Food logs", caption: "Meals and drinks logged" },
          { key: "savedItems", label: "Saved items", caption: "Recipes and hacks people saved" },
        ]}
      />
    </div>
  );
}
