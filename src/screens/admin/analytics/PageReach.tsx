"use client";

import { useMemo } from "react";
import * as analytics from "@/lib/api/endpoints/adminAnalytics";
import { useApiResource } from "@/lib/hooks";
import type { ApiResource } from "@/lib/hooks/useApiResource";
import { duration, EmptyNote, mealSourceLabel, num, Panel, type RangeDays } from "../analyticsUi";
import { summarisePages } from "./pages";

const pct1 = (n: number) => `${(Math.round(n * 10) / 10).toLocaleString()}%`;

/** Share of people who opened each page: one column per page, a 0-100% axis, details folded away below. */
export function PageReach({
  days,
  activePeople,
  mealSources,
}: {
  days: RangeDays;
  /** Active people in the period, the number each page's reach is measured against. */
  activePeople: number | undefined;
  mealSources: ApiResource<analytics.MealSources>;
}) {
  const pages = useApiResource(() => analytics.pageViews({ days, limit: 100 }), [days], { cacheKey: `admin.people.pages.${days}` });
  return (
    <Panel res={pages}>
      {(d) => <Reach items={d.items} activePeople={activePeople} mealSources={mealSources} />}
    </Panel>
  );
}

function Reach({ items, activePeople, mealSources }: { items: analytics.PageViews["items"]; activePeople: number | undefined; mealSources: ApiResource<analytics.MealSources> }) {
  const rows = useMemo(() => summarisePages(items), [items]);
  const byPeople = useMemo(() => [...rows].sort((a, b) => b.people - a.people || a.label.localeCompare(b.label)), [rows]);
  const active = Math.max(activePeople ?? 0, ...rows.map((r) => r.people));

  return (
    <section aria-labelledby="page-reach-title">
      <h3 id="page-reach-title" className="text-sm font-semibold text-text-primary">
        Who uses each page
      </h3>
      {active === 0 ? (
        <EmptyNote>No page visits for this audience in the selected date range.</EmptyNote>
      ) : (
        <>
          <p className="mt-1 text-xs text-text-secondary">
            Share of <strong className="font-semibold text-brand-navy">{num(active)} active people</strong> who opened each page.
          </p>
          <div role="region" aria-label="Page reach chart" tabIndex={0} className="mt-4 overflow-x-auto rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
            <div className="relative min-w-[35rem] pl-10 sm:pr-2">
              <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-7 h-44 sm:h-52">
                {[100, 75, 50, 25, 0].map((mark) => (
                  <div key={mark} className="absolute left-0 right-1 flex -translate-y-1/2 items-center gap-2" style={{ top: `${100 - mark}%` }}>
                    <span className="w-8 shrink-0 text-right text-[10px] font-medium tabular-nums text-text-tertiary">{mark}%</span>
                    <span className={mark === 0 ? "h-px flex-1 bg-text-tertiary" : "h-px flex-1 bg-border-divider"} />
                  </div>
                ))}
              </div>
              <ul aria-label="Unique people by page" className="relative m-0 grid list-none grid-cols-7 gap-2 p-0 sm:gap-3">
                {byPeople.map((row) => {
                  const share = (row.people / active) * 100;
                  return (
                    <li key={row.key} className="grid min-w-0 grid-rows-[1.75rem_auto_auto] justify-items-center text-center">
                      <span className="self-start whitespace-nowrap text-[11px] font-semibold tabular-nums text-brand-navy sm:text-xs">
                        {num(row.people)} <span className="sr-only">people</span> <span className="font-normal text-text-secondary">({pct1(share)})</span>
                      </span>
                      <div aria-hidden="true" className="relative h-44 w-full sm:h-52">
                        <div data-chart-column className="absolute bottom-0 left-1/2 w-3/5 max-w-16 -translate-x-1/2 rounded-t-md bg-primary" style={{ height: `${share}%` }} />
                      </div>
                      <span className="min-w-0 max-w-full break-words px-1 pb-1 pt-2 text-[11px] font-medium leading-snug text-brand-navy sm:text-xs">{row.label}</span>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
          <p className="mt-2 text-xs text-text-tertiary sm:hidden">Swipe to see all pages.</p>
          <p className="mt-2 text-[11px] text-text-secondary">
            Each person counts once per page, even after repeat visits, and can appear on more than one page. A page’s count is its busiest address, so a single recipe is not added to the recipes list.
          </p>

          <details className="mt-4 rounded-2xl border border-border-default bg-white">
            <summary className="cursor-pointer rounded-lg px-4 py-3 text-sm font-semibold text-brand-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">Visits, time and meal logging</summary>
            <div className="space-y-5 px-4 pb-4 pt-1">
              <div>
                <h4 className="mb-1 text-sm font-semibold text-brand-navy">Visits and time by page</h4>
                <p className="mb-2 text-xs text-text-secondary">Repeat visits count here. Average stay is the time spent on one visit to the page.</p>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="border-b border-border-default text-xs text-text-secondary">
                      <tr>
                        <th scope="col" className="py-2 pr-2 text-left">Page</th>
                        <th scope="col" className="px-2 py-2 text-right">Visits</th>
                        <th scope="col" className="px-2 py-2 text-right">Average stay</th>
                        <th scope="col" className="py-2 pl-2 text-right">Share of time</th>
                      </tr>
                    </thead>
                    <tbody>
                      {[...rows].sort((a, b) => b.visits - a.visits).map((row) => (
                        <tr key={row.key} className="border-b border-border-divider last:border-b-0">
                          <th scope="row" className="py-2 pr-2 text-left font-medium text-brand-navy">{row.label}</th>
                          <td className="px-2 py-2 text-right tabular-nums">{num(row.visits)}</td>
                          <td className="px-2 py-2 text-right tabular-nums">{duration(row.averageSeconds)}</td>
                          <td className="py-2 pl-2 text-right tabular-nums">{pct1(row.timeShare)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
              <div>
                <h4 className="mb-1 text-sm font-semibold text-brand-navy">Meals logged, by where they started</h4>
                <p className="mb-2 text-xs text-text-secondary">
                  Whether people who open a page go on to log a meal from it is not reported per page yet. This shows where the meals that were logged started.
                </p>
                {mealSources.error || !mealSources.data ? (
                  <p className="text-xs text-text-secondary">{mealSources.error ? "Not available right now." : "Loading…"}</p>
                ) : mealSources.data.items.length === 0 ? (
                  <p className="text-xs text-text-secondary">No meals were logged in this period.</p>
                ) : (
                  <ul className="grid list-none gap-2 p-0">
                    {mealSources.data.items.map((s) => (
                      <li key={s.source} className="flex flex-wrap justify-between gap-x-4 text-sm">
                        <span>{mealSourceLabel(s.source)}</span>
                        <span className="tabular-nums">
                          {num(s.meals)} of {num(mealSources.data?.totalMeals)} ({pct1(s.share)})
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </details>
        </>
      )}
    </section>
  );
}
