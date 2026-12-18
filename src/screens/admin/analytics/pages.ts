import type * as analytics from "@/lib/api/endpoints/adminAnalytics";

/** The seven places in the app people spend a visit, as the app names them. */
export const APP_PAGES = [
  { key: "home", label: "Home", match: /^\/(home)?\/?$/ },
  { key: "hackthis", label: "HackThis (fast hacks)", match: /^\/(fast-hacks|hack)(\/|$)/ },
  { key: "cookthis", label: "CookThis (recipes)", match: /^\/recipes?(\/|$)/ },
  { key: "logthis", label: "LogThis!", match: /^\/track(\/|$)/ },
  { key: "search", label: "Search", match: /^\/search(\/|$)/ },
  { key: "assistant", label: "Assistant", match: /^\/(assistant|ai)(\/|$)/ },
  { key: "saved", label: "Saved", match: /^\/you\/saved(\/|$)/ },
] as const;

export type AppPageKey = (typeof APP_PAGES)[number]["key"];

export interface PageRow {
  key: AppPageKey;
  label: string;
  /** Visits to any page in the area; repeat visits count. */
  visits: number;
  /** Distinct people on the area's busiest page. Pages are not added together, since one person can open several. */
  people: number;
  /** Seconds a person spends on a visit, averaged over the area's visits. Null when none was timed. */
  averageSeconds: number | null;
  /** Share of all timed seconds in the app, 0-100. */
  timeShare: number;
}

/** One row per app page, including pages nobody opened. Paths outside these seven are not shown. */
export function summarisePages(items: analytics.PageViews["items"]): PageRow[] {
  const seconds = (p: (typeof items)[number]) => p.views * (p.averageTimeSeconds ?? 0);
  const totalSeconds = items.reduce((n, p) => n + seconds(p), 0);
  return APP_PAGES.map((page) => {
    const own = items.filter((p) => page.match.test(p.path));
    const visits = own.reduce((n, p) => n + p.views, 0);
    const timed = own.filter((p) => p.averageTimeSeconds);
    const timedViews = timed.reduce((n, p) => n + p.views, 0);
    return {
      key: page.key,
      label: page.label,
      visits,
      people: Math.max(0, ...own.map((p) => p.people)),
      averageSeconds: timedViews ? timed.reduce((n, p) => n + seconds(p), 0) / timedViews : null,
      timeShare: totalSeconds ? (own.reduce((n, p) => n + seconds(p), 0) / totalSeconds) * 100 : 0,
    };
  });
}
