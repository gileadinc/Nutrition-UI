"use client";

import { useEffect, useMemo, useState } from "react";
import { AppImage } from "@/components/AppImage";
import { Dialog } from "@/components/Collections";
import { Icon } from "@/components/Icon";
import { adminApi, getErrorMessage } from "@/lib/api";
import { ROUTES } from "@/lib/constants/routes";
import { Link } from "@/lib/nav";
import { toast } from "@/lib/store/toast";
import { cn } from "@/lib/utils";
import { updatedAt } from "../catalogue";
import { macroCheck, requirements } from "../checks";
import { contentType, toFormValues } from "../contentTypes";
import { placeholderFor, useLibrary } from "../imageLibrary";
import { Button } from "../primitives";
import { useAdminSettings } from "../settingsStore";
import { FIELD, Loading, Pagination, StatusBadge, usePagination } from "../ui";
import { FoodCardPreview } from "./FoodCardPreview";
import { RowMenu } from "./RowMenu";
import { num, type StudioCard } from "./useCards";

type KindFilter = "all" | "fast-hacks" | "recipes";
type StatusFilter = "all" | "attention" | "blocked" | "clear" | "review" | "ready" | "live" | "noimage";

const STATUS_FILTERS: { id: StatusFilter; label: string }[] = [
  { id: "all", label: "Any status" },
  { id: "attention", label: "Needs attention" },
  { id: "blocked", label: "Blocked" },
  { id: "clear", label: "Checks clear" },
  { id: "review", label: "In review" },
  { id: "ready", label: "Ready to publish" },
  { id: "live", label: "Live" },
  { id: "noimage", label: "Missing image" },
];

/** The cards across the top, each a shortcut to one quality filter. */
const SUMMARY: { id: StatusFilter; label: string }[] = [
  { id: "all", label: "All food cards" },
  { id: "attention", label: "Needs attention" },
  { id: "blocked", label: "Blocked" },
  { id: "clear", label: "Checks clear" },
];

/** Where a card is in the publishing flow, in the design's words. */
const WORKFLOW: Record<string, string> = {
  IN_REVIEW: "In review",
  APPROVED: "Approved",
  PUBLISHED: "Published",
  REJECTED: "Sent back",
  UNPUBLISHED: "Unpublished",
};

const exportName = (title: string) => `${title.toLowerCase().replace(/[^a-z0-9]+/g, "_") || "card"}.json`;

function exportJson(card: StudioCard) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(card.item, null, 2)], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = exportName(card.name);
  a.click();
  URL.revokeObjectURL(url);
  toast.success(`Exported “${card.name}”`);
}

/** True once `loading` has held for longer than a normal request should take, so a slow or
 * stuck backend offers a retry instead of a spinner with no way out. */
function useStalled(loading: boolean, afterMs = 20000): boolean {
  const [stalledSince, setStalledSince] = useState<boolean | null>(null);
  useEffect(() => {
    if (!loading) return;
    const t = setTimeout(() => setStalledSince(true), afterMs);
    return () => clearTimeout(t);
  }, [loading, afterMs]);
  return loading && !!stalledSince;
}

/**
 * The Content home: every recipe and Fast Hack with its real lifecycle status, a count of what needs
 * work, search, filters, a table or card view, and the actions to open, photograph, export or delete.
 */
