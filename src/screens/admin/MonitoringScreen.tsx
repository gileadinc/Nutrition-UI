"use client";

import { useState } from "react";
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import * as apiLogs from "@/lib/api/endpoints/apiLogs";
import { useApiResource } from "@/lib/hooks";
import { ROUTES } from "@/lib/constants/routes";
import { Link, useNavigate } from "@/lib/nav";
import { cn } from "@/lib/utils";
import { Panel, num, percent } from "./analyticsUi";
import { LogDetails, logTime, ms } from "./LogDetails";
import { WINDOW_OPTIONS, hourly, rangeFor, type HourPoint, type LogWindow } from "./monitoringData";
import { Button } from "./primitives";
import { CARD, EmptyNote, PageHeader, Segmented, StatCard } from "./ui";

/** Validated against white for colour-blind separation and contrast; 4xx is also dashed. */
const SERIES = [
  { key: "requests", name: "Requests", color: "#2f5fa7" },
  { key: "clientErrors", name: "4xx", color: "#f0645a", dash: "5 3" },
  { key: "serverErrors", name: "5xx", color: "#a8071a" },
] as const;

const hourLabel = (at: number, long: boolean) =>
  new Date(at).toLocaleString(undefined, long ? { month: "short", day: "numeric" } : { hour: "2-digit", minute: "2-digit" });
const full = (at: number) => new Date(at).toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });

/** The dashboard's figures can be null when there was no traffic. */
const rate = (n: number | null) => (n === null ? "—" : percent(n));

