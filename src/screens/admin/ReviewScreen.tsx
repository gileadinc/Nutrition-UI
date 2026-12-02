"use client";

import { useEffect, useMemo, useState } from "react";
import { AppImage } from "@/components/AppImage";
import { Icon } from "@/components/Icon";
import { adminApi, getErrorMessage, type AdminContentKind } from "@/lib/api";
import { ROUTES } from "@/lib/constants/routes";
import { Link, useNavigate } from "@/lib/nav";
import { toast } from "@/lib/store/toast";
import { cn } from "@/lib/utils";
import { authorOf, daysSince, entries, statusOf, updatedAt, useCatalogue, type Catalogue, type CatalogueEntry } from "./catalogue";
import { macroCheck, requirements } from "./checks";
import { CONTENT_TYPES, contentType, toFormValues } from "./contentTypes";
import { placeholderFor, useLibrary } from "./imageLibrary";
import { useAdminSettings } from "./settingsStore";
import { BTN_DARK, BTN_LIGHT, CARD, Chip, Loading, PageHeader, Pagination, WarnBadge, usePagination } from "./ui";

export interface QueueEntry extends CatalogueEntry {
  waitingDays: number | null;
  flags: string[];
  /** Submitted by a person from the app rather than created in the admin. */
  fromUser: boolean;
}