export function WorkspaceOverview({
  cards,
  status,
  error,
  refetch,
  initialKind = "all",
  initialSearch = "",
  onPhoto,
  onKindChange,
}: {
  cards: StudioCard[];
  status: "loading" | "ready" | "unavailable";
  error: string | null;
  refetch: () => void;
  initialKind?: KindFilter;
  initialSearch?: string;
  /** Open the Image Studio for a card. */
  onPhoto: (card: StudioCard) => void;
  onKindChange?: (kind: KindFilter) => void;
}) {
  const settings = useAdminSettings();
  const library = useLibrary();
  const stalled = useStalled(status === "loading");
  const [kind, setKind] = useState<KindFilter>(initialKind);
  const [filter, setFilter] = useState<StatusFilter>("all");
  const [search, setSearch] = useState(initialSearch);
  const [view, setView] = useState<"table" | "cards">("table");
  const [confirm, setConfirm] = useState<StudioCard | null>(null);
  const [busy, setBusy] = useState(false);
  const [filtering, setFiltering] = useState(false);

  const keyOf = (c: StudioCard) => `${c.kind}:${c.item.id}`;

  const tagged = useMemo(
    () =>
      cards.map((card) => {
        const type = contentType(card.kind);
        const missing = requirements(card.kind, toFormValues(type, card.item), settings, !!placeholderFor(library, card.kind, card.item.id)).filter((r) => !r.met);
        const st = card.status;
        // Blocked, needs attention and clear never overlap, so each card is in exactly one.
        const blocked = missing.length > 0;
        const attention = !blocked && (st === "REJECTED" || !!macroCheck(card.item)?.off);
        return {
          card,
          quality: blocked
            ? { label: "Blocked", tone: "bg-error-red/10 text-error-ink", mark: "!", why: `Missing: ${missing.map((r) => r.label.toLowerCase()).join(", ")}` }
            : attention
              ? { label: "Needs attention", tone: "bg-accent-soft text-accent-ink", mark: "!", why: st === "REJECTED" ? "Sent back in review" : "Calories don’t match the macros" }
              : { label: "Checks clear", tone: "bg-navy-soft text-brand-navy", mark: "✓", why: "All publishing checks pass" },
          tags: {
            attention,
            blocked,
            clear: !blocked && !attention,
            review: st === "IN_REVIEW",
            ready: st === "APPROVED",
            live: st === "PUBLISHED",
            noimage: !card.item.imageUrl,
          } as Record<Exclude<StatusFilter, "all">, boolean>,
        };
      }),
    [cards, settings, library],
  );

  const q = search.trim().toLowerCase();
  const rows = tagged
    .filter(({ card, tags }) => {
      if (kind !== "all" && card.kind !== kind) return false;
      if (filter !== "all" && !tags[filter]) return false;
      if (!q) return true;
      const goalTags = Array.isArray(card.item.goalTags) ? card.item.goalTags.join(" ") : "";
      return [card.name, card.place, String(card.item.description ?? ""), goalTags].some((t) => t.toLowerCase().includes(q));
    })
    .sort((a, b) => {
      const t = (updatedAt(a.card.item)?.getTime() ?? 0) - (updatedAt(b.card.item)?.getTime() ?? 0);
      return -t;
    });
  const pg = usePagination(rows, `${kind}|${filter}|${q}|${view}`, 10);
  const count = (f: StatusFilter) => (f === "all" ? tagged.length : tagged.filter((r) => r.tags[f]).length);
  const pickKind = (k: KindFilter) => {
    setKind(k);
    onKindChange?.(k);
  };

  async function remove(card: StudioCard) {
    setBusy(true);
    try {
      await adminApi.remove(card.kind, card.item.id);
      toast.success(`Deleted “${card.name}”`);
      refetch();
    } catch (e) {
      toast.error(getErrorMessage(e));
    }
    setConfirm(null);
    setBusy(false);
  }

  const open = (c: StudioCard) => ROUTES.adminCatalogueItem(c.kind, c.item.id);

  const rowActions = (card: StudioCard) => (
    <div className="inline-flex items-center gap-3">
      <Link
        to={open(card)}
        aria-label={`Edit ${card.name}`}
        className="inline-flex size-12 items-center justify-center rounded-full border border-text-secondary bg-white text-[13px] font-semibold text-brand-navy hover:bg-navy-soft"
      >
        Edit
      </Link>
      <RowMenu
        label={`More actions for ${card.name}`}
        actions={[
          { label: "Export JSON", icon: <Icon name="download" size={14} />, onSelect: () => exportJson(card) },
          { label: "Delete", icon: <Icon name="trash" size={14} />, onSelect: () => setConfirm(card), danger: true },
        ]}
      />
    </div>
  );

  const seg = (on: boolean) =>
    cn("inline-flex h-full items-center gap-1.5 rounded-md px-3 text-sm font-medium transition", on ? "bg-white font-semibold text-brand-navy shadow-sm" : "text-text-secondary hover:text-brand-navy");

  return (
    <div className="flex w-full flex-col gap-5 pb-12">
      <div role="group" aria-label="Quality summary" className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        {SUMMARY.map((c) => (
          <button
            key={c.id}
            type="button"
            aria-pressed={filter === c.id}
            onClick={() => setFilter(c.id)}
            className={cn(
              "rounded-2xl border p-4 text-left outline-none focus-visible:ring-2 focus-visible:ring-focus",
              filter === c.id ? "border-brand-navy bg-[var(--admin-icon-well)]" : "border-border-default bg-white hover:bg-navy-soft",
            )}
          >
            <span className="block text-2xl font-bold tabular-nums text-brand-navy">{status === "ready" ? count(c.id) : "–"}</span>
            <span className="mt-1 block text-xs font-medium text-text-secondary">{c.label}</span>
          </button>
        ))}
      </div>

      <section aria-label="Content library" className="overflow-hidden rounded-2xl border border-border-default bg-white">
        <div className="border-b border-border-divider px-5 py-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-bold text-brand-navy">Food cards</h2>
            {status === "ready" && (
              <span className="text-xs text-text-secondary">
                {rows.length} of {cards.length} shown
              </span>
            )}
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2.5">
            <label className="flex h-11 min-w-[220px] flex-1 items-center gap-2.5 rounded-lg border border-text-secondary bg-white px-3 text-text-secondary focus-within:border-focus">
              <Icon name="search" size={16} />
              <input
                type="search"
                aria-label="Search cards"
                placeholder="Search title, restaurant or tags"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="h-full min-w-0 flex-1 bg-transparent text-sm text-text-primary outline-none placeholder:text-text-secondary"
              />
            </label>
            <button
              type="button"
              aria-haspopup="dialog"
              onClick={() => setFiltering(true)}
              className="inline-flex h-11 items-center gap-2 rounded-full border border-text-secondary px-4 text-sm font-semibold text-brand-navy hover:bg-navy-soft"
            >
              <Icon name="filterSliders" size={16} /> Filters{kind !== "all" ? " · on" : ""}
            </button>
            <select
              aria-label="Quality state"
              value={filter}
              onChange={(e) => setFilter(e.target.value as StatusFilter)}
              className="h-11 rounded-lg border border-text-secondary bg-white px-3 text-sm font-semibold text-brand-navy"
            >
              {STATUS_FILTERS.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.id === "all" ? "All quality states" : f.label}
                </option>
              ))}
            </select>
            <div role="group" aria-label="View" className="inline-flex h-11 shrink-0 items-center rounded-lg border border-border-default bg-[var(--admin-icon-well)] p-1">
              {(["table", "cards"] as const).map((v) => (
                <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)} className={seg(view === v)}>
                  <Icon name={v === "table" ? "table" : "grid"} size={15} />
                  {v === "table" ? "Table" : "Cards"}
                </button>
              ))}
            </div>
          </div>
        </div>

        {status === "unavailable" ? (
          <div className="px-5 py-8">
            <p role="alert" className="text-sm text-error-ink">
              {error ?? "The content list could not be loaded."}
            </p>
            <Button variant="secondary" onClick={refetch} className="mt-3">
              Try again
            </Button>
          </div>
        ) : status === "loading" ? (
          stalled ? (
            <div className="px-5 py-8">
              <p className="text-sm text-text-secondary">This is taking longer than usual.</p>
              <Button variant="secondary" onClick={refetch} className="mt-3">
                Try again
              </Button>
            </div>
          ) : (
            <Loading />
          )
        ) : rows.length === 0 ? (
          <div className="space-y-3 px-6 py-14 text-center">
            <p className="text-sm font-semibold text-brand-navy">{cards.length ? "No matching cards" : "No cards yet"}</p>
            <p className="text-xs text-text-secondary">{cards.length ? "Try a different search or filter." : "Use Create to add a recipe or Fast Hack."}</p>
            {cards.length > 0 && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setSearch("");
                  setFilter("all");
                  pickKind("all");
                }}
              >
                Clear filters
              </Button>
            )}
          </div>
        ) : view === "cards" ? (
          <ul className="grid grid-cols-1 gap-6 bg-[var(--admin-icon-well)]/40 p-5 md:grid-cols-2 lg:grid-cols-3">
            {pg.pageItems.map(({ card }) => {
              const cal = num(card.item.calories);
              const hack = card.kind === "fast-hacks";
              return (
                <li key={keyOf(card)} className="min-w-0 space-y-2.5">
                  <FoodCardPreview
                    kind={card.kind}
                    title={card.name}
                    description={String(card.item.description ?? "")}
                    place={card.place}
                    logoUrl={null}
                    tags={[card.place, ...(Array.isArray(card.item.goalTags) ? card.item.goalTags.map(String) : [])].filter(Boolean)}
                    imageSrc={String(card.item.imageUrl ?? "") || null}
                    totals={{ calories: cal ?? 0, protein: num(card.item.protein) ?? 0, carbs: num(card.item.carbs) ?? 0, fat: num(card.item.fat) ?? 0 }}
                    ingredientCount={Array.isArray(card.item.ingredients) ? card.item.ingredients.length : 0}
                    stepCount={Array.isArray(card.item.steps) ? card.item.steps.length : 0}
                    nutritionPending={!cal}
                    pendingText={hack ? "Nutrition is kept on the linked menu item." : "No nutrition values yet."}
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                    <StatusBadge status={card.item.status} />
                    {rowActions(card)}
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <div className="relative w-full min-w-0 max-w-full overflow-x-auto">
            <table aria-label="Content library table" className="w-full min-w-[760px] border-collapse text-left">
              <thead>
                <tr className="border-b border-border-divider bg-[var(--admin-icon-well)]/50 text-xs font-medium text-text-secondary">
                  <th scope="col" className="px-5 py-3.5">Dish</th>
                  <th scope="col" className="px-3 py-3.5">Workflow</th>
                  <th scope="col" className="px-3 py-3.5">Quality</th>
                  <th scope="col" className="px-4 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-divider text-xs">
                {pg.pageItems.map(({ card, quality }) => {
                  const img = String(card.item.imageUrl ?? "");
                  const type = card.kind === "fast-hacks" ? "Fast-Food Hack" : "Recipe";
                  return (
                    <tr key={keyOf(card)} className="hover:bg-navy-soft/50">
                      <td className="w-1/2 px-5 py-3.5">
                        <div className="flex min-w-[240px] items-center gap-3.5">
                          {img ? (
                            <span className="grid size-14 shrink-0 place-items-center overflow-hidden rounded-xl bg-[var(--admin-icon-well)]">
                              <AppImage src={img} alt="" className="size-full object-contain" />
                            </span>
                          ) : (
                            <button type="button" onClick={() => onPhoto(card)} aria-label={`Add a photo for ${card.name}`} title="Add a photo" className="grid size-14 shrink-0 place-items-center rounded-xl bg-[var(--admin-icon-well)] text-text-secondary hover:bg-navy-soft">
                              <Icon name="image" size={18} />
                            </button>
                          )}
                          <div className="min-w-0">
                            <Link to={open(card)} className="block max-w-md truncate text-[15px] font-semibold text-brand-navy hover:underline">
                              {card.name}
                            </Link>
                            <div className="text-text-secondary">{card.kind === "fast-hacks" && card.place ? `${type} · ${card.place}` : type}</div>
                            {!!card.item.description && <div className="max-w-md truncate text-[13px] text-text-secondary">{String(card.item.description)}</div>}
                          </div>
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-3 py-3.5 align-middle">
                        <span className="rounded-full bg-[var(--admin-icon-well)] px-3 py-1.5 font-semibold text-text-secondary">
                          {WORKFLOW[card.status] ?? "In workspace"}
                        </span>
                      </td>
                      <td className="px-3 py-3.5">
                        <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1 font-semibold", quality.tone)}>
                          <span aria-hidden>{quality.mark}</span> {quality.label}
                        </span>
                        <span className="mt-1 block max-w-[280px] text-text-secondary">{quality.why}</span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-right">{rowActions(card)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {status === "ready" && rows.length > 0 && (
          <div className="border-t border-border-divider px-5 py-3">
            <Pagination p={pg} label="cards" />
          </div>
        )}
      </section>

      {filtering && (
        <Dialog title="Filter food cards" description="Choose what to show. Changes apply immediately." onClose={() => setFiltering(false)} className="max-w-md">
          <div role="group" aria-label="Type" className="flex flex-wrap gap-2 border-t border-border-divider pt-5">
            {(
              [
                ["all", "All", cards.length],
                ["fast-hacks", "Fast-Food Hacks", cards.filter((c) => c.kind === "fast-hacks").length],
                ["recipes", "Recipes", cards.filter((c) => c.kind === "recipes").length],
              ] as const
            ).map(([id, label, total]) => (
              <button
                key={id}
                type="button"
                aria-pressed={kind === id}
                onClick={() => pickKind(id)}
                className={cn(
                  "inline-flex min-h-10 items-center gap-1.5 rounded-full border px-4 text-xs font-semibold",
                  kind === id ? "border-primary bg-primary text-white" : "border-border-default bg-white text-brand-navy",
                )}
              >
                {kind === id && <Icon name="tick" size={12} />}
                {label} <span>{total}</span>
              </button>
            ))}
          </div>
          <label className="mt-4 flex items-center justify-between gap-3 text-xs font-semibold text-text-secondary">
            Status
            <select value={filter} onChange={(e) => setFilter(e.target.value as StatusFilter)} className={cn(FIELD, "h-9 w-48 py-0")}>
              {STATUS_FILTERS.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.label}
                  {status === "ready" ? ` (${count(f.id)})` : ""}
                </option>
              ))}
            </select>
          </label>
          <div className="mt-5 flex items-center justify-between border-t border-border-divider pt-4">
            <button
              type="button"
              disabled={kind === "all" && filter === "all"}
              onClick={() => {
                pickKind("all");
                setFilter("all");
              }}
              className="min-h-11 px-3 text-sm font-semibold text-brand-navy disabled:text-text-neutral-400"
            >
              Clear
            </button>
            <Button onClick={() => setFiltering(false)}>Done</Button>
          </div>
        </Dialog>
      )}

      {confirm && (
        <Dialog title={`Delete “${confirm.name}”?`} role="alertdialog" onClose={() => setConfirm(null)} className="max-w-md">
          <p className="text-sm text-text-secondary">This removes it for everyone and cannot be undone.</p>
          <div className="mt-5 flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setConfirm(null)}>
              Cancel
            </Button>
            <Button variant="danger" loading={busy} onClick={() => void remove(confirm)}>
              Delete
            </Button>
          </div>
        </Dialog>
      )}
    </div>
  );
}
