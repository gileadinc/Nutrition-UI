"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AppImage } from "@/components/AppImage";
import { Icon, type IconName } from "@/components/Icon";
import type { AdminContentKind } from "@/lib/api";
import { ROUTES } from "@/lib/constants/routes";
import { Link, useSearchParams } from "@/lib/nav";
import { toast } from "@/lib/store/toast";
import { cn } from "@/lib/utils";
import { entries, listOf, statusOf, useCatalogue, type CatalogueEntry } from "./catalogue";
import { IMAGE_CHECKS } from "./checks";
import { UploadDialog } from "./ImageDialogs";
import {
  addImage,
  linkPlaceholder,
  placeholderFor,
  removeImage,
  simulatedImage,
  useLibrary,
  usedBy,
  type LibraryImage,
  type Vessel,
} from "./imageLibrary";
import { buildPrompt, matchSample, STUDIO_SAMPLES, samplePhoto, type StudioSample } from "./sampleStudio";
import { useAdminSettings } from "./settingsStore";
import { BTN_DARK, BTN_LIGHT, CARD, Chip, FIELD, Loading, PageHeader, Pagination, Segmented, Spinner, StatusBadge, usePagination } from "./ui";

type Tab = "create" | "needs" | "library" | "style";
const TABS: { id: Tab; label: string; icon: IconName }[] = [
  { id: "create", label: "Create", icon: "sparkles" },
  { id: "needs", label: "Needs an image", icon: "camera" },
  { id: "library", label: "Library", icon: "image" },
  { id: "style", label: "Style", icon: "eye" },
];
const SUBTITLE: Record<Tab, string> = {
  create: "Make, review and organise images for your catalogue.",
  needs: "Everything that still needs a picture, live items first. Generate four options, pick one, and move to the next.",
  library: "Find, review and reuse your saved images.",
  style: "The house style every generated image follows. Only the dish, its components and the vessel change.",
};
const PICTURED: AdminContentKind[] = ["recipes", "fast-hacks", "menu-items"];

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

export function StudioScreen() {
  const [params, setParams] = useSearchParams();
  const tab = (TABS.some((t) => t.id === params.get("tab")) ? params.get("tab") : "create") as Tab;
  const needs = useNeedsImage();
  const [uploading, setUploading] = useState(false);
  const requiredCount = needs.list.filter((e) => e.required).length;

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Studio"
        subtitle={SUBTITLE[tab]}
        actions={
          tab === "library" && (
            <button type="button" onClick={() => setUploading(true)} className={BTN_DARK}>
              <Icon name="shareMore" size={14} /> Upload
            </button>
          )
        }
      />
      <div role="tablist" aria-label="Studio" className={cn(CARD, "flex flex-wrap gap-1 p-1.5")}>
        {TABS.map((t) => (
          <button
            key={t.id}
            role="tab"
            type="button"
            aria-selected={tab === t.id}
            onClick={() => setParams({ tab: t.id })}
            className={cn(
              "inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-[13px] font-medium",
              tab === t.id ? "bg-teal-action text-white" : "text-text-primary hover:bg-navy-soft",
            )}
          >
            <Icon name={t.icon} size={15} />
            {t.label}
            {t.id === "needs" && requiredCount > 0 && (
              <span className={cn("rounded-full px-1.5 text-[10px] font-semibold", tab === t.id ? "bg-white/25" : "bg-accent-soft text-accent-ink")}>
                {requiredCount}
              </span>
            )}
          </button>
        ))}
      </div>

      {tab === "create" && <CreateTab needs={needs.list} catalogue={needs.cat.data ? entries(needs.cat.data, PICTURED) : []} forParam={params.get("for")} />}
      {tab === "needs" && <NeedsTab needs={needs} />}
      {tab === "library" && <LibraryTab />}
      {tab === "style" && <StyleTab />}
      {uploading && <UploadDialog onClose={() => setUploading(false)} onSaved={() => setUploading(false)} />}
    </div>
  );
}

