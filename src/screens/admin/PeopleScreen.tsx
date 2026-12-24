"use client";

import { useMemo, useState, type FormEvent } from "react";
import { getErrorMessage } from "@/lib/api";
import * as analytics from "@/lib/api/endpoints/adminAnalytics";
import { useApiResource } from "@/lib/hooks";
import type { ApiResource } from "@/lib/hooks/useApiResource";
import { toast } from "@/lib/store/toast";
import { cn } from "@/lib/utils";
import {
  EmptyNote,
  GeoCredit,
  Loaded,
  Panel,
  PeriodPicker,
  BarList,
  ChangeText,
  countryLabel,
  loggedLabel,
  mealSourceLabel,
  num,
  pct,
  percent,
  platformLabel,
  RefreshButton,
  sourceLabel,
  useRange,
} from "./analyticsUi";
import { LiveTotals, useAdminDashboard } from "./liveAnalytics";
import { GlobeMap } from "./people/GlobeMap";
import { RingGrid } from "./people/RingGrid";
import { MetricExplorer, Section, SectionNav } from "./analyticsSections";
import { TileLink, VisitDropCard } from "./analytics/Highlights";
import { largestDrop } from "./analytics/highlightMetrics";
import { PageReach } from "./analytics/PageReach";
import { ROUTES } from "@/lib/constants/routes";
import { Button } from "./primitives";
import { CARD, DonutWithLegend, FIELD, PageHeader, StatCard } from "./ui";

function todayIso() {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 10);
}

/** Store downloads aren't pulled automatically: an admin enters each day's figure here. */
function DownloadsPanel({ res }: { res: ApiResource<analytics.AppDownloads> }) {
  const [platform, setPlatform] = useState<analytics.DownloadPlatform>("ios");
  const [date, setDate] = useState(todayIso);
  const [count, setCount] = useState("");
  const [busy, setBusy] = useState(false);

  async function save(e: FormEvent) {
    e.preventDefault();
    const downloads = Number(count);
    if (!count.trim() || !Number.isInteger(downloads) || downloads < 0) {
      toast.error("Enter a whole number of downloads, 0 or more.");
      return;
    }
    setBusy(true);
    try {
      await analytics.putAppDownloads({ platform, date, downloads });
      toast.success(`${platform === "ios" ? "iOS" : "Android"} downloads saved for ${date}`);
      setCount("");
      res.refetch();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Panel title="App downloads" res={res}>
      {(d) => (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <div>
            <dl className="grid grid-cols-3 gap-3 text-xs">
              {[
                ["iPhone (iOS)", d.ios],
                ["Android", d.android],
                ["Total", d.total],
              ].map(([label, c]) => (
                <div key={label as string}>
                  <dt className="text-text-secondary">{label as string}</dt>
                  <dd className="text-2xl type-numeral text-brand-navy">{num((c as analytics.Change).value)}</dd>
                  <ChangeText c={c as analytics.Change} suffix="" />
                </div>
              ))}
            </dl>
            <p className="mt-3 text-[11px] text-text-secondary">
              {d.lastUpdatedAt
                ? `Last entered ${new Date(d.lastUpdatedAt).toLocaleDateString()}.`
                : "No figures entered yet."}{" "}
              The stores don’t report these automatically, so enter each day’s figure from App Store Connect and Google Play.
            </p>
          </div>
          <form onSubmit={(e) => void save(e)} className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4">
            <label className="flex flex-col gap-1">
              Store
              <select value={platform} onChange={(e) => setPlatform(e.target.value as analytics.DownloadPlatform)} className={FIELD}>
                <option value="ios">iPhone (iOS)</option>
                <option value="android">Android</option>
              </select>
            </label>
            <label className="flex flex-col gap-1">
              Day
              <input type="date" value={date} max={todayIso()} onChange={(e) => setDate(e.target.value)} required className={FIELD} />
            </label>
            <label className="flex flex-col gap-1">
              Downloads
              <input type="number" min={0} step={1} inputMode="numeric" value={count} onChange={(e) => setCount(e.target.value)} className={FIELD} />
            </label>
            <div className="flex items-end">
              <Button type="submit" loading={busy} loadingLabel="Saving…" className="w-full">
                Save
              </Button>
            </div>
          </form>
        </div>
      )}
    </Panel>
  );
}

function CountriesMap({ items }: { items: { country: string; people: number; share: number }[] }) {
  // Kept stable so the globe is not rebuilt on every render.
  const points = useMemo(() => items.map((i) => ({ code: i.country, label: countryLabel(i.country), value: i.people })), [items]);
  return (
    <>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.7fr)_minmax(230px,0.8fr)]">
        <GlobeMap points={points} />
        <div className="self-start">
          <BarList rows={items.slice(0, 10).map((i) => ({ label: countryLabel(i.country), value: i.people, share: i.share }))} />
        </div>
      </div>
      <p className="mt-4 border-t border-border-divider pt-3 text-[11px] text-text-secondary">Countries of people active during this period.</p>
      <GeoCredit className="mt-1" />
    </>
  );
}

