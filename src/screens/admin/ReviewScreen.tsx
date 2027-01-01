"use client";

import { useEffect, useMemo, useState } from "react";
import { AppImage } from "@/components/AppImage";
import { Icon } from "@/components/Icon";
import { adminApi, getErrorMessage, type AdminContentKind } from "@/lib/api";
import { ROUTES } from "@/lib/constants/routes";
import { Link, useNavigate, useSearchParams } from "@/lib/nav";
import { toast } from "@/lib/store/toast";
import { cn } from "@/lib/utils";
import { authorOf, daysSince, entries, statusOf, updatedAt, useCatalogue, type Catalogue, type CatalogueEntry } from "./catalogue";
import { macroCheck, requirements } from "./checks";
import { CONTENT_TYPES, contentType, toFormValues } from "./contentTypes";
import { placeholderFor, useLibrary } from "./imageLibrary";
import { Button } from "./primitives";
import { useAdminSettings } from "./settingsStore";
import { Dialog } from "@/components/Collections";
import { CARD, FIELD, Loading, Pagination, usePagination } from "./ui";

export interface QueueEntry extends CatalogueEntry {
  waitingDays: number | null;
  flags: string[];
  /** Publishing requirements not yet met. */
  missing: number;
  /** Submitted by a person from the app rather than created in the admin. */
  fromUser: boolean;
}

/** Items waiting for review, or approved and waiting to publish, oldest first, with what needs a closer look. */
export function useReviewQueue(cat: Catalogue | null, status: "IN_REVIEW" | "APPROVED" = "IN_REVIEW"): QueueEntry[] {
  const settings = useAdminSettings();
  const library = useLibrary();
  return useMemo(() => {
    if (!cat) return [];
    return entries(cat)
      .filter((e) => statusOf(e.item) === status)
      .map((e) => {
        const flags: string[] = [];
        if (macroCheck(e.item)?.off) flags.push("Macros off");
        const type = contentType(e.kind);
        const hasPh = !!placeholderFor(library, e.kind, e.item.id);
        if (e.kind !== "restaurants" && !e.item.imageUrl) flags.push(hasPh ? "Placeholder image" : "No image");
        const missing = requirements(e.kind, toFormValues(type, e.item), settings, hasPh).filter((r) => !r.met && r.id !== "image");
        if (missing.length) flags.push(`${missing.length} missing`);
        return { ...e, waitingDays: daysSince(updatedAt(e.item)), flags, missing: missing.length, fromUser: !!e.item.submittedBy };
      })
      .sort((a, b) => (b.waitingDays ?? 0) - (a.waitingDays ?? 0));
  }, [cat, settings, library, status]);
}

const KIND_LABEL: Record<AdminContentKind, string> = {
  recipes: "Recipe",
  "fast-hacks": "Fast hack",
  restaurants: "Restaurant",
  "menu-items": "Menu item",
};

function ageTag(days: number | null) {
  if (days === null) return { label: "—", tone: "bg-navy-soft text-text-secondary" };
  if (days > 7) return { label: "Overdue", tone: "bg-error-red/10 text-error-ink" };
  if (days > 3) return { label: "Aging", tone: "bg-accent-soft text-accent-ink" };
  return { label: "Fresh", tone: "bg-navy-soft text-text-secondary" };
}

/** The dialog's filters; "all" means anything. */
const NO_PICKS = { kind: "all", author: "all", category: "all" };
type Picks = typeof NO_PICKS;

const NO_CUTS = { age: "all", source: "all", image: "all", attention: "all" };
type Cuts = typeof NO_CUTS;
const CUTS: Record<keyof Cuts, { label: string; options: [string, string][] }> = {
  age: { label: "Age", options: [["all", "All"], ["aging", "Aging"], ["overdue", "Overdue"]] },
  source: { label: "Source", options: [["all", "Any"], ["team", "Hand-authored"], ["users", "From users"]] },
  image: { label: "Image", options: [["all", "Any"], ["has", "Has image"], ["none", "No image"]] },
  attention: { label: "Checks", options: [["all", "Any"], ["flagged", "Needs attention"]] },
};
function matches(e: QueueEntry, group: keyof Cuts, value: string) {
  if (value === "all") return true;
  // "Aging" takes in the overdue ones too: everything that has waited more than three days.
  if (group === "age") return (e.waitingDays ?? 0) > (value === "overdue" ? 7 : 3);
  if (group === "source") return e.fromUser === (value === "users");
  if (group === "image") return !!(e.item.imageUrl || e.item.logoUrl) === (value === "has");
  return e.flags.length > 0;
}

