"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { getErrorMessage } from "@/lib/api";
import * as apiLogs from "@/lib/api/endpoints/apiLogs";
import { useSearchParams } from "@/lib/nav";
import { cn } from "@/lib/utils";
import { LogDetails, OUTCOME_TEXT, logTime } from "./LogDetails";
import { WINDOW_OPTIONS, isLogWindow, rangeFor, type LogWindow } from "./monitoringData";
import { BTN_DARK, BTN_LIGHT, CARD, EmptyNote, FIELD, Loading, PageHeader, Segmented } from "./ui";

const PAGE = 50;
/** A page can come back empty and still have more after it, so keep going this many times. */
const MAX_EMPTY_PAGES = 10;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE"];
const OUTCOMES: { value: apiLogs.Outcome | ""; label: string }[] = [
  { value: "", label: "All outcomes" },
  { value: "success", label: "Success" },
  { value: "client_error", label: "Client error (4xx)" },
  { value: "server_error", label: "Server error (5xx)" },
];

const EMPTY = {
  outcome: "" as apiLogs.Outcome | "",
  method: "",
  statusCode: "",
  route: "",
  email: "",
  userId: "",
  minDurationMs: "",
};
type Filters = typeof EMPTY;
type Query = Filters & { window: LogWindow; from: string; to: string };

