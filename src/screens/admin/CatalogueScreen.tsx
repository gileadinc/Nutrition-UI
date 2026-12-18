"use client";

import { useMemo, useState } from "react";
import { AppImage } from "@/components/AppImage";
import { Dialog } from "@/components/Collections";
import { Icon } from "@/components/Icon";
import { adminApi, getErrorMessage, type AdminContentKind, type AdminItem } from "@/lib/api";
import { ROUTES } from "@/lib/constants/routes";
import { useApiResource } from "@/lib/hooks";
import { Link, useNavigate, useSearchParams } from "@/lib/nav";
import { fetchAllPages } from "@/lib/store/catalog";
import { toast } from "@/lib/store/toast";
import { cn } from "@/lib/utils";
import { entries, formatDate, statusOf, updatedAt, useCatalogue } from "./catalogue";
import { requirements } from "./checks";
import { CONTENT_TYPES, contentType, itemName, toFormValues, type ContentType } from "./contentTypes";
import { placeholderFor, useLibrary } from "./imageLibrary";
import { useAdminSettings } from "./settingsStore";
import { Button } from "./primitives";
import { SideSheet } from "./SideSheet";
import { BTN_DARK, BTN_LIGHT, FIELD, Loading, PageHeader, Pagination, StatusBadge, usePagination } from "./ui";

const LIST_KINDS: AdminContentKind[] = ["restaurants", "menu-items"];

type Filter = "all" | "attention" | "review" | "ready" | "live" | "noimage";

const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "attention", label: "Needs attention" },
  { id: "review", label: "In review" },
  { id: "ready", label: "Ready to publish" },
  { id: "live", label: "Live" },
  { id: "noimage", label: "Missing image" },
];

export function CatalogueScreen() {
  const [params, setParams] = useSearchParams();
  // Recipes and Fast Hacks live in ForkStudio (same route, no restaurants/menu-items type); this list is for the rest.
  const type = contentType(LIST_KINDS.includes(params.get("type") as AdminContentKind) ? params.get("type") : "restaurants");
  // Counts for the tabs and the overview strip.
  const all = useCatalogue();
  const waiting = all.data ? entries(all.data).filter((e) => statusOf(e.item) === "IN_REVIEW").length : null;
  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Restaurants & menu items"
        subtitle="Manage the restaurants and menu items that Fast Hacks are built on. Recipes and Fast Hacks are in Content."
        actions={
          <>
            <Link to={ROUTES.adminCatalogueNew(type.kind)} className={BTN_LIGHT}>
              <Icon name="plusSign" size={14} /> New {type.singular}
            </Link>
            <Link to={ROUTES.adminCatalogue} className={BTN_LIGHT}>
              Recipes &amp; Fast Hacks
            </Link>
            <Link to={`${ROUTES.adminCatalogue}?create=1`} className={BTN_DARK}>
              <Icon name="plusSign" size={14} /> Create content
            </Link>
          </>
        }
      />
      <p className="flex flex-wrap gap-x-2 rounded-xl border border-border-divider bg-[var(--admin-icon-well)] px-5 py-3 text-[13px] text-text-secondary">
        <span className="font-semibold text-brand-navy">Content overview</span>
        {waiting === null ? (
          <span>Counting what is waiting…</span>
        ) : waiting ? (
          <Link to={ROUTES.adminReview} className="hover:underline">
            {waiting} waiting for review
          </Link>
        ) : (
          <span>Nothing waiting for review</span>
        )}
      </p>
      <section aria-label="Content library" className="rounded-2xl border border-border-default bg-white">
        <div className="flex flex-wrap items-center justify-between gap-2 px-5 pt-5">
          <h2 className="text-lg type-display text-text-primary">Restaurants &amp; menu items</h2>
          <Link to={`${ROUTES.adminCatalogue}?view=library`} className="text-[13px] type-button text-brand-navy hover:underline">
            Media library ↗
          </Link>
        </div>
        <div role="tablist" aria-label="Content type" className="flex gap-5 overflow-x-auto border-b border-border-divider px-5 pt-3">
          {CONTENT_TYPES.filter((t) => LIST_KINDS.includes(t.kind)).map((t) => (
            <button
              key={t.kind}
              type="button"
              role="tab"
              aria-selected={t.kind === type.kind}
              onClick={() => setParams({ type: t.kind })}
              className={cn(
                "inline-flex shrink-0 items-center gap-2 border-b-2 pb-2.5 text-[13px]",
                t.kind === type.kind
                  ? "border-[var(--admin-indicator)] font-semibold text-brand-navy"
                  : "border-transparent text-text-secondary hover:text-text-primary",
              )}
            >
              {t.label}
              {all.data && (
                <span className="rounded-full bg-navy-soft px-1.5 text-[10px] font-semibold text-text-secondary">
                  {all.data[t.kind].length}
                </span>
              )}
            </button>
          ))}
        </div>
        <CatalogueList key={`${type.kind}|${params.get("q") ?? ""}`} type={type} initialSearch={params.get("q") ?? ""} />
      </section>
    </div>
  );
}

