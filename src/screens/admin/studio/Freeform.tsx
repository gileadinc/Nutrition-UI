"use client";

import { useEffect, useState } from "react";
import { AppImage } from "@/components/AppImage";
import { Icon } from "@/components/Icon";
import { adminImagesApi, getErrorMessage, type ImageModel } from "@/lib/api";
import { ROUTES } from "@/lib/constants/routes";
import { Link } from "@/lib/nav";
import { toast } from "@/lib/store/toast";
import { cn } from "@/lib/utils";
import { entries, listOf, useCatalogue } from "../catalogue";
import { IMAGE_CHECKS } from "../checks";
import { UploadDialog } from "../ImageDialogs";
import { withRecipeContext } from "../imagePrompt";
import { useLibrary, type Vessel } from "../imageLibrary";
import { Button } from "../primitives";
import { CARD, FIELD } from "../ui";
import { saveToLibrary, useShoot, type Candidate, type Target } from "./useShoot";

const SUGGESTIONS = ["Lemon Herb Salmon", "Grilled Chicken Grain Bowl", "Greek Yogurt with Berries", "Turkey Avocado Wrap"];
const AVOID =
  "hands, faces, people, logos, brand marks, cutlery in action, scattered ingredients, stacked props, garnish drama, steam, black slate, marble, dark moody boards, extreme macro, dramatic low angle, shallow bokeh, flash, rim light, hard highlights, hyper-glossy AI sheen, watermark, text or numerals";

/** The house style, with only the dish, its components and the vessel changing. */
export const housePrompt = (dish: string, components: string, vessel: Vessel) =>
  [
    "Use case: photorealistic-natural",
    "Asset type: nutrition app recipe photography",
    `Primary request: Create a realistic food photograph of ${dish}.`,
    `Subject: one honest single-serving portion${components ? ` containing ${components}` : ""}, arranged naturally in one matte warm-white ceramic ${vessel}.`,
    "Style/medium: natural editorial food photography, credible home-cooked texture, not commercial advertising.",
    "Composition/framing: native 4:3 landscape; subject centered and fills 60-70% of frame; composition must survive center crops to 1:1 and 16:9.",
    `Camera: ${vessel === "bowl" ? "directly overhead" : "45-degree three-quarter view"}.`,
    "Lighting/mood: one soft daylight source from upper left with gentle falloff; calm and warm.",
    "Scene/backdrop: pale natural wood or warm linen.",
    "Constraints: exactly one dish and one vessel; honest portion sizing; physically plausible food.",
  ].join("\n");

