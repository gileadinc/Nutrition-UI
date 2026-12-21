import type { AdminContentKind } from "@/lib/api";
import type { LibraryImage } from "../imageLibrary";

export type TileOrigin = "uploaded" | "generated" | "catalogue";
/** Which of the Library's filters an image belongs to. */
export type TileBucket = "fast_hack" | "recipe" | "library" | "other";

export interface LibraryTile {
  id: string;
  src: string;
  title: string;
  alt: string;
  createdAt: number;
  origin: TileOrigin;
  bucket: TileBucket;
  /** Items this image is attached to (a placeholder link, or the item that holds it). */
  uses: { name: string; kind: AdminContentKind; id: string }[];
  /** Held in this browser (a data URL), as opposed to hosted on a catalogue item. */
  local: boolean;
}

interface CatalogueLike {
  kind: AdminContentKind;
  name: string;
  item: { id: string; imageUrl?: unknown; updatedAt?: unknown; createdAt?: unknown };
}

const bucketOf = (kind: AdminContentKind): TileBucket => (kind === "fast-hacks" ? "fast_hack" : kind === "recipes" ? "recipe" : "other");

/** The browser library's images plus the pictures already on catalogue items, as one list. */
export function buildTiles(library: { images: LibraryImage[]; links: Record<string, string> }, catalogue: CatalogueLike[]): LibraryTile[] {
  const saved: LibraryTile[] = library.images.map((img) => {
    const uses = catalogue
      .filter((e) => library.links[`${e.kind}:${e.item.id}`] === img.id)
      .map((e) => ({ name: e.name, kind: e.kind, id: e.item.id }));
    return {
      id: img.id,
      src: img.src,
      title: img.title,
      alt: img.alt,
      createdAt: img.createdAt,
      origin: img.source,
      bucket: uses.length ? bucketOf(uses[0].kind) : "library",
      uses,
      local: true,
    };
  });
  const hosted: LibraryTile[] = catalogue
    .filter((e) => typeof e.item.imageUrl === "string" && e.item.imageUrl)
    .map((e) => ({
      id: `catalogue:${e.kind}:${e.item.id}`,
      src: String(e.item.imageUrl),
      title: e.name,
      alt: e.name,
      createdAt: Date.parse(String(e.item.updatedAt ?? e.item.createdAt ?? "")) || 0,
      origin: "catalogue" as const,
      bucket: bucketOf(e.kind),
      uses: [{ name: e.name, kind: e.kind, id: e.item.id }],
      local: false,
    }));
  return [...saved, ...hosted];
}

export function filterTiles(tiles: LibraryTile[], opts: { bucket: "all" | TileBucket; query: string; newest: boolean }): LibraryTile[] {
  const q = opts.query.trim().toLowerCase();
  return tiles
    .filter((t) => (opts.bucket === "all" || t.bucket === opts.bucket) && (!q || `${t.title} ${t.alt} ${t.uses.map((u) => u.name).join(" ")}`.toLowerCase().includes(q)))
    .sort((a, b) => (opts.newest ? b.createdAt - a.createdAt : a.createdAt - b.createdAt));
}