function CatalogueList({ type, initialSearch }: { type: ContentType; initialSearch: string }) {
  const navigate = useNavigate();
  const settings = useAdminSettings();
  const library = useLibrary();
  const [filter, setFilter] = useState<Filter>("all");
  const [search, setSearch] = useState(initialSearch);
  const [desc, setDesc] = useState(true);
  const [sheet, setSheet] = useState(false);
  /** Category, cuisine or restaurant, chosen in the Filters sheet. */
  const [group, setGroup] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [confirm, setConfirm] = useState<"delete" | null>(null);
  const [busy, setBusy] = useState(false);
  const list = useApiResource(
    () => fetchAllPages((page) => adminApi.list(type.kind, { page, limit: 100 })),
    [type.kind],
  );

  const tagged = useMemo(
    () =>
      (list.data?.items ?? []).map((item) => {
        const st = statusOf(item);
        const missing = requirements(type.kind, toFormValues(type, item), settings, !!placeholderFor(library, type.kind, item.id)).filter((r) => !r.met);
        return {
          item,
          name: itemName(type, item),
          tags: {
            attention: st === "REJECTED" || ((st === "DRAFT" || !st) && missing.length > 0),
            review: st === "IN_REVIEW",
            ready: st === "APPROVED",
            live: st === "PUBLISHED",
            noimage: !item.imageUrl,
          } as Record<Exclude<Filter, "all">, boolean>,
        };
      }),
    [list.data, type, settings, library],
  );

  const q = search.trim().toLowerCase();
  const groups = [...new Set(tagged.map((r) => groupOf(r.item)).filter(Boolean))].sort();
  const rows = tagged
    .filter((r) => (filter === "all" || r.tags[filter]) && (!q || r.name.toLowerCase().includes(q)) && (!group || groupOf(r.item) === group))
    .sort((a, b) => {
      const t = (updatedAt(a.item)?.getTime() ?? 0) - (updatedAt(b.item)?.getTime() ?? 0);
      return desc ? -t : t;
    });
  const count = (f: Filter) => (f === "all" ? tagged.length : tagged.filter((r) => r.tags[f]).length);
  const pg = usePagination(rows, `${filter}|${q}|${desc}|${group}`);
  // "Select all" covers the rows on this page; selections made on other pages are kept.
  const allOn = pg.pageItems.length > 0 && pg.pageItems.every((r) => selected.has(r.item.id));
  const groupLabel = type.kind === "restaurants" ? "Cuisine" : type.kind === "recipes" ? "Category" : "Restaurant";

  async function bulk(action: "review" | "delete") {
    setBusy(true);
    const ids = [...selected];
    const results = await Promise.allSettled(
      ids.map((id) =>
        action === "delete" ? adminApi.remove(type.kind, id) : adminApi.publish(type.kind, id, { status: "IN_REVIEW" }),
      ),
    );
    const failed = results.filter((r) => r.status === "rejected") as PromiseRejectedResult[];
    if (failed.length) toast.error(`${failed.length} of ${ids.length} failed: ${getErrorMessage(failed[0].reason)}`);
    else toast.success(action === "delete" ? `${ids.length} deleted` : `${ids.length} sent for review`);
    setSelected(new Set());
    setConfirm(null);
    setBusy(false);
    list.refetch();
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-3 px-5 py-4">
        <input
          type="search"
          aria-label={`Search ${type.label}`}
          placeholder="Search content…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className={cn(FIELD, "h-9 max-w-xs")}
        />
        <select
          aria-label="Filter"
          value={filter}
          onChange={(e) => setFilter(e.target.value as Filter)}
          className={cn(FIELD, "h-9 w-auto py-0")}
        >
          {FILTERS.map((f) => (
            <option key={f.id} value={f.id}>
              {f.label}
              {list.data ? ` (${count(f.id)})` : ""}
            </option>
          ))}
        </select>
        <Button variant="secondary" size="sm" onClick={() => setSheet(true)}>
          Filters{group ? " · 1" : ""}
        </Button>
        <span className="ml-auto text-xs text-text-secondary">
          {rows.length} {rows.length === 1 ? "item" : "items"}
        </span>
        {selected.size > 0 && (
          <div className="flex items-center gap-2">
            <span className="text-xs text-text-secondary">{selected.size} selected</span>
            <Button variant="secondary" size="sm" loading={busy} onClick={() => void bulk("review")}>
              Send to review
            </Button>
            <Button variant="danger" size="sm" disabled={busy} onClick={() => setConfirm("delete")}>
              Delete
            </Button>
          </div>
        )}
      </div>

      {list.error ? (
        <div className="px-5 pb-5">
          <p role="alert" className="text-sm text-error-ink">
            {list.error}
          </p>
          <Button variant="secondary" onClick={list.refetch} className="mt-3">
            Try again
          </Button>
        </div>
      ) : !list.data ? (
        <Loading />
      ) : rows.length === 0 ? (
        <div className="px-5 pb-8 text-center text-sm text-text-secondary">Nothing matches.</div>
      ) : (
        <div className="overflow-x-auto border-t border-border-divider">
          <table className="w-full min-w-[720px] text-left text-[13px]">
            <thead className="border-b border-border-divider bg-[var(--admin-icon-well)] text-xs text-text-secondary">
              <tr>
                <th className="w-10 py-3 pl-4">
                  <input
                    type="checkbox"
                    aria-label="Select all on this page"
                    checked={allOn}
                    onChange={() =>
                      setSelected((s) => {
                        const n = new Set(s);
                        for (const r of pg.pageItems) {
                          if (allOn) n.delete(r.item.id);
                          else n.add(r.item.id);
                        }
                        return n;
                      })
                    }
                  />
                </th>
                <th className="w-12" />
                <th className="py-3 font-medium">{type.nameKey === "title" ? "Title" : "Name"}</th>
                <th className="py-3 font-medium">{groupLabel}</th>
                <th className="py-3 font-medium">Status</th>
                <th className="py-3 font-medium">Photo status</th>
                <th className="py-3 pr-4 font-medium">
                  <button type="button" onClick={() => setDesc(!desc)} className="inline-flex items-center gap-1">
                    Updated <Icon name={desc ? "arrowDownSmall" : "arrowUpSmall"} size={12} />
                  </button>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-divider">
              {pg.pageItems.map(({ item, name }) => (
                <Row
                  key={item.id}
                  type={type}
                  item={item}
                  name={name}
                  checked={selected.has(item.id)}
                  onCheck={() =>
                    setSelected((s) => {
                      const n = new Set(s);
                      if (n.has(item.id)) n.delete(item.id);
                      else n.add(item.id);
                      return n;
                    })
                  }
                  onOpen={() => navigate(ROUTES.adminCatalogueItem(type.kind, item.id))}
                />
              ))}
            </tbody>
          </table>
        </div>
      )}
      {list.data && rows.length > 0 && (
        <div className="px-5 py-3">
          <Pagination p={pg} label={type.label.toLowerCase()} />
        </div>
      )}

      {sheet && (
        <SideSheet title="Filters" onClose={() => setSheet(false)}>
          <label className="block text-xs font-semibold text-text-primary">
            {groupLabel}
            <select value={group} onChange={(e) => setGroup(e.target.value)} className={cn(FIELD, "mt-1.5")}>
              <option value="">All</option>
              {groups.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </label>
          <div className="mt-5 flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setGroup("")}>
              Clear
            </Button>
            <Button onClick={() => setSheet(false)}>Done</Button>
          </div>
        </SideSheet>
      )}

      {confirm === "delete" && (
        <Dialog title={`Delete ${selected.size} ${selected.size === 1 ? type.singular : type.label.toLowerCase()}?`} role="alertdialog" onClose={() => setConfirm(null)} className="max-w-md">
          <p className="text-sm text-text-secondary">This removes them for everyone and cannot be undone.</p>
          <div className="mt-5 flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setConfirm(null)}>
              Cancel
            </Button>
            <Button variant="danger" loading={busy} onClick={() => void bulk("delete")}>
              Delete
            </Button>
          </div>
        </Dialog>
      )}
    </>
  );
}

const groupOf = (item: AdminItem) => String(item.category ?? item.restaurantName ?? item.cuisine ?? "");

function Row({
  type,
  item,
  name,
  checked,
  onCheck,
  onOpen,
}: {
  type: ContentType;
  item: AdminItem;
  name: string;
  checked: boolean;
  onCheck: () => void;
  onOpen: () => void;
}) {
  const library = useLibrary();
  const img = item.imageUrl || placeholderFor(library, type.kind, item.id)?.src;
  const second = groupOf(item) || "—";
  return (
    <tr className="hover:bg-navy-soft/50">
      <td className="py-2.5 pl-4">
        <input type="checkbox" aria-label={`Select ${name}`} checked={checked} onChange={onCheck} />
      </td>
      <td className="py-2">
        {img ? (
          <AppImage src={img} alt="" className="size-8 rounded-md object-cover" />
        ) : (
          <span className="grid size-8 place-items-center rounded-md bg-navy-soft text-text-secondary">
            <Icon name="image" size={14} />
          </span>
        )}
      </td>
      <td className="max-w-72 py-2.5">
        <button type="button" onClick={onOpen} className="truncate text-left font-medium text-text-primary hover:underline">
          {name}
        </button>
      </td>
      <td className="py-2.5 text-text-secondary">{second}</td>
      <td className="py-2.5">
        <StatusBadge status={item.status} />
      </td>
      <td className="py-2.5">
        {item.imageUrl ? (
          <span className="text-xs text-positive-ink">Added</span>
        ) : (
          <Link to={ROUTES.adminCatalogueItem(type.kind, item.id)} className="text-xs font-semibold text-brand-navy hover:underline">
            {img ? "Not published ↗" : "Needs photo ↗"}
          </Link>
        )}
      </td>
      <td className="py-2.5 pr-4 text-text-secondary">{formatDate(updatedAt(item))}</td>
    </tr>
  );
}