export function Freeform({ initialTarget }: { initialTarget: string }) {
  const cat = useCatalogue();
  const library = useLibrary();
  const [dishText, setDishText] = useState("");
  const [components, setComponents] = useState("");
  const [target, setTarget] = useState(initialTarget);
  const [vessel, setVessel] = useState<Vessel>("plate");
  const [customPrompt, setCustomPrompt] = useState("");
  const [modelKey, setModelKey] = useState("");
  const [models, setModels] = useState<ImageModel[]>([]);
  const [refData, setRefData] = useState<{ name: string; uri: string } | null>(null);
  const [refUrl, setRefUrl] = useState("");
  const [referencing, setReferencing] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [picked, setPicked] = useState<Candidate | null>(null);
  const { batches, pending, error, run } = useShoot();

  const catalogue = cat.data ? entries(cat.data, ["recipes", "fast-hacks"]) : [];
  const entry = catalogue.find((e) => `${e.kind}:${e.item.id}` === target);
  const dish = dishText.trim() || entry?.name || "";
  const spec: Target = {
    ...(entry && { entityId: entry.item.id }),
    entityType: entry?.kind === "fast-hacks" ? "fast_hack" : "recipe",
    assetType: entry?.kind === "fast-hacks" ? "fast_hack" : "dish_hero",
  };
  const images = batches.flatMap((b) => b.images);
  const stage = picked || images.length ? 3 : pending ? 2 : 1;

  useEffect(() => {
    let cancelled = false;
    adminImagesApi.getConfig().then((r) => !cancelled && setModels(r.models)).catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  function pickReference(file: File | undefined) {
    if (!file) return setRefData(null);
    if (!file.type.startsWith("image/")) return toast.error("Choose an image file");
    if (file.size > 10 * 1024 * 1024) return toast.error("The reference photo must be under 10 MB");
    const reader = new FileReader();
    reader.onload = () => {
      setRefData({ name: file.name, uri: String(reader.result) });
      setRefUrl("");
    };
    reader.onerror = () => toast.error("Couldn’t read that file");
    reader.readAsDataURL(file);
  }

  const generate = async () => {
    setPicked(null);
    const context = entry && {
      title: entry.name,
      description: typeof entry.item.description === "string" ? entry.item.description : undefined,
      category: typeof entry.item.category === "string" ? entry.item.category : undefined,
      ingredients: listOf(entry.item.ingredients),
    };
    const prompt = customPrompt.trim()
      ? context
        ? withRecipeContext(customPrompt, context)
        : customPrompt.trim()
      : housePrompt(dish, components.trim() || (context?.ingredients.slice(0, 8).join(", ") ?? ""), vessel);
    await run(
      spec,
      {
        customPrompt: prompt,
        customNegativePrompt: AVOID,
        ...(!entry && { title: dish }),
        ...(modelKey && { modelKey }),
        ...(refData ? { referenceImageBase64: refData.uri } : refUrl.trim() ? { referenceImageUrl: refUrl.trim() } : {}),
      },
      dish,
    );
  };

  return (
    <>
      <ol className="grid gap-2 md:grid-cols-3">
        {[
          ["1. Choose and describe", entry ? `For ${entry.name}` : "Choose an item or describe a dish"],
          ["2. Generate options", "4 options per run"],
          ["3. Select and save", picked ? "Review the selected image" : "Select an image to review it"],
        ].map(([t, s], i) => (
          <li key={t} className={cn("rounded-xl px-4 py-3", stage === i + 1 ? "bg-navy-100" : "bg-white")}>
            <p className="text-[13px] font-semibold text-text-primary">{t}</p>
            <p className="text-xs text-text-secondary">{s}</p>
          </li>
        ))}
      </ol>

      <div className={cn("grid items-start gap-5", picked && "xl:grid-cols-[minmax(0,1fr)_380px]")}>
        <div className="flex min-w-0 flex-col gap-5">
          <form
            className={CARD}
            onSubmit={(e) => {
              e.preventDefault();
              if (dish) void generate();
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
            <label className="mt-4 block text-[11px] font-medium text-text-secondary">
              Dish
              <input value={dishText} onChange={(e) => setDishText(e.target.value)} placeholder={entry?.name ?? "Describe the dish — e.g. Lemon herb salmon"} className="block w-full border-0 bg-transparent p-0 text-base font-semibold text-text-primary outline-none" />
            </label>
            <label className="mt-3 block text-[11px] font-medium text-text-secondary">
              Main components (optional)
              <input value={components} onChange={(e) => setComponents(e.target.value)} placeholder="What is on the plate, with honest quantities" className="block w-full border-0 bg-transparent p-0 text-sm text-text-primary outline-none" />
            </label>
            <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-border-divider pt-4">
              <label className="flex items-center gap-1.5 text-xs text-text-secondary">
                For
                <select value={target} onChange={(e) => { setTarget(e.target.value); setPicked(null); }} className="h-8 max-w-56 rounded-full border border-border-default bg-white px-2.5 text-xs font-semibold text-text-primary">
                  <option value="">No item</option>
                  {catalogue.map((e) => (
                    <option key={`${e.kind}:${e.item.id}`} value={`${e.kind}:${e.item.id}`}>
                      {e.name}
                    </option>
                  ))}
                </select>
              </label>
              <div role="group" aria-label="Vessel" className="flex gap-1 rounded-full bg-[var(--admin-icon-well)] p-1">
                {(["plate", "bowl"] as const).map((v) => (
                  <button key={v} type="button" aria-pressed={vessel === v} onClick={() => setVessel(v)} className={cn("rounded-full px-3 py-0.5 text-xs font-semibold text-brand-navy", vessel === v && "bg-white shadow-sm")}>
                    {v}
                  </button>
                ))}
              </div>
              <span className="text-[11px] text-text-secondary">{vessel === "bowl" ? "Overhead" : "45° three-quarter"} · 4:3 · 4 images</span>
              <Button variant="ghost" size="sm" icon="image" aria-expanded={referencing} onClick={() => setReferencing(!referencing)} className="ml-auto">
                Reference
              </Button>
              <Button variant="ghost" size="sm" icon="arrowUpSmall" onClick={() => setUploading(true)}>
                Upload
              </Button>
              <Button type="submit" icon="sparkles" loading={pending} disabled={!dish}>
                {images.length ? "Generate again" : "Generate"}
              </Button>
            </div>
            {referencing && (
              <div className="mt-3 grid gap-3 rounded-xl border border-border-default p-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="ref-file" className="block text-xs font-semibold text-text-primary">
                    Reference photo (max 10 MB)
                  </label>
                  <input id="ref-file" type="file" accept="image/*" onChange={(e) => pickReference(e.target.files?.[0])} className="mt-1 block w-full text-xs" />
                  {refData ? (
                    <p className="mt-1.5 flex items-center gap-2 text-[11px] text-text-secondary">
                      <AppImage src={refData.uri} alt="" className="size-8 rounded object-cover" />
                      <span className="min-w-0 truncate">{refData.name}</span>
                      <button type="button" onClick={() => setRefData(null)} className="ml-auto underline">
                        Remove
                      </button>
                    </p>
                  ) : (
                    <input aria-label="Reference photo link" value={refUrl} onChange={(e) => setRefUrl(e.target.value)} placeholder="…or paste an https:// link" className={cn(FIELD, "mt-1.5 h-8 text-xs")} />
                  )}
                </div>
                <label className="block text-xs font-semibold text-text-primary">
                  Model (this run only)
                  <select value={modelKey} onChange={(e) => setModelKey(e.target.value)} className={cn(FIELD, "mt-1")}>
                    <option value="">Studio default</option>
                    {models.map((m) => (
                      <option key={m.key} value={m.key} disabled={m.configured === false}>
                        {(m.label ?? m.key) + (m.configured === false ? " (not set up yet)" : "")}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block text-xs font-semibold text-text-primary sm:col-span-2">
                  Custom prompt (optional, replaces the house style)
                  <textarea rows={3} value={customPrompt} onChange={(e) => setCustomPrompt(e.target.value)} className={cn(FIELD, "mt-1")} />
                </label>
              </div>
            )}
          </form>

          {error && (
            <p role="alert" className="rounded-xl border border-border-default bg-white px-4 py-2.5 text-xs text-error-ink">
              {error}
            </p>
          )}
          {pending && (
            <p role="status" className="rounded-xl bg-navy-100 py-8 text-center text-xs text-text-secondary">
              Generating four options. This can take up to a minute…
            </p>
          )}

          {images.length > 0 ? (
            <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {images.map((c) => (
                <li key={c.id}>
                  <button type="button" aria-pressed={picked?.id === c.id} onClick={() => setPicked(c)} className={cn("block w-full overflow-hidden rounded-xl", picked?.id === c.id && "ring-2 ring-[var(--admin-selected)] ring-offset-2")}>
                    <AppImage src={c.src} alt={`Batch ${c.batch}, option ${c.option}`} className="aspect-[4/3] w-full object-cover" />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            !pending && (
              <div className="text-center">
                <h2 className="text-lg font-bold text-brand-navy">What do you want to picture?</h2>
                <ul className="mt-3 flex flex-wrap justify-center gap-2">
                  {SUGGESTIONS.map((s) => (
                    <li key={s}>
                      <button type="button" onClick={() => setDishText(s)} className="rounded-full border border-border-default bg-white px-3 py-1.5 text-xs font-semibold text-text-primary hover:bg-navy-soft">
                        {s}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )
          )}

          {library.images.length > 0 && (
            <section>
              <div className="mb-2 flex items-center justify-between">
                <h2 className="text-[15px] type-display text-brand-navy">From the library</h2>
                <Link to={`${ROUTES.adminStudio}?tab=library`} className="text-xs type-button text-brand-navy">
                  See all
                </Link>
              </div>
              <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {library.images.slice(0, 4).map((img) => (
                  <li key={img.id}>
                    <AppImage src={img.src} alt={img.alt} className="aspect-[4/3] w-full rounded-xl object-cover" />
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        {picked && (
          <PickedPanel
            key={picked.id}
            image={picked}
            target={spec}
            name={entry?.name ?? dish}
            forItem={!!entry}
            onClose={() => setPicked(null)}
          />
        )}
      </div>
      {uploading && <UploadDialog onClose={() => setUploading(false)} onSaved={() => setUploading(false)} />}
    </>
  );
}

function PickedPanel({ image, target, name, forItem, onClose }: { image: Candidate; target: Target; name: string; forItem: boolean; onClose: () => void }) {
  const checksNeeded = IMAGE_CHECKS.filter((c) => ["Recipe fidelity", "Portion integrity", "Artifact check"].includes(c.title));
  const [checks, setChecks] = useState<string[]>([]);
  const [alt, setAlt] = useState(name);
  const [change, setChange] = useState("");
  const [busy, setBusy] = useState(false);
  const { batches, pending, error, run } = useShoot();
  const current = batches.at(-1)?.images[0] ?? image;
  const ready = checks.length === checksNeeded.length && !!alt.trim();

  const act = async (work: () => Promise<unknown>, message: string) => {
    setBusy(true);
    try {
      await work();
      toast.success(message);
      onClose();
    } catch (e) {
      toast.error(getErrorMessage(e));
    }
    setBusy(false);
  };

  return (
    <aside className={cn(CARD, "flex flex-col gap-4 xl:sticky xl:top-4")} aria-label="Selected image">
      <div className="flex items-center justify-between">
        <p className="text-[13px] font-semibold text-text-primary">Selected image</p>
        <button type="button" onClick={onClose} aria-label="Close" className="grid size-7 place-items-center rounded-lg hover:bg-navy-soft">
          <Icon name="close" size={14} />
        </button>
      </div>
      <AppImage src={current.src} alt={alt} className="aspect-[4/3] w-full rounded-xl object-cover" />
      {current.qaProof && (
        <a href={current.qaProof} target="_blank" rel="noreferrer" className="text-xs font-semibold text-brand-navy underline">
          Safe-zone proof
        </a>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const key = current.stagingKeys.hero ?? current.stagingKeys.feed;
          if (key && change.trim()) void run(target, { sourceStagingKey: key, customPrompt: change.trim(), editStrength: 0.65 }, change.trim(), 1).then(() => setChange(""));
        }}
      >
        <label className="block text-xs font-semibold text-text-primary">
          Adjust this image
          <textarea rows={2} value={change} onChange={(e) => setChange(e.target.value)} placeholder="e.g. Keep the same plate and angle, add fresh blueberries on top" className={cn(FIELD, "mt-1")} />
        </label>
        <Button type="submit" variant="secondary" size="sm" loading={pending} disabled={!change.trim()} className="mt-2">
          Apply change
        </Button>
        {error && <p role="alert" className="mt-1 text-xs text-error-ink">{error}</p>}
      </form>
      <div>
        <p className="text-xs font-semibold text-text-primary">Where it will be cropped</p>
        <div className="mt-2 flex items-end gap-2">
          {[
            ["4:3 card", "aspect-[4/3] w-24"],
            ["1:1 list", "aspect-square w-14"],
            ["16:9 banner", "aspect-video w-28"],
          ].map(([label, size]) => (
            <figure key={label}>
              <AppImage src={current.src} alt="" className={cn(size, "rounded-md object-cover")} />
              <figcaption className="mt-0.5 text-[10px] text-text-secondary">{label}</figcaption>
            </figure>
          ))}
        </div>
      </div>
      <fieldset>
        <legend className="text-xs font-semibold text-text-primary">Confirm you have looked for</legend>
        {checksNeeded.map((c) => (
          <label key={c.title} className="mt-2 flex items-start gap-2 text-xs">
            <input type="checkbox" checked={checks.includes(c.title)} onChange={(e) => setChecks(e.target.checked ? [...checks, c.title] : checks.filter((t) => t !== c.title))} className="mt-0.5" />
            <span>
              <b className="text-text-primary">{c.title}.</b> <span className="text-text-secondary">{c.body}</span>
            </span>
          </label>
        ))}
      </fieldset>
      <label className="block text-xs font-semibold text-text-primary">
        Alt text · required
        <textarea rows={2} value={alt} onChange={(e) => setAlt(e.target.value)} className={cn(FIELD, "mt-1")} />
      </label>
      <div className="flex flex-wrap gap-2 border-t border-border-divider pt-3">
        <Button variant="secondary" loading={busy} disabled={!ready} onClick={() => void act(() => saveToLibrary(current.src, alt.trim()), "Saved to the media library.")}>
          Save to library
        </Button>
        {forItem && (
          <Button
            loading={busy}
            disabled={!ready}
            onClick={() => void act(() => adminImagesApi.approve([{ entityType: target.entityType as "recipe" | "fast_hack", entityId: target.entityId!, stagingKeys: current.stagingKeys }]), `Published for ${name}`)}
          >
            Approve &amp; publish to catalogue
          </Button>
        )}
      </div>
      <p className="text-[11px] text-text-secondary">
        {!ready ? "Tick each check and add alt text to continue. " : ""}
        {forItem ? "Publishing updates the item’s image straight away." : "Choose an item under “For” to publish to the catalogue."}
      </p>
    </aside>
  );
}
