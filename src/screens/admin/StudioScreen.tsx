"use client";

import { useEffect, useMemo, useState } from "react";
import { AppImage } from "@/components/AppImage";
import { Icon, type IconName } from "@/components/Icon";
import { adminImagesApi, getErrorMessage, type AdminContentKind, type ImageEntityType, type ImageModel, type ImagePreview } from "@/lib/api";
import { ROUTES } from "@/lib/constants/routes";
import { Link, useSearchParams } from "@/lib/nav";
import { toast } from "@/lib/store/toast";
import { cn } from "@/lib/utils";
import { entries, statusOf, useCatalogue, type CatalogueEntry } from "./catalogue";
import { UploadDialog } from "./ImageDialogs";
import { placeholderFor, useLibrary } from "./imageLibrary";
import { Button } from "./primitives";
import { useAdminSettings } from "./settingsStore";
import { Chat } from "./studio/Chat";
import { Freeform } from "./studio/Freeform";
import { Generator } from "./studio/Generator";
import { ImageCatalogue } from "./studio/ImageCatalogue";
import { MediaLibrary } from "./studio/MediaLibrary";
import { Presets } from "./studio/Presets";
import { Workspace } from "./studio/Workspace";
import { BTN_DARK, CARD, Chip, FIELD, Loading, PageHeader, Pagination, StatusBadge, usePagination } from "./ui";

type Tab = "create" | "needs" | "library" | "style";
const TABS: { id: Tab | "catalogue"; label: string; icon: IconName }[] = [
  { id: "catalogue", label: "Catalogue", icon: "sparkles" },
  { id: "needs", label: "Needs an image", icon: "camera" },
  { id: "library", label: "Library", icon: "image" },
  { id: "style", label: "Style", icon: "eye" },
];
const SUBTITLE: Record<Tab, string> = {
  create: "Make, review and organise images for your catalogue.",
  needs: "Everything that still needs a picture, live items first. Generate four options in the house style, pick one, and move to the next.",
  library: "Find, review and reuse your saved images.",
  style: "The house style every generated image follows. Only the dish, its components and the vessel change from one image to the next.",
};
const PICTURED: AdminContentKind[] = ["recipes", "fast-hacks", "menu-items"];

/** Catalogue kinds the image API can generate and publish for. */
const REAL_ENTITY: Partial<Record<AdminContentKind, { entityType: ImageEntityType; assetType: "dish_hero" | "fast_hack" }>> = {
  recipes: { entityType: "recipe", assetType: "dish_hero" },
  "fast-hacks": { entityType: "fast_hack", assetType: "fast_hack" },
};

function useNeedsImage() {
  const cat = useCatalogue();
  const library = useLibrary();
  const list = useMemo(() => {
    if (!cat.data) return [];
    return entries(cat.data)
      .filter((e) => !e.item.imageUrl)
      .map((e) => ({
        ...e,
        required: PICTURED.includes(e.kind),
        live: statusOf(e.item) === "PUBLISHED" || statusOf(e.item) === "APPROVED",
        placeholder: placeholderFor(library, e.kind, e.item.id),
      }))
      .sort((a, b) => Number(b.live) - Number(a.live) || Number(b.required) - Number(a.required));
  }, [cat.data, library]);
  return { cat, list };
}

/** Routes between the studio's pages: the catalogue, one dish's workspace, and the supporting tools. */
export function StudioScreen() {
  const [params] = useSearchParams();
  const tab = params.get("tab");
  const forParam = params.get("for") ?? "";
  const [kind, id] = forParam.split(":");

  if (id && (kind === "recipes" || kind === "fast-hacks")) return <Workspace key={forParam} kind={kind} id={id} fromCreator={params.get("from") === "creator"} />;
  if (tab === "generate") return <Generator />;
  if (tab === "chat") return <Chat />;
  // Other kinds have no dish workspace; the freeform studio takes them.
  if (forParam && !tab) return <Studio tab="create" forParam={forParam} />;
  if (tab === "presets") return <Presets />;
  if (tab === "create" || tab === "needs" || tab === "library" || tab === "style") return <Studio tab={tab} forParam={forParam} />;
  return <ImageCatalogue />;
}

