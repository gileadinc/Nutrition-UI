import { authHeader } from "@/lib/auth/session";
import { apiClient } from "../client";
import { toQuery } from "./query";

/** API request logs and health figures (admin only). Ranges are ISO dates; logs are kept for 30 days. */

export interface LogRange {
  from: string;
  to: string;
}

export type Outcome = "success" | "client_error" | "server_error";

export interface MonitoringSummary {
  totalRequests: number;
  successCount: number;
  clientErrorCount: number;
  serverErrorCount: number;
  /** Rates and timings are null when there was no traffic. */
  successRatePercent: number | null;
  errorRatePercent: number | null;
  serverErrorRatePercent: number | null;
  avgDurationMs: number | null;
  p95DurationMs: number | null;
  /** `hour` is a UTC hour such as "2026-12-13T10". Quiet hours may be missing. */
  perHour: { hour: string; requests: number; clientErrors: number; serverErrors: number }[];
}

export interface EndpointStat {
  method: string;
  route: string;
  requests: number;
  serverErrorCount: number;
  errorCount: number;
  errorRatePercent: number | null;
  avgDurationMs: number | null;
  p95DurationMs: number | null;
  lastError?: { at: string; statusCode: number; message?: string | null } | null;
}

export interface TopError {
  method: string;
  route: string;
  statusCode: number;
  errorCode?: string | null;
  errorMessage?: string | null;
  count: number;
  lastSeenAt: string;
  lastRequestId: string;
}

export interface ApiLog {
  requestId: string;
  timestamp: string;
  method: string;
  route: string;
  path: string;
  query?: string | null;
  statusCode: number;
  outcome: Outcome;
  durationMs: number;
  userId?: string | null;
  userEmail?: string | null;
  role: string;
  ip?: string | null;
  userAgent?: string | null;
  platform?: string | null;
  appVersion?: string | null;
  errorMessage?: string | null;
  errorCode?: string | null;
  /** A JSON object (e.g. `{ fieldErrors: { email: ["…"] } }`), or null when there are no details. */
  errorDetails?: Record<string, unknown> | null;
  awsRequestId?: string | null;
}

export interface LogFilters extends Partial<LogRange> {
  outcome?: Outcome | "";
  statusCode?: string;
  method?: string;
  route?: string;
  userId?: string;
  email?: string;
  minDurationMs?: string;
  cursor?: string;
  limit?: number;
}

const get = <T>(path: string, params?: object) =>
  apiClient.get<T>(`/api/admin/${path}${toQuery(params)}`, { headers: authHeader() });

export const summary = (r: LogRange) => get<MonitoringSummary>("api-monitoring/summary", r);
export const endpoints = (r: LogRange) => get<EndpointStat[]>("api-monitoring/endpoints", r);
export const topErrors = (r: LogRange, limit = 20) => get<TopError[]>("api-monitoring/errors", { ...r, limit });
export const list = (f: LogFilters) => get<{ items: ApiLog[]; nextCursor: string | null }>("api-logs", f);
export const one = (requestId: string) => get<ApiLog>(`api-logs/${encodeURIComponent(requestId)}`);
