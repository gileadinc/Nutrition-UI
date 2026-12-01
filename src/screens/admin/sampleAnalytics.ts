/**
 * SAMPLE usage analytics for the admin Overview. The backend has no analytics endpoint yet, so
 * these figures are generated (deterministically) and the screen labels them "Sample data".
 * Replace this module with real API calls once that endpoint exists.
 */

export type RangeDays = 7 | 30 | 90;

export interface DailyPoint {
  /** ISO date, YYYY-MM-DD. */
  date: string;
  people: number;
}

export interface UsageMetric {
  id: string;
  title: string;
  value: string;
  caption: string;
  /** Percentage-point or percent change vs the previous period; omitted when not tracked. */
  change?: number;
  status: "good" | "watch";
  note: string;
}

/** Small seeded PRNG so the sample chart doesn't change between renders. */
function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

/** Daily active people for `2 * days` days ending today: previous period, then current. */
export function dailyPeople(days: RangeDays, today = new Date()): {
  current: DailyPoint[];
  previous: DailyPoint[];
} {
  const rand = rng(days * 7919);
  const total = days * 2;
  const points: DailyPoint[] = [];
  for (let i = 0; i < total; i++) {
    const d = new Date(today);
    d.setDate(d.getDate() - (total - 1 - i));
    // Previous period sits around 10, current period climbs toward ~20 with a late spike.
    const t = i / (total - 1);
    const base = 9 + 10 * Math.max(0, t - 0.45) * 1.8;
    const spike = i > total - Math.max(4, days / 6) && i < total - 2 ? 22 * rand() : 0;
    const people = Math.round(base + rand() * 5 + spike);
    points.push({ date: d.toISOString().slice(0, 10), people });
  }
  return { previous: points.slice(0, days), current: points.slice(days) };
}

const sum = (xs: DailyPoint[]) => xs.reduce((n, p) => n + p.people, 0);

/** Percent change of total people between the two periods, rounded. */
export function periodChange(current: DailyPoint[], previous: DailyPoint[]): number {
  const prev = sum(previous);
  return prev === 0 ? 0 : Math.round(((sum(current) - prev) / prev) * 100);
}

export function usageMetrics(days: RangeDays): UsageMetric[] {
  const { current, previous } = dailyPeople(days);
  const people = Math.round(sum(current) / 2.2);
  return [
    {
      id: "people",
      title: "People using the app",
      value: people.toLocaleString(),
      caption: `in the last ${days} days`,
      change: periodChange(current, previous),
      status: "good",
      note: "Different people who opened the app.",
    },
    {
      id: "setup",
      title: "Finished setting up",
      value: "54%",
      caption: "of new people complete the sign-up questions",
      status: "watch",
      note: "The first questions people answer when they join.",
    },
    {
      id: "returning",
      title: "Coming back",
      value: "61%",
      caption: "return the week after they join",
      status: "good",
      note: "A good sign that the app is useful.",
    },
    {
      id: "logging",
      title: "Logging their food",
      value: "46%",
      caption: "of active people log what they eat",
      change: 4.5,
      status: "watch",
      note: "Logging is the habit the app is built around.",
    },
  ];
}

/** Searches that returned nothing, with the most common one. */
export const EMPTY_SEARCHES = { count: 89, top: "low carb taco bell" } as const;

/** Stable pseudo-random number in [0, 1) for a string (sample figures per item). */
export function seeded(key: string): number {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** SAMPLE per-item engagement for the Content page. */
export function sampleEngagement(key: string, days: RangeDays) {
  const r = seeded(`${key}|${days}`);
  const views = Math.round((20 + r * 360) * (days / 30));
  const saves = Math.round(views * (0.05 + seeded(`${key}|s`) * 0.2));
  const change = Math.round((seeded(`${key}|c|${days}`) - 0.35) * 160);
  return { views, saves, change };
}

/** SAMPLE audience figures for the People page. */
export function peopleSample(days: RangeDays) {
  const k = days / 30;
  const { current, previous } = dailyPeople(days);
  return {
    active: Math.round(281 * k),
    activeChange: periodChange(current, previous),
    newPeople: Math.round(109 * k),
    newChange: 16.8,
    visits: Math.round(847 * k),
    visitsChange: 108.6,
    loggingRate: 45.6,
    loggingChange: 4.5,
    returning: Math.round(180 * k),
    sources: [
      { label: "Organic", value: Math.round(255 * k) },
      { label: "TikTok", value: Math.round(236 * k) },
      { label: "Instagram", value: Math.round(226 * k) },
      { label: "Search", value: Math.round(88 * k) },
      { label: "Direct", value: Math.round(42 * k) },
    ],
    countries: [
      { label: "United States", value: Math.round(100 * k) },
      { label: "United Kingdom", value: Math.round(48 * k) },
      { label: "Canada", value: Math.round(28 * k) },
      { label: "Australia", value: Math.round(19 * k) },
      { label: "Philippines", value: Math.round(15 * k) },
      { label: "Germany", value: Math.round(15 * k) },
      { label: "Ireland", value: Math.round(9 * k) },
      { label: "Brazil", value: Math.round(10 * k) },
      { label: "UAE", value: Math.round(7 * k) },
      { label: "India", value: Math.round(5 * k) },
    ],
    devices: [
      { label: "iPhone (iOS)", value: Math.round(163 * k) },
      { label: "Android", value: Math.round(75 * k) },
      { label: "Website", value: Math.round(43 * k) },
    ],
    funnel: [
      { label: "Signed up", value: Math.round(320 * k) },
      { label: "Opened the app", value: Math.round(307 * k) },
      { label: "Saved something", value: Math.round(270 * k) },
    ],
    logged: [
      { label: "Meals", value: Math.round(356 * k) },
      { label: "Water", value: Math.round(175 * k) },
      { label: "Weigh-ins", value: Math.round(65 * k) },
      { label: "Nutrient entries", value: Math.round(58 * k) },
      { label: "Activity", value: Math.round(52 * k) },
      { label: "Medication", value: Math.round(44 * k) },
    ],
    mealSources: [
      { label: "A fast hack", value: Math.round(121 * k) },
      { label: "Picked from the list", value: Math.round(87 * k) },
      { label: "A ForkThis recipe", value: Math.round(84 * k) },
      { label: "Their own recipe", value: Math.round(66 * k) },
    ],
  };
}

export const EMPTY_SEARCH_TERMS = [
  { term: "low carb taco bell", count: 11 },
  { term: "keto breakfast", count: 9 },
  { term: "high protein vegan", count: 8 },
  { term: "chipotle bowl under 500", count: 7 },
  { term: "air fryer chicken", count: 6 },
  { term: "starbucks protein", count: 5 },
];