function Studio({ tab, forParam }: { tab: Tab; forParam: string }) {
  const [, setParams] = useSearchParams();
  const needs = useNeedsImage();
  const [uploading, setUploading] = useState(false);
  const [selecting, setSelecting] = useState(false);
  const requiredCount = needs.list.filter((e) => e.required).length;

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Studio"
        subtitle={SUBTITLE[tab]}
        actions={
          tab === "library" && (
            <>
              <Button variant="ghost" onClick={() => setSelecting(!selecting)}>
                {selecting ? "Cancel selection" : "Select"}
              </Button>
              <Button icon="arrowUpSmall" onClick={() => setUploading(true)}>
                Upload
              </Button>
            </>
          )
        }
      />
      <nav aria-label="Studio" className={cn(CARD, "flex flex-wrap gap-1 p-1.5")}>
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            aria-current={tab === t.id ? "page" : undefined}
            onClick={() => setParams(t.id === "catalogue" ? {} : { tab: t.id })}
            className={cn(
              "inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-[13px] font-medium",
              tab === t.id ? "bg-[var(--admin-selected)] text-[var(--admin-on-selected)]" : "text-text-primary hover:bg-navy-soft",
            )}
          >
            <Icon name={t.icon} size={15} />
            {t.label}
            {t.id === "needs" && requiredCount > 0 && (
              <span className={cn("rounded-full px-1.5 text-[10px] font-semibold", tab === t.id ? "bg-white/25" : "bg-accent-soft text-accent-ink")}>{requiredCount}</span>
            )}
          </button>
        ))}
      </nav>

      {tab === "create" && <Freeform initialTarget={forParam} />}
      {tab === "needs" && <NeedsTab needs={needs} />}
      {tab === "library" && <MediaLibrary selecting={selecting} onSelectingChange={setSelecting} />}
      {tab === "style" && <StyleTab />}
      {uploading && <UploadDialog onClose={() => setUploading(false)} onSaved={() => setUploading(false)} />}
    </div>
  );
}

/* ---------------- Needs an image ---------------- */

