"use client";

import { useState } from "react";
import { AppImage } from "@/components/AppImage";
import { Dialog } from "@/components/Collections";
import { Icon } from "@/components/Icon";
import { adminApi, adminImagesApi, getErrorMessage, type AdminItem } from "@/lib/api";
import { ROUTES } from "@/lib/constants/routes";
import { useApiResource } from "@/lib/hooks";
import { Link } from "@/lib/nav";
import { toast } from "@/lib/store/toast";
import { cn } from "@/lib/utils";
import { listOf, statusOf } from "../catalogue";
import { ImagePickerDialog, UploadDialog } from "../ImageDialogs";
import { linkPlaceholder, placeholderFor, useLibrary } from "../imageLibrary";
import { Button } from "../primitives";
import { FIELD, Loading } from "../ui";
import {
  cameraLabel,
  cameraOf,
  compilePrompt,
  FIXES,
  formFor,
  markReview,
  presetFor,
  presetsWith,
  STAGE_LABEL,
  stageOf,
  usePresetEdits,
  useReviews,
  type Form,
  type Shot,
} from "./studioData";
import { useShoot, type Candidate } from "./useShoot";

export type DishKind = "recipes" | "fast-hacks";
type Step = "brief" | "pick" | "refine" | "review";
const STEPS: { id: Step; label: string }[] = [
  { id: "brief", label: "Photo brief" },
  { id: "pick", label: "Choose a photo" },
  { id: "refine", label: "Refine" },
  { id: "review", label: "Review & save" },
];
const CHECKS: [string, string, string][] = [
  ["white", "Pure white background", "No grey seams; a soft shadow may sit beneath the dish"],
  ["logo", "No logos or text", "Packaging and surfaces are clean"],
  ["vessel", "Correct vessel", "Fast hacks sit directly on unbranded packaging"],
  ["angle", "Correct angle", "Matches the camera lock"],
  ["protein", "Protein prominent", "Main protein is visually prominent"],
];
const ISSUES = ["Wrong container or packaging", "Background not pure white", "Wrong camera angle", "Unwanted garnish or specks", "Logo or typography", "Plate under fast hack", "Protein not prominent"];
const MODIFICATIONS = ["Bun removed", "Double protein", "No mayo", "No cheese", "Sauce on side", "Fries inside sandwich"];
const RATIOS = { "4:3 app card": 4 / 3, "1:1 list": 1, "16:9 banner": 16 / 9 };

const ENTITY = {
  recipes: { entityType: "recipe", assetType: "dish_hero" },
  "fast-hacks": { entityType: "fast_hack", assetType: "fast_hack" },
} as const;

const Panel = ({ className, children, label }: { className?: string; children: React.ReactNode; label?: string }) => (
  <section aria-label={label} className={cn("rounded-2xl border border-border-default bg-white p-4", className)}>
    {children}
  </section>
);

export function Workspace({ kind, id, fromCreator }: { kind: DishKind; id: string; fromCreator: boolean }) {
  const item = useApiResource(() => adminApi.get(kind, id), [kind, id]);
  const restaurantId = String(item.data?.restaurantId ?? "");
  const restaurant = useApiResource(() => adminApi.get("restaurants", restaurantId), [restaurantId], { enabled: !!restaurantId });
  if (item.error)
    return (
      <p role="alert" className="text-sm text-error-ink">
        {item.error}
      </p>
    );
  if (!item.data || (restaurantId && !restaurant.data && !restaurant.error)) return <Loading />;
  return (
    <Shoot
      key={`${kind}:${id}`}
      kind={kind}
      item={item.data}
      restaurant={String(restaurant.data?.name ?? "")}
      fromCreator={fromCreator}
      onSaved={item.refetch}
    />
  );
}

