"use client";

import * as analytics from "@/lib/api/endpoints/adminAnalytics";
import { useApiResource } from "@/lib/hooks";
import { cn } from "@/lib/utils";
import {
  BarList,
  ChangeText,
  EmptyNote,
  GeoCredit,
  Loaded,
  Panel,
  PeriodPicker,
  countryLabel,
  duration,
  num,
  pct,
  percent,
  platformLabel,
  RefreshButton,
  shortDate,
  useRange,
} from "./analyticsUi";
import { CARD, DonutWithLegend, PageHeader, StatCard } from "./ui";

/** Click labels are fixed snake_case names: show them readable. */
const clickLabel = (l: string) => l.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());

const cityName = (c: analytics.Cities["items"][number]) =>
  c.city === "unknown" ? "Unknown" : [c.city, c.country ? countryLabel(c.country) : null].filter(Boolean).join(", ");

function SessionsSection({ res }: { res: ReturnType<typeof useApiResource<analytics.Sessions>> }) {
  return (
    <Loaded res={res}>
      {(s) => (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Visits" value={num(s?.sessions.value)} change={pct(s?.sessions)} />
            <StatCard label="Average visit" value={duration(s?.averageSessionSeconds.value)} change={pct(s?.averageSessionSeconds)} caption="From first to last activity" />
            <StatCard label="Typical visit" value={duration(s?.medianSessionSeconds.value)} change={pct(s?.medianSessionSeconds)} caption="Median, so long visits don’t skew it" />
            <StatCard label="Pages per visit" value={num(s?.pagesPerSession.value)} change={pct(s?.pagesPerSession)} />
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <StatCard label="Engaged visits" value={percent(s?.engagementRate.value)} change={pct(s?.engagementRate)} caption="Lasted 10s or more, viewed 2+ pages, or clicked" />
            <StatCard label="Bounce rate" value={percent(s?.bounceRate.value)} change={pct(s?.bounceRate)} caption="Visits that were not engaged. Lower is better." />
          </div>
          <div className="grid gap-4 xl:grid-cols-2">
            <div className={CARD}>
              <p className="mb-3 text-[13px] font-semibold text-text-primary">Visit time by device</p>
              <BarList
                rows={(s?.byPlatform ?? [])
                  .filter((p) => p.sessions > 0)
                  .map((p) => ({ label: `${platformLabel(p.platform)} · avg ${duration(p.averageSessionSeconds)}`, value: p.sessions, share: (p.sessions / Math.max(s?.sessions.value ?? 1, 1)) * 100 }))}
              />
            </div>
            <div className={cn(CARD, "overflow-x-auto")}>
              <p className="mb-3 text-[13px] font-semibold text-text-primary">Each day</p>
              {s?.daily.length ? (
                <table className="w-full min-w-[320px] text-left text-[13px]">
                  <thead className="border-b border-border-divider text-xs text-text-secondary">
                    <tr>
                      <th className="py-2 font-medium">Day</th>
                      <th className="py-2 text-right font-medium">Visits</th>
                      <th className="py-2 text-right font-medium">Page views</th>
                      <th className="py-2 text-right font-medium">Avg visit</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-divider">
                    {[...s.daily].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 14).map((d) => (
                      <tr key={d.date}>
                        <td className="py-1.5">{shortDate(d.date)}</td>
                        <td className="py-1.5 text-right tabular-nums">{num(d.sessions)}</td>
                        <td className="py-1.5 text-right tabular-nums">{num(d.pageViews)}</td>
                        <td className="py-1.5 text-right tabular-nums">{duration(d.averageSessionSeconds)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <EmptyNote>No visits recorded in this period.</EmptyNote>
              )}
            </div>
          </div>
        </>
      )}
    </Loaded>
  );
}

export function TrafficScreen() {
  const [days, setDays] = useRange(30);
  const sessions = useApiResource(() => analytics.sessionStats({ days }), [days], { cacheKey: `admin.traffic.sessions.${days}` });
  const channels = useApiResource(() => analytics.peopleChannels({ days }), [days], { cacheKey: `admin.traffic.channels.${days}` });
  const pages = useApiResource(() => analytics.pageViews({ days, limit: 20 }), [days], { cacheKey: `admin.traffic.pages.${days}` });
  const clicks = useApiResource(() => analytics.clickStats({ days, limit: 20 }), [days], { cacheKey: `admin.traffic.clicks.${days}` });
  const countries = useApiResource(() => analytics.peopleCountries({ days }), [days], { cacheKey: `admin.traffic.countries.${days}` });
  const cities = useApiResource(() => analytics.peopleCities({ days, limit: 20 }), [days], { cacheKey: `admin.traffic.cities.${days}` });

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Traffic" subtitle="How people find the site, where they are, what they view and click, and how long they stay. Every figure here is live from the API.">
        <PeriodPicker days={days} onChange={setDays} />
        <div className="mt-3">
          <RefreshButton resources={[sessions, channels, pages, clicks, countries, cities]} />
        </div>
      </PageHeader>

      <SessionsSection res={sessions} />

      <div className="grid gap-4 xl:grid-cols-2">
        <Panel title="Where visits come from" res={channels}>
          {(d) =>
            d.totalVisits === 0 ? (
              <EmptyNote>No visits recorded in this period.</EmptyNote>
            ) : (
              <>
                <DonutWithLegend data={d.items.filter((i) => i.visits > 0).map((i) => ({ label: i.label, value: i.visits }))} centerLabel="visits" />
                <ul className="mt-4 divide-y divide-border-divider border-t border-border-divider text-xs">
                  {d.items.filter((i) => i.visits > 0).map((i) => (
                    <li key={i.channel} className="py-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-text-primary">{i.label}</span>
                        <span className="tabular-nums text-text-secondary">
                          {num(i.visits)} visits · {num(i.people)} people · {Math.round(i.share)}%
                        </span>
                      </div>
                      <ChangeText c={i.change} />
                      {i.topSources.length > 0 && (
                        <p className="mt-0.5 text-[11px] text-text-secondary">
                          {i.topSources.map((t) => `${t.source} (${num(t.visits)})`).join(", ")}
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
              </>
            )
          }
        </Panel>

        <Panel title="Button clicks" res={clicks}>
          {(d) =>
            d.items.length ? (
              <>
                <p className="mb-4 text-[15px] type-display text-brand-navy">
                  {num(d.totalClicks.value)} clicks from {num(d.people)} {d.people === 1 ? "person" : "people"}.
                </p>
                <ul className="divide-y divide-border-divider text-xs">
                  {d.items.map((i) => (
                    <li key={i.label} className="py-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-text-primary">{clickLabel(i.label)}</span>
                        <span className="tabular-nums text-text-secondary">
                          {num(i.clicks)} · {num(i.people)} people · {Math.round(i.share)}%
                        </span>
                      </div>
                      <ChangeText c={i.change} />
                      {i.topPages.length > 0 && (
                        <p className="mt-0.5 text-[11px] text-text-secondary">
                          Mostly on {i.topPages.map((p) => `${p.path} (${num(p.clicks)})`).join(", ")}
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <EmptyNote>No buttons were clicked in this period.</EmptyNote>
            )
          }
        </Panel>
      </div>

      <Panel res={pages} className="overflow-x-auto">
        {(d) => (
          <>
            <p className="text-[13px] font-semibold text-text-primary">Pages</p>
            <p className="mt-1 text-[15px] type-display text-brand-navy">
              {num(d.pageViews.value)} page views across {num(d.uniquePages)} pages.
            </p>
            <ChangeText c={d.pageViews} />
            {d.items.length ? (
              <table className="mt-3 w-full min-w-[520px] text-left text-[13px]">
                <thead className="border-b border-border-divider text-xs text-text-secondary">
                  <tr>
                    <th className="py-2 font-medium">Page</th>
                    <th className="py-2 text-right font-medium">Views</th>
                    <th className="py-2 text-right font-medium">People</th>
                    <th className="py-2 text-right font-medium">Share</th>
                    <th className="py-2 text-right font-medium">Avg time</th>
                    <th className="py-2 text-right font-medium">Change</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-divider">
                  {d.items.map((p) => {
                    const change = pct(p.change);
                    return (
                      <tr key={p.path}>
                        <td className="max-w-[260px] truncate py-2 text-text-primary">{p.path}</td>
                        <td className="py-2 text-right tabular-nums">{num(p.views)}</td>
                        <td className="py-2 text-right tabular-nums">{num(p.people)}</td>
                        <td className="py-2 text-right tabular-nums">{Math.round(p.share)}%</td>
                        <td className="py-2 text-right tabular-nums">{duration(p.averageTimeSeconds)}</td>
                        <td className={cn("py-2 text-right tabular-nums", change === undefined ? "text-text-secondary" : change >= 0 ? "text-positive-ink" : "text-accent-ink")}>
                          {change === undefined ? "–" : `${change >= 0 ? "+" : ""}${change}%`}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            ) : (
              <EmptyNote>No pages were viewed in this period.</EmptyNote>
            )}
          </>
        )}
      </Panel>

      <div className="grid gap-4 xl:grid-cols-2">
        <Panel title="Countries" res={countries}>
          {(d) => (
            <>
              <BarList rows={d.items.slice(0, 10).map((i) => ({ label: i.country === "unknown" ? "Unknown" : countryLabel(i.country), value: i.people, share: i.share }))} />
              <p className="mt-4 border-t border-border-divider pt-3 text-[11px] text-text-secondary">People active during this period.</p>
              <GeoCredit className="mt-1" />
            </>
          )}
        </Panel>
        <Panel title="Cities" res={cities}>
          {(d) => (
            <>
              <BarList rows={d.items.map((i) => ({ label: cityName(i), value: i.people, share: i.share }))} />
              <p className="mt-4 border-t border-border-divider pt-3 text-[11px] text-text-secondary">
                Top {d.items.length} of {num(d.totalCities)} cities. Location comes from the visitor’s IP address, which isn’t stored.
              </p>
              <GeoCredit className="mt-1" />
            </>
          )}
        </Panel>
      </div>
    </div>
  );
}