/** The two views of the Content section. */
export function ContentTabs({ waiting }: { waiting: number }) {
  return (
    <nav aria-label="Content sections" className="inline-flex w-fit gap-1 rounded-2xl border border-border-default bg-[var(--admin-icon-well)] p-1 text-sm font-semibold">
      <Link to={ROUTES.adminCatalogue} className="inline-flex items-center gap-2 rounded-xl px-4 py-2 text-text-secondary hover:text-brand-navy">
        <Icon name="adminContent" size={17} /> Content library
      </Link>
      <Link to={ROUTES.adminReview} aria-current="page" className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2 text-brand-navy shadow-sm">
        <Icon name="adminReview" size={17} /> Review{waiting ? <span className="ml-2 text-xs">{waiting}</span> : null}
      </Link>
    </nav>
  );
}

const OUTLINE = "inline-flex items-center gap-2 rounded-full border border-text-secondary bg-white px-4 text-[13px] font-semibold text-brand-navy hover:bg-navy-soft";
const COLUMNS = "grid grid-cols-[24px_minmax(0,1fr)] items-center gap-x-4 gap-y-2 px-4 md:grid-cols-[24px_minmax(0,2fr)_minmax(0,1.3fr)_7rem] md:px-6";

/** "19d overdue": how long it has waited, or how long since it was last changed once approved. */
function WaitTime({ days, approved }: { days: number | null; approved: boolean }) {
  if (days === null) return <span className="text-text-secondary">—</span>;
  const band = approved ? "since update" : days > 3 ? ageTag(days).label.toLowerCase() : "waiting";
  return (
    <span className="text-[13px] text-text-secondary">
      <b className={cn("tabular-nums", !approved && days > 3 && "text-accent-ink")}>{days}d</b> {band}
    </span>
  );
}

function Thumb({ src, className, fit = "object-cover" }: { src?: string; className: string; fit?: string }) {
  return src ? (
    <AppImage src={src} alt="" className={cn(fit, className)} />
  ) : (
    <span className={cn("grid place-items-center bg-[var(--admin-icon-well)] text-text-secondary", className)}>
      <Icon name="image" size={18} />
    </span>
  );
}

function Checks({ entry, approved }: { entry: QueueEntry; approved: boolean }) {
  const bad = approved ? entry.missing > 0 : entry.flags.length > 0;
  const label = approved
    ? entry.missing
      ? `${entry.missing} publishing check${entry.missing === 1 ? "" : "s"}`
      : "Ready to publish"
    : bad
      ? "Needs attention"
      : "No review flags";
  return (
    <>
      <p className={cn("flex items-center gap-1.5 text-[13px] font-semibold", bad ? "text-accent-ink" : "text-brand-navy")}>
        {bad ? <span aria-hidden>!</span> : <Icon name="tick" size={13} />}
        {label}
      </p>
      {!approved && bad && <p className="text-text-secondary">{entry.flags.join(" · ")}</p>}
    </>
  );
}