export function PeopleScreen() {
  const [days, setDays] = useRange(30);
  const summary = useApiResource(() => analytics.peopleSummary({ days }), [days], { cacheKey: `admin.people.summary.${days}` });
  const daily = useApiResource(() => analytics.peopleDaily({ days }), [days], { cacheKey: `admin.people.daily.${days}` });
  const sources = useApiResource(() => analytics.peopleSources({ days }), [days], { cacheKey: `admin.people.sources.${days}` });
  const countries = useApiResource(() => analytics.peopleCountries({ days }), [days], { cacheKey: `admin.people.countries.${days}` });
  const devices = useApiResource(() => analytics.peopleDevices({ days }), [days], { cacheKey: `admin.people.devices.${days}` });
  const funnel = useApiResource(() => analytics.peopleFunnel({ days }), [days], { cacheKey: `admin.people.funnel.${days}` });
  const retention = useApiResource(() => analytics.peopleRetention({ days }), [days], { cacheKey: `admin.people.retention.${days}` });
  const logged = useApiResource(() => analytics.loggingTypes({ days }), [days], { cacheKey: `admin.people.logged.${days}` });
  const mealSources = useApiResource(() => analytics.loggingMealSources({ days }), [days], { cacheKey: `admin.people.mealSources.${days}` });
  const dashboard = useAdminDashboard();
  const drop = useMemo(() => (funnel.data ? largestDrop(funnel.data.steps) : null), [funnel.data]);
  const downloads = useApiResource(() => analytics.appDownloads({ days }), [days], { cacheKey: `admin.people.downloads.${days}` });

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="People" subtitle="Audience, page usage and logging.">
        <PeriodPicker days={days} onChange={setDays} />
        <div className="mt-3">
          <RefreshButton
            resources={[summary, daily, sources, countries, devices, funnel, retention, logged, mealSources, downloads, dashboard]}
          />
        </div>
      </PageHeader>

      <div className="grid gap-3 sm:grid-cols-3">
        <TileLink to={ROUTES.adminPeople}>
          <StatCard label="Total users" value={num(dashboard.data?.overview.users)} caption="Registered accounts, all time" />
        </TileLink>
        <TileLink to={ROUTES.adminPeople}>
          <StatCard label="Active people" value={num(summary.data?.activePeople.value)} change={pct(summary.data?.activePeople)} caption="Unique people who visited in this period" />
        </TileLink>
        <VisitDropCard drop={drop} loading={!funnel.data && !funnel.error} />
      </div>

      <SectionNav
        items={[
          ["summary", "Summary"],
          ["pages", "Page usage"],
          ["audience", "Who they are"],
          ["behaviour", "What they log"],
        ]}
      />

      <section id="summary" aria-label="Summary" className="flex scroll-mt-4 flex-col gap-4">
        <Panel res={daily} className="p-0">
          {(d) => <MetricExplorer summary={summary.data} daily={d} days={days} />}
        </Panel>
      </section>

      <Section id="pages" title="Page usage">
        <PageReach days={days} activePeople={summary.data?.activePeople.value} mealSources={mealSources} />
      </Section>

      <Section id="audience" title="Who they are">
      <LiveTotals
          res={dashboard}
          title="People in the app"
          keys={[
            { key: "users", label: "Accounts", caption: "People who have signed up" },
            { key: "onboardingSessions", label: "Onboarding sessions", caption: "Including guests who didn’t sign up" },
            { key: "nutritionLogs", label: "Food logs", caption: "Meals and drinks logged" },
          ]}
        />

      <Loaded res={summary}>
        {(s) => (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
              <StatCard label="Active people who log" value={percent(s?.loggingRate.value)} change={pct(s?.loggingRate)} caption="Of those who used the app" />
              <StatCard label="Returning people" value={num(s?.returningPeople.value)} change={pct(s?.returningPeople)} caption="Active people who were first seen before this period" />
              <StatCard label="Guest users" value={num(s?.guests.value)} change={pct(s?.guests)} caption="Active people who are not signed in" />
              <StatCard label="New accounts" value={num(s?.newAccounts.value)} change={pct(s?.newAccounts)} caption="Accounts created in this period" />
            </div>
        )}
      </Loaded>

      <Panel title="Where people use the app" res={countries}>
        {(d) => <CountriesMap items={d.items} />}
      </Panel>

      <div className="grid gap-4 xl:grid-cols-2">
        <Panel title="Where visits come from" res={sources}>
          {(d) =>
            d.items.length ? (
              <DonutWithLegend
                data={d.items.map((i) => ({ label: sourceLabel(i.source), value: i.visits }))}
                centerLabel="visits"
                footnote="The recorded source of each visit. One person can visit more than once."
              />
            ) : (
              <EmptyNote>No visits recorded in this period.</EmptyNote>
            )
          }
        </Panel>
        <Panel title="Devices people use" res={devices}>
          {(d) =>
            d.items.length ? (
              <DonutWithLegend
                data={d.items.map((i) => ({ label: platformLabel(i.platform), value: i.people }))}
                centerLabel="people"
                footnote="The device recorded for each active person."
              />
            ) : (
              <EmptyNote>No devices recorded in this period.</EmptyNote>
            )
          }
        </Panel>
      </div>

      <div className="grid gap-4 xl:grid-cols-1">
        <Panel title="From signing up to saving something" res={funnel}>
          {(d) => {
            const first = d.steps[0]?.count ?? 0;
            const last = d.steps[d.steps.length - 1];
            return first === 0 ? (
              <EmptyNote>Nobody signed up in this period.</EmptyNote>
            ) : (
              <>
                <p className="text-lg type-display text-brand-navy">
                  {Math.round(last?.rateFromStart ?? 0)}% of people who signed up went on to save a hack or recipe.
                </p>
                <div className="mt-4">
                  <RingGrid items={d.steps.map((st) => ({ label: st.label, value: st.rateFromStart, note: `${num(st.count)} people` }))} />
                </div>
                <p className="mt-3 border-t border-border-divider pt-2 text-[11px] text-text-secondary">A save means they found something they plan to order or cook.</p>
              </>
            );
          }}
        </Panel>
      </div>

      <Panel title="Setting up and coming back" res={retention}>
        {(d) => (
          <dl className="grid gap-4 text-xs sm:grid-cols-3">
            <div>
              <dt className="text-text-secondary">Signed up in this period</dt>
              <dd className="text-2xl type-numeral text-brand-navy">{num(d.signedUp.value)}</dd>
              <ChangeText c={d.signedUp} />
            </div>
            <div>
              <dt className="text-text-secondary">Finished setting up</dt>
              <dd className="text-2xl type-numeral text-brand-navy">{percent(d.finishedSetup.rate)}</dd>
              <p className="text-[11px] text-text-secondary">{num(d.finishedSetup.value)} people answered the sign-up questions</p>
            </div>
            <div>
              <dt className="text-text-secondary">Came back after a week</dt>
              <dd className="text-2xl type-numeral text-brand-navy">{d.cameBackAfterWeek.eligible ? percent(d.cameBackAfterWeek.rate) : "–"}</dd>
              <p className="text-[11px] text-text-secondary">
                {d.cameBackAfterWeek.eligible
                  ? `${num(d.cameBackAfterWeek.value)} of ${num(d.cameBackAfterWeek.eligible)} who signed up at least a week ago`
                  : "Nobody has been signed up for a week yet"}
              </p>
            </div>
          </dl>
        )}
      </Panel>

      </Section>

      <Section id="behaviour" title="What they log">
      <div className="grid gap-4 xl:grid-cols-2">
        <Panel title="What people log" res={logged}>
          {(d) =>
            d.items.length ? (
              <>
                <p className="mb-4 text-[15px] type-display text-brand-navy">
                  {loggedLabel(d.items[0].type)} are the most logged — {Math.round(d.items[0].share)}% of all entries.
                </p>
                <DonutWithLegend data={d.items.map((i) => ({ label: loggedLabel(i.type), value: i.entries }))} centerLabel="entries" />
              </>
            ) : (
              <EmptyNote>Nothing was logged in this period.</EmptyNote>
            )
          }
        </Panel>
        <Panel title="Where logged meals come from" res={mealSources}>
          {(d) =>
            d.items.length ? (
              <>
                <p className="mb-4 text-[15px] type-display text-brand-navy">
                  {Math.round(d.items.filter((i) => i.source === "fastHack" || i.source === "recipe").reduce((n, i) => n + i.share, 0))}% of logged meals start from a fast hack or a ForkThis recipe.
                </p>
                <DonutWithLegend data={d.items.map((i) => ({ label: mealSourceLabel(i.source), value: i.meals }))} centerLabel="meals" />
              </>
            ) : (
              <EmptyNote>No meals were logged in this period.</EmptyNote>
            )
          }
        </Panel>
      </div>

      </Section>

      <DownloadsPanel res={downloads} />
      <p className={cn(CARD, "text-[11px] text-text-secondary")}>
        Visits, sources, countries and devices count from the day tracking began. People, sign-ups and logs also include earlier activity.
      </p>
    </div>
  );
}
