"use client";

import { useMemo, useState } from "react";
import { AppImage } from "@/components/AppImage";
import { Icon } from "@/components/Icon";
import { ROUTES } from "@/lib/constants/routes";
import { Link } from "@/lib/nav";
import { toast } from "@/lib/store/toast";
import { cn } from "@/lib/utils";
import { entries, useCatalogue } from "../catalogue";
import { removeImage, updateImage, useLibrary } from "../imageLibrary";
import { Button, EmptyState, Input, Notice, Select, Textarea } from "../primitives";
import { Pagination, usePagination } from "../ui";
import { ImageStudioDrawer } from "./ImageStudioDrawer";
import { buildTiles, filterTiles, type LibraryTile, type TileBucket } from "./libraryTiles";
import { StudioModal } from "./StudioModal";
import { UploadPhotoModal } from "./UploadPhotoModal";

const FILTERS: { id: "all" | TileBucket; label: string }[] = [
  { id: "all", label: "All" },
  { id: "fast_hack", label: "Fast Hacks" },
  { id: "recipe", label: "Recipes" },
  { id: "library", label: "General library" },
];
const ORIGIN: Record<LibraryTile["origin"], string> = { uploaded: "Uploaded", generated: "Generated", catalogue: "On a dish" };

/**
 * The media library: photos generated in the Image Studio or uploaded (kept in this browser), plus the pictures
 * already on catalogue items. Search, filter, use a photo for a dish, edit one in the studio, upload.
 */