function NeedsTab({ needs }: { needs: ReturnType<typeof useNeedsImage> }) {
  const [filter, setFilter] = useState<"all" | "live" | "required">("all");
  const { cat, list } = needs;
  const shown = list.filter((e) => filter === "all" || (filter === "live" ? e.live : e.required));
  const pg = usePagination(shown, filter);
  const [picked, setPicked] = useState<string[]>([]);
  const [batch, setBatch] = useState<BatchResult[] | null>(null);
  const [running, setRunning] = useState(false);
  const keyOf = (e: CatalogueEntry) => `${e.kind}:${e.item.id}`;
  const toggle = (k: string) => setPicked((p) => (p.includes(k) ? p.filter((x) => x !== k) : p.length >= 10 ? p : [...p, k]));

  async function runBatch() {
    const chosen = list.filter((e) => picked.includes(keyOf(e)) && REAL_ENTITY[e.kind]);
    if (!chosen.length || running) return;
    setRunning(true);
    setBatch(null);
    try {
      const res = await adminImagesApi.generateBatch(
        chosen.map((e) => ({ entityId: e.item.id, entityType: REAL_ENTITY[e.kind]!.entityType, assetType: REAL_ENTITY[e.kind]!.assetType })),
      );
      const rows = parseBatch(res);
      setBatch(chosen.map((e, i) => ({ entry: e, ...(rows[i] ?? { error: "No result returned for this item." }) })));
      setPicked([]);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setRunning(false);
    }
  }

  if (cat.error) return <p role="alert" className="text-sm text-error-ink">{cat.error}</p>;
  if (!cat.data) return <Loading />;
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-navy-100 px-5 py-4">
        <div>
          <p className="text-[15px] type-display text-brand-navy">Images to make</p>
          <p className="text-xs text-text-secondary">Start with live content or work through everything that needs a picture.</p>
        </div>
        <div className="flex gap-8 text-center">
          <div>
            <p className="text-2xl type-numeral text-brand-navy">{list.filter((e) => e.required).length}</p>
            <p className="text-[11px] text-text-secondary">Required</p>
          </div>
          <div>
            <p className="text-2xl type-numeral text-brand-navy">{list.filter((e) => e.live).length}</p>
            <p className="text-[11px] text-text-secondary">Live items</p>
          </div>
        </div>
      </div>
      <div className="flex gap-2">
        <Chip on={filter === "all"} onClick={() => setFilter("all")} count={list.length}>All</Chip>
        <Chip on={filter === "live"} onClick={() => setFilter("live")} count={list.filter((e) => e.live).length}>Live</Chip>
        <Chip on={filter === "required"} onClick={() => setFilter("required")} count={list.filter((e) => e.required).length}>Required</Chip>
      </div>
      {picked.length > 0 && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl bg-navy-100 px-4 py-2.5 text-xs text-text-secondary">
          <span><b className="text-text-primary">{picked.length}</b> selected (up to 10)</span>
          <button type="button" onClick={() => setPicked([])} className="underline">Clear</button>
          <Button
            size="sm"
            loading={running}
            loadingLabel="Generating… this can take a few minutes"
            icon="sparkles"
            onClick={() => void runBatch()}
            className="ml-auto"
          >
            {`Generate ${picked.length} image${picked.length > 1 ? "s" : ""}`}
          </Button>
        </div>
      )}
      {shown.length === 0 ? (
        <div className={cn(CARD, "py-10 text-center")}>
          <p className="text-sm font-bold text-text-primary">Every item has an image.</p>
          <p className="mx-auto mt-1 max-w-xs text-xs text-text-secondary">New recipes and fast hacks without one will appear here as soon as they are created.</p>
        </div>
      ) : (
        <ul className={cn(CARD, "divide-y divide-border-divider p-0")}>
          {pg.pageItems.map((e) => (
            <li key={`${e.kind}:${e.item.id}`} className="flex flex-wrap items-center gap-4 px-4 py-3">
              {REAL_ENTITY[e.kind] ? (
                <input type="checkbox" aria-label={`Select ${e.name} for batch`} checked={picked.includes(keyOf(e))} onChange={() => toggle(keyOf(e))} disabled={!picked.includes(keyOf(e)) && picked.length >= 10} />
              ) : (
                <span className="w-[13px]" aria-hidden />
              )}
              {e.placeholder ? (
                <AppImage src={e.placeholder.src} alt="" className="h-14 w-20 rounded-lg object-cover" />
              ) : (
                <span className="grid h-14 w-20 place-items-center rounded-lg border border-border-default bg-brand-cream text-[10px] text-text-secondary">No image</span>
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-text-primary">{e.name}</p>
                <p className="mt-0.5 flex items-center gap-2 text-xs text-text-secondary">
                  {e.kind === "fast-hacks" ? "Fast hacks" : e.kind[0].toUpperCase() + e.kind.slice(1).replace("-", " ")} <StatusBadge status={e.item.status} />
                </p>
                <p className="mt-0.5 text-xs text-text-secondary">
                  {e.placeholder
                    ? "Placeholder image — replace before publishing"
                    : e.required
                      ? "Needs an image before it can be published"
                      : "Optional — shown only in this console"}
                </p>
              </div>
              <Link to={ROUTES.adminCatalogueItem(e.kind, e.item.id)} className="text-xs type-button text-brand-navy">
                Open item
              </Link>
              {REAL_ENTITY[e.kind] && (
                <Link to={`${ROUTES.adminStudio}?for=${e.kind}:${e.item.id}`} className={cn(BTN_DARK, "h-8 text-xs")}>
                  <Icon name="sparkles" size={13} /> Generate
                </Link>
              )}
            </li>
          ))}
        </ul>
      )}
      <Pagination p={pg} label="items" />
      {batch && <BatchReview rows={batch} onClose={() => setBatch(null)} />}
    </>
  );
}

