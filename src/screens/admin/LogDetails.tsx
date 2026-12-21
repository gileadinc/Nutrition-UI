"use client";

import { Dialog } from "@/components/Collections";
import { Icon } from "@/components/Icon";
import { isApiError } from "@/lib/api";
import * as apiLogs from "@/lib/api/endpoints/apiLogs";
import { useApiResource } from "@/lib/hooks";
import { toast } from "@/lib/store/toast";
import { cn } from "@/lib/utils";
import { Loading } from "./ui";

export const OUTCOME_TEXT: Record<apiLogs.Outcome, string> = {
  success: "text-positive-ink",
  client_error: "text-accent-ink",
  server_error: "text-error-ink",
};

export const ms = (n: number | null | undefined) => (n === null || n === undefined ? "—" : `${Math.round(n).toLocaleString()} ms`);
export const logTime = (iso: string) => new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "medium" });

const LABELS: Record<string, string> = {
  requestId: "Request ID",
  awsRequestId: "AWS request ID (CloudWatch)",
  timestamp: "Time",
  method: "Method",
  route: "Route",
  path: "Path",
  query: "Query",
  statusCode: "Status",
  outcome: "Outcome",
  durationMs: "Duration",
  userEmail: "User",
  userId: "User ID",
  role: "Role",
  ip: "IP (masked)",
  userAgent: "User agent",
  platform: "Platform",
  appVersion: "App version",
  errorCode: "Error code",
  errorMessage: "Error message",
  errorDetails: "Error details",
};
const COPYABLE = new Set(["requestId", "awsRequestId"]);

function copy(text: string) {
  navigator.clipboard.writeText(text).then(
    () => toast.success("Copied"),
    () => toast.error("Couldn’t copy"),
  );
}

function display(key: string, value: unknown): string {
  if (value === null || value === undefined || value === "") return "—";
  if (key === "timestamp") return logTime(String(value));
  if (key === "durationMs") return `${value} ms`;
  return typeof value === "object" ? JSON.stringify(value, null, 2) : String(value);
}

/** Every field of one request. */
export function LogDetails({ requestId, onClose }: { requestId: string; onClose: () => void }) {
  const res = useApiResource(async () => {
    try {
      return { log: await apiLogs.one(requestId) };
    } catch (err) {
      if (isApiError(err) && err.status === 404) return { log: null };
      throw err;
    }
  }, [requestId]);

  const log = res.data?.log;
  // Known fields first, then anything the API adds later.
  const keys = log ? [...new Set([...Object.keys(LABELS), ...Object.keys(log)])] : [];
  const values = (log ?? {}) as unknown as Record<string, unknown>;

  return (
    <Dialog title="Request details" onClose={onClose} className="md:max-w-2xl">
      {res.isLoading ? (
        <Loading compact label="Loading request" />
      ) : res.error ? (
        <p role="alert" className="text-sm text-error-ink">
          {res.error}
        </p>
      ) : !log ? (
        <p className="text-sm text-text-secondary">
          No log was found for this request ID. It may be mistyped, or older than 30 days.
        </p>
      ) : (
        <dl className="divide-y divide-border-divider text-[13px]">
          {keys.map((key) => (
            <div key={key} className="grid grid-cols-[8rem_1fr] gap-3 py-1.5">
              <dt className="text-text-secondary">{LABELS[key] ?? key}</dt>
              <dd className={cn("flex min-w-0 items-start gap-2 break-all text-text-primary", key === "errorDetails" && "whitespace-pre-wrap font-mono text-xs", key === "outcome" && OUTCOME_TEXT[log.outcome])}>
                <span className="min-w-0">{display(key, values[key])}</span>
                {COPYABLE.has(key) && !!values[key] && (
                  <button type="button" aria-label={`Copy ${LABELS[key]}`} onClick={() => copy(String(values[key]))} className="shrink-0 text-brand-navy">
                    <Icon name="copy" size={14} />
                  </button>
                )}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </Dialog>
  );
}