export function LibraryView({
  open,
  onClose,
  onUsePhoto,
}: {
  open: boolean;
  onClose: () => void;
  onUsePhoto?: (photo: { imageUrl: string; filename?: string }) => void;
}) {
  const library = useLibrary();
  const cat = useCatalogue();
  const [query, setQuery] = useState("");
  const [bucket, setBucket] = useState<"all" | TileBucket>("all");
  const [newest, setNewest] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [detail, setDetail] = useState<string | null>(null);
  const [editing, setEditing] = useState<LibraryTile | null>(null);

  const tiles = useMemo(() => buildTiles(library, cat.data ? entries(cat.data) : []), [library, cat.data]);
  const shown = useMemo(() => filterTiles(tiles, { bucket, query, newest }), [tiles, bucket, query, newest]);
  const pg = usePagination(shown, `${bucket}|${query}|${newest}`, 12);
  const current = tiles.find((t) => t.id === detail) ?? null;
  const counts = (id: "all" | TileBucket) => (id === "all" ? tiles.length : tiles.filter((t) => t.bucket === id).length);

  if (!open) return null;

  function pickPhoto(t: LibraryTile) {
    if (!onUsePhoto) return;
    onUsePhoto({ imageUrl: t.src, filename: t.title.split(" · ")[0] });
    onClose();
  }

  return (
    <>
      <StudioModal
        title="Studio Library"
        icon="bookmark"
        size="lg"
        onClose={onClose}
        initialFocus="#library-search"
        actions={
          <Button size="sm" icon="cloudUpload" onClick={() => setUploading(true)}>
            Upload
          </Button>
        }
      >
        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border-default pb-4">
            <div>
              <h3 className="text-lg font-bold text-brand-navy">Library and assigned photos</h3>
              <p className="text-xs text-text-secondary">Photos saved from the Image Studio or uploaded, and the pictures already on your recipes and Fast Hacks.</p>
            </div>
            <div role="group" aria-label="Filter photos" className="inline-flex flex-wrap gap-1 rounded-full bg-[var(--admin-icon-well)] p-1">
              {FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  aria-pressed={bucket === f.id}
                  onClick={() => setBucket(f.id)}
                  className={cn("rounded-full px-3 py-1.5 text-xs font-semibold", bucket === f.id ? "bg-[var(--admin-selected)] text-[var(--admin-on-selected)]" : "text-brand-navy hover:bg-white")}
                >
                  {f.label} <span className={bucket === f.id ? "text-white/80" : "text-text-secondary"}>{counts(f.id)}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Input id="library-search" type="search" aria-label="Search photos" placeholder="Search by name, alt text or dish" value={query} onChange={(e) => setQuery(e.target.value)} className="h-9 max-w-xs" />
            <Select aria-label="Sort" value={newest ? "new" : "old"} onChange={(e) => setNewest(e.target.value === "new")} className="h-9 !w-32 py-0">
              <option value="new">Newest</option>
              <option value="old">Oldest</option>
            </Select>
            <span role="status" className="ml-auto text-xs text-text-secondary">
              {shown.length} photo{shown.length === 1 ? "" : "s"}
            </span>
          </div>

          {cat.error && (
            <Notice tone="warning" title="Catalogue photos unavailable">
              {cat.error} Photos saved in this browser are still shown.
            </Notice>
          )}

          {shown.length === 0 ? (
            !cat.data && !cat.error ? (
              <p role="status" className="py-10 text-center text-sm text-text-secondary">
                Loading photos…
              </p>
            ) : tiles.length === 0 ? (
              <EmptyState
                kind="empty"
                icon="image"
                title="No photos yet"
                description="Generate a dish in the Image Studio and choose Save to library, or upload a photo."
                actions={
                  <Button size="sm" icon="cloudUpload" onClick={() => setUploading(true)}>
                    Upload a photo
                  </Button>
                }
              />
            ) : (
              <EmptyState
                kind="filtered"
                title="No photos match"
                description="Try a different search or filter."
                actions={
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      setQuery("");
                      setBucket("all");
                    }}
                  >
                    Clear filters
                  </Button>
                }
              />
            )
          ) : (
            <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3" aria-label="Photos">
              {pg.pageItems.map((t) => (
                <li key={t.id} className="flex flex-col justify-between gap-3 rounded-2xl border border-border-default bg-white p-4 transition-colors hover:border-brand-navy">
                  <div>
                    <div className="relative aspect-square w-full overflow-hidden rounded-xl border border-border-default bg-white">
                      <AppImage src={t.src} alt={t.alt || t.title} className="size-full object-contain" />
                      <span className="absolute left-2.5 top-2.5 inline-flex items-center gap-1 rounded-md bg-[var(--admin-icon-well)] px-2 py-0.5 text-[10px] font-semibold text-brand-navy">
                        <Icon name={t.bucket === "recipe" ? "kitchenUtensils" : t.bucket === "fast_hack" ? "restaurant" : "bookmark"} size={11} />
                        {t.bucket === "recipe" ? "Recipe" : t.bucket === "fast_hack" ? "Fast Hack" : t.bucket === "library" ? "Library" : ORIGIN[t.origin]}
                      </span>
                    </div>
                    <div className="mt-3 space-y-1">
                      <h4 className="truncate text-sm font-bold text-text-primary">{t.uses[0]?.name ?? t.title.split(" · ")[0]}</h4>
                      <p className="truncate text-[11px] text-text-secondary">
                        {ORIGIN[t.origin]}
                        {t.createdAt > 0 ? ` · ${new Date(t.createdAt).toLocaleDateString()}` : ""}
                        {t.uses.length ? ` · Used by ${t.uses.length}` : " · Unused"}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 border-t border-border-divider pt-3">
                    {onUsePhoto && (
                      <Button size="sm" className="flex-1" icon="tick" onClick={() => pickPhoto(t)} aria-label={`Use photo: ${t.title.split(" · ")[0]}`}>
                        Use photo
                      </Button>
                    )}
                    <Button size="sm" variant="secondary" icon="pencilEdit" onClick={() => setEditing(t)} aria-label={`Edit in the Image Studio: ${t.title.split(" · ")[0]}`}>
                      Edit
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setDetail(t.id)} aria-label={`Details: ${t.title.split(" · ")[0]}`}>
                      Details
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
          {shown.length > 0 && <Pagination p={pg} label="photos" sizes={[12, 24, 48]} />}
          <p className="text-[11px] text-text-secondary">
            Photos saved or uploaded here are kept in this browser only, not shared between machines or people. The app itself only shows a hosted image on a dish, so use{" "}
            <b>Approve</b> in the Image Studio to put a photo on one.
          </p>
        </div>
      </StudioModal>

      {uploading && (
        <UploadPhotoModal
          onClose={() => setUploading(false)}
          onSaved={() => {
            setUploading(false);
            toast.success("Saved to the library.", { body: "It’s kept in this browser only." });
          }}
        />
      )}
      {current && <Details key={current.id} tile={current} onClose={() => setDetail(null)} onUse={onUsePhoto ? () => pickPhoto(current) : undefined} />}
      {editing && (
        <ImageStudioDrawer
          open
          onClose={() => setEditing(null)}
          seed={{
            title: editing.uses[0]?.name ?? editing.title.split(" · ")[0],
            kind: editing.bucket === "recipe" ? "recipe" : "fast_hack",
            imageUrl: editing.src,
            ...(editing.uses[0] && (editing.bucket === "recipe" || editing.bucket === "fast_hack") ? { entityId: editing.uses[0].id } : {}),
          }}
          onUsePhoto={
            onUsePhoto
              ? (photo) => {
                  onUsePhoto(photo);
                  setEditing(null);
                  onClose();
                }
              : undefined
          }
        />
      )}
    </>
  );
}

function Details({ tile, onClose, onUse }: { tile: LibraryTile; onClose: () => void; onUse?: () => void }) {
  const [alt, setAlt] = useState(tile.alt);
  const [confirming, setConfirming] = useState(false);
  const editable = tile.local;

  if (confirming) {
    return (
      <StudioModal title="Delete this photo?" size="sm" onClose={() => setConfirming(false)} closeLabel="Cancel">
        <div className="p-5">
          <p className="text-sm text-text-secondary">
            {tile.uses.length ? "It’s used as a placeholder, so those items go back to having no image. " : ""}This removes it from this browser. It can’t be undone.
          </p>
          <div className="mt-5 flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setConfirming(false)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                removeImage(tile.id);
                toast.success("Photo deleted.");
                onClose();
              }}
            >
              Delete
            </Button>
          </div>
        </div>
      </StudioModal>
    );
  }

  return (
    <StudioModal title="Photo details" size="sm" icon="image" onClose={onClose}>
      <div className="min-h-0 flex-1 overflow-y-auto p-5">
        <div className="grid aspect-square place-items-center overflow-hidden rounded-xl border border-border-default bg-white">
          <AppImage src={tile.src} alt={tile.alt || tile.title} className="size-full object-contain" />
        </div>
        <dl className="mt-3 grid grid-cols-[88px_1fr] gap-y-1.5 text-xs">
          <dt className="text-text-secondary">Name</dt>
          <dd className="break-words text-text-primary">{tile.title}</dd>
          <dt className="text-text-secondary">Source</dt>
          <dd className="text-text-primary">{ORIGIN[tile.origin]}</dd>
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
                <Link key={`${u.kind}:${u.id}`} to={ROUTES.adminCatalogueItem(u.kind, u.id)} className="block font-semibold text-brand-navy underline">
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
              <Textarea rows={2} value={alt} onChange={(e) => setAlt(e.target.value)} className="mt-1" />
            </label>
            {tile.local && <p className="mt-2 text-[11px] text-text-secondary">Kept in this browser only. As a link or placeholder it never goes to the app.</p>}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
              <Button variant="ghost" icon="trash" onClick={() => setConfirming(true)}>
                Delete photo
              </Button>
              <div className="flex gap-2">
                {onUse && (
                  <Button variant="secondary" onClick={onUse}>
                    Use photo
                  </Button>
                )}
                <Button
                  disabled={!alt.trim() || alt === tile.alt}
                  onClick={() => {
                    updateImage(tile.id, { alt: alt.trim() });
                    toast.success("Alt text saved.");
                  }}
                >
                  Save alt text
                </Button>
              </div>
            </div>
          </>
        ) : (
          <p className="mt-4 text-xs text-text-secondary">This picture belongs to a catalogue item. Change it from the item, or approve a new one for it in the Image Studio.</p>
        )}
      </div>
    </StudioModal>
  );
}
