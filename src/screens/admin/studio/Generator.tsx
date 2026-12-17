"use client";

import { useState } from "react";
import { AppImage } from "@/components/AppImage";
import { Icon } from "@/components/Icon";
import { adminImagesApi, getErrorMessage } from "@/lib/api";
import type { StyleOptions } from "@/lib/api/endpoints/adminImages";
import { ROUTES } from "@/lib/constants/routes";
import { Link } from "@/lib/nav";
import { toast } from "@/lib/store/toast";
import { cn } from "@/lib/utils";
import { entries, listOf, useCatalogue } from "../catalogue";
import { Button } from "../primitives";
import { FIELD } from "../ui";
import { QaChecks } from "./QaChecks";
import { StyleOptionsPanel } from "./StyleOptionsPanel";
import { cleanStyle, useStudioConfig } from "./styleOptions";
import { compilePrompt, FIXES, formFor, presetFor, presetsWith, usePresetEdits, type Shot } from "./studioData";
import { saveToLibrary, useShoot, type Candidate, type Target } from "./useShoot";

const STEPS = ["Describe", "Pick one", "Refine and use"];

function Toggle<T extends string>({ label, value, onChange, options }: { label: string; value: T; onChange: (v: T) => void; options: [T, string][] }) {
  return (
    <div role="group" aria-label={label} className="flex w-fit flex-wrap gap-1 rounded-lg bg-[var(--admin-icon-well)] p-1">
      {options.map(([v, l]) => (
        <button key={v} type="button" aria-pressed={value === v} onClick={() => onChange(v)} className={cn("rounded-md px-3 py-1.5 text-xs font-semibold", value === v ? "bg-[var(--admin-selected)] text-[var(--admin-on-selected)]" : "text-brand-navy")}>
          {value === v && "✓ "}
          {l}
        </button>
      ))}
    </div>
  );
}

