"use client";

import { useState } from "react";
import { AppImage } from "@/components/AppImage";
import { Dialog } from "@/components/Collections";
import { ROUTES } from "@/lib/constants/routes";
import { Link } from "@/lib/nav";
import { toast } from "@/lib/store/toast";
import { cn } from "@/lib/utils";
import { entries, useCatalogue } from "../catalogue";
import { removeImage, updateImage, useLibrary } from "../imageLibrary";
import { Button } from "../primitives";
import { SideSheet } from "../SideSheet";
import { FIELD, Pagination, usePagination } from "../ui";

type Source = "uploaded" | "generated" | "catalogue";
const SOURCE_LABEL: Record<Source, string> = { uploaded: "Uploaded", generated: "Generated", catalogue: "In catalogue" };

interface Tile {
  id: string;
  source: Source;
  src: string;
  title: string;
  alt: string;
  createdAt: number;
  uses: { name: string; to: string }[];
}

export function MediaLibrary({ selecting, onSelectingChange }: { selecting: boolean; onSelectingChange: (v: boolean) => void }) {
  const library = useLibrary();
  const cat = useCatalogue();
  const [q, setQ] = useState("");
  const [source, setSource] = useState<"all" | Source>("all");
  const [usage, setUsage] = useState<"all" | "used" | "unused">("all");
  const [newest, setNewest] = useState(true);
  const [filtering, setFiltering] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const [confirm, setConfirm] = useState<string[] | null>(null);

  const all = cat.data ? entries(cat.data) : [];
  const link = (e: (typeof all)[number]) => ({ name: e.name, to: ROUTES.adminCatalogueItem(e.kind, e.item.id) });
  const saved: Tile[] = library.images.map((i) => ({
    id: i.id,
    source: i.source,
    src: i.src,
    title: i.title,
    alt: i.alt,
    createdAt: i.createdAt,
    uses: all.filter((e) => library.links[`${e.kind}:${e.item.id}`] === i.id).map(link),
  }));
  // Pictures already on catalogue items are shown so they can be found again; they are changed on the item.
  const hosted: Tile[] = all
    .filter((e) => typeof e.item.imageUrl === "string" && e.item.imageUrl)
    .map((e) => ({
      id: `catalogue:${e.kind}:${e.item.id}`,
      source: "catalogue",
      src: String(e.item.imageUrl),
      title: e.name,
      alt: e.name,
      createdAt: Date.parse(String(e.item.updatedAt ?? e.item.createdAt ?? "")) || 0,
      uses: [link(e)],
    }));
  const tiles = [...saved, ...hosted];
  const shown = tiles
    .filter(
      (t) =>
        (source === "all" || t.source === source) &&
        (usage === "all" || (usage === "used") === t.uses.length > 0) &&
        `${t.title} ${t.alt}`.toLowerCase().includes(q.trim().toLowerCase()),
    )
    .sort((a, b) => (newest ? b.createdAt - a.createdAt : a.createdAt - b.createdAt));
  const pg = usePagination(shown, `${q}|${source}|${usage}|${newest}`, 24);
  const current = tiles.find((t) => t.id === open);
  const active = Number(source !== "all") + Number(usage !== "all");

  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  const stopSelecting = () => {
    setPicked([]);
    onSelectingChange(false);
  };
  const remove = (ids: string[]) => {
    ids.forEach(removeImage);
    toast.success(`Deleted ${ids.length} image${ids.length === 1 ? "" : "s"}.`);
    setConfirm(null);
    setOpen(null);
    stopSelecting();
  };

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <input type="search" aria-label="Search images" placeholder="Search images" value={q} onChange={(e) => setQ(e.target.value)} className={cn(FIELD, "h-9 max-w-xs")} />
        <Button variant="secondary" size="sm" icon="filterSliders" onClick={() => setFiltering(true)}>
          Filters{active ? ` (${active})` : ""}
        </Button>
        <select aria-label="Sort" value={newest ? "new" : "old"} onChange={(e) => setNewest(e.target.value === "new")} className={cn(FIELD, "h-9 w-32 py-0")}>
          <option value="new">Newest</option>
          <option value="old">Oldest</option>
        </select>
        <span className="ml-auto text-xs text-text-secondary">{shown.length} images</span>
      </div>

      {selecting && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl bg-navy-100 px-4 py-2.5 text-xs text-text-secondary">
          <span>
            <b className="text-text-primary">{picked.length}</b> selected. Catalogue pictures can’t be deleted here.
          </span>
          <button type="button" onClick={stopSelecting} className="ml-auto underline">
            Done
          </button>
          <Button size="sm" variant="secondary" icon="trash" disabled={!picked.length} onClick={() => setConfirm(picked)}>
            Delete selected
          </Button>
        </div>
      )}

      {cat.error && (
        <p role="alert" className="text-xs text-error-ink">
          {cat.error}
        </p>
      )}
      {shown.length === 0 ? (
        <div className="rounded-2xl border border-border-default bg-white p-8 text-center text-sm text-text-secondary">
          {!cat.data && !cat.error ? "Loading images…" : tiles.length ? "No images match these filters." : "No images yet. Upload one, or generate some."}
        </div>
      ) : (
        <ul className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
          {pg.pageItems.map((t) => {
            const deletable = t.source !== "catalogue";
            return (
              <li key={t.id} className="rounded-xl border border-border-default bg-white p-1.5">
                <button
                  type="button"
                  aria-label={selecting ? `Select ${t.title}` : `Open ${t.title}`}
                  aria-pressed={selecting ? picked.includes(t.id) : undefined}
                  disabled={selecting && !deletable}
                  onClick={() => (selecting ? toggle(t.id) : setOpen(t.id))}
                  className={cn("block w-full rounded-lg disabled:opacity-40", selecting && picked.includes(t.id) && "ring-2 ring-[var(--admin-selected)]")}
                >
                  <AppImage src={t.src} alt={t.alt} className="aspect-[4/3] w-full rounded-lg object-cover" />
                </button>
                <p className="mt-1.5 flex items-center gap-2 px-0.5 text-[11px] text-text-secondary">
                  <span className="rounded border border-border-default px-1.5 py-0.5 font-semibold text-text-primary">{SOURCE_LABEL[t.source]}</span>
                  {t.uses.length ? `Used by ${t.uses.length}` : "Unused"}
                </p>
              </li>
            );
          })}
        </ul>
      )}
      {shown.length > 0 && <Pagination p={pg} label="images" />}
      <p className="text-[11px] text-text-secondary">Uploaded and generated images are kept in this browser only, not shared between machines or people.</p>

      {filtering && (
        <SideSheet title="Filter images" onClose={() => setFiltering(false)}>
          <label className="block text-xs font-semibold text-text-primary">
            Source
            <select value={source} onChange={(e) => setSource(e.target.value as typeof source)} className={cn(FIELD, "mt-1")}>
              <option value="all">All sources</option>
              {Object.entries(SOURCE_LABEL).map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          </label>
          <label className="mt-3 block text-xs font-semibold text-text-primary">
            Usage
            <select value={usage} onChange={(e) => setUsage(e.target.value as typeof usage)} className={cn(FIELD, "mt-1")}>
              <option value="all">Used and unused</option>
              <option value="used">Used</option>
              <option value="unused">Unused</option>
            </select>
          </label>
          <div className="mt-5 flex justify-between">
            <Button variant="ghost" onClick={() => { setSource("all"); setUsage("all"); }}>
              Clear filters
            </Button>
            <Button onClick={() => setFiltering(false)}>Show {shown.length} images</Button>
          </div>
        </SideSheet>
      )}

      {current && !confirm && <Details key={current.id} tile={current} onClose={() => setOpen(null)} onDelete={() => setConfirm([current.id])} />}

      {confirm && (
        <Dialog title={confirm.length === 1 ? "Delete this image?" : `Delete ${confirm.length} images?`} role="alertdialog" onClose={() => setConfirm(null)} className="max-w-md">
          <p className="text-sm text-text-secondary">
            {confirm.some((id) => tiles.find((t) => t.id === id)?.uses.length)
              ? "Some are used as placeholders; those items will go back to having no image."
              : "This removes them from this browser. It can’t be undone."}
          </p>
          <div className="mt-5 flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setConfirm(null)}>
              Cancel
            </Button>
            <Button onClick={() => remove(confirm)}>Delete</Button>
          </div>
        </Dialog>
      )}
    </>
  );
}

