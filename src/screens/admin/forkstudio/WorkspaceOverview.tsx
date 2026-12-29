"use client";

import { useEffect, useMemo, useState } from "react";
import { AppImage } from "@/components/AppImage";
import { Dialog } from "@/components/Collections";
import { Icon, type IconName } from "@/components/Icon";
import { adminApi, getErrorMessage } from "@/lib/api";
import { ROUTES } from "@/lib/constants/routes";
import { Link } from "@/lib/nav";
import { toast } from "@/lib/store/toast";
import { cn } from "@/lib/utils";
import { updatedAt } from "../catalogue";
import { requirements } from "../checks";
import { contentType, toFormValues } from "../contentTypes";
import { placeholderFor, useLibrary } from "../imageLibrary";
import { Button } from "../primitives";
import { useAdminSettings } from "../settingsStore";
import { FIELD, Loading, Pagination, StatusBadge, usePagination } from "../ui";
import { FoodCardPreview } from "./FoodCardPreview";
import { RestaurantLogo } from "./RestaurantLogo";
import { num, type StudioCard } from "./useCards";

type KindFilter = "all" | "fast-hacks" | "recipes";
type StatusFilter = "all" | "attention" | "review" | "ready" | "live" | "noimage";

const STATUS_FILTERS: { id: StatusFilter; label: string }[] = [
  { id: "all", label: "Any status" },
  { id: "attention", label: "Needs attention" },
  { id: "review", label: "In review" },
  { id: "ready", label: "Ready to publish" },
  { id: "live", label: "Live" },
  { id: "noimage", label: "Missing image" },
];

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

const Tile = ({ label, value, caption, icon, dot }: { label: string; value: number | string; caption: string; icon: IconName; dot?: boolean }) => (
  <div className="flex h-full items-center justify-between gap-2 rounded-2xl border border-border-default bg-white p-4">
    <div className="min-w-0">
      <div className="inline-flex items-center gap-1.5 text-xs font-medium text-text-secondary">
        {dot && <span aria-hidden className="size-2 rounded-full bg-brand-navy" />}
        {label}
      </div>
      <div className="mt-0.5 text-2xl font-bold tabular-nums text-brand-navy">{value}</div>
      <div className="mt-0.5 text-[11px] text-text-secondary">{caption}</div>
    </div>
    <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-xl bg-[var(--admin-icon-well)] text-brand-navy">
      <Icon name={icon} size={20} />
    </span>
  </div>
);

