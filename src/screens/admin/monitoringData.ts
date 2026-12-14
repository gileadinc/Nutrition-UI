import type { MonitoringSummary } from "@/lib/api/endpoints/apiLogs";

export type LogWindow = "1h" | "24h" | "7d" | "30d";

const HOUR = 3_600_000;
const SPAN: Record<LogWindow, number> = { "1h": HOUR, "24h": 24 * HOUR, "7d": 7 * 24 * HOUR, "30d": 30 * 24 * HOUR };

export const WINDOW_OPTIONS: { value: LogWindow; label: string }[] = [
  { value: "1h", label: "Last 1h" },
  { value: "24h", label: "24h" },
  { value: "7d", label: "7d" },
  { value: "30d", label: "30d" },
];

export const isLogWindow = (v: string | null): v is LogWindow => !!v && v in SPAN;

export function rangeFor(window: LogWindow, now = Date.now()) {
  return { from: new Date(now - SPAN[window]).toISOString(), to: new Date(now).toISOString() };
}

export interface HourPoint {
  /** Start of the hour, epoch ms. */
  at: number;
  requests: number;
  clientErrors: number;
  serverErrors: number;
}

/** One point for every hour in the range: the API may leave out quiet hours, which would hide the gap. */
export function hourly(perHour: MonitoringSummary["perHour"], from: string, to: string): HourPoint[] {
  const byHour = new Map(perHour.map((p) => [p.hour.slice(0, 13), p]));
  const points: HourPoint[] = [];
  for (let at = Math.floor(Date.parse(from) / HOUR) * HOUR; at <= Date.parse(to); at += HOUR) {
    const p = byHour.get(new Date(at).toISOString().slice(0, 13));
    points.push({ at, requests: p?.requests ?? 0, clientErrors: p?.clientErrors ?? 0, serverErrors: p?.serverErrors ?? 0 });
  }
  return points;
}