function Details({ tile, onClose, onDelete }: { tile: Tile; onClose: () => void; onDelete: () => void }) {
  const [alt, setAlt] = useState(tile.alt);
  const editable = tile.source !== "catalogue";
  return (
    <SideSheet title="Image details" onClose={onClose}>
      <AppImage src={tile.src} alt={tile.alt} className="aspect-[4/3] w-full rounded-xl object-cover" />
      <dl className="mt-3 grid grid-cols-[88px_1fr] gap-y-1.5 text-xs">
        <dt className="text-text-secondary">Name</dt>
        <dd className="text-text-primary">{tile.title}</dd>
        <dt className="text-text-secondary">Source</dt>
        <dd className="text-text-primary">{SOURCE_LABEL[tile.source]}</dd>
        {tile.createdAt > 0 && (
          <>
            <dt className="text-text-secondary">{editable ? "Added" : "Updated"}</dt>
            <dd className="text-text-primary">{new Date(tile.createdAt).toLocaleDateString()}</dd>
          </>
        )}
        <dt className="text-text-secondary">Used by</dt>
        <dd>
          {tile.uses.length ? (
            tile.uses.map((u) => (
              <Link key={u.to} to={u.to} className="block font-semibold text-brand-navy underline">
                {u.name}
              </Link>
            ))
          ) : (
            <span className="text-text-primary">Nothing yet</span>
          )}
        </dd>
      </dl>
      {editable ? (
        <>
          <label className="mt-4 block text-xs font-semibold text-text-primary">
            Alt text
            <textarea rows={2} value={alt} onChange={(e) => setAlt(e.target.value)} className={cn(FIELD, "mt-1")} />
          </label>
          <div className="mt-4 flex flex-wrap justify-between gap-2">
            <Button variant="ghost" icon="trash" onClick={onDelete}>
              Delete image
            </Button>
            <Button
              disabled={!alt.trim() || alt === tile.alt}
              onClick={() => {
                updateImage(tile.id, { alt: alt.trim() });
                toast.success("Alt text saved");
              }}
            >
              Save alt text
            </Button>
          </div>
        </>
      ) : (
        <p className="mt-4 text-xs text-text-secondary">This picture belongs to a catalogue item. Change it from the item.</p>
      )}
    </SideSheet>
  );
}