/** Items waiting for review, oldest first, with what needs a closer look. */
export function useReviewQueue(cat: Catalogue | null): QueueEntry[] {
  const settings = useAdminSettings();
  const library = useLibrary();
  return useMemo(() => {
    if (!cat) return [];
    return entries(cat)
      .filter((e) => statusOf(e.item) === "IN_REVIEW")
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
  }, [cat, settings, library]);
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

export function ReviewScreen() {
  const navigate = useNavigate();
  const cat = useCatalogue();
  const library = useLibrary();
  const queue = useReviewQueue(cat.data);
  const [kind, setKind] = useState<AdminContentKind | "all">("all");
  const [attentionOnly, setAttentionOnly] = useState(false);
  const [usersOnly, setUsersOnly] = useState(false);
  const [oldestFirst, setOldestFirst] = useState(true);
  const [cursor, setCursor] = useState(0);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);

  const shown = queue
    .filter((e) => (kind === "all" || e.kind === kind) && (!attentionOnly || e.flags.length) && (!usersOnly || e.fromUser))
    .sort((a, b) => ((b.waitingDays ?? 0) - (a.waitingDays ?? 0)) * (oldestFirst ? 1 : -1));
  const pg = usePagination(shown, `${kind}|${attentionOnly}|${usersOnly}|${oldestFirst}`);
  /** The rows on screen: keyboard movement and "select all" work within the page. */
  const visible = pg.pageItems;
  const cur = Math.min(cursor, Math.max(0, visible.length - 1));
  const overdue = queue.filter((e) => (e.waitingDays ?? 0) > 7).length;
  const aging = queue.filter((e) => (e.waitingDays ?? 0) > 3 && (e.waitingDays ?? 0) <= 7).length;
  const attention = queue.filter((e) => e.flags.length).length;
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
    const res = await Promise.allSettled(picked.map((e) => adminApi.publish(e.kind, e.item.id, { status: "APPROVED" })));
    const failed = res.filter((r) => r.status === "rejected") as PromiseRejectedResult[];
    if (failed.length) toast.error(`${failed.length} couldn’t be approved: ${getErrorMessage(failed[0].reason)}`);
    else toast.success(`${picked.length} approved`);
    setSelected(new Set());
    setBusy(false);
    cat.refetch();
  }

  const allOn = visible.length > 0 && visible.every((e) => selected.has(key(e)));

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Review"
        subtitle="Review each item, then approve it or send it back with a note."
        actions={
          shown.length > 0 && (
            <button type="button" onClick={() => open(shown[0])} className={BTN_DARK}>
              <Icon name="chevronRight" size={14} /> Start reviewing
            </button>
          )
        }
      >
        {cat.data && (
          <div className="mt-3 flex flex-wrap gap-2 text-xs">
            <span className="rounded-full border border-border-default bg-white px-2.5 py-1"><b>{queue.length}</b> waiting</span>
            <span className="rounded-full border border-border-default bg-white px-2.5 py-1"><b>{overdue}</b> overdue</span>
            <span className="rounded-full border border-border-default bg-white px-2.5 py-1"><b>{aging}</b> aging</span>
            <span className={cn("rounded-full border px-2.5 py-1", attention ? "border-accent/40 bg-accent-soft text-accent-ink" : "border-border-default bg-white")}>
              <b>{attention}</b> need attention
            </span>
          </div>
        )}
      </PageHeader>

      <div className="flex flex-wrap items-center gap-2">
        <Chip on={kind === "all"} onClick={() => setKind("all")}>All types</Chip>
        {CONTENT_TYPES.map((t) => (
          <Chip key={t.kind} on={kind === t.kind} onClick={() => setKind(t.kind)}>
            {t.label}
          </Chip>
        ))}
        <Chip on={attentionOnly} onClick={() => setAttentionOnly(!attentionOnly)}>Needs attention</Chip>
        <Chip on={usersOnly} onClick={() => setUsersOnly(!usersOnly)}>From users</Chip>
        <button type="button" onClick={() => setOldestFirst(!oldestFirst)} className={cn(BTN_LIGHT, "ml-auto h-8 text-xs")}>
          <Icon name={oldestFirst ? "arrowUpSmall" : "arrowDownSmall"} size={13} />
          {oldestFirst ? "Oldest first" : "Newest first"}
        </button>
      </div>
      <p className="text-[11px] text-text-secondary">J/K to move · Enter to open · X to select</p>

      {cat.error ? (
        <div className={CARD}>
          <p role="alert" className="text-sm text-error-ink">{cat.error}</p>
          <button type="button" onClick={cat.refetch} className={cn(BTN_LIGHT, "mt-3")}>Try again</button>
        </div>
      ) : !cat.data ? (
        <Loading />
      ) : shown.length === 0 ? (
        <div className={cn(CARD, "py-12 text-center")}>
          <span className="mx-auto grid size-10 place-items-center rounded-full bg-brand-teal-soft text-positive-ink">
            <Icon name="tick" size={18} />
          </span>
          <p className="mt-3 text-sm font-semibold text-text-primary">All caught up</p>
          <p className="text-xs text-text-secondary">Nothing is waiting for review.</p>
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
            {visible.length} on this page
            {selected.size > 0 && (
              <button type="button" disabled={busy} onClick={() => void approveSelected()} className={cn(BTN_DARK, "ml-auto h-8 text-xs")}>
                Approve {selected.size}
              </button>
            )}
          </div>
          <ul className="flex flex-col gap-2">
            {visible.map((e, i) => {
              const age = ageTag(e.waitingDays);
              const img = e.item.imageUrl || placeholderFor(library, e.kind, e.item.id)?.src;
              return (
                <li
                  key={key(e)}
                  className={cn(CARD, "flex items-center gap-4 p-3", i === cur && "ring-2 ring-focus/30")}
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
                    <AppImage src={img} alt="" className="size-14 shrink-0 rounded-full object-cover" />
                  ) : (
                    <span className="grid size-14 shrink-0 place-items-center rounded-full bg-navy-soft text-text-secondary">
                      <Icon name="image" size={16} />
                    </span>
                  )}
                  <button type="button" onClick={() => open(e)} className="min-w-0 flex-1 text-left">
                    <span className="block truncate text-[15px] font-semibold text-text-primary">{e.name}</span>
                    <span className="block text-xs text-text-secondary">
                      {KIND_LABEL[e.kind]} · by {authorOf(e.item)}{e.fromUser ? " · submitted from the app" : ""}
                    </span>
                    {e.flags.length > 0 && (
                      <span className="mt-1.5 flex flex-wrap gap-1.5">
                        {e.flags.map((f) => (
                          <WarnBadge key={f}>{f}</WarnBadge>
                        ))}
                      </span>
                    )}
                  </button>
                  <div className="flex shrink-0 flex-col items-end gap-2">
                    <span className={cn("rounded-full px-2 py-0.5 text-[11px]", age.tone)}>
                      {e.waitingDays !== null && <b>{e.waitingDays}d </b>}
                      {age.label}
                    </span>
                    <button type="button" onClick={() => open(e)} className="text-xs type-button text-brand-navy">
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
