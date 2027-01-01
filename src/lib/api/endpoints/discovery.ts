import { apiClient } from "../client";
import { authHeader } from "@/lib/auth";
import type { GuestHome, HomeFeed, Personalization } from "../models";
import { getPersonalized } from "./personalized";
import { toQuery } from "./query";

export interface DiscoveryParams {
  sessionId?: string;
  goal?: string;
  near?: string;
  query?: string;
  /** Comma list of: recipe, fast_hack, menu_item, restaurant. */
  type?: string;
  /** Narrows search to recipes or fast hacks (default all). */
  scope?: "all" | "recipes" | "hacks";
  /** Both are needed for "near me" queries. */
  latitude?: number;
  longitude?: number;
  /** With coordinates and a near-me search, only places within this distance. */
  radiusMiles?: number;
  /** Extract natural-language filters from the query. On automatically when the query has any; `false` matches the raw words only. */
  aiMode?: boolean;
  /** Overrides a calorie cap extracted from the query. */
  maxCalories?: number;
  /** Overrides a protein minimum (grams) extracted from the query. */
  minProtein?: number;
  page?: number;
  limit?: number;
  /** `false` shows everything, ignoring the signed-in user's saved allergies and diet. */
  personalized?: boolean;
}

export function getGuestHome(params?: DiscoveryParams): Promise<GuestHome> {
  return apiClient.get<GuestHome>(`/api/discovery/guest-home${toQuery(params)}`);
}

/** Authenticated: personalized home feed + today's progress. Requires a bearer token. */
export function getHome(): Promise<HomeFeed> {
  return apiClient.get<HomeFeed>("/api/discovery/home", { headers: authHeader() });
}

export function getAppEntry(params?: DiscoveryParams): Promise<unknown> {
  return apiClient.get<unknown>(`/api/discovery/app-entry${toQuery(params)}`);
}

export interface AccountPrompt {
  title: string;
  description: string;
  primaryCta: string;
  secondaryCta: string;
}

export function getAccountPrompt(context: string): Promise<AccountPrompt> {
  return apiClient.get<AccountPrompt>(`/api/discovery/account-prompt${toQuery({ context })}`);
}

export interface FeatureGate {
  featureKey: string;
  title: string;
  description: string;
  ctaLabel: string;
}

export function getFeatureGate(featureKey: string): Promise<FeatureGate> {
  return apiClient.get<FeatureGate>(
    `/api/discovery/feature-gates/${encodeURIComponent(featureKey)}`,
  );
}

export interface DiscoverySearchResult {
  items: unknown[];
  pagination?: import("../models").Pagination;
  /** What the allergy/diet filter did; recipes, Fast Hacks and menu items are filtered, restaurants are not. */
  personalization?: Personalization;
  suggestions: string[];
  /** What the backend understood from a natural-language query ("under 500 calories at chipotle"). */
  extractedFilters?: ExtractedFilters;
  /** The filters it actually applied (query params override values extracted from the text). */
  appliedFilters?: Record<string, unknown> | null;
  /** True when "near me" was asked without coordinates: ask the user for their location. */
  locationRequired?: boolean;
  /** Set when nothing matched, the query was broadened, or it wasn't understood. */
  fallback?: SearchFallback | null;
}

export interface SearchFallback {
  reason:
    | "NO_RESULTS"
    | "BROADENED"
    | "EMPTY_QUERY"
    | "UNCLEAR_QUERY"
    | "OFF_TOPIC"
    | "CONTRADICTORY_FILTERS";
  /** Ready-to-show text. */
  message: string;
  broadenedQuery: string;
}

export interface ExtractedFilters {
  query: string;
  aiMode: boolean;
  maxCalories: number | null;
  minCalories: number | null;
  locationIntent: { nearMe: boolean; eatOut: boolean; nearText: string | null };
  /** Restaurant chain named in the query. */
  restaurant: string | null;
  /** Food words left once filler and constraint phrases are removed. */
  searchTerms: string[];
  status: "ok" | "empty" | "unclear" | "off_topic" | "contradictory";
  fallbackMessage: string | null;
  locationRequired: boolean;
  [k: string]: unknown;
}

export function searchDiscovery(params: DiscoveryParams): Promise<DiscoverySearchResult> {
  return getPersonalized<DiscoverySearchResult>(`/api/discovery/search${toQuery(params)}`);
}

export function getFilters(): Promise<unknown> {
  return apiClient.get<unknown>("/api/discovery/filters");
}