export function ReviewScreen() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const stage = params.get("stage") === "publish" ? "publish" : "review";
  const cat = useCatalogue();
  const library = useLibrary();
  const reviewQueue = useReviewQueue(cat.data, "IN_REVIEW");
  const publishQueue = useReviewQueue(cat.data, "APPROVED");
  const queue = stage === "publish" ? publishQueue : reviewQueue;
  const [picks, setPicks] = useState<Picks>(NO_PICKS);
  /** What the open dialog shows, applied only on Apply. */
  const [draft, setDraft] = useState<Picks>(NO_PICKS);
  const [cuts, setCuts] = useState<Cuts>(NO_CUTS);
  const [cutsOpen, setCutsOpen] = useState(false);
  const [filtering, setFiltering] = useState(false);
  const [oldestFirst, setOldestFirst] = useState(true);
  const [cursor, setCursor] = useState(0);
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);

  /** Approved items aren't waiting on anyone, so age doesn't apply to them. */
  const groups = (Object.keys(CUTS) as (keyof Cuts)[]).filter((k) => stage === "review" || k !== "age");
  const activeCuts = groups.filter((k) => cuts[k] !== "all").length;
  const shown = queue
    .filter(
      (e) =>
        (picks.kind === "all" || e.kind === picks.kind) &&
        (picks.author === "all" || authorOf(e.item) === picks.author) &&
        (picks.category === "all" || String(e.item.category ?? "") === picks.category),
    )
    .filter((e) => groups.every((k) => matches(e, k, cuts[k])))
    .filter((e) => [e.name, KIND_LABEL[e.kind], authorOf(e.item)].some((t) => t.toLowerCase().includes(search.trim().toLowerCase())))
    .sort((a, b) => ((b.waitingDays ?? 0) - (a.waitingDays ?? 0)) * (oldestFirst ? 1 : -1));
  const activePicks = Object.values(picks).filter((v) => v !== "all").length;
  const unique = (values: string[]) => [...new Set(values.filter((v) => v && v !== "—"))].sort();
  const choices: { key: keyof Picks; label: string; options: [string, string][] }[] = [
    { key: "kind", label: "Type", options: CONTENT_TYPES.map((t) => [t.kind, t.label]) },
    { key: "author", label: "Author", options: unique(queue.map((e) => authorOf(e.item))).map((v) => [v, v]) },
    { key: "category", label: "Category", options: unique(queue.map((e) => String(e.item.category ?? ""))).map((v) => [v, v]) },
  ];
  const pg = usePagination(shown, `${stage}|${search}|${picks.kind}|${picks.author}|${picks.category}|${cuts.age}|${cuts.source}|${cuts.image}|${cuts.attention}|${oldestFirst}`);
  /** The rows on screen: keyboard movement and "select all" work within the page. */
  const visible = pg.pageItems;
  const cur = Math.min(cursor, Math.max(0, visible.length - 1));
  const overdue = reviewQueue.filter((e) => (e.waitingDays ?? 0) > 7).length;
  const aging = reviewQueue.filter((e) => (e.waitingDays ?? 0) > 3).length;
  const attention = reviewQueue.filter((e) => e.flags.length).length;
  const key = (e: QueueEntry) => `${e.kind}:${e.item.id}`;
  const open = (e: QueueEntry) => navigate(ROUTES.adminReviewItem(e.kind, e.item.id));

  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      const t = ev.target as HTMLElement | null;
      if (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return;
      if (ev.metaKey || ev.ctrlKey || ev.altKey || !visible.length) return;
      const k = ev.key.toLowerCase();
      if (k === "j") setCursor(Math.min(visible.length - 1, cur + 1));
      else if (k === "k") setCursor(Math.max(0, cur - 1));
      else if (ev.key === "Enter" && visible[cur]) open(visible[cur]);
      else if (k === "x" && stage === "review" && visible[cur]) {
        const id = key(visible[cur]);
        setSelected((s) => {
          const n = new Set(s);
          if (n.has(id)) n.delete(id);
          else n.add(id);
          return n;
        });
      } else return;
      ev.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  async function approveSelected() {
    setBusy(true);
    const picked = queue.filter((e) => selected.has(key(e)));
    const targetStatus = stage === "publish" ? "PUBLISHED" : "APPROVED";
    const res = await Promise.allSettled(picked.map((e) => adminApi.publish(e.kind, e.item.id, { status: targetStatus })));
    const failed = res.filter((r) => r.status === "rejected") as PromiseRejectedResult[];
    if (failed.length) toast.error(`${failed.length} couldn’t be ${stage === "publish" ? "published" : "approved"}: ${getErrorMessage(failed[0].reason)}`);
    else toast.success(`${picked.length} ${stage === "publish" ? "published" : "approved"}`);
    setSelected(new Set());
    setBusy(false);
    cat.refetch();
  }

  const allOn = visible.length > 0 && visible.every((e) => selected.has(key(e)));
  const toggle = (ids: string[], on: boolean) =>
    setSelected((s) => {
      const n = new Set(s);
      for (const id of ids) {
        if (on) n.add(id);
        else n.delete(id);
      }
      return n;
    });
  const imageOf = (e: QueueEntry) => String(e.item.imageUrl || e.item.logoUrl || placeholderFor(library, e.kind, e.item.id)?.src || "") || undefined;
  const preview = visible[cur];
  /** Only items waiting for review can be approved in bulk. */
  const canSelect = stage === "review";
  const someOn = visible.some((e) => selected.has(key(e)));
  const columns = cn(COLUMNS, !canSelect && "grid-cols-1 md:grid-cols-[minmax(0,2fr)_minmax(0,1.3fr)_7rem]");
  /** The summary cards double as shortcuts to the age and checks filters. */
  const stats: { label: string; value: number; alert?: boolean; cuts: Cuts }[] = [
    { label: "waiting", value: reviewQueue.length, cuts: NO_CUTS },
    { label: "overdue", value: overdue, alert: true, cuts: { ...NO_CUTS, age: "overdue" } },
    { label: "aging", value: aging, cuts: { ...NO_CUTS, age: "aging" } },
    { label: "need attention", value: attention, alert: true, cuts: { ...NO_CUTS, attention: "flagged" } },
  ];

  return (
    <div className="flex flex-col gap-5">
      <ContentTabs waiting={reviewQueue.length} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[28px] font-bold leading-tight tracking-[-0.045em] text-brand-navy">Review</h1>
        {shown.length > 0 && (
          <Button icon="chevronRight" className="min-h-11 px-5 text-sm" onClick={() => open(shown[0])}>
            {stage === "publish" ? "Open publishing checks" : "Start reviewing"}
          </Button>
        )}
      </div>
      <p className="text-[13px] text-text-secondary">Review submitted work and confirm it is ready before publishing.</p>
      {cat.data && (
        <>
          <div role="group" aria-label="Review status" className="grid w-full grid-cols-2 gap-1.5 rounded-2xl border border-border-default bg-white p-1.5 sm:w-fit">
            {([{ id: "review" as const, label: "Ready for review", count: reviewQueue.length }, { id: "publish" as const, label: "Ready to publish", count: publishQueue.length }]).map((tab) => (
              <button
                key={tab.id}
                type="button"
                aria-pressed={stage === tab.id}
                onClick={() => {
                  if (stage !== tab.id) {
                    setSelected(new Set());
                    const next = new URLSearchParams(params);
                    if (tab.id === "publish") next.set("stage", "publish");
                    else next.delete("stage");
                    setParams(next, { replace: true });
                  }
                }}
                className={cn(
                  "flex min-h-11 min-w-0 items-center justify-between gap-2 rounded-xl border px-3 text-left text-[13px] font-semibold sm:min-w-60",
                  stage === tab.id ? "border-border-default bg-[var(--admin-icon-well)] text-brand-navy" : "border-transparent text-text-secondary hover:text-brand-navy",
                )}
              >
                <span className="min-w-0 leading-tight">{tab.label}</span>
                <span className={cn("shrink-0 rounded-full px-2 py-0.5 text-xs tabular-nums", stage === tab.id && "bg-accent-soft text-accent-ink")}>{tab.count}</span>
              </button>
            ))}
          </div>
          <p className="text-[13px] text-text-secondary">
            Showing {shown.length}
            {shown.length !== queue.length ? ` of ${queue.length}` : ""}, {oldestFirst ? "oldest" : "newest"} first.
          </p>
          {stage === "review" && (
            <div role="group" aria-label="Backlog" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {stats.map((st) => (
                <button
                  key={st.label}
                  type="button"
                  aria-pressed={(Object.keys(CUTS) as (keyof Cuts)[]).every((k) => cuts[k] === st.cuts[k])}
                  onClick={() => setCuts(st.cuts)}
                  className={cn(
                    "rounded-2xl border border-border-default bg-white p-4 text-left outline-none hover:bg-navy-soft focus-visible:ring-2 focus-visible:ring-focus aria-pressed:border-brand-navy",
                    st.alert && st.value > 0 ? "text-accent-ink" : "text-text-secondary",
                  )}
                >
                  <span className="block text-2xl font-bold tabular-nums">{st.value}</span>
                  <span className="mt-0.5 block text-[13px]">{st.label}</span>
                </button>
              ))}
            </div>
          )}
        </>
      )}

      <div className="flex flex-wrap items-center gap-2.5">
        <label className="flex h-11 w-full items-center gap-2.5 rounded-lg border border-text-secondary bg-white px-3 text-text-secondary focus-within:border-focus sm:w-64">
          <Icon name="search" size={16} />
          <input
            type="search"
            aria-label="Search review items"
            placeholder="Search title, type or author"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-full min-w-0 flex-1 bg-transparent text-[13px] text-text-primary outline-none placeholder:text-text-secondary"
          />
        </label>
        <button type="button" aria-haspopup="dialog" onClick={() => setCutsOpen(true)} className={cn(OUTLINE, "h-10")}>
          <Icon name="filterSliders" size={15} /> Queue filters{activeCuts ? ` (${activeCuts})` : ""}
        </button>
        <button
          type="button"
          onClick={() => {
            setDraft(picks);
            setFiltering(true);
          }}
          className={cn(OUTLINE, "h-11")}
        >
          <Icon name="filterSliders" size={16} /> Filters{activePicks ? ` (${activePicks})` : ""}
        </button>
        <button type="button" onClick={() => setOldestFirst(!oldestFirst)} className={cn(OUTLINE, "ml-auto h-10")}>
          <Icon name={oldestFirst ? "arrowUpSmall" : "arrowDownSmall"} size={15} /> {oldestFirst ? "Oldest first" : "Newest first"}
        </button>
      </div>
      {cutsOpen && (
        <Dialog
          title="Queue filters"
          description={`Narrow ${stage === "review" ? "items by review age, source" : "approved items by source"} and image status. Changes apply immediately.`}
          className="md:max-w-lg"
          onClose={() => setCutsOpen(false)}
        >
          <div className="space-y-4 border-t border-border-divider pt-4">
            {groups.map((group) => (
              <div key={group} role="group" aria-label={CUTS[group].label} className="rounded-xl border border-border-default p-3">
                <p className="mb-2 text-sm font-bold text-brand-navy">{CUTS[group].label}</p>
                <div className="flex flex-wrap gap-1.5">
                  {CUTS[group].options.map(([value, label]) => {
                    const on = cuts[group] === value;
                    return (
                      <button
                        key={value}
                        type="button"
                        aria-pressed={on}
                        onClick={() => setCuts({ ...cuts, [group]: value })}
                        className={cn(
                          "inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-[13px] font-semibold",
                          on ? "border-brand-navy bg-brand-navy text-text-on-dark" : "border-border-default text-brand-navy hover:bg-navy-soft",
                        )}
                      >
                        {on && <Icon name="tick" size={13} />}
                        {label}
                        <span className="text-xs tabular-nums opacity-70">
                          {queue.filter((e) => groups.every((k) => matches(e, k, k === group ? value : cuts[k]))).length}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
          <div className="mt-4 flex items-center justify-between gap-2 border-t border-border-divider pt-4">
            <Button variant="ghost" disabled={activeCuts === 0} onClick={() => setCuts(NO_CUTS)}>
              Clear
            </Button>
            <Button onClick={() => setCutsOpen(false)}>Done{activeCuts ? ` (${activeCuts})` : ""}</Button>
          </div>
        </Dialog>
      )}
      {filtering && (
        <Dialog
          title="Filters"
          description={`${activePicks ? `${activePicks} applied.` : "Showing everything."} Pick what you want to narrow down.`} className="md:max-w-lg" onClose={() => setFiltering(false)}>
          <p className="text-sm font-semibold text-text-primary">Content</p>
          <p className="border-b border-border-divider pb-3 text-xs text-text-secondary">Which recipes and fast hacks</p>
          <div className="mt-3 grid gap-3 md:grid-cols-2">
            {choices.map((c) => (
              <label key={c.key} className="block text-xs font-semibold text-text-primary">
                {c.label}
                <select value={draft[c.key]} onChange={(e) => setDraft({ ...draft, [c.key]: e.target.value })} className={cn(FIELD, "mt-1")}>
                  <option value="all">Any</option>
                  {c.options.map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>
          <div className="mt-5 flex items-center gap-2">
            <Button variant="ghost" onClick={() => setDraft(NO_PICKS)} className="mr-auto">
              Clear all
            </Button>
            <Button variant="secondary" onClick={() => setFiltering(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                setPicks(draft);
                setFiltering(false);
              }}
            >
              Apply
            </Button>
          </div>
        </Dialog>
      )}
      {cat.error ? (
        <div className={CARD}>
          <p role="alert" className="text-sm text-error-ink">{cat.error}</p>
          <Button variant="secondary" onClick={cat.refetch} className="mt-3">Try again</Button>
        </div>
      ) : !cat.data ? (
        <Loading />
      ) : shown.length === 0 ? (
        <div className={cn(CARD, "py-12 text-center")}>
          <span className="mx-auto grid size-10 place-items-center rounded-full bg-brand-teal-soft text-positive-ink">
            <Icon name="tick" size={18} />
          </span>
          <p className="mt-3 text-sm font-semibold text-text-primary">{stage === "publish" ? "Nothing waiting to publish" : "All caught up"}</p>
          <p className="text-xs text-text-secondary">
            {stage === "publish" ? "Nothing approved is waiting to be published." : "Nothing is waiting for review."}
          </p>
          <Link to={ROUTES.adminCatalogue} className="mt-3 inline-block text-xs type-button text-brand-navy">
            Back to content →
          </Link>
        </div>
      ) : (
        <>
          {canSelect && selected.size > 0 && (
            <div role="region" aria-label="Selection" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border-default bg-white px-5 py-3">
              <p className="text-sm font-semibold text-brand-navy">{selected.size} selected</p>
              <div className="flex items-center gap-2">
                <Button loading={busy} onClick={() => void approveSelected()}>
                  Approve selected
                </Button>
                <Button variant="ghost" disabled={busy} onClick={() => setSelected(new Set())}>
                  Clear
                </Button>
              </div>
            </div>
          )}
          <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,27rem)]">
            <div className={cn(CARD, "overflow-hidden p-0")}>
              <div className={cn(columns, "border-b border-border-divider bg-[var(--admin-icon-well)]/50 py-4 text-[13px] font-semibold text-text-secondary")}>
                {canSelect && (
                  <input
                    type="checkbox"
                    aria-label="Select all on this page"
                    className="size-4 accent-brand-navy"
                    checked={allOn}
                    ref={(el) => {
                      if (el) el.indeterminate = someOn && !allOn;
                    }}
                    onChange={() => toggle(visible.map(key), !allOn)}
                  />
                )}
                <span>
                  Item <span className="font-normal">· {visible.length} shown{selected.size ? ` · ${selected.size} selected` : ""}</span>
                </span>
                <span className="hidden md:block">Checks</span>
                <span className="hidden md:block">{stage === "publish" ? "Updated" : "Wait time"}</span>
              </div>
              <ul className="divide-y divide-border-divider">
                {visible.map((e, i) => (
                  <li
                    key={key(e)}
                    className={cn(columns, "py-5", (i === cur || selected.has(key(e))) && "bg-[var(--admin-icon-well)]/60")}
                    onMouseEnter={() => setCursor(i)}
                    onFocus={() => setCursor(i)}
                  >
                    {canSelect && (
                      <input
                        type="checkbox"
                        aria-label={`Select ${e.name}`}
                        className="size-4 accent-brand-navy"
                        checked={selected.has(key(e))}
                        onChange={() => toggle([key(e)], !selected.has(key(e)))}
                      />
                    )}
                    <button type="button" onClick={() => open(e)} className="flex min-w-0 items-center gap-3.5 text-left">
                      <Thumb src={imageOf(e)} className="size-14 shrink-0 rounded-xl" />
                      <span className="min-w-0">
                        <span className="flex items-center gap-2 text-[15px] font-semibold text-brand-navy">
                          <span className="truncate">{e.name}</span>
                          <Icon name="chevronRight" size={13} className="shrink-0 text-text-secondary" />
                        </span>
                        <span className="block truncate text-[13px] text-text-secondary" title={`${KIND_LABEL[e.kind]} · ${authorOf(e.item)}`}>
                          {KIND_LABEL[e.kind]} · {authorOf(e.item)}
                        </span>
                      </span>
                    </button>
                    <div className={cn("min-w-0 text-xs md:col-start-auto", canSelect && "col-start-2")}>
                      <Checks entry={e} approved={stage === "publish"} />
                      <p className="text-text-secondary">{e.fromUser ? "Submitted from the app" : "Hand-authored"}</p>
                    </div>
                    <div className={cn("md:col-start-auto", canSelect && "col-start-2")}>
                      <WaitTime days={e.waitingDays} approved={stage === "publish"} />
                    </div>
                  </li>
                ))}
              </ul>
            </div>
            {preview && (
              <aside aria-label="Item preview" className={cn(CARD, "sticky top-20 hidden overflow-hidden p-0 xl:block")}>
                <h2 className="border-b border-border-divider px-5 py-3.5 text-[13px] font-semibold text-text-secondary">Item preview</h2>
                <Thumb src={imageOf(preview)} fit="object-contain" className="aspect-[4/3] w-full bg-[var(--admin-icon-well)]" />
                <div className="p-5">
                  <p className="text-[13px] font-semibold text-text-secondary">{contentType(preview.kind).label}</p>
                  <p className="mt-2 text-xl font-bold text-brand-navy">{preview.name}</p>
                  <p className="mt-2 text-sm text-text-secondary">Submitted by {authorOf(preview.item)}</p>
                  <div className="mt-4 space-y-2 border-t border-border-divider pt-4 text-[13px] text-text-secondary">
                    <p>{preview.flags.length ? preview.flags.join(" · ") : "No review flags in queue"}</p>
                    <p>Open the item to inspect every field and make a decision.</p>
                  </div>
                </div>
              </aside>
            )}
          </div>
          <Pagination p={pg} label="items waiting" />
        </>
      )}
    </div>
  );
}