/** Loads pages for one set of filters; remounted whenever they change. */
function Results({ query, onOpen }: { query: Query; onOpen: (requestId: string) => void }) {
  const [items, setItems] = useState<apiLogs.ApiLog[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  /** Bumped when this list is torn down, so a request still in flight can't add its rows twice. */
  const generation = useRef(0);

  const load = useCallback(
    async (from: string | null) => {
      const { window: _window, ...filters } = query;
      void _window;
      const mine = generation.current;
      const stale = () => generation.current !== mine;
      try {
        let next = from;
        let found: apiLogs.ApiLog[] = [];
        for (let i = 0; i < MAX_EMPTY_PAGES && !found.length; i++) {
          const page = await apiLogs.list({ ...filters, cursor: next ?? undefined, limit: PAGE });
          if (stale()) return;
          found = page.items;
          next = page.nextCursor;
          if (!next) break;
        }
        setItems((list) => [...list, ...found]);
        setCursor(next);
        setError("");
      } catch (err) {
        if (!stale()) setError(getErrorMessage(err));
      } finally {
        if (!stale()) setLoading(false);
      }
    },
    [query],
  );

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- state is only set after the request returns
    void load(null);
    return () => {
      // eslint-disable-next-line react-hooks/exhaustive-deps -- a counter, not a node: the latest value is the point
      generation.current++;
    };
  }, [load]);

  const more = () => {
    setLoading(true);
    void load(cursor);
  };

  return (
    <div className={cn(CARD, "overflow-x-auto")}>
      {items.length > 0 && (
        <table className="w-full min-w-[820px] text-left text-[13px]">
          <thead className="border-b border-border-divider text-xs text-text-secondary">
            <tr>
              <th className="py-2 pr-3 font-medium">Time</th>
              <th className="py-2 pr-3 font-medium">Method</th>
              <th className="py-2 pr-3 font-medium">Route</th>
              <th className="py-2 pr-3 font-medium">Status</th>
              <th className="py-2 pr-3 text-right font-medium">Duration (ms)</th>
              <th className="py-2 pr-3 font-medium">User</th>
              <th className="py-2 font-medium">Role</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border-divider">
            {items.map((log) => (
              <tr key={log.requestId} onClick={() => onOpen(log.requestId)} className="cursor-pointer hover:bg-navy-soft">
                <td className="whitespace-nowrap py-2 pr-3">
                  <button type="button" className="text-brand-navy hover:underline">
                    {logTime(log.timestamp)}
                  </button>
                </td>
                <td className="py-2 pr-3 font-semibold">{log.method}</td>
                <td className="max-w-[280px] truncate py-2 pr-3" title={log.path}>
                  {log.route}
                </td>
                <td className={cn("py-2 pr-3 font-semibold", OUTCOME_TEXT[log.outcome])}>{log.statusCode}</td>
                <td className="py-2 pr-3 text-right tabular-nums">{Math.round(log.durationMs).toLocaleString()}</td>
                <td className="max-w-[200px] truncate py-2 pr-3">{log.userEmail || "anonymous"}</td>
                <td className="py-2 text-text-secondary">{log.role}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {error && (
        <p role="alert" className="mt-3 text-sm text-error-ink">
          {error}
        </p>
      )}
      {loading ? (
        <Loading compact label="Loading logs" />
      ) : (
        <>
          {!items.length && !error && <EmptyNote>{cursor ? "Nothing yet. Load more to keep looking." : "No requests match these filters."}</EmptyNote>}
          {(cursor || error) && (
            <div className="mt-3 flex justify-center">
              <button type="button" onClick={more} className={BTN_LIGHT}>
                {error ? "Try again" : "Load more"}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

export function LogsScreen() {
  const [params] = useSearchParams();
  // The monitoring page links here with ?method=&route=&range=. Emails are never put in the address.
  const [initial] = useState<Filters>(() => ({
    ...EMPTY,
    method: params.get("method") ?? "",
    route: params.get("route") ?? "",
  }));
  const [draft, setDraft] = useState(initial);
  const [query, setQuery] = useState<Query>(() => {
    const range = params.get("range");
    const window: LogWindow = isLogWindow(range) ? range : "24h";
    return { ...initial, window, ...rangeFor(window) };
  });
  const [run, setRun] = useState(0);
  const [search, setSearch] = useState("");
  const [searchHint, setSearchHint] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);

  const apply = (filters: Filters, window: LogWindow = query.window) => {
    setDraft(filters);
    setQuery({ ...filters, window, ...rangeFor(window) });
    setRun((n) => n + 1);
  };
  const set = (key: keyof Filters) => (e: { target: { value: string } }) => setDraft((d) => ({ ...d, [key]: e.target.value }));
  /** Selects apply straight away; text boxes on Enter or "Apply". */
  const choose = (key: "outcome" | "method") => (e: { target: { value: string } }) =>
    apply({ ...draft, [key]: e.target.value } as Filters);

  function onSearch(e: FormEvent) {
    e.preventDefault();
    const term = search.trim();
    setSearchHint("");
    if (!term) return;
    if (UUID.test(term)) setOpenId(term);
    else if (term.includes("@")) apply({ ...draft, email: term });
    else setSearchHint("Enter a request ID or an email address.");
  }

  const text = (key: keyof Filters, label: string, placeholder: string, numeric = false) => (
    <label className="block">
      <span className="mb-1 block text-xs font-semibold text-text-primary">{label}</span>
      <input value={draft[key]} onChange={set(key)} placeholder={placeholder} inputMode={numeric ? "numeric" : undefined} className={FIELD} />
    </label>
  );

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="API logs"
        subtitle="Every API request from the last 30 days, newest first. Times are shown in your local time."
        actions={
          <>
            <Segmented label="Time range" value={query.window} onChange={(w) => apply(draft, w)} options={WINDOW_OPTIONS} />
            <button type="button" onClick={() => apply(draft)} className={BTN_LIGHT}>
              Refresh
            </button>
          </>
        }
      />

      <div className={cn(CARD, "space-y-3")}>
        <form role="search" onSubmit={onSearch} className="flex flex-wrap gap-2">
          <input
            aria-label="Find by request ID or email"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Find by request ID or email"
            className={cn(FIELD, "max-w-md flex-1")}
          />
          <button type="submit" className={BTN_LIGHT}>
            Search
          </button>
          {searchHint && <p className="w-full text-xs text-error-ink">{searchHint}</p>}
        </form>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            apply(draft);
          }}
          className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
        >
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-text-primary">Outcome</span>
            <select value={draft.outcome} onChange={choose("outcome")} className={FIELD}>
              {OUTCOMES.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-text-primary">Method</span>
            <select value={draft.method} onChange={choose("method")} className={FIELD}>
              <option value="">All methods</option>
              {METHODS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </label>
          {text("statusCode", "Status code", "500", true)}
          {text("minDurationMs", "Slower than (ms)", "1000", true)}
          {text("route", "Route", "/api/recipes/:id")}
          {text("email", "User email", "name@example.com")}
          {text("userId", "User ID", "")}
          <div className="flex items-end gap-2">
            <button type="submit" className={BTN_DARK}>
              Apply
            </button>
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setSearchHint("");
                apply(EMPTY);
              }}
              className={BTN_LIGHT}
            >
              Clear
            </button>
          </div>
        </form>
      </div>

      <Results key={run} query={query} onOpen={setOpenId} />

      {openId && <LogDetails requestId={openId} onClose={() => setOpenId(null)} />}
    </div>
  );
}