/** The mean of the values that exist, to one decimal; 0 when none do. */
const average = (values: number[]) => (values.length ? Math.round((values.reduce((a, b) => a + b, 0) / values.length) * 10) / 10 : 0);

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
  onOpenLibrary,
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
  onOpenLibrary: () => void;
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
        return {
          card,
          tags: {
            attention: st === "REJECTED" || ((st === "DRAFT" || !st) && missing.length > 0),
            review: st === "IN_REVIEW",
            ready: st === "APPROVED",
            live: st === "PUBLISHED",
            noimage: !card.item.imageUrl,
          } as Record<Exclude<StatusFilter, "all">, boolean>,
        };
      }),
    [cards, settings, library],
  );

  const stats = useMemo(() => {
    const calories = cards.map((c) => num(c.item.calories)).filter((n): n is number => n !== null);
    const protein = cards.map((c) => num(c.item.protein)).filter((n): n is number => n !== null);
    return {
      total: cards.length,
      hacks: cards.filter((c) => c.kind === "fast-hacks").length,
      recipes: cards.filter((c) => c.kind === "recipes").length,
      withCalories: calories.length,
      avgCalories: Math.round(average(calories)),
      avgProtein: average(protein),
      withProtein: protein.length,
    };
  }, [cards]);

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
  const round = "grid size-9 place-items-center rounded-full border border-border-default bg-white text-text-secondary hover:bg-navy-soft";

  const rowActions = (card: StudioCard) => (
    <div className="inline-flex items-center gap-2">
      <Link
        to={open(card)}
        aria-label={`Edit ${card.name}`}
        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border-default bg-white px-3 text-xs font-semibold text-brand-navy hover:bg-navy-soft"
      >
        <Icon name="pencilEdit" size={13} /> Edit
      </Link>
      <button type="button" onClick={() => exportJson(card)} aria-label={`Export ${card.name} JSON`} title="Export JSON" className={round}>
        <Icon name="download" size={14} />
      </button>
      <button type="button" onClick={() => setConfirm(card)} aria-label={`Delete ${card.name}`} title="Delete" className={cn(round, "hover:border-error-red hover:text-error-ink")}>
        <Icon name="trash" size={14} />
      </button>
    </div>
  );

  const seg = (on: boolean) =>
    cn("rounded-full px-3 py-1 text-xs font-medium transition", on ? "bg-white font-semibold text-brand-navy shadow-sm" : "text-text-secondary hover:text-brand-navy");

  return (
    <div className="flex w-full flex-col gap-5 pb-12">
      <div className="grid grid-cols-2 gap-4 tabular-nums lg:grid-cols-4">
        <Tile label="Food cards" value={stats.total} caption={`${stats.hacks} hacks · ${stats.recipes} recipes`} icon="storefront" dot />
        <Tile label="Avg Calories" value={stats.avgCalories} caption={`kcal per recorded dish · ${stats.withCalories} with data`} icon="fire" />
        <Tile label="Avg Protein" value={`${stats.avgProtein}g`} caption={`across ${stats.withProtein} cards with data`} icon="dumbbell" />
        <button type="button" onClick={onOpenLibrary} className="rounded-2xl text-left outline-none focus-visible:ring-2 focus-visible:ring-focus">
          <Tile label="Library Assets" value={library.images.length} caption="Open Library →" icon="bookmark" />
        </button>
      </div>

      <section aria-label="Content library" className="overflow-hidden rounded-2xl border border-border-default bg-white">
        <div className="flex flex-wrap items-center gap-3 border-b border-border-default px-5 py-3.5">
          <h2 className="inline-flex items-center gap-2 text-sm font-bold text-brand-navy">
            <span aria-hidden className="size-2 rounded-full bg-brand-navy" />
            Food cards
          </h2>
          <button
            type="button"
            aria-haspopup="dialog"
            onClick={() => setFiltering(true)}
            className="inline-flex h-10 items-center gap-2 rounded-full border border-text-secondary px-4 text-xs font-semibold text-brand-navy hover:bg-navy-soft"
          >
            <Icon name="filterSliders" size={14} /> Filters{kind !== "all" || filter !== "all" ? " · on" : ""}
          </button>
          {status === "ready" && <span className="text-xs text-text-secondary">{rows.length} shown</span>}
          <div className="flex w-full flex-wrap items-center gap-2.5 sm:ml-auto sm:w-auto">
            <input
              type="search"
              aria-label="Search cards"
              placeholder="Search dishes…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className={cn(FIELD, "h-11 min-w-0 flex-1 rounded-2xl border-text-secondary sm:w-60 sm:flex-none")}
            />
            <div role="group" aria-label="View" className="inline-flex shrink-0 rounded-full bg-[var(--admin-icon-well)] p-0.5">
              {(["table", "cards"] as const).map((v) => (
                <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)} className={cn(seg(view === v), "inline-flex items-center gap-1")}>
                  <Icon name={v === "table" ? "table" : "grid"} size={13} />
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
                <tr className="border-b border-border-divider bg-[var(--admin-icon-well)]/50 text-[11px] font-semibold uppercase tracking-wider text-text-secondary">
                  <th scope="col" className="px-5 py-3">Dish</th>
                  <th scope="col" className="px-3 py-3">Type</th>
                  <th scope="col" className="px-3 py-3">Restaurant / Tags</th>
                  <th scope="col" className="px-3 py-3">Nutrition</th>
                  <th scope="col" className="px-3 py-3">Content</th>
                  <th scope="col" className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-divider text-xs">
                {pg.pageItems.map(({ card }) => {
                  const img = String(card.item.imageUrl ?? "");
                  const cal = num(card.item.calories);
                  const tags = Array.isArray(card.item.goalTags) ? card.item.goalTags.map(String).slice(0, 2) : [];
                  const size = (v: unknown) => (Array.isArray(v) ? v.length : 0);
                  return (
                    <tr key={keyOf(card)} className="hover:bg-navy-soft/50">
                      <td className="px-5 py-3">
                        <div className="flex min-w-[190px] items-center gap-3">
                          {img ? (
                            <span className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-lg border border-border-default bg-white">
                              <AppImage src={img} alt="" className="size-full object-contain" />
                            </span>
                          ) : (
                            <button type="button" onClick={() => onPhoto(card)} aria-label={`Add a photo for ${card.name}`} title="Add a photo" className="grid size-10 shrink-0 place-items-center rounded-lg border border-border-default bg-white text-text-secondary hover:bg-navy-soft">
                              <Icon name="image" size={16} />
                            </button>
                          )}
                          <div className="min-w-0">
                            <Link to={open(card)} className="block max-w-72 truncate text-[13px] font-semibold text-text-primary hover:underline">
                              {card.name}
                            </Link>
                            {!!card.item.description && <div className="max-w-[260px] truncate text-[11px] text-text-secondary">{String(card.item.description)}</div>}
                          </div>
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-3 py-3">
                        <span className="rounded-full bg-accent-soft px-2.5 py-1 text-[11px] font-semibold text-accent-ink">{card.kind === "fast-hacks" ? "Fast-Food Hack" : "Recipe"}</span>
                      </td>
                      <td className="whitespace-nowrap px-3 py-3">
                        {card.kind === "fast-hacks" ? (
                          <span className="inline-flex items-center gap-2 font-medium text-text-primary">
                            <RestaurantLogo name={card.place} kind="fast-hacks" size="sm" />
                            {card.place || "—"}
                          </span>
                        ) : (
                          <span className="text-text-secondary">{tags.join(", ") || "—"}</span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 font-mono tabular-nums">
                        <span className="block font-semibold text-brand-navy">{cal !== null ? `${cal} kcal` : "Not calculated"}</span>
                        <span className="block text-[11px] text-text-secondary">
                          {cal !== null ? `${num(card.item.protein) ?? 0}P · ${num(card.item.carbs) ?? 0}C · ${num(card.item.fat) ?? 0}F` : "— · — · —"}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-text-secondary">
                        {size(card.item.ingredients)} ing · {size(card.item.steps)} steps
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">{rowActions(card)}</td>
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
                ["all", "All", stats.total],
                ["fast-hacks", "Fast-Food Hacks", stats.hacks],
                ["recipes", "Recipes", stats.recipes],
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