export function Generator() {
  const cat = useCatalogue();
  const edits = usePresetEdits();
  const { batches, pending, error, setError, run, reset } = useShoot();
  const [step, setStep] = useState(0);
  const [source, setSource] = useState<"dish" | "idea">("dish");
  const [type, setType] = useState<"recipes" | "fast-hacks">("recipes");
  const [dishId, setDishId] = useState("");
  const [idea, setIdea] = useState("");
  const [restaurant, setRestaurant] = useState("");
  const [mode, setMode] = useState<"preset" | "custom" | "studio">("preset");
  const { config } = useStudioConfig();
  const [style, setStyle] = useState<StyleOptions>({});
  const [dry, setDry] = useState<{ prompt?: string; aspectRatio?: string; model?: string } | null>(null);
  const [dryBusy, setDryBusy] = useState(false);
  const [custom, setCustom] = useState("");
  const [selected, setSelected] = useState<Candidate | null>(null);
  const [fix, setFix] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState("");

  const dishes = cat.data ? entries(cat.data, [type]) : [];
  const dish = source === "dish" ? dishes.find((d) => d.item.id === dishId) : undefined;
  const name = source === "dish" ? (dish?.name ?? "") : idea.trim();
  const shot: Shot = {
    mealType: type === "fast-hacks" ? "fast-hack" : "recipe",
    form: formFor(name),
    pizzaAngle: "overhead",
    name,
    ingredients: dish ? listOf(dish.item.ingredients).slice(0, 8).join(", ") : "",
    preset: restaurant,
    count: "",
    exclusions: "",
    modifications: [],
    sauces: "",
    note: "",
  };
  const compiled = compilePrompt(shot, edits);
  // "Studio rules" lets the image service build the prompt from the catalogue item and the style options.
  const studio = mode === "studio" && !!dish;
  const prompt = mode === "custom" ? custom.trim() : mode === "studio" ? name : compiled.positive;
  const ready = !!name && !!prompt && (mode !== "studio" || !!dish);
  const target: Target = {
    ...(dish && { entityId: dish.item.id }),
    entityType: type === "recipes" ? "recipe" : "fast_hack",
    assetType: type === "recipes" ? "dish_hero" : "fast_hack",
  };

  const chooseDish = (id: string) => {
    setDishId(id);
    const restaurantId = String(dishes.find((d) => d.item.id === id)?.item.restaurantId ?? "");
    const chain = cat.data?.restaurants?.find((r) => r.id === restaurantId);
    setRestaurant(presetFor(String(chain?.name ?? ""), edits)?.name ?? "");
  };

  const generate = async () => {
    setDone("");
    const request = studio
      ? cleanStyle(style)
      : { customPrompt: prompt, customNegativePrompt: compiled.negative, ...(source === "idea" && { title: name }) };
    const images = await run(target, request, name);
    if (images.length) {
      setSelected(images[0]);
      setStep(1);
    }
  };

  const apply = async () => {
    const key = selected?.stagingKeys.hero ?? selected?.stagingKeys.feed;
    if (!key || !fix.trim()) return;
    const change = FIXES.find(([label]) => label === fix)?.[1] ?? fix.trim();
    const images = await run(target, { sourceStagingKey: key, customPrompt: change, editStrength: style.editStrength ?? 0.65 }, fix.trim(), 1);
    if (images.length) {
      setSelected(images[0]);
      setFix("");
      setDone("");
    }
  };

  const showPrompt = async () => {
    if (dryBusy || !dish) return;
    setDryBusy(true);
    setError(null);
    try {
      const res = await adminImagesApi.preview({ ...target, ...cleanStyle(style), dryRun: true });
      setDry({ prompt: res.prompt, aspectRatio: res.aspectRatio, model: res.usedModelKey });
    } catch (e) {
      setError(getErrorMessage(e));
    }
    setDryBusy(false);
  };

  const act = async (work: () => Promise<unknown>, message: string) => {
    setBusy(true);
    setError(null);
    try {
      await work();
      setDone(message);
      toast.success(message);
    } catch (e) {
      setError(getErrorMessage(e));
    }
    setBusy(false);
  };

  const images = batches.flatMap((b) => b.images);

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-4">
      <Link to={ROUTES.adminCatalogue} className="text-xs font-semibold text-text-secondary hover:underline">
        ← Content
      </Link>
      <div>
        <h1 className="text-[28px] font-bold tracking-tight text-brand-navy">Generate images</h1>
        <p className="text-sm text-text-secondary">Make four image options for a dish, pick one, and ask for targeted edits.</p>
      </div>
      <ol className="flex flex-wrap gap-2">
        {STEPS.map((s, i) => (
          <li key={s}>
            <button type="button" aria-current={step === i ? "step" : undefined} disabled={pending || (i > 0 && !selected)} onClick={() => setStep(i)} className={cn("flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold text-brand-navy disabled:opacity-50", step === i ? "border-brand-navy bg-white" : "border-transparent")}>
              <span className={cn("grid size-5 place-items-center rounded-full text-[10px]", step === i ? "bg-brand-navy text-white" : "bg-navy-soft")}>{i + 1}</span>
              {s}
            </button>
          </li>
        ))}
      </ol>

      {step === 0 && (
        <form
          className="flex flex-col gap-4 rounded-2xl border border-border-default bg-white p-5"
          onSubmit={(e) => {
            e.preventDefault();
            if (ready) void generate();
          }}
        >
          <div>
            <h2 className="text-lg font-bold text-brand-navy">Set up the image</h2>
            <p className="text-xs text-text-secondary">Choose the dish, check the prompt, and generate four options.</p>
          </div>
          <Toggle label="Starting point" value={source} onChange={(v) => { setSource(v); if (v === "idea" && mode === "studio") setMode("preset"); reset(); setSelected(null); }} options={[["dish", "For an existing dish"], ["idea", "Start with an idea"]]} />
          <div>
            <p className="mb-1 text-xs font-semibold text-text-primary">Type</p>
            <Toggle label="Type" value={type} onChange={(v) => { setType(v); setDishId(""); setRestaurant(""); reset(); setSelected(null); }} options={[["recipes", "Recipe"], ["fast-hacks", "Fast hack"]]} />
          </div>
          {source === "dish" ? (
            <label className="block text-xs font-semibold text-text-primary">
              Dish
              <select value={dishId} onChange={(e) => chooseDish(e.target.value)} className={cn(FIELD, "mt-1")}>
                <option value="">{cat.data ? "Choose a dish" : "Loading…"}</option>
                {dishes.map((d) => (
                  <option key={d.item.id} value={d.item.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <label className="block text-xs font-semibold text-text-primary">
              Dish idea
              <input value={idea} onChange={(e) => setIdea(e.target.value)} placeholder="e.g. Lemon herb salmon with asparagus" className={cn(FIELD, "mt-1")} />
            </label>
          )}
          <label className="block text-xs font-semibold text-text-primary">
            Restaurant
            <select value={restaurant} disabled={type === "recipes"} onChange={(e) => setRestaurant(e.target.value)} className={cn(FIELD, "mt-1")}>
              <option value="">None</option>
              {presetsWith(edits).map((p) => (
                <option key={p.name}>{p.name}</option>
              ))}
            </select>
            <span className="mt-1 block font-normal text-text-secondary">Optional. Leave empty for home cooking.</span>
          </label>
          <div>
            <p className="mb-1 text-xs font-semibold text-text-primary">Prompt</p>
            <Toggle label="Prompt" value={mode} onChange={(v) => { setMode(v); setDry(null); if (v === "custom" && !custom && name) setCustom(compiled.positive); }} options={source === "dish" ? [["preset", "Preset prompt"], ["custom", "Custom prompt"], ["studio", "Studio rules"]] : [["preset", "Preset prompt"], ["custom", "Custom prompt"]]} />
            <p className="mt-1 text-xs text-text-secondary">
              {mode === "studio" ? "The image service writes the prompt from the dish and the options below." : "Built from the dish details. Switch to Custom to change it."}
            </p>
            {mode === "studio" ? (
              <div className="mt-2 flex flex-col gap-3 rounded-xl border border-border-default bg-navy-soft p-3">
                <StyleOptionsPanel config={config} value={style} onChange={(s) => { setStyle(s); setDry(null); }} restaurant={type === "fast-hacks"} />
                <div className="flex flex-wrap items-center gap-3">
                  <Button variant="secondary" size="sm" loading={dryBusy} disabled={!dish} onClick={() => void showPrompt()}>
                    Show the prompt
                  </Button>
                  <span className="text-[11px] text-text-secondary">{dish ? "A dry run: no image is made and nothing is charged." : "Choose a dish first."}</span>
                </div>
                {dry?.prompt && (
                  <div className="rounded-lg bg-white p-3">
                    <p className="text-[11px] font-semibold text-brand-navy">
                      Prompt{dry.aspectRatio ? ` · ${dry.aspectRatio}` : ""}{dry.model ? ` · ${dry.model}` : ""}
                    </p>
                    <p className="mt-1 whitespace-pre-wrap text-xs text-text-secondary">{dry.prompt}</p>
                  </div>
                )}
              </div>
            ) : mode === "preset" ? (
              <div className="mt-2 rounded-xl border border-border-default bg-navy-soft p-3">
                <p className="text-[11px] font-semibold text-brand-navy">Preset · from your dish</p>
                <p className="mt-1 text-xs text-text-secondary">{name ? compiled.positive : "Choose a dish to see its prompt"}</p>
              </div>
            ) : (
              <textarea aria-label="Custom prompt" rows={5} value={custom} onChange={(e) => setCustom(e.target.value)} className={cn(FIELD, "mt-2")} />
            )}
          </div>
          {(error || cat.error) && (
            <p role="alert" className="text-xs text-error-ink">
              {error || cat.error}
            </p>
          )}
          <div className="flex flex-wrap items-center justify-end gap-3">
            <span className="text-[11px] text-text-secondary">Each option is a paid generation.</span>
            <Button type="submit" icon="sparkles" loading={pending} disabled={!ready}>
              Generate 4 options
            </Button>
          </div>
        </form>
      )}

      {step === 1 && (
        <section className="rounded-2xl border border-border-default bg-white p-5">
          <h2 className="text-lg font-bold text-brand-navy">Pick one</h2>
          <p className="text-xs text-text-secondary">Choose the photo to refine or use.</p>
          <ul className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-4">
            {images.map((c) => (
              <li key={c.id}>
                <button type="button" aria-pressed={selected?.id === c.id} onClick={() => { setSelected(c); setDone(""); }} className={cn("block w-full rounded-xl border-2 p-1", selected?.id === c.id ? "border-brand-navy" : "border-border-default")}>
                  <AppImage src={c.src} alt={`${name} option ${c.option} of batch ${c.batch}`} className="aspect-square w-full rounded-lg object-cover" />
                  <span className="block text-left text-[11px] text-text-secondary">
                    Batch {c.batch} · Option {c.option}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          {error && <p role="alert" className="mt-2 text-xs text-error-ink">{error}</p>}
          <div className="mt-4 flex justify-between gap-2">
            <Button variant="secondary" loading={pending} onClick={() => void generate()}>
              Generate 4 more
            </Button>
            <Button disabled={!selected} onClick={() => setStep(2)}>
              Refine and use
            </Button>
          </div>
        </section>
      )}

      {step === 2 && selected && (
        <section className="grid gap-4 rounded-2xl border border-border-default bg-white p-5 md:grid-cols-2">
          <figure>
            <AppImage src={selected.src} alt={`${name}, selected photo`} className="aspect-[4/3] w-full rounded-xl object-cover" />
            <figcaption className="mt-1 text-[11px] text-text-secondary">
              <a href={selected.src} target="_blank" rel="noreferrer" className="underline">
                Open full size
              </a>
              {selected.qaProof && (
                <>
                  {" · "}
                  <a href={selected.qaProof} target="_blank" rel="noreferrer" className="underline">
                    QA proof
                  </a>
                </>
              )}
            </figcaption>
            <QaChecks qa={selected.qa} className="mt-2" />
          </figure>
          <div className="flex flex-col gap-3">
            <h2 className="text-lg font-bold text-brand-navy">Ask for a change</h2>
            <div className="flex flex-wrap gap-1">
              {FIXES.map(([label]) => (
                <button key={label} type="button" aria-pressed={fix === label} onClick={() => setFix(label)} className={cn("rounded-full border px-2.5 py-1 text-[11px] font-semibold", fix === label ? "border-brand-navy bg-brand-navy text-white" : "border-border-default text-brand-navy")}>
                  {label}
                </button>
              ))}
            </div>
            <label className="block text-xs font-semibold text-text-primary">
              Edit this photo
              <textarea rows={3} value={fix} onChange={(e) => setFix(e.target.value)} placeholder="Try: Make the plating less tidy." className={cn(FIELD, "mt-1")} />
            </label>
            <Button variant="secondary" size="sm" loading={pending} disabled={!fix.trim()} onClick={() => void apply()} className="self-end">
              Apply edit
            </Button>
            {error && <p role="alert" className="text-xs text-error-ink">{error}</p>}
            {done && (
              <p role="status" className="flex items-center gap-1.5 text-xs text-positive-ink">
                <Icon name="checkCircle" size={14} /> {done}
              </p>
            )}
            <div className="mt-auto flex flex-wrap justify-end gap-2">
              <Button variant="secondary" loading={busy} onClick={() => void act(() => saveToLibrary(selected.src, name), "Saved to the media library.")}>
                Save to library
              </Button>
              {dish && (
                <Button
                  loading={busy}
                  onClick={() => {
                    if (!window.confirm(`Use this photo for ${dish.name}? It shows straight away if the dish is published.`)) return;
                    void act(() => adminImagesApi.approve([{ entityType: target.entityType, entityId: dish.item.id, stagingKeys: selected.stagingKeys }]), `Saved to ${dish.name}.`);
                  }}
                >
                  Use for this dish
                </Button>
              )}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
