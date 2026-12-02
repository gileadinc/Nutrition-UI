import { authHeader } from "@/lib/auth/session";
import { apiClient } from "../client";
import { toQuery } from "./query";

/** Admin reporting (`/api/admin/analytics/...`). Every call takes a period; defaults to the last 30 days. */

export interface AnalyticsRange {
  days?: number;
  from?: string;
  to?: string;
}

export interface Period {
  from: string;
  to: string;
  days: number;
  previousFrom: string;
  previousTo: string;
}

/** A figure with its value in the previous period of the same length. `changePercent` is null when that was 0. */
export interface Change {
  value: number;
  previous: number;
  change: number;
  changePercent: number | null;
}

export interface RateChange extends Change {
  /** Percent of the cohort. */
  rate: number;
  previousRate: number;
}

const get = <T>(path: string, params?: object) =>
  apiClient.get<T>(`/api/admin/analytics/${path}${toQuery(params)}`, { headers: authHeader() });

/* ---------------- People ---------------- */

export interface DailyPeople {
  period: Period;
  items: { date: string; activePeople: number; newPeople: number; newAccounts: number; visits: number }[];
}
export const peopleDaily = (r?: AnalyticsRange) => get<DailyPeople>("people/daily", r);

export interface PeopleSummary {
  period: Period;
  activePeople: Change;
  newPeople: Change;
  newAccounts: Change;
  visits: Change;
  /** Active people first seen before the period. */
  returningPeople: Change;
  /** Active people who are not signed in. */
  guests: Change;
  /** Percent of active people who logged anything. */
  loggingRate: Change;
}
export const peopleSummary = (r?: AnalyticsRange) => get<PeopleSummary>("people/summary", r);

export interface Sources {
  period: Period;
  totalVisits: number;
  items: { source: string; visits: number; people: number; share: number; change: Change }[];
}
export const peopleSources = (r?: AnalyticsRange) => get<Sources>("people/sources", r);

export interface Countries {
  period: Period;
  totalPeople: number;
  items: { country: string; people: number; visits: number; share: number; change: Change }[];
}
export const peopleCountries = (r?: AnalyticsRange) => get<Countries>("people/countries", r);

export interface Devices {
  period: Period;
  totalPeople: number;
  items: { platform: string; people: number; visits: number; share: number; change: Change }[];
}
export const peopleDevices = (r?: AnalyticsRange) => get<Devices>("people/devices", r);

export interface Funnel {
  period: Period;
  steps: {
    key: "signedUp" | "openedApp" | "savedSomething";
    label: string;
    count: number;
    /** Percent of people who signed up. */
    rateFromStart: number;
    rateFromPrevious: number;
    change: Change;
  }[];
}
export const peopleFunnel = (r?: AnalyticsRange) => get<Funnel>("people/funnel", r);

export interface Retention {
  period: Period;
  signedUp: Change;
  finishedSetup: RateChange;
  cameBackAfterWeek: RateChange & { eligible: number };
}
export const peopleRetention = (r?: AnalyticsRange) => get<Retention>("people/retention", r);

/* ---------------- App downloads (entered by an admin) ---------------- */

export interface AppDownloads {
  period: Period;
  ios: Change;
  android: Change;
  total: Change;
  daily: { date: string; ios: number; android: number }[];
  lastUpdatedAt: string | null;
}
export const appDownloads = (r?: AnalyticsRange) => get<AppDownloads>("app-downloads", r);

export type DownloadPlatform = "ios" | "android";
export interface DownloadsRecord {
  platform: DownloadPlatform;
  /** YYYY-MM-DD. */
  date: string;
  downloads: number;
  updatedAt: string;
}
export function putAppDownloads(body: { platform: DownloadPlatform; date: string; downloads: number }) {
  return apiClient.put<DownloadsRecord>("/api/admin/analytics/app-downloads", body, { headers: authHeader() });
}

/* ---------------- Logging ---------------- */

export type LoggingType = "meals" | "water" | "weighIns" | "nutrients" | "activity" | "medication";
export interface LoggingTypes {
  period: Period;
  totalEntries: number;
  items: { type: LoggingType; entries: number; people: number; share: number; change: Change }[];
}
export const loggingTypes = (r?: AnalyticsRange) => get<LoggingTypes>("logging/types", r);

export type MealSource = "fastHack" | "foodList" | "recipe" | "customRecipe" | "other";
export interface MealSources {
  period: Period;
  totalMeals: number;
  items: { source: MealSource; meals: number; share: number; change: Change }[];
}
export const loggingMealSources = (r?: AnalyticsRange) => get<MealSources>("logging/meal-sources", r);

/* ---------------- Content ---------------- */

export type ContentKind = "recipe" | "fast_hack" | "restaurant" | "menu_item";
export interface ContentItem {
  id: string;
  kind: ContentKind;
  title: string;
  views: number;
  saves: number;
  viewsChange: Change;
  savesChange: Change;
  /** Views since tracking started. */
  allTimeViews: number;
}
export interface ContentAnalytics {
  period: Period;
  totals: { items: number; views: number; saves: number; neverOpened: number };
  items: ContentItem[];
  mostOpened: ContentItem[];
  /** Least viewed among items with at least one view. */
  leastOpened: ContentItem[];
  /** No views in the period. */
  neverOpened: ContentItem[];
}
export const contentAnalytics = (
  r?: AnalyticsRange & { kind?: ContentKind; sort?: "views" | "saves"; order?: "asc" | "desc"; limit?: number },
) => get<ContentAnalytics>("content", r);

export interface RestaurantAnalytics {
  period: Period;
  totals: { restaurants: number; pageViews: number; searchMentions: number };
  items: {
    id: string;
    name: string;
    pageViews: number;
    menuItemViews: number;
    searchMentions: number;
    pageViewsChange: Change;
    searchMentionsChange: Change;
  }[];
}
export const restaurantAnalytics = (r?: AnalyticsRange & { sort?: "views" | "mentions"; limit?: number }) =>
  get<RestaurantAnalytics>("restaurants", r);

export interface EmptySearches {
  period: Period;
  totalSearches: Change;
  emptySearches: Change;
  /** Percent of searches that found nothing. */
  emptyRate: number;
  previousEmptyRate: number;
  topTerms: { term: string; count: number; lastSearchedAt: string; scopes: string[] }[];
}
export const emptySearches = (r?: AnalyticsRange & { limit?: number }) => get<EmptySearches>("search/empty", r);
