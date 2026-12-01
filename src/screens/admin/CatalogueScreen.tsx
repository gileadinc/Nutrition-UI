"use client";

import { useMemo, useState } from "react";
import { AppImage } from "@/components/AppImage";
import { Dialog } from "@/components/Collections";
import { Icon } from "@/components/Icon";
import { adminApi, getErrorMessage, type AdminItem } from "@/lib/api";
import { ROUTES } from "@/lib/constants/routes";
import { useApiResource } from "@/lib/hooks";
import { Link, useNavigate, useSearchParams } from "@/lib/nav";
import { fetchAllPages } from "@/lib/store/catalog";
import { toast } from "@/lib/store/toast";
import { cn } from "@/lib/utils";
import { authorOf, formatDate, num, statusOf, updatedAt } from "./catalogue";
import { requirements } from "./checks";
import { CONTENT_TYPES, contentType, itemName, toFormValues, type ContentType } from "./contentTypes";
import { placeholderFor, useLibrary } from "./imageLibrary";
import { useAdminSettings } from "./settingsStore";
import { BTN_DANGER, BTN_DARK, BTN_LIGHT, CARD, Chip, FIELD, Loading, PageHeader, Pagination, StatusBadge, usePagination } from "./ui";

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
  const type = contentType(params.get("type"));
  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Catalogue"
        subtitle="Find and manage recipes, fast hacks, restaurants and menu items."
        actions={
          <Link to={ROUTES.adminCatalogueNew(type.kind)} className={BTN_DARK}>
            <Icon name="plusSign" size={14} /> New {type.singular}
          </Link>
        }
      />
      <div role="tablist" aria-label="Content type" className="flex flex-wrap gap-2">
        {CONTENT_TYPES.map((t) => (
          <Chip key={t.kind} on={t.kind === type.kind} onClick={() => setParams({ type: t.kind })}>
            {t.label}
          </Chip>
        ))}
      </div>
      <CatalogueList key={`${type.kind}|${params.get("q") ?? ""}`} type={type} initialSearch={params.get("q") ?? ""} />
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
  const rows = tagged
    .filter((r) => (filter === "all" || r.tags[filter]) && (!q || r.name.toLowerCase().includes(q)))
    .sort((a, b) => {
      const t = (updatedAt(a.item)?.getTime() ?? 0) - (updatedAt(b.item)?.getTime() ?? 0);
      return desc ? -t : t;
    });
  const count = (f: Filter) => (f === "all" ? tagged.length : tagged.filter((r) => r.tags[f]).length);
  const pg = usePagination(rows, `${filter}|${q}|${desc}`);
  // "Select all" covers the rows on this page; selections made on other pages are kept.
  const allOn = pg.pageItems.length > 0 && pg.pageItems.every((r) => selected.has(r.item.id));
  const hasMacros = type.fields.some((f) => f.key === "calories");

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
      <div className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <Chip key={f.id} on={filter === f.id} onClick={() => setFilter(f.id)} count={list.data ? count(f.id) : undefined}>
            {f.label}
          </Chip>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <input
          type="search"
          aria-label={`Search ${type.label}`}
          placeholder="Search title…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className={cn(FIELD, "h-9 max-w-xs")}
        />
        <span className="text-xs text-text-secondary">
          {rows.length} of {tagged.length}
        </span>
        {selected.size > 0 && (
          <div className="ml-auto flex items-center gap-2">
            <span className="text-xs text-text-secondary">{selected.size} selected</span>
            <button type="button" disabled={busy} onClick={() => void bulk("review")} className={cn(BTN_LIGHT, "h-8 text-xs")}>
              Send to review
            </button>
            <button type="button" disabled={busy} onClick={() => setConfirm("delete")} className={cn(BTN_DANGER, "h-8 text-xs")}>
              Delete
            </button>
          </div>
        )}
      </div>

      {list.error ? (
        <div className={CARD}>
          <p role="alert" className="text-sm text-error-ink">
            {list.error}
          </p>
          <button type="button" onClick={list.refetch} className={cn(BTN_LIGHT, "mt-3")}>
            Try again
          </button>
        </div>
      ) : !list.data ? (
        <Loading />
      ) : rows.length === 0 ? (
        <div className={cn(CARD, "text-center text-sm text-text-secondary")}>Nothing matches.</div>
      ) : (
        <div className={cn(CARD, "overflow-x-auto p-0")}>
          <table className="w-full min-w-[760px] text-left text-[13px]">
            <thead className="border-b border-border-divider text-xs text-text-secondary">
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
                <th className="py-3 font-medium">{type.kind === "restaurants" ? "Cuisine" : type.kind === "recipes" ? "Category" : "Restaurant"}</th>
                {hasMacros && <th className="py-3 text-right font-medium">Calories</th>}
                <th className="py-3 pl-6 font-medium">Status</th>
                <th className="py-3 font-medium">
                  <button type="button" onClick={() => setDesc(!desc)} className="inline-flex items-center gap-1">
                    Updated <Icon name={desc ? "arrowDownSmall" : "arrowUpSmall"} size={12} />
                  </button>
                </th>
                <th className="py-3 font-medium">Author</th>
                <th className="py-3 pr-4 text-right font-medium">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-divider">
              {pg.pageItems.map(({ item, name }) => (
                <Row
                  key={item.id}
                  type={type}
                  item={item}
                  name={name}
                  hasMacros={hasMacros}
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
      {list.data && rows.length > 0 && <Pagination p={pg} label={type.label.toLowerCase()} />}

      {confirm === "delete" && (
        <Dialog title={`Delete ${selected.size} ${selected.size === 1 ? type.singular : type.label.toLowerCase()}?`} role="alertdialog" onClose={() => setConfirm(null)} className="max-w-md">
          <p className="text-sm text-text-secondary">This removes them for everyone and cannot be undone.</p>
          <div className="mt-5 flex justify-end gap-2">
            <button type="button" onClick={() => setConfirm(null)} className={BTN_LIGHT}>
              Cancel
            </button>
            <button type="button" disabled={busy} onClick={() => void bulk("delete")} className={BTN_DANGER}>
              Delete
            </button>
          </div>
        </Dialog>
      )}
    </>
  );
}

function Row({
  type,
  item,
  name,
  hasMacros,
  checked,
  onCheck,
  onOpen,
}: {
  type: ContentType;
  item: AdminItem;
  name: string;
  hasMacros: boolean;
  checked: boolean;
  onCheck: () => void;
  onOpen: () => void;
}) {
  const library = useLibrary();
  const img = item.imageUrl || placeholderFor(library, type.kind, item.id)?.src;
  const second = String(item.category ?? item.restaurantName ?? item.cuisine ?? "") || "—";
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
      {hasMacros && <td className="py-2.5 text-right tabular-nums text-text-primary">{num(item.calories) ?? "—"}</td>}
      <td className="py-2.5 pl-6">
        <StatusBadge status={item.status} />
      </td>
      <td className="py-2.5 text-text-secondary">{formatDate(updatedAt(item))}</td>
      <td className="py-2.5 text-text-secondary">{authorOf(item)}</td>
      <td className="py-2.5 pr-4 text-right">
        <button type="button" onClick={onOpen} className="text-xs type-button text-brand-navy">
          Open →
        </button>
      </td>
    </tr>
  );
}