/* ---------------- Create ---------------- */

interface Option {
  src: string;
  run: number;
  index: number;
  /** Example photo from a sample prompt (otherwise a flat simulated placeholder). */
  sample?: boolean;
}

/** How long the mock "generation" takes, so the flow feels like the real thing. */
const MOCK_GENERATION_MS = 1600;

function CreateTab({
  needs,
  catalogue,
  forParam,
}: {
  needs: (CatalogueEntry & { required: boolean })[];
  catalogue: CatalogueEntry[];
  forParam: string | null;
}) {
  const [target, setTarget] = useState<string>(forParam ?? "");
  // null = not typed yet: follow the chosen item's name and ingredients.
  const [dishInput, setDish] = useState<string | null>(null);
  const [componentsInput, setComponents] = useState<string | null>(null);
  const [vessel, setVessel] = useState<Vessel>("plate");
  const [run, setRun] = useState(0);
  const [options, setOptions] = useState<Option[]>([]);
  const [picked, setPicked] = useState<Option | null>(null);
  const library = useLibrary();
  const settings = useAdminSettings();
  const [generating, setGenerating] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const targetEntry = catalogue.find((e) => `${e.kind}:${e.item.id}` === target) ?? null;

  const dish = dishInput ?? targetEntry?.name ?? "";
  const components = componentsInput ?? (targetEntry ? listOf(targetEntry.item.ingredients).slice(0, 5).join(", ") : "");
  const chooseTarget = (v: string) => {
    setTarget(v);
    setDish(null);
    setComponents(null);
  };

  const stage = picked ? 3 : options.length ? 3 : dish.trim() ? 2 : 1;

  /** Mock generation: a short wait, then four options (sample photos when the dish matches one). */
  function generate(input = { dish, components, vessel }) {
    if (generating) return;
    const next = run + 1;
    const match = matchSample(input.dish);
    setRun(next);
    setPicked(null);
    setOptions([]);
    setGenerating(true);
    timer.current = setTimeout(() => {
      setOptions(
        Array.from({ length: 4 }, (_, i) => ({
          src: match
            ? // Later runs rotate the order so "Generate again" shows something new.
              samplePhoto(match.photos[(i + next - 1) % 4])
            : simulatedImage(`${input.dish}|${input.components}|${input.vessel}|${next}|${i}`, input.vessel),
          run: next,
          index: i + 1,
          sample: !!match,
        })),
      );
      setGenerating(false);
    }, MOCK_GENERATION_MS);
  }

  function trySample(sample: StudioSample) {
    setTarget("");
    setDish(sample.dish);
    setComponents(sample.components);
    setVessel(sample.vessel);
    generate({ dish: sample.dish, components: sample.components, vessel: sample.vessel });
  }

  return (
    <>
      <ol className="grid gap-2 md:grid-cols-3">
        {[
          ["1. Choose and describe", targetEntry ? `For ${targetEntry.name}` : "Choose an item or describe a dish"],
          ["2. Generate options", "4 options per run"],
          ["3. Select and save", picked ? "Review the selected image" : "Select an image to review it"],
        ].map(([t, s], i) => (
          <li key={t} className={cn("rounded-xl px-4 py-3", stage === i + 1 ? "bg-navy-100" : "bg-white")}>
            <p className="text-[13px] font-semibold text-text-primary">{t}</p>
            <p className="text-xs text-text-secondary">{s}</p>
          </li>
        ))}
      </ol>

      <p className="rounded-xl border border-border-default bg-white px-4 py-2.5 text-xs text-text-secondary">
        <b className="text-text-primary">Generation is simulated.</b> Sample prompts show example results using photos already in the app; anything else gets a flat, watermarked placeholder. Neither is publishable artwork — no image model is connected yet.
      </p>

      {!dish && needs.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {needs.slice(0, 4).map((e) => (
            <button
              key={`${e.kind}:${e.item.id}`}
              type="button"
              onClick={() => chooseTarget(`${e.kind}:${e.item.id}`)}
              className="rounded-full border border-border-default bg-white px-3 py-1.5 text-xs text-text-secondary hover:bg-navy-soft"
            >
              <b className="text-text-primary">{e.name}</b> needs an image
            </button>
          ))}
        </div>
      )}

      <section aria-label="Sample prompts">
        <div className="mb-2 flex items-baseline gap-2">
          <h2 className="text-[15px] type-display text-brand-navy">Try a sample</h2>
          <span className="text-xs text-text-secondary">Pick one to see how a request and its results look.</span>
        </div>
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {STUDIO_SAMPLES.map((sm) => (
            <li key={sm.id}>
              <button
                type="button"
                disabled={generating}
                onClick={() => trySample(sm)}
                className="flex w-full items-center gap-3 rounded-xl border border-border-default bg-white p-2.5 text-left hover:border-focus disabled:opacity-60"
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- static app photo */}
                <img src={samplePhoto(sm.photos[0])} alt="" className="size-14 shrink-0 rounded-lg object-cover" />
                <span className="min-w-0">
                  <span className="block truncate text-[13px] font-semibold text-text-primary">{sm.dish}</span>
                  <span className="block truncate text-[11px] text-text-secondary">{sm.components}</span>
                  <span className="mt-0.5 block text-[10px] uppercase tracking-wide text-accent-ink">{sm.vessel}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </section>

      <div className={cn("grid items-start gap-5", picked && "xl:grid-cols-[minmax(0,1fr)_380px]")}>
        <div className="flex min-w-0 flex-col gap-5">
          <form
            className={CARD}
            onSubmit={(e) => {
              e.preventDefault();
              if (dish.trim()) generate();
            }}
          >
            <div className="flex items-start gap-3">
              <span className="grid size-9 place-items-center rounded-lg bg-brand-teal-soft text-positive-ink">
                <Icon name="sparkles" size={16} />
              </span>
              <div>
                <p className="text-[15px] type-display text-brand-navy">Create an image</p>
                <p className="text-xs text-text-secondary">Describe the food and choose where it belongs.</p>
              </div>
            </div>
            <label htmlFor="dish" className="mt-4 block text-xs font-semibold text-text-primary">Dish</label>
            <input id="dish" value={dish} onChange={(e) => setDish(e.target.value)} placeholder="Describe the dish — e.g. Lemon herb salmon" className={cn(FIELD, "mt-1 text-base")} />
            <label htmlFor="components" className="mt-3 block text-xs font-semibold text-text-primary">
              Main components <span className="font-normal text-text-secondary">(optional)</span>
            </label>
            <input id="components" value={components} onChange={(e) => setComponents(e.target.value)} placeholder="What is on the plate, with honest quantities" className={cn(FIELD, "mt-1")} />
            <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-border-divider pt-4">
              <label className="flex items-center gap-1.5 text-xs text-text-secondary">
                For
                <select value={target} onChange={(e) => chooseTarget(e.target.value)} className="h-8 max-w-56 rounded-full border border-border-default bg-white px-2.5 text-xs font-semibold text-text-primary">
                  <option value="">No item</option>
                  {catalogue.map((e) => (
                    <option key={`${e.kind}:${e.item.id}`} value={`${e.kind}:${e.item.id}`}>
                      {e.name}
                    </option>
                  ))}
                </select>
              </label>
              <Segmented label="Vessel" value={vessel} onChange={setVessel} options={[{ value: "plate", label: "Plate" }, { value: "bowl", label: "Bowl" }]} />
              <span className="text-[11px] text-text-secondary">
                {vessel === "bowl" ? "Overhead 90°" : "45° three-quarter"} · 4:3 · 4 images
              </span>
              <button type="submit" disabled={!dish.trim() || generating} className={cn(BTN_DARK, "ml-auto")}>
                {generating ? <Spinner size={14} className="border-white/30 border-t-white" /> : <Icon name="sparkles" size={14} />}
                {generating ? "Generating…" : options.length ? "Generate again" : "Generate"}
              </button>
            </div>
          </form>

          {generating && (
            <div role="status" aria-label="Generating options">
              <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-hidden>
                {[0, 1, 2, 3].map((i) => (
                  <li key={i} className="grid aspect-[4/3] place-items-center rounded-xl bg-navy-100 motion-safe:animate-pulse">
                    <Spinner size={22} />
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-center text-xs text-text-secondary">Generating four options in the house style…</p>
            </div>
          )}

          {options.length > 0 && (
            <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {options.map((o) => (
                <li key={o.index}>
                  <button
                    type="button"
                    aria-pressed={picked?.index === o.index}
                    onClick={() => setPicked(o)}
                    className={cn("relative block w-full overflow-hidden rounded-xl", picked?.index === o.index && "ring-2 ring-teal-action ring-offset-2")}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element -- simulated SVG */}
                    <img src={o.src} alt={`Option ${o.index}`} className="aspect-[4/3] w-full object-cover" />
                    <span className="absolute left-2 top-2 rounded bg-white/90 px-1.5 py-0.5 text-[10px] font-semibold">
                      {o.sample ? "SAMPLE" : "SIMULATED"}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}

          {(options.length > 0 || generating) && (
            <details className={cn(CARD, "text-xs")}>
              <summary className="cursor-pointer text-[13px] font-semibold text-text-primary">
                See the prompt that would be sent
              </summary>
              <p className="mt-2 text-text-secondary">
                The house style plus your dish, components and vessel. Only those three change from one image to the next.
              </p>
              <pre className="mt-2 whitespace-pre-wrap rounded-lg bg-navy-soft p-3 font-sans text-[11px] leading-relaxed text-text-secondary">
                {buildPrompt(dish, components, vessel, settings.houseStyle)}
              </pre>
            </details>
          )}

          <LibraryStrip images={library.images} />
        </div>

        {picked && (
          <PickedPanel
            key={`${picked.run}-${picked.index}`}
            option={picked}
            dish={dish}
            vessel={vessel}
            target={targetEntry}
            onClose={() => setPicked(null)}
          />
        )}
      </div>
    </>
  );
}

function LibraryStrip({ images }: { images: LibraryImage[] }) {
  if (!images.length) return null;
  return (
    <section>
      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-[15px] type-display text-brand-navy">From the library</h2>
        <Link to={`${ROUTES.adminStudio}?tab=library`} className="text-xs type-button text-brand-navy">
          See all
        </Link>
      </div>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {images.slice(0, 5).map((img) => (
          <li key={img.id}>
            {/* eslint-disable-next-line @next/next/no-img-element -- local data URL */}
            <img src={img.src} alt={img.alt} className="aspect-[4/3] w-full rounded-xl object-cover" />
          </li>
        ))}
      </ul>
    </section>
  );
}

function PickedPanel({
  option,
  dish,
  vessel,
  target,
  onClose,
}: {
  option: Option;
  dish: string;
  vessel: Vessel;
  target: CatalogueEntry | null;
  onClose: () => void;
}) {
  const [checks, setChecks] = useState([false, false, false]);
  const [alt, setAlt] = useState(dish);
  const confirm = IMAGE_CHECKS.filter((c) => ["Recipe fidelity", "Portion integrity", "Artifact check"].includes(c.title));
  const ready = checks.every(Boolean) && alt.trim().length > 0;

  function save(link: boolean) {
    const { image, error } = addImage({ source: "generated", src: option.src, alt: alt.trim(), title: `${dish} · run ${option.run}, option ${option.index}`, vessel });
    if (error) return toast.error(error);
    if (link && target) linkPlaceholder(target.kind, target.item.id, image.id);
    toast.success(link && target ? `Placeholder set for ${target.name}` : "Saved to the library");
    onClose();
  }

  return (
    <aside className={cn(CARD, "flex flex-col gap-4 xl:sticky xl:top-4")} aria-label={`Run ${option.run} · Image ${option.index}`}>
      <div className="flex items-center justify-between">
        <p className="text-[13px] font-semibold text-text-primary">
          Run {option.run} · Image {option.index}
        </p>
        <button type="button" onClick={onClose} aria-label="Close" className="grid size-7 place-items-center rounded-lg hover:bg-navy-soft">
          <Icon name="close" size={14} />
        </button>
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element -- simulated SVG */}
      <img src={option.src} alt="" className="aspect-[4/3] w-full rounded-xl object-cover" />
      <div>
        <p className="text-xs font-semibold text-text-primary">Where it will be cropped</p>
        <div className="mt-2 flex items-end gap-2">
          {[
            ["4:3 card", "aspect-[4/3] w-24"],
            ["1:1 list", "aspect-square w-14"],
            ["16:9 banner", "aspect-video w-28"],
          ].map(([l, c]) => (
            <figure key={l}>
              {/* eslint-disable-next-line @next/next/no-img-element -- simulated SVG */}
              <img src={option.src} alt="" className={cn(c, "rounded-md object-cover")} />
              <figcaption className="mt-0.5 text-[10px] text-text-secondary">{l}</figcaption>
            </figure>
          ))}
        </div>
      </div>
      <fieldset>
        <legend className="text-xs font-semibold text-text-primary">Confirm you have looked for</legend>
        {confirm.map((c, i) => (
          <label key={c.title} className="mt-2 flex items-start gap-2 text-xs">
            <input type="checkbox" checked={checks[i]} onChange={() => setChecks(checks.map((v, j) => (j === i ? !v : v)))} className="mt-0.5" />
            <span>
              <b className="text-text-primary">{c.title}.</b> <span className="text-text-secondary">{c.body}</span>
            </span>
          </label>
        ))}
        <p className="mt-2 text-[11px] text-text-secondary">This is your sign-off before using the image. The reviewer runs the full checklist again.</p>
      </fieldset>
      <div>
        <label htmlFor="alt" className="text-xs font-semibold text-text-primary">
          Alt text <span className="font-normal text-text-secondary">· required</span>
        </label>
        <textarea id="alt" rows={2} value={alt} onChange={(e) => setAlt(e.target.value)} className={cn(FIELD, "mt-1")} />
      </div>
      <div className="flex flex-wrap items-center gap-2 border-t border-border-divider pt-3">
        <button type="button" disabled={!ready || !target} onClick={() => save(true)} className={BTN_DARK} title={target ? undefined : "Choose an item under “For” first"}>
          Use option {option.index}
        </button>
        <button type="button" disabled={!alt.trim()} onClick={() => save(false)} className={BTN_LIGHT}>
          Save to library
        </button>
      </div>
      <p className="text-[11px] text-text-secondary">
        {!target ? "Choose an item under “For” to use this option. " : !ready ? "Tick each check to continue. " : ""}
        Used images are placeholders stored in this browser — replace them with a hosted photo before publishing.
      </p>
    </aside>
  );
}

/* ---------------- Needs an image ---------------- */

function NeedsTab({ needs }: { needs: ReturnType<typeof useNeedsImage> }) {
  const [filter, setFilter] = useState<"all" | "live" | "required">("all");
  const { cat, list } = needs;
  const shown = list.filter((e) => filter === "all" || (filter === "live" ? e.live : e.required));
  const pg = usePagination(shown, filter);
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
      {shown.length === 0 ? (
        <div className={cn(CARD, "text-center text-sm text-text-secondary")}>Everything here has a picture.</div>
      ) : (
        <ul className={cn(CARD, "divide-y divide-border-divider p-0")}>
          {pg.pageItems.map((e) => (
            <li key={`${e.kind}:${e.item.id}`} className="flex flex-wrap items-center gap-4 px-4 py-3">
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
              <Link to={`${ROUTES.adminStudio}?tab=create&for=${e.kind}:${e.item.id}`} className={cn(BTN_DARK, "h-8 text-xs")}>
                <Icon name="sparkles" size={13} /> Generate
              </Link>
            </li>
          ))}
        </ul>
      )}
      <Pagination p={pg} label="items" />
    </>
  );
}

/* ---------------- Library ---------------- */

function LibraryTab() {
  const library = useLibrary();
  const [q, setQ] = useState("");
  const [source, setSource] = useState<"all" | "uploaded" | "generated">("all");
  const [newest, setNewest] = useState(true);
  const shown = library.images
    .filter((i) => (source === "all" || i.source === source) && `${i.title} ${i.alt}`.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => (newest ? b.createdAt - a.createdAt : a.createdAt - b.createdAt));
  const pg = usePagination(shown, `${q}|${source}|${newest}`, 10);
  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <input type="search" aria-label="Search images" placeholder="Search images" value={q} onChange={(e) => setQ(e.target.value)} className={cn(FIELD, "h-9 max-w-xs")} />
        <Segmented
          label="Source"
          value={source}
          onChange={setSource}
          options={[
            { value: "all", label: "All" },
            { value: "uploaded", label: "Uploaded" },
            { value: "generated", label: "Generated" },
          ]}
        />
        <select aria-label="Sort" value={newest ? "new" : "old"} onChange={(e) => setNewest(e.target.value === "new")} className="h-9 rounded-lg border border-border-default bg-white px-2.5 text-xs">
          <option value="new">Newest</option>
          <option value="old">Oldest</option>
        </select>
        <span className="ml-auto text-xs text-text-secondary">{shown.length} images</span>
      </div>
      {shown.length === 0 ? (
        <div className={cn(CARD, "text-center text-sm text-text-secondary")}>No images yet. Upload one, or generate options on the Create tab.</div>
      ) : (
        <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
          {pg.pageItems.map((img) => {
            const n = usedBy(library, img.id);
            return (
              <li key={img.id} className="group relative rounded-xl border border-border-default bg-white p-1.5">
                {/* eslint-disable-next-line @next/next/no-img-element -- local data URL */}
                <img src={img.src} alt={img.alt} className="aspect-[4/3] w-full rounded-lg object-cover" />
                <div className="mt-1.5 flex items-center gap-1.5 px-0.5 text-[10px] text-text-secondary">
                  <span className="rounded border border-border-default px-1 font-semibold uppercase">{img.source}</span>
                  {n ? `Used by ${n}` : "Unused"}
                  <button type="button" aria-label={`Delete ${img.title}`} onClick={() => removeImage(img.id)} className="ml-auto grid size-6 place-items-center rounded text-text-secondary hover:bg-navy-soft hover:text-error-ink">
                    <Icon name="trash" size={12} />
                  </button>
                </div>
                <p className="truncate px-0.5 text-[11px] text-text-primary" title={img.title}>
                  {img.title}
                </p>
              </li>
            );
          })}
        </ul>
      )}
      <Pagination p={pg} label="images" />
      <p className="text-[11px] text-text-secondary">Stored in this browser only — not shared between machines or people.</p>
    </>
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

function StyleTab() {
  const settings = useAdminSettings();
  return (
    <>
      <div className="rounded-2xl bg-navy-100 px-5 py-4">
        <p className="text-[17px] type-display text-brand-navy">The ForkThis image style</p>
        <p className="mt-1 max-w-xl text-xs text-text-secondary">Honest portions, natural light and a consistent setting. Review every image before it is used.</p>
      </div>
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
