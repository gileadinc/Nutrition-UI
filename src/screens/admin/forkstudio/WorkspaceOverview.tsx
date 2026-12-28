"use client";

import { useMemo, useState } from "react";
import { AppImage } from "@/components/AppImage";
import { Dialog } from "@/components/Collections";
import { Icon, type IconName } from "@/components/Icon";
import { adminApi, getErrorMessage } from "@/lib/api";
import { ROUTES } from "@/lib/constants/routes";
import { Link } from "@/lib/nav";
import { toast } from "@/lib/store/toast";
import { cn } from "@/lib/utils";
import { formatDate, updatedAt } from "../catalogue";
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
        {dot && <span aria-hidden className="size-2 rounded-full bg-teal-action" />}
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
  const [kind, setKind] = useState<KindFilter>(initialKind);
  const [filter, setFilter] = useState<StatusFilter>("all");
  const [search, setSearch] = useState(initialSearch);
  const [view, setView] = useState<"table" | "cards">("table");
  const [desc, setDesc] = useState(true);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [confirm, setConfirm] = useState<StudioCard[] | null>(null);
  const [busy, setBusy] = useState(false);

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
    const live = cards.filter((c) => c.status === "PUBLISHED");
    const calories = cards.map((c) => num(c.item.calories)).filter((n): n is number => n !== null);
    const protein = cards.map((c) => num(c.item.protein)).filter((n): n is number => n !== null);
    return {
      total: cards.length,
      hacks: cards.filter((c) => c.kind === "fast-hacks").length,
      recipes: cards.filter((c) => c.kind === "recipes").length,
      live: live.length,
      liveHacks: live.filter((c) => c.kind === "fast-hacks").length,
      liveRecipes: live.filter((c) => c.kind === "recipes").length,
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
      return desc ? -t : t;
    });
  const pg = usePagination(rows, `${kind}|${filter}|${q}|${desc}|${view}`, view === "cards" ? 10 : 10);
  const count = (f: StatusFilter) => (f === "all" ? tagged.length : tagged.filter((r) => r.tags[f]).length);
  const allOn = pg.pageItems.length > 0 && pg.pageItems.every((r) => selected.has(keyOf(r.card)));
  const toggle = (card: StudioCard) =>
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(keyOf(card))) n.delete(keyOf(card));
      else n.add(keyOf(card));
      return n;
    });
  const chosen = tagged.map((r) => r.card).filter((c) => selected.has(keyOf(c)));

  const pickKind = (k: KindFilter) => {
    setKind(k);
    onKindChange?.(k);
  };

  async function run(action: "review" | "delete", list: StudioCard[]) {
    setBusy(true);
    const results = await Promise.allSettled(
      list.map((c) => (action === "delete" ? adminApi.remove(c.kind, c.item.id) : adminApi.publish(c.kind, c.item.id, { status: "IN_REVIEW" }))),
    );
    const failed = results.filter((r) => r.status === "rejected") as PromiseRejectedResult[];
    if (failed.length) toast.error(`${failed.length} of ${list.length} failed: ${getErrorMessage(failed[0].reason)}`);
    else toast.success(action === "delete" ? (list.length === 1 ? `Deleted “${list[0].name}”` : `${list.length} deleted`) : `${list.length} sent for review`);
    setSelected(new Set());
    setConfirm(null);
    setBusy(false);
    refetch();
  }

  const open = (c: StudioCard) => ROUTES.adminCatalogueItem(c.kind, c.item.id);
  const photoLabel = (c: StudioCard) => (c.item.imageUrl ? "Added" : "Needs photo");

  const rowActions = (card: StudioCard) => (
    <div className="inline-flex items-center gap-1.5">
      <Link
        to={open(card)}
        aria-label={`Edit ${card.name}`}
        className="inline-flex h-7 items-center gap-1 rounded-full border border-border-default bg-white px-2.5 text-[11px] font-medium text-brand-navy hover:bg-navy-soft"
      >
        <Icon name="pencilEdit" size={12} /> Edit
      </Link>
      <button
        type="button"
        onClick={() => onPhoto(card)}
        aria-label={`Open the Image Studio for ${card.name}`}
        title="Image Studio"
        className="grid size-7 place-items-center rounded-full border border-border-default bg-white text-text-secondary hover:bg-navy-soft"
      >
        <Icon name="camera" size={13} />
      </button>
      <button
        type="button"
        onClick={() => exportJson(card)}
        aria-label={`Export ${card.name} JSON`}
        title="Export JSON"
        className="grid size-7 place-items-center rounded-full border border-border-default bg-white text-text-secondary hover:bg-navy-soft"
      >
        <Icon name="cloudUpload" size={13} />
      </button>
      <button
        type="button"
        onClick={() => setConfirm([card])}
        aria-label={`Delete ${card.name}`}
        title="Delete"
        className="grid size-7 place-items-center rounded-full border border-border-default bg-white text-text-secondary hover:border-error-red hover:text-error-ink"
      >
        <Icon name="trash" size={13} />
      </button>
    </div>
  );

  const seg = (on: boolean) =>
    cn("rounded-full px-3 py-1 text-xs font-medium transition", on ? "bg-white font-semibold text-brand-navy shadow-sm" : "text-text-secondary hover:text-brand-navy");

  return (
    <div className="flex w-full flex-col gap-5 pb-12">
      <div className="grid grid-cols-2 gap-4 tabular-nums lg:grid-cols-4">
        <Tile label="Live on App" value={stats.live} caption={`${stats.liveHacks} hacks · ${stats.liveRecipes} recipes`} icon="restaurant" dot />
        <Tile label="Avg Calories" value={stats.avgCalories} caption="kcal per dish" icon="fire" />
        <Tile label="Avg Protein" value={`${stats.avgProtein}g`} caption={`across ${stats.withProtein} cards`} icon="dumbbell" />
        <button type="button" onClick={onOpenLibrary} className="rounded-2xl text-left outline-none focus-visible:ring-2 focus-visible:ring-focus">
          <Tile label="Library Assets" value={library.images.length} caption="Open Library →" icon="folder" />
        </button>
      </div>

      <section aria-label="Content library" className="overflow-hidden rounded-2xl border border-border-default bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-default px-5 py-3.5">
          <h2 className="inline-flex items-center gap-2 text-sm font-bold text-brand-navy">
            <span aria-hidden className="size-2 rounded-full bg-teal-action" />
            Foods on App
          </h2>
          <div role="group" aria-label="Type" className="inline-flex rounded-full bg-[var(--admin-icon-well)] p-0.5">
            {(
              [
                ["all", `All (${stats.total})`],
                ["fast-hacks", `Fast-Food Hacks (${stats.hacks})`],
                ["recipes", `Recipes (${stats.recipes})`],
              ] as const
            ).map(([id, label]) => (
              <button key={id} type="button" aria-pressed={kind === id} onClick={() => pickKind(id)} className={seg(kind === id)}>
                {label}
              </button>
            ))}
          </div>
          <div className="flex w-full flex-wrap items-center gap-2.5 sm:w-auto">
            <input
              type="search"
              aria-label="Search cards"
              placeholder="Search dishes…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className={cn(FIELD, "h-9 min-w-0 flex-1 sm:w-60 sm:flex-none")}
            />
            <select aria-label="Status" value={filter} onChange={(e) => setFilter(e.target.value as StatusFilter)} className={cn(FIELD, "h-9 w-auto py-0")}>
              {STATUS_FILTERS.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.label}
                  {status === "ready" ? ` (${count(f.id)})` : ""}
                </option>
              ))}
            </select>
            <div role="group" aria-label="View" className="inline-flex shrink-0 rounded-full bg-[var(--admin-icon-well)] p-0.5">
              {(["table", "cards"] as const).map((v) => (
                <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)} className={cn(seg(view === v), "inline-flex items-center gap-1")}>
                  <Icon name={v === "table" ? "task" : "tabRecipes"} size={13} />
                  {v === "table" ? "Table" : "Cards"}
                </button>
              ))}
            </div>
          </div>
        </div>

        {chosen.length > 0 && (
          <div role="region" aria-label="Selected cards" className="flex flex-wrap items-center gap-2 border-b border-border-divider bg-[var(--admin-icon-well)] px-5 py-2">
            <span className="text-xs font-semibold text-brand-navy">{chosen.length} selected</span>
            <Button variant="secondary" size="sm" loading={busy} onClick={() => void run("review", chosen)}>
              Send to review
            </Button>
            <Button variant="danger" size="sm" disabled={busy} onClick={() => setConfirm(chosen)}>
              Delete
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setSelected(new Set())}>
              Clear
            </Button>
          </div>
        )}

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
          <Loading />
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
                  <th scope="col" className="w-10 py-3 pl-4">
                    <input
                      type="checkbox"
                      aria-label="Select all on this page"
                      checked={allOn}
                      onChange={() =>
                        setSelected((s) => {
                          const n = new Set(s);
                          for (const r of pg.pageItems) {
                            if (allOn) n.delete(keyOf(r.card));
                            else n.add(keyOf(r.card));
                          }
                          return n;
                        })
                      }
                    />
                  </th>
                  <th scope="col" className="px-3 py-3">Dish</th>
                  <th scope="col" className="px-3 py-3">Type</th>
                  <th scope="col" className="px-3 py-3">Restaurant / Category</th>
                  <th scope="col" className="px-3 py-3">Nutrition</th>
                  <th scope="col" className="px-3 py-3">Status</th>
                  <th scope="col" className="px-3 py-3">Photo</th>
                  <th scope="col" className="px-3 py-3" aria-sort={desc ? "descending" : "ascending"}>
                    <button type="button" onClick={() => setDesc(!desc)} className="inline-flex items-center gap-1 uppercase">
                      Updated <Icon name={desc ? "arrowDownSmall" : "arrowUpSmall"} size={12} />
                    </button>
                  </th>
                  <th scope="col" className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-divider text-xs">
                {pg.pageItems.map(({ card }) => {
                  const img = String(card.item.imageUrl ?? "");
                  const cal = num(card.item.calories);
                  return (
                    <tr key={keyOf(card)} className="hover:bg-navy-soft/50">
                      <td className="py-3 pl-4">
                        <input type="checkbox" aria-label={`Select ${card.name}`} checked={selected.has(keyOf(card))} onChange={() => toggle(card)} />
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex min-w-[190px] items-center gap-3">
                          <span className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-lg border border-border-default bg-white text-text-secondary">
                            {img ? <AppImage src={img} alt="" className="size-full object-contain" /> : <Icon name="image" size={16} />}
                          </span>
                          <div className="min-w-0">
                            <Link to={open(card)} className="block max-w-64 truncate text-[13px] font-semibold text-text-primary hover:underline">
                              {card.name}
                            </Link>
                            {!!card.item.description && <div className="max-w-[240px] truncate text-[11px] text-text-secondary">{String(card.item.description)}</div>}
                          </div>
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-3 py-3">
                        <span className={cn("rounded-full px-2.5 py-0.5 text-[11px] font-semibold", card.kind === "fast-hacks" ? "bg-brand-teal-soft text-positive-ink" : "bg-accent-soft text-accent-ink")}>
                          {card.kind === "fast-hacks" ? "Fast-Food Hack" : "Recipe"}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-3 py-3">
                        {card.kind === "fast-hacks" ? (
                          <span className="inline-flex items-center gap-2 font-medium text-text-primary">
                            <RestaurantLogo name={card.place} kind="fast-hacks" size="sm" />
                            {card.place || "—"}
                          </span>
                        ) : (
                          <span className="text-text-secondary">{card.place || "—"}</span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 tabular-nums">
                        {cal !== null ? (
                          <>
                            <span className="font-semibold text-brand-navy">{cal} kcal</span>
                            <span className="ml-1.5 text-[11px] text-text-secondary">
                              {num(card.item.protein) ?? 0}P · {num(card.item.carbs) ?? 0}C · {num(card.item.fat) ?? 0}F
                            </span>
                          </>
                        ) : (
                          <span className="text-text-secondary">{card.kind === "fast-hacks" ? "On menu item" : "—"}</span>
                        )}
                      </td>
                      <td className="px-3 py-3">
                        <StatusBadge status={card.item.status} />
                      </td>
                      <td className="whitespace-nowrap px-3 py-3">
                        {img ? (
                          <span className="text-positive-ink">{photoLabel(card)}</span>
                        ) : (
                          <button type="button" onClick={() => onPhoto(card)} className="font-semibold text-brand-navy hover:underline">
                            Needs photo ↗
                          </button>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-text-secondary">{formatDate(updatedAt(card.item))}</td>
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

      {confirm && (
        <Dialog
          title={confirm.length === 1 ? `Delete “${confirm[0].name}”?` : `Delete ${confirm.length} cards?`}
          role="alertdialog"
          onClose={() => setConfirm(null)}
          className="max-w-md"
        >
          <p className="text-sm text-text-secondary">This removes {confirm.length === 1 ? "it" : "them"} for everyone and cannot be undone.</p>
          <div className="mt-5 flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setConfirm(null)}>
              Cancel
            </Button>
            <Button variant="danger" loading={busy} onClick={() => void run("delete", confirm)}>
              Delete
            </Button>
          </div>
        </Dialog>
      )}
    </div>
  );
}