interface BatchResult {
  entry: CatalogueEntry;
  preview?: ImagePreview;
  error?: string;
}

/** The batch response shape isn't documented, so accept an array or a `results`/`items` list of previews or `{ error }` rows. */
function parseBatch(res: unknown): { preview?: ImagePreview; error?: string }[] {
  const r = res as Record<string, unknown> | unknown[] | null;
  const arr = Array.isArray(r) ? r : Array.isArray(r?.results) ? r.results : Array.isArray(r?.items) ? r.items : [];
  return (arr as Record<string, unknown>[]).map((row) => {
    const inner = (row?.result ?? row?.preview ?? row) as ImagePreview & { error?: unknown };
    if (row?.error || inner?.error) return { error: String(row?.error ?? inner?.error) };
    return inner?.stagingKeys ? { preview: inner } : { error: "The image service returned no image." };
  });
}

function BatchReview({ rows, onClose }: { rows: BatchResult[]; onClose: () => void }) {
  const [done, setDone] = useState<string[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  async function approve(r: BatchResult) {
    const spec = REAL_ENTITY[r.entry.kind];
    if (!spec || !r.preview?.stagingKeys) return;
    setBusy(r.entry.item.id);
    try {
      await adminImagesApi.approve([{ entityType: spec.entityType, entityId: r.entry.item.id, stagingKeys: r.preview.stagingKeys }]);
      setDone((d) => [...d, r.entry.item.id]);
      toast.success(`Published ${r.entry.name}`);
    } catch (e) {
      toast.error(getErrorMessage(e));
    } finally {
      setBusy(null);
    }
  }
  return (
    <section className={CARD} aria-label="Batch results">
      <div className="flex items-center justify-between">
        <p className="text-[15px] type-display text-brand-navy">Batch results</p>
        <button type="button" onClick={onClose} aria-label="Close" className="grid size-7 place-items-center rounded-lg hover:bg-navy-soft">
          <Icon name="close" size={14} />
        </button>
      </div>
      <p className="mt-0.5 text-xs text-text-secondary">Look at each image before publishing it. Nothing goes live until you approve it.</p>
      <ul className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {rows.map((r) => {
          const src = r.preview?.urls?.hero ?? r.preview?.urls?.feed;
          const id = r.entry.item.id;
          return (
            <li key={id} className="rounded-xl border border-border-default bg-white p-2">
              {src ? (
                // eslint-disable-next-line @next/next/no-img-element -- expiring S3 link
                <img src={src} alt={r.entry.name} className="aspect-[4/3] w-full rounded-lg object-cover" />
              ) : (
                <p role="alert" className="grid aspect-[4/3] place-items-center rounded-lg bg-navy-100 p-3 text-center text-xs text-error-ink">{r.error ?? "No image"}</p>
              )}
              <p className="mt-2 truncate text-[13px] font-semibold text-text-primary">{r.entry.name}</p>
              <div className="mt-1.5 flex items-center gap-2">
                <Link to={`${ROUTES.adminStudio}?for=${r.entry.kind}:${id}`} className="text-xs type-button text-brand-navy">Try again in the workspace</Link>
                {src && (
                  <Button
                    size="sm"
                    disabled={done.includes(id)}
                    loading={busy === id}
                    loadingLabel="Publishing…"
                    onClick={() => void approve(r)}
                    className="ml-auto"
                  >
                    {done.includes(id) ? "Published" : "Approve & publish"}
                  </Button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/* ---------------- Style ---------------- */

const RULES: [string, string][] = [
  ["One dish, one vessel", "Exactly one honest portion in a single matte warm-white bowl or plate. Bowls are shot from above; plates at 45°."],
  ["Soft daylight from the upper left", "Calm and warm, gentle falloff. No flash, rim light or hard highlights."],
  ["Pale wood or warm linen", "A natural surface. No black slate, marble or dark moody boards."],
  ["Survives a crop", "Native 4:3 with room to spare, so the 1:1 list crop and the 16:9 banner crop still show the whole dish."],
  ["Nothing that is not food", "No people, hands, logos, brand marks, text or numerals. A chain’s name is replaced by its cuisine before anything is sent."],
  ["A person decides", "Nothing publishes without review. Whoever uses an image confirms fidelity, portion and artifacts first, and writes the alt text."],
];

const EXAMPLE_PROMPT = `Use case: photorealistic-natural
Asset type: nutrition app recipe photography
Primary request: Create a realistic food photograph of Lemon herb salmon.
Subject: one honest single-serving portion containing 150 g salmon fillet, 100 g roast potatoes, arranged naturally in one matte warm-white ceramic plate.
Style/medium: natural editorial food photography, credible home-cooked texture, not commercial advertising.
Composition/framing: native 4:3 landscape; subject centered and fills 60-70% of frame; generous breathing room; composition must survive center crops to 1:1 and 16:9.
Camera: 45-degree three-quarter view for plated dishes.
Lighting/mood: one soft daylight source from upper left with gentle falloff; calm and warm.
Scene/backdrop: pale natural wood or warm linen with matte warm-white ceramic.
Depth of field: gentle; the whole dish is sharp and only the background softly recedes.
Constraints: exactly one dish and one vessel; honest portion sizing; physically plausible food; no text or numerals.
Avoid: hands, faces, people, logos, brand marks, cutlery in action, scattered ingredients, stacked props, garnish drama, steam, black slate, marble, dark moody boards, extreme macro, dramatic low angle, shallow bokeh, flash, rim light, hard highlights, hyper-glossy AI sheen, or watermark.`;

/** Which AI model makes the images. One setting for the whole studio, not per image. */
function ModelCard() {
  const [models, setModels] = useState<ImageModel[] | null>(null);
  const [saved, setSaved] = useState({ active: "", fallback: "" });
  const [active, setActive] = useState("");
  const [fallback, setFallback] = useState("");
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);

  async function reset() {
    if (!window.confirm("Reset the image models to the studio defaults?")) return;
    setResetting(true);
    try {
      const res = await adminImagesApi.resetConfig();
      const a = res.config?.activeModelKey ?? "";
      const f = res.config?.fallbackModelKey ?? "";
      if (res.models) setModels(res.models);
      setSaved({ active: a, fallback: f });
      setActive(a);
      setFallback(f);
      toast.success("Image models reset to defaults");
    } catch (e) {
      toast.error(getErrorMessage(e));
    } finally {
      setResetting(false);
    }
  }

  useEffect(() => {
    let cancelled = false;
    adminImagesApi
      .getConfig()
      .then((res) => {
        if (cancelled) return;
        const a = res.config.activeModelKey ?? "";
        const f = res.config.fallbackModelKey ?? "";
        setModels(res.models);
        setSaved({ active: a, fallback: f });
        setActive(a);
        setFallback(f);
      })
      .catch((e) => !cancelled && setLoadError(getErrorMessage(e)));
    return () => {
      cancelled = true;
    };
  }, []);

  const dirty = active !== saved.active || fallback !== saved.fallback;

  async function save() {
    setSaving(true);
    try {
      const res = await adminImagesApi.updateConfig({ activeModelKey: active, fallbackModelKey: fallback });
      const a = res.config?.activeModelKey ?? active;
      const f = res.config?.fallbackModelKey ?? fallback;
      setSaved({ active: a, fallback: f });
      setActive(a);
      setFallback(f);
      toast.success("Image model updated");
    } catch (e) {
      toast.error(getErrorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  const options = (models ?? []).map((m) => (
    <option key={m.key} value={m.key} disabled={m.configured === false && m.key !== active && m.key !== fallback}>
      {(m.label ?? m.key) + (m.configured === false ? " (not set up yet)" : "")}
    </option>
  ));
  const describe = (key: string) => models?.find((m) => m.key === key)?.description;

  return (
    <div className={CARD}>
      <p className="text-[15px] type-display text-brand-navy">Image model</p>
      <p className="mt-0.5 text-xs text-text-secondary">The AI model that makes every new image. This applies to the whole studio, not to a single image.</p>
      {loadError ? (
        <p role="alert" className="mt-3 text-xs text-error-red">Couldn’t load the models. {loadError}</p>
      ) : !models ? (
        <Loading compact label="Loading models" />
      ) : (
        <>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="model-active" className="block text-xs font-semibold text-text-primary">Main model</label>
              <select id="model-active" value={active} onChange={(e) => setActive(e.target.value)} className={cn(FIELD, "mt-1")}>
                {!active && <option value="">Choose a model</option>}
                {options}
              </select>
              {describe(active) && <p className="mt-1 text-[11px] text-text-secondary">{describe(active)}</p>}
            </div>
            <div>
              <label htmlFor="model-fallback" className="block text-xs font-semibold text-text-primary">Backup model</label>
              <select id="model-fallback" value={fallback} onChange={(e) => setFallback(e.target.value)} className={cn(FIELD, "mt-1")}>
                {!fallback && <option value="">Choose a model</option>}
                {options}
              </select>
              <p className="mt-1 text-[11px] text-text-secondary">Used automatically if the main model can’t make the image.</p>
            </div>
          </div>
          <div className="mt-4 flex justify-end gap-2">
            <Button variant="secondary" onClick={() => void reset()} disabled={saving} loading={resetting} loadingLabel="Resetting…">
              Reset to defaults
            </Button>
            <Button onClick={save} disabled={!dirty || !active || !fallback} loading={saving} loadingLabel="Saving…">
              Save
            </Button>
          </div>
        </>
      )}
    </div>
  );
}

function StyleTab() {
  const settings = useAdminSettings();
  return (
    <>
      <div className="rounded-2xl bg-navy-100 px-5 py-4">
        <p className="text-[17px] type-display text-brand-navy">The ForkThis image style</p>
        <p className="mt-1 max-w-xl text-xs text-text-secondary">Honest portions, natural light and a consistent setting. Review every image before it is used.</p>
      </div>
      <ModelCard />
      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-4">
          <div className={CARD}>
            <p className="text-xs font-semibold text-text-secondary">
              Your house note (<Link to={ROUTES.adminSettings} className="underline">Settings</Link>)
            </p>
            <p className="mt-1 text-sm text-text-primary">{settings.houseStyle}</p>
          </div>
          <ol className="grid gap-4 md:grid-cols-2">
            {RULES.map(([t, b], i) => (
              <li key={t} className={CARD}>
                <span className="grid size-6 place-items-center rounded-full bg-brand-teal-soft text-[11px] font-semibold text-positive-ink">{i + 1}</span>
                <p className="mt-3 text-[13px] font-semibold text-text-primary">{t}</p>
                <p className="mt-1 text-xs text-text-secondary">{b}</p>
              </li>
            ))}
          </ol>
        </div>
        <div className={CARD}>
          <p className="text-[13px] font-semibold text-text-primary">The exact prompt, for an example</p>
          <p className="text-xs text-text-secondary">This example combines the house style with a dish, its components and a vessel.</p>
          <pre className="mt-3 whitespace-pre-wrap rounded-lg bg-navy-soft p-3 font-sans text-[11px] leading-relaxed text-text-secondary">{EXAMPLE_PROMPT}</pre>
        </div>
      </div>
    </>
  );
}