function TrafficChart({ points, long }: { points: HourPoint[]; long: boolean }) {
  return (
    <>
      <div className="h-64">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={points} margin={{ top: 8, right: 8, bottom: 0, left: -16 }}>
            <CartesianGrid vertical={false} stroke="#eef0f4" />
            <XAxis dataKey="at" tickFormatter={(v) => hourLabel(Number(v), long)} tick={{ fontSize: 11 }} tickLine={false} minTickGap={32} />
            <YAxis allowDecimals={false} tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
            <Tooltip labelFormatter={(v) => full(Number(v))} contentStyle={{ fontSize: 12, borderRadius: 8 }} />
            <Legend iconType="plainline" wrapperStyle={{ fontSize: 12 }} />
            {SERIES.map((s) => (
              <Line
                key={s.key}
                dataKey={s.key}
                name={s.name}
                stroke={s.color}
                strokeWidth={2}
                strokeDasharray={"dash" in s ? s.dash : undefined}
                dot={points.length <= 3}
                isAnimationActive={false}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
      <details className="mt-2 text-xs">
        <summary className="cursor-pointer text-text-secondary">Show as a table</summary>
        <div className="mt-2 max-h-56 overflow-auto">
          <table className="w-full text-left">
            <thead className="text-text-secondary">
              <tr>
                <th className="py-1 font-medium">Hour</th>
                {SERIES.map((s) => (
                  <th key={s.key} className="py-1 text-right font-medium">
                    {s.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border-divider">
              {[...points].reverse().map((p) => (
                <tr key={p.at}>
                  <td className="py-1">{full(p.at)}</td>
                  {SERIES.map((s) => (
                    <td key={s.key} className="py-1 text-right tabular-nums">
                      {num(p[s.key])}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </>
  );
}

export function MonitoringScreen() {
  const [picked, setPicked] = useState<{ window: LogWindow; from: string; to: string }>(() => ({ window: "24h", ...rangeFor("24h") }));
  const [openId, setOpenId] = useState<string | null>(null);
  const navigate = useNavigate();
  const { window: span, from, to } = picked;
  const pick = (window: LogWindow) => setPicked({ window, ...rangeFor(window) });

  const summary = useApiResource(async () => ({ ...(await apiLogs.summary({ from, to })), from, to }), [from, to]);
  const endpoints = useApiResource(() => apiLogs.endpoints({ from, to }), [from, to]);
  const errors = useApiResource(() => apiLogs.topErrors({ from, to }, 20), [from, to]);

  const logsFor = (e: apiLogs.EndpointStat) =>
    `${ROUTES.adminDebugging}?tab=logs&method=${encodeURIComponent(e.method)}&route=${encodeURIComponent(e.route)}&range=${span}`;

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="API monitoring"
        subtitle="How the API is doing. Times are shown in your local time."
        actions={
          <>
            <Segmented label="Time range" value={span} onChange={pick} options={WINDOW_OPTIONS} />
            <Button variant="secondary" onClick={() => pick(span)}>
              Refresh
            </Button>
          </>
        }
      />

      <Panel res={summary} className="bg-transparent p-0 shadow-none">
        {(s) => (
          <div className="flex flex-col gap-4">
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              <StatCard label="Total requests" value={num(s.totalRequests)} />
              <StatCard label="Success rate" value={rate(s.successRatePercent)} />
              <StatCard label="Error rate" value={rate(s.errorRatePercent)} caption="4xx and 5xx" />
              <StatCard label="5xx errors" value={num(s.serverErrorCount)} />
              <StatCard label="Average response time" value={ms(s.avgDurationMs)} />
              <StatCard label="p95 response time" value={ms(s.p95DurationMs)} caption="95% of requests were at least this fast (approximate)" />
            </div>
            <div className={CARD}>
              <p className="mb-3 text-[13px] font-semibold text-text-primary">Requests per hour</p>
              {s.totalRequests ? (
                <TrafficChart points={hourly(s.perHour, s.from, s.to)} long={span === "7d" || span === "30d"} />
              ) : (
                <EmptyNote>No requests in this period.</EmptyNote>
              )}
            </div>
          </div>
        )}
      </Panel>

      <Panel title="Endpoints" res={endpoints} className="overflow-x-auto">
        {(rows) =>
          rows.length ? (
            <table className="w-full min-w-[820px] text-left text-[13px]">
              <thead className="border-b border-border-divider text-xs text-text-secondary">
                <tr>
                  <th className="py-2 pr-3 font-medium">Method</th>
                  <th className="py-2 pr-3 font-medium">Route</th>
                  <th className="py-2 pr-3 text-right font-medium">Requests</th>
                  <th className="py-2 pr-3 text-right font-medium">Errors</th>
                  <th className="py-2 pr-3 text-right font-medium">Error %</th>
                  <th className="py-2 pr-3 text-right font-medium">Avg ms</th>
                  <th className="py-2 pr-3 text-right font-medium">p95 ms</th>
                  <th className="py-2 font-medium">Last error</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-divider">
                {rows.map((e) => (
                  <tr
                    key={`${e.method} ${e.route}`}
                    onClick={() => navigate(logsFor(e))}
                    className={cn(
                      "cursor-pointer hover:bg-navy-soft",
                      e.serverErrorCount > 0 ? "bg-error-red/5" : (e.errorRatePercent ?? 0) >= 10 && "bg-accent-soft/50",
                    )}
                  >
                    <td className="py-2 pr-3 font-semibold">{e.method}</td>
                    <td className="max-w-[260px] truncate py-2 pr-3">
                      <Link to={logsFor(e)} onClick={(ev) => ev.stopPropagation()} className="text-brand-navy hover:underline">
                        {e.route}
                      </Link>
                    </td>
                    <td className="py-2 pr-3 text-right tabular-nums">{num(e.requests)}</td>
                    <td className="py-2 pr-3 text-right tabular-nums">
                      {num(e.errorCount)}
                      {e.serverErrorCount > 0 && <span className="ml-1 text-[11px] font-semibold text-error-ink">({e.serverErrorCount} 5xx)</span>}
                    </td>
                    <td className="py-2 pr-3 text-right tabular-nums">{rate(e.errorRatePercent)}</td>
                    <td className="py-2 pr-3 text-right tabular-nums">{e.avgDurationMs === null ? "—" : num(e.avgDurationMs)}</td>
                    <td className="py-2 pr-3 text-right tabular-nums">{e.p95DurationMs === null ? "—" : num(e.p95DurationMs)}</td>
                    <td className="max-w-[240px] truncate py-2 text-xs text-text-secondary" title={e.lastError?.message ?? undefined}>
                      {e.lastError ? `${e.lastError.statusCode} · ${e.lastError.message ?? "no message"} · ${logTime(e.lastError.at)}` : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <EmptyNote>No requests in this period.</EmptyNote>
          )
        }
      </Panel>

      <Panel title="Top errors" res={errors}>
        {(rows) =>
          rows.length ? (
            <ul className="divide-y divide-border-divider text-[13px]">
              {rows.map((e) => (
                <li key={`${e.method} ${e.route} ${e.statusCode} ${e.errorMessage}`}>
                  <button type="button" onClick={() => setOpenId(e.lastRequestId)} className="flex w-full flex-wrap items-center gap-x-3 gap-y-1 py-2 text-left hover:bg-navy-soft">
                    <span className={cn("w-9 font-semibold", e.statusCode >= 500 ? "text-error-ink" : "text-accent-ink")}>{e.statusCode}</span>
                    <span className="break-all font-medium text-text-primary">
                      {e.method} {e.route}
                    </span>
                    <span className="min-w-40 flex-1 text-text-secondary">{e.errorMessage ?? e.errorCode ?? "No message"}</span>
                    <span className="tabular-nums text-text-primary">×{num(e.count)}</span>
                    <span className="text-xs text-text-secondary">{logTime(e.lastSeenAt)}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyNote>No errors in this period.</EmptyNote>
          )
        }
      </Panel>

      {openId && <LogDetails requestId={openId} onClose={() => setOpenId(null)} />}
    </div>
  );
}