function Shoot({
  kind,
  item,
  restaurant,
  fromCreator,
  onSaved,
}: {
  kind: DishKind;
  item: AdminItem;
  restaurant: string;
  fromCreator: boolean;
  onSaved: () => void;
}) {
  const key = `${kind}:${item.id}`;
  const title = String(item.title ?? "Untitled");
  const edits = usePresetEdits();
  const reviews = useReviews();
  const library = useLibrary();
  const attached = (item.imageUrl as string | undefined) || placeholderFor(library, kind, item.id)?.src;
  const stage = stageOf(item, reviews[key]);
  const ingredientNames = listOf(item.ingredients);
  const [shot, setShot] = useState<Shot>(() => ({
    mealType: kind === "fast-hacks" ? "fast-hack" : "recipe",
    form: formFor(title),
    pizzaAngle: "overhead",
    name: title,
    ingredients: ingredientNames.slice(0, 8).join(", "),
    preset: presetFor(restaurant)?.name ?? "",
    count: "",
    exclusions: "",
    modifications: [],
    sauces: "",
    note: "",
  }));
  const set = <K extends keyof Shot>(k: K, v: Shot[K]) => setShot((s) => ({ ...s, [k]: v }));
  const { batches, pending, error, setError, run } = useShoot();
  const [step, setStep] = useState<Step>("brief");
  const [selected, setSelected] = useState<Candidate | null>(null);
  const [compare, setCompare] = useState<Candidate | null>(null);
  const [fix, setFix] = useState("");
  const [frame, setFrame] = useState<keyof typeof RATIOS>("4:3 app card");
  const [checked, setChecked] = useState<string[]>([]);
  const [alt, setAlt] = useState(title);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState("");
  const [dialog, setDialog] = useState<"library" | "upload" | "flag" | "confirm" | null>(null);
  const [more, setMore] = useState(false);
  const compiled = compilePrompt(shot, edits);
  const fast = shot.mealType === "fast-hack";
  const chosen = fast ? presetFor(shot.preset, edits) : undefined;
  const camera = cameraOf(shot);
  const needsPreset = fast && !shot.preset;
  const blocker = !shot.name.trim() ? "Enter a dish name first." : needsPreset ? "Choose a restaurant preset first." : "";

  const reference = compiled.reference
    ? compiled.reference.startsWith("data:")
      ? { referenceImageBase64: compiled.reference }
      : { referenceImageUrl: compiled.reference }
    : {};
  const target = { entityId: item.id, ...ENTITY[kind] };

  const select = (c: Candidate) => {
    setSelected(c);
    setChecked([]);
    setSaved("");
  };

  const generate = async () => {
    const images = await run(
      target,
      { customPrompt: compiled.positive, customNegativePrompt: compiled.negative, ...reference },
      shot.note || "Photo brief",
    );
    if (images.length) {
      select(images[0]);
      setStep("pick");
    }
  };

  const apply = async () => {
    const source = selected?.stagingKeys.hero ?? selected?.stagingKeys.feed;
    if (!source || !fix.trim()) return;
    const change = FIXES.find(([label]) => label === fix.trim())?.[1] ?? fix.trim();
    const images = await run(target, { sourceStagingKey: source, customPrompt: change, editStrength: 0.65 }, fix.trim(), 1);
    if (images.length) {
      select(images[0]);
      setFix("");
    }
  };

  const approve = async () => {
    if (!selected) return;
    setSaving(true);
    setError(null);
    try {
      await adminImagesApi.approve([{ entityType: ENTITY[kind].entityType, entityId: item.id, stagingKeys: selected.stagingKeys }]);
      markReview(key, { title, approved: true, flagged: false });
      setSaved("Photo saved to the dish and signed off.");
      onSaved();
    } catch (e) {
      setError(getErrorMessage(e));
    }
    setSaving(false);
    setDialog(null);
  };

  const back = fromCreator
    ? { to: ROUTES.adminCatalogueItem(kind, item.id), label: "Back to draft" }
    : { to: ROUTES.adminStudio, label: "Image catalogue" };

  const toolField = (label: string, value: string, onChange: (v: string) => void, placeholder: string) => (
    <label className="block text-xs font-semibold text-text-primary">
      {label}
      <input value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} className={cn(FIELD, "mt-1")} />
    </label>
  );

  const preview = (c: Candidate) => (
    <figure>
      <div style={{ aspectRatio: RATIOS[frame] }}>
        <AppImage src={c.src} alt={`${title} option ${c.option}`} className="size-full rounded-xl border border-border-default bg-white object-cover" />
      </div>
      <figcaption className="mt-1 text-[11px] text-text-secondary">
        Batch {c.batch} · Option {c.option}
        {c.model ? ` · ${c.model}` : ""}
      </figcaption>
    </figure>
  );

  const framing = (
    <details className="rounded-xl border border-border-default px-3 py-2 text-xs">
      <summary className="cursor-pointer font-semibold text-text-primary">Framing and inspection tools</summary>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        {(Object.keys(RATIOS) as (keyof typeof RATIOS)[]).map((r) => (
          <button key={r} type="button" aria-pressed={frame === r} onClick={() => setFrame(r)} className={cn("rounded-lg px-2 py-1", frame === r ? "bg-primary text-white" : "bg-[var(--admin-icon-well)] text-brand-navy")}>
            {r}
          </button>
        ))}
        {selected?.qaProof && (
          <a href={selected.qaProof} target="_blank" rel="noreferrer" className="font-semibold text-brand-navy underline">
            Safe-zone proof
          </a>
        )}
        {selected && (
          <a href={selected.src} target="_blank" rel="noreferrer" className="font-semibold text-brand-navy underline">
            Open full size
          </a>
        )}
      </div>
    </details>
  );

  return (
    <div className="flex flex-col gap-3">
      <header className="rounded-2xl bg-brand-navy px-5 py-4 text-white">
        <nav aria-label="Breadcrumb" className="text-[11px] text-white/70">
          <Link to={back.to} className="text-white underline-offset-2 hover:underline">
            {back.label}
          </Link>{" "}
          / Image Studio
        </nav>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold">{title}</h1>
            <p className="mt-1 flex flex-wrap gap-2 text-[11px] font-semibold">
              <span className="rounded-md bg-white px-2 py-0.5 text-brand-navy">{fast ? "Fast Hack" : "Homemade Recipe"}</span>
              <span className="rounded-md bg-accent-soft px-2 py-0.5 text-accent-ink">{STAGE_LABEL[stage]}</span>
            </p>
          </div>
          <div className="flex flex-wrap gap-3 text-xs font-semibold">
            <button type="button" onClick={() => setDialog("library")}>
              Upload or choose a photo
            </button>
            <Link to={`${ROUTES.adminStudio}?tab=presets`}>Presets &amp; flags</Link>
          </div>
        </div>
      </header>

      <nav aria-label="Photo workflow" className="grid grid-cols-2 overflow-hidden rounded-xl border border-border-default bg-white sm:grid-cols-4">
        {STEPS.map((s, i) => (
          <button
            key={s.id}
            type="button"
            aria-current={step === s.id ? "step" : undefined}
            disabled={pending || ((s.id === "refine" || s.id === "review") && !selected) || (s.id === "pick" && !batches.length)}
            onClick={() => setStep(s.id)}
            className={cn("flex items-center gap-2 px-3 py-2 text-xs font-semibold text-brand-navy disabled:opacity-50", step === s.id && "bg-[var(--admin-icon-well)]")}
          >
            <span className={cn("grid size-5 place-items-center rounded-full text-[10px]", step === s.id ? "bg-brand-navy text-white" : "bg-navy-soft")}>{i + 1}</span>
            {s.label}
          </button>
        ))}
      </nav>

      {step === "review" && selected ? (
        <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,1.6fr)_minmax(260px,1fr)]">
          <Panel label="Final look">
            <h2 className="text-sm font-bold text-brand-navy">Ready for a final look?</h2>
            <p className="mb-3 text-xs text-text-secondary">Check the framing, background, and dish details.</p>
            {framing}
            <div className="mt-3">{preview(selected)}</div>
          </Panel>
          <Panel label="Final photo checks" className="flex flex-col gap-3">
            <div>
              <h3 className="text-sm font-bold text-brand-navy">Final photo checks</h3>
              <p className="text-xs text-text-secondary">
                {statusOf(item) === "PUBLISHED" ? "Replacing this photo updates a published item. You’ll confirm first." : "Saving attaches this photo to the dish."}
              </p>
            </div>
            <fieldset className="flex flex-col gap-2">
              {CHECKS.map(([cid, label, hint]) => (
                <label key={cid} className="flex items-start gap-2 text-xs">
                  <input type="checkbox" checked={checked.includes(cid)} onChange={(e) => setChecked(e.target.checked ? [...checked, cid] : checked.filter((c) => c !== cid))} className="mt-0.5" />
                  <span>
                    <b className="text-text-primary">{label}</b>
                    <span className="block text-text-secondary">{cid === "vessel" && !fast ? "Plain white ceramic dinnerware" : hint}</span>
                  </span>
                </label>
              ))}
            </fieldset>
            {toolField("Image alt text", alt, setAlt, "What the photo shows")}
            {saved && <p role="status" className="rounded-lg border border-teal-action/40 bg-teal-action/10 px-3 py-2 text-xs text-positive-ink">{saved}</p>}
            {error && <p role="alert" className="text-xs text-error-ink">{error}</p>}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Button variant="secondary" size="sm" onClick={() => setStep("refine")}>Back to refine</Button>
              <Button variant="ghost" size="sm" onClick={() => setDialog("flag")}>Flag recurring issue</Button>
            </div>
            <Button loading={saving} disabled={checked.length < CHECKS.length || !alt.trim() || !!saved} onClick={() => (statusOf(item) === "PUBLISHED" ? setDialog("confirm") : void approve())}>
              Approve &amp; save
            </Button>
            {saved && fromCreator && (
              <Link to={back.to} className="text-center text-xs font-semibold text-brand-navy underline">
                Back to the dish
              </Link>
            )}
          </Panel>
        </div>
      ) : (
        <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,1fr)_260px]">
          <div className="flex min-w-0 flex-col gap-3">
            <Panel label="Image options" className="bg-[var(--admin-icon-well)]">
              {batches.length === 0 && !pending && (
                <div className="flex flex-col items-center gap-2 py-10 text-center">
                  <span className="grid size-10 place-items-center rounded-xl bg-white text-brand-navy">
                    <Icon name="camera" size={20} />
                  </span>
                  <h2 className="text-2xl font-bold text-brand-navy">What are we shooting?</h2>
                  <p className="text-xs text-text-secondary">Describe your shot, then pick from four options.</p>
                  {attached && (
                    <>
                      <AppImage src={attached} alt={`${title} current photo`} className="mt-2 h-28 w-40 rounded-xl object-cover" />
                      <p className="text-[11px] text-text-secondary">Current photo</p>
                    </>
                  )}
                </div>
              )}
              {compare && selected && (
                <div className="mb-3 grid gap-3 sm:grid-cols-2">
                  {preview(compare)}
                  {preview(selected)}
                </div>
              )}
              {batches.map((b) => (
                <div key={b.number} className="mb-3 rounded-xl bg-white p-3">
                  <p className="flex flex-wrap justify-between gap-2 text-[11px] text-text-secondary">
                    <b className="text-text-primary">Batch {b.number}</b>
                    <span>
                      {b.request} · {b.at.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}
                    </span>
                  </p>
                  <ul className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {b.images.map((c) => (
                      <li key={c.id}>
                        <button type="button" aria-pressed={selected?.id === c.id} onClick={() => select(c)} className={cn("block w-full rounded-lg border-2 p-1", selected?.id === c.id ? "border-brand-navy" : "border-border-default")}>
                          <AppImage src={c.src} alt={`Option ${c.option}`} className="aspect-square w-full rounded-md object-cover" />
                          <span className="block text-left text-[11px] text-text-secondary">Option {c.option}</span>
                        </button>
                        <button type="button" aria-pressed={compare?.id === c.id} onClick={() => setCompare(compare?.id === c.id ? null : c)} className="mt-1 w-full rounded-md border border-border-default py-1 text-[11px] font-semibold text-brand-navy">
                          {compare?.id === c.id ? "Stop comparing" : "Compare"}
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
              {pending && <p role="status" className="py-6 text-center text-xs text-text-secondary">Rendering food imagery… this can take up to a minute.</p>}
              {selected && step === "pick" && (
                <div className="flex justify-end">
                  <Button size="sm" onClick={() => setStep("refine")}>Continue with option {selected.option}</Button>
                </div>
              )}
            </Panel>

            <form
              className="rounded-2xl border border-border-default bg-white p-3"
              onSubmit={(e) => {
                e.preventDefault();
                if (!blocker) void generate();
              }}
            >
              <div className="grid gap-2 sm:grid-cols-3">
                {toolField("Dish name", shot.name, (v) => set("name", v), "e.g. Double-stack chicken sandwich")}
                {fast && (
                  <label className="block text-xs font-semibold text-text-primary">
                    Restaurant preset
                    <select value={shot.preset} onChange={(e) => set("preset", e.target.value)} className={cn(FIELD, "mt-1")}>
                      <option value="">Choose a restaurant preset</option>
                      {presetsWith(edits).map((p) => (
                        <option key={p.name}>{p.name}</option>
                      ))}
                    </select>
                  </label>
                )}
                {toolField("Visible ingredients", shot.ingredients, (v) => set("ingredients", v), "e.g. Sweet potato, chickpeas")}
              </div>
              <label className="mt-3 block text-xs font-semibold text-text-primary">
                Describe your photo
                <textarea rows={2} maxLength={240} value={shot.note} onChange={(e) => set("note", e.target.value)} placeholder="e.g. Show the sweet potato in rustic chunks" className={cn(FIELD, "mt-1")} />
              </label>
              <div className="mt-2 flex flex-wrap items-center justify-end gap-3">
                <span className="text-[11px] text-text-secondary">{blocker || "Each option is a paid generation."}</span>
                <Button type="submit" icon="sparkles" loading={pending} disabled={!!blocker}>
                  Generate 4 options
                </Button>
              </div>
              {error && (
                <p role="alert" className="mt-2 text-xs text-error-ink">
                  {error}
                </p>
              )}
            </form>
          </div>

          <aside aria-label="Photo tools" className="flex flex-col gap-3 rounded-2xl border border-border-default bg-white p-3">
            <h2 className="text-xs font-bold text-brand-navy">Photo tools</h2>
            <p className="rounded-lg bg-[var(--admin-icon-well)] px-3 py-2 text-[11px] text-brand-navy">
              <b>{cameraLabel(camera)}</b>
              <span className="block text-text-secondary">White background</span>
            </p>
            <label className="block text-xs font-semibold text-text-primary">
              Framing guide
              <select value={frame} onChange={(e) => setFrame(e.target.value as keyof typeof RATIOS)} className={cn(FIELD, "mt-1")}>
                {Object.keys(RATIOS).map((r) => (
                  <option key={r}>{r}</option>
                ))}
              </select>
            </label>
            <Button variant="secondary" size="sm" aria-expanded={more} onClick={() => setMore(!more)}>
              More settings
            </Button>
            <div>
              <p className="mb-1 text-xs font-semibold text-text-primary">Meal type</p>
              <div role="group" aria-label="Meal type" className="grid grid-cols-2 gap-1 rounded-lg bg-[var(--admin-icon-well)] p-1">
                {(["fast-hack", "recipe"] as const).map((m) => (
                  <button key={m} type="button" aria-pressed={shot.mealType === m} onClick={() => set("mealType", m)} className={cn("rounded-md py-1 text-[11px] font-semibold text-brand-navy", shot.mealType === m && "bg-white shadow-sm")}>
                    {m === "fast-hack" ? "Fast Hack" : "Homemade Recipe"}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <p className="mb-1 text-xs font-semibold text-text-primary">Form factor</p>
              <div role="group" aria-label="Form factor" className="grid grid-cols-3 gap-1">
                {([["bowl", "Bowl / Flat"], ["tall", "Tall / Layered"], ["pizza", "Pizza"]] as [Form, string][]).map(([v, l]) => (
                  <button key={v} type="button" aria-pressed={shot.form === v} onClick={() => set("form", v)} className={cn("rounded-lg border p-1.5 text-[10px] font-semibold text-brand-navy", shot.form === v ? "border-brand-navy bg-[var(--admin-icon-well)]" : "border-border-default")}>
                    {l}
                  </button>
                ))}
              </div>
              {shot.form === "pizza" && (
                <select aria-label="Pizza camera angle" value={shot.pizzaAngle} onChange={(e) => set("pizzaAngle", e.target.value as Shot["pizzaAngle"])} className={cn(FIELD, "mt-1")}>
                  <option value="overhead">Overhead</option>
                  <option value="side">Side view</option>
                </select>
              )}
              {!fast && <p className="mt-1 text-[11px] text-text-secondary">Plain white ceramic · at most two minimal garnishes</p>}
            </div>
            {chosen && (
              <details className="rounded-lg border border-border-default px-2 py-1.5 text-[11px] text-text-secondary">
                <summary className="cursor-pointer font-semibold text-brand-navy">Packaging rules and references</summary>
                <p className="mt-1"><b>Packaging</b> {chosen.packaging}</p>
                <p><b>Structure</b> {chosen.structure}</p>
                <p><b>Exclude</b> {chosen.exclusions.join("; ")}</p>
              </details>
            )}
            {toolField("Exclude elements", shot.exclusions, (v) => set("exclusions", v), "e.g. Pepper, plastic forks")}
            {toolField("Exact item count", shot.count, (v) => set("count", v), "e.g. 3 crunchy tacos")}
            {more && (
              <>
                <div role="group" aria-label="Modifications" className="flex flex-wrap gap-1">
                  {MODIFICATIONS.map((m) => {
                    const on = shot.modifications.includes(m);
                    return (
                      <button key={m} type="button" aria-pressed={on} onClick={() => set("modifications", on ? shot.modifications.filter((x) => x !== m) : [...shot.modifications, m])} className={cn("rounded-full border px-2 py-0.5 text-[11px]", on ? "border-brand-navy bg-brand-navy text-white" : "border-border-default text-text-primary")}>
                        {m}
                      </button>
                    );
                  })}
                </div>
                {fast && toolField("Hack sauces", shot.sauces, (v) => set("sauces", v), "e.g. Dipping sauce in a plain cup")}
                <details className="text-[11px] text-text-secondary">
                  <summary className="cursor-pointer font-semibold text-brand-navy">Inspect compiled prompt</summary>
                  <p className="mt-1 font-semibold">Positive</p>
                  <p className="whitespace-pre-wrap break-words">{compiled.positive}</p>
                  <p className="mt-1 font-semibold">Negative</p>
                  <p className="break-words">{compiled.negative}</p>
                </details>
              </>
            )}
          </aside>
        </div>
      )}

      {step === "refine" && selected && (
        <Dialog title="Refine photo" description={title} onClose={() => !pending && setStep("pick")} className="md:!max-w-3xl">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="flex flex-col gap-2">
              {framing}
              {preview(selected)}
            </div>
            <div className="flex flex-col gap-3">
              <div>
                <h3 className="text-sm font-bold text-brand-navy">Ask for a change</h3>
                <p className="text-xs text-text-secondary">Editing option {selected.option}.</p>
              </div>
              <div className="flex flex-wrap gap-1">
                {FIXES.map(([label]) => (
                  <button key={label} type="button" aria-pressed={fix === label} onClick={() => setFix(label)} className={cn("rounded-full border px-2.5 py-1 text-[11px] font-semibold", fix === label ? "border-brand-navy bg-brand-navy text-white" : "border-border-default text-brand-navy")}>
                    {label}
                  </button>
                ))}
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void apply();
                }}
              >
                <label className="block text-xs font-semibold text-text-primary">
                  Edit this photo
                  <textarea rows={2} maxLength={240} value={fix} onChange={(e) => setFix(e.target.value)} placeholder="Try: Make the plating less tidy." className={cn(FIELD, "mt-1")} />
                </label>
                <div className="mt-2 flex justify-end">
                  <Button type="submit" size="sm" loading={pending} disabled={!fix.trim()}>
                    Apply edit
                  </Button>
                </div>
              </form>
              {error && <p role="alert" className="text-xs text-error-ink">{error}</p>}
              <div className="mt-auto flex justify-end gap-2">
                <Button variant="secondary" size="sm" disabled={pending} onClick={() => setStep("pick")}>Back to options</Button>
                <Button size="sm" disabled={pending} onClick={() => setStep("review")}>Review selected photo</Button>
              </div>
            </div>
          </div>
        </Dialog>
      )}

      {dialog === "flag" && (
        <FlagDialog
          preset={shot.preset}
          onClose={() => setDialog(null)}
          onSave={(flag) => {
            markReview(key, { title, flagged: true, approved: false, flag: { ...flag, preset: shot.preset, prompt: compiled.positive, at: new Date().toISOString() } });
            setDialog(null);
            toast.success("Issue flagged");
          }}
        />
      )}
      {dialog === "library" && (
        <ImagePickerDialog
          onClose={() => setDialog(null)}
          onPick={(img) => {
            linkPlaceholder(kind, item.id, img.id);
            setDialog(null);
            toast.success("Saved as a placeholder in this browser. Paste a hosted URL on the dish before publishing.");
          }}
          onUpload={() => setDialog("upload")}
        />
      )}
      {dialog === "upload" && (
        <UploadDialog
          onClose={() => setDialog(null)}
          onSaved={(img) => {
            linkPlaceholder(kind, item.id, img.id);
            setDialog(null);
          }}
        />
      )}
      {dialog === "confirm" && (
        <Dialog title="Replace the image on a published item?" role="alertdialog" onClose={() => setDialog(null)} className="max-w-md">
          <p className="text-sm text-text-secondary">{title} is published, so the new picture shows straight away.</p>
          <div className="mt-5 flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setDialog(null)}>Cancel</Button>
            <Button loading={saving} onClick={() => void approve()}>Replace image</Button>
          </div>
        </Dialog>
      )}
    </div>
  );
}

function FlagDialog({
  preset,
  onClose,
  onSave,
}: {
  preset: string;
  onClose: () => void;
  onSave: (flag: { categories: string[]; notes: string; scope: "preset" | "global" }) => void;
}) {
  const [categories, setCategories] = useState<string[]>([]);
  const [notes, setNotes] = useState("");
  const [scope, setScope] = useState<"preset" | "global">(preset ? "preset" : "global");
  return (
    <Dialog title="Flag recurring issue" description="It is listed under Presets & flags until resolved." onClose={onClose} className="max-w-md">
      <fieldset className="flex flex-col gap-1.5">
        {ISSUES.map((i) => (
          <label key={i} className="flex items-center gap-2 text-sm text-text-primary">
            <input type="checkbox" checked={categories.includes(i)} onChange={(e) => setCategories(e.target.checked ? [...categories, i] : categories.filter((c) => c !== i))} />
            {i}
          </label>
        ))}
      </fieldset>
      <label className="mt-3 block text-xs font-semibold text-text-primary">
        Notes
        <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} className={cn(FIELD, "mt-1")} />
      </label>
      {preset && (
        <label className="mt-3 block text-xs font-semibold text-text-primary">
          Applies to
          <select value={scope} onChange={(e) => setScope(e.target.value as "preset" | "global")} className={cn(FIELD, "mt-1")}>
            <option value="preset">The {preset} preset</option>
            <option value="global">Every dish</option>
          </select>
        </label>
      )}
      <div className="mt-5 flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button disabled={!categories.length} onClick={() => onSave({ categories, notes: notes.trim(), scope })}>Flag issue</Button>
      </div>
    </Dialog>
  );
}
