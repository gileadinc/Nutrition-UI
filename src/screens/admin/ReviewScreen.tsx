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
import { CARD, Chip, FIELD, Loading, PageHeader, Pagination, WarnBadge, usePagination } from "./ui";

export interface QueueEntry extends CatalogueEntry {
  waitingDays: number | null;
  flags: string[];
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
        return { ...e, waitingDays: daysSince(updatedAt(e.item)), flags, fromUser: !!e.item.submittedBy };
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
  age: { label: "Age", options: [["all", "All"], ["overdue", "Overdue"], ["aging", "Aging"], ["fresh", "Fresh"]] },
  source: { label: "Source", options: [["all", "All"], ["users", "From users"], ["team", "Hand-authored"]] },
  image: { label: "Image", options: [["all", "All"], ["has", "Has image"], ["none", "No image"]] },
  attention: { label: "Checks", options: [["all", "All"], ["flagged", "Needs attention"]] },
};
function matches(e: QueueEntry, group: keyof Cuts, value: string) {
  if (value === "all") return true;
  if (group === "age") return ageTag(e.waitingDays).label.toLowerCase() === value;
  if (group === "source") return e.fromUser === (value === "users");
  if (group === "image") return !!e.item.imageUrl === (value === "has");
  return e.flags.length > 0;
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
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);

  const activeCuts = (Object.keys(CUTS) as (keyof Cuts)[]).filter((k) => cuts[k] !== "all").length;
  const shown = queue
    .filter(
      (e) =>
        (picks.kind === "all" || e.kind === picks.kind) &&
        (picks.author === "all" || authorOf(e.item) === picks.author) &&
        (picks.category === "all" || String(e.item.category ?? "") === picks.category),
    )
    .filter((e) => (Object.keys(CUTS) as (keyof Cuts)[]).every((k) => matches(e, k, cuts[k])))
    .sort((a, b) => ((b.waitingDays ?? 0) - (a.waitingDays ?? 0)) * (oldestFirst ? 1 : -1));
  const activePicks = Object.values(picks).filter((v) => v !== "all").length;
  const unique = (values: string[]) => [...new Set(values.filter((v) => v && v !== "—"))].sort();
  const choices: { key: keyof Picks; label: string; options: [string, string][] }[] = [
    { key: "kind", label: "Type", options: CONTENT_TYPES.map((t) => [t.kind, t.label]) },
    { key: "author", label: "Author", options: unique(queue.map((e) => authorOf(e.item))).map((v) => [v, v]) },
    { key: "category", label: "Category", options: unique(queue.map((e) => String(e.item.category ?? ""))).map((v) => [v, v]) },
  ];
  const pg = usePagination(shown, `${stage}|${picks.kind}|${picks.author}|${picks.category}|${cuts.age}|${cuts.source}|${cuts.image}|${cuts.attention}|${oldestFirst}`);
  /** The rows on screen: keyboard movement and "select all" work within the page. */
  const visible = pg.pageItems;
  const cur = Math.min(cursor, Math.max(0, visible.length - 1));
  const overdue = reviewQueue.filter((e) => (e.waitingDays ?? 0) > 7).length;
  const aging = reviewQueue.filter((e) => (e.waitingDays ?? 0) > 3 && (e.waitingDays ?? 0) <= 7).length;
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
      else if (k === "x" && visible[cur]) {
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

  return (
    <div className="flex flex-col gap-5">
      <nav aria-label="Content sections" className="inline-flex w-fit gap-1 rounded-2xl border border-border-default bg-[var(--admin-icon-well)] p-1 text-sm font-semibold">
        <Link to={ROUTES.adminCatalogue} className="inline-flex items-center gap-2 rounded-xl px-4 py-2 text-text-secondary hover:text-brand-navy">
          <Icon name="adminContent" size={17} /> Content library
        </Link>
        <span aria-current="page" className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2 text-brand-navy shadow-sm">
          <Icon name="adminReview" size={17} /> Review{reviewQueue.length ? <span className="ml-2 text-xs">{reviewQueue.length}</span> : null}
        </span>
      </nav>
      <PageHeader
        title="Review"
        subtitle="Review submitted items, then complete publishing checks."
        actions={
          shown.length > 0 && (
            <Button icon="chevronRight" onClick={() => open(shown[0])}>
              {stage === "publish" ? "Open publishing checks" : "Start reviewing"}
            </Button>
          )
        }
      >
        {cat.data && (
          <>
            <div role="group" aria-label="Review status" className="mt-3 grid grid-cols-2 gap-1 rounded-xl border border-border-default bg-background-warm p-1 sm:inline-grid">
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
                    "flex min-h-11 min-w-0 items-center justify-between gap-1 rounded-lg px-2.5 text-left text-xs font-semibold sm:min-w-48 sm:px-3 sm:text-sm",
                    stage === tab.id ? "bg-white text-brand-navy shadow-sm" : "text-text-secondary hover:text-brand-navy",
                  )}
                >
                  <span className="min-w-0 whitespace-normal leading-tight">{tab.label}</span>
                  <span className={cn("shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums", stage === tab.id ? "bg-accent-soft text-accent-ink" : "bg-white text-text-secondary")}>
                    {tab.count}
                  </span>
                </button>
              ))}
            </div>
            <div className="mt-3 flex flex-wrap gap-2 text-xs">
              {stage === "review" && (
                <>
                  <span className="rounded-full border border-border-default bg-white px-2.5 py-1"><b>{reviewQueue.length}</b> waiting</span>
                  <span className="rounded-full border border-border-default bg-white px-2.5 py-1"><b>{overdue}</b> overdue</span>
                  <span className="rounded-full border border-border-default bg-white px-2.5 py-1"><b>{aging}</b> aging</span>
                  <span className={cn("rounded-full border px-2.5 py-1", attention ? "border-accent/40 bg-accent-soft text-accent-ink" : "border-border-default bg-white")}>
                    <b>{attention}</b> need attention
                  </span>
                </>
              )}
              <p className="w-full text-[13px] text-text-secondary">
                Showing {shown.length}
                {shown.length !== queue.length ? ` of ${queue.length}` : ""}, {oldestFirst ? "oldest" : "newest"} first.
              </p>
            </div>
          </>
        )}
      </PageHeader>

      <div className="flex flex-wrap items-center gap-2">
        <Button variant="secondary" size="sm" aria-expanded={cutsOpen} onClick={() => setCutsOpen(!cutsOpen)}>
          Queue filters{activeCuts ? ` (${activeCuts})` : ""}
        </Button>
        <Button variant="secondary" size="sm" icon="filterSliders" onClick={() => {
            setDraft(picks);
            setFiltering(true);
          }}
        >
          Filters{activePicks ? ` (${activePicks})` : ""}
        </Button>
        <Button
          variant="secondary"
          size="sm"
          icon={oldestFirst ? "arrowUpSmall" : "arrowDownSmall"}
          onClick={() => setOldestFirst(!oldestFirst)}
          className="ml-auto"
        >
          {oldestFirst ? "Oldest first" : "Newest first"}
        </Button>
      </div>
      {cutsOpen && (
        <div className={cn(CARD, "flex flex-wrap items-center gap-x-6 gap-y-3 p-4")}>
          {(Object.keys(CUTS) as (keyof Cuts)[]).map((group) => (
            <div key={group} role="group" aria-label={CUTS[group].label} className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-semibold text-text-secondary">{CUTS[group].label}</span>
              {CUTS[group].options.map(([value, label]) => (
                <Chip key={value} on={cuts[group] === value} onClick={() => setCuts({ ...cuts, [group]: value })} count={queue.filter((e) => matches(e, group, value)).length}>
                  {label}
                </Chip>
              ))}
            </div>
          ))}
          {activeCuts > 0 && (
            <Button variant="ghost" size="sm" onClick={() => setCuts(NO_CUTS)}>
              Clear
            </Button>
          )}
        </div>
      )}
      {filtering && (
        <Dialog title="Filters" description="Pick what you want to narrow down." className="md:max-w-lg" onClose={() => setFiltering(false)}>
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
      <p className="hidden text-[11px] text-text-secondary md:block">J/K to move · Enter to open · X to select</p>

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
          <div className="flex items-center gap-3 px-4 text-xs text-text-secondary">
            <input
              type="checkbox"
              aria-label="Select all on this page"
              checked={allOn}
              onChange={() =>
                setSelected((s) => {
                  const n = new Set(s);
                  for (const e of visible) {
                    if (allOn) n.delete(key(e));
                    else n.add(key(e));
                  }
                  return n;
                })
              }
            />
            {visible.length} visible
            {selected.size > 0 && (
              <Button size="sm" loading={busy} onClick={() => void approveSelected()} className="ml-auto">
                {stage === "publish" ? "Publish" : "Approve"} {selected.size}
              </Button>
            )}
          </div>
          <ul className={cn(CARD, "divide-y divide-border-divider overflow-hidden p-0")}>
            {visible.map((e, i) => {
              const age = ageTag(e.waitingDays);
              const img = e.item.imageUrl || placeholderFor(library, e.kind, e.item.id)?.src;
              return (
                <li
                  key={key(e)}
                  className={cn("flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3 sm:flex-nowrap sm:gap-4", i === cur && "bg-background-warm ring-2 ring-inset ring-focus/30")}
                  onMouseEnter={() => setCursor(i)}
                >
                  <input
                    type="checkbox"
                    aria-label={`Select ${e.name}`}
                    checked={selected.has(key(e))}
                    onChange={() =>
                      setSelected((s) => {
                        const n = new Set(s);
                        if (n.has(key(e))) n.delete(key(e));
                        else n.add(key(e));
                        return n;
                      })
                    }
                  />
                  {img ? (
                    <AppImage src={img} alt="" className="size-12 shrink-0 rounded-xl object-cover sm:h-14 sm:w-[76px]" />
                  ) : (
                    <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-navy-soft text-text-secondary sm:h-14 sm:w-[76px]">
                      <Icon name="image" size={16} />
                    </span>
                  )}
                  <button type="button" onClick={() => open(e)} className="min-w-0 flex-1 text-left">
                    <span className="block truncate text-[15px] font-semibold text-text-primary">{e.name}</span>
                    <span className="block text-xs text-text-secondary">
                      {KIND_LABEL[e.kind]} · by {authorOf(e.item)} · {e.fromUser ? "Submitted from the app" : "Hand-authored"}
                    </span>
                    {e.flags.length === 0 && stage === "review" && (
                      <span className="mt-1 flex items-center gap-1 text-xs font-semibold text-positive-ink">
                        <Icon name="tick" size={12} /> Ready to publish
                      </span>
                    )}
                    {e.flags.length > 0 && (
                      <span className="mt-1.5 flex flex-wrap gap-1.5">
                        {e.flags.map((f) => (
                          <WarnBadge key={f}>{f}</WarnBadge>
                        ))}
                      </span>
                    )}
                  </button>
                  <div className="flex w-full shrink-0 items-center justify-between gap-2 pl-7 sm:w-auto sm:flex-col sm:items-end sm:pl-0">
                    <span className={cn("rounded-full px-2 py-0.5 text-[11px]", age.tone)}>
                      {e.waitingDays !== null && <b>{e.waitingDays}d </b>}
                      {age.label}
                    </span>
                    <button type="button" onClick={() => open(e)} className="text-xs type-button text-brand-navy max-md:hidden">
                      Review ›
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
          <Pagination p={pg} label="items waiting" />
        </>
      )}
    </div>
  );
}
