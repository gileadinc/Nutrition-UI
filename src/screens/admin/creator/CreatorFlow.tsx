"use client";

import { useEffect, useState } from "react";
import { Dialog } from "@/components/Collections";
import { AppImage } from "@/components/AppImage";
import { Icon } from "@/components/Icon";
import { adminApi, getErrorMessage, type AdminItem } from "@/lib/api";
import { ROUTES } from "@/lib/constants/routes";
import { useApiResource } from "@/lib/hooks";
import { Link, useNavigate } from "@/lib/nav";
import { toast } from "@/lib/store/toast";
import { cn } from "@/lib/utils";
import type { Requirement } from "../checks";
import { buildPayload, itemName, type ContentType, type FieldDef, type FormValues } from "../contentTypes";
import { ListEditor, useItemEditor } from "../EditorScreen";
import { ImageStudioDrawer } from "../studio/ImageStudioDrawer";
import { LibraryView } from "../studio/LibraryView";
import { CreatorProgress } from "../forkstudio/CreatorProgress";
import { FastHackOrderStep } from "../forkstudio/FastHackOrderStep";
import { FoodCardPreview } from "../forkstudio/FoodCardPreview";
import { IngredientStep } from "../forkstudio/IngredientStep";
import { RestaurantAutocomplete } from "../forkstudio/RestaurantAutocomplete";
import { RestaurantLogo } from "../forkstudio/RestaurantLogo";
import { LeaveDialog, useLeaveGuard } from "../forkstudio/useLeaveGuard";
import { Button } from "../primitives";
import { CATEGORIES } from "../settingsStore";
import { SideSheet } from "../SideSheet";
import { FIELD, Loading, StatusBadge } from "../ui";
import { CreatorNutrition, MACROS, type Macro } from "./CreatorNutrition";
import { DetailPreview, type DishPreview } from "./DetailPreview";
import { parseRecipe } from "./parseRecipe";
import { Card, Labelled, StepEntry } from "./steps";
import { DIFFICULTIES, otherTags, pickedTag, withOthers, withPicked } from "./tags";
import { useHackMenuItem } from "./useHackMenuItem";

type StepKey = "details" | "method" | "order" | "benefits" | "image" | "preview";
type Sheet =
  | "steps" | "card" | "detail" | "timing" | "tags" | "paste" | "existing" | "outcome"
  | "checks";

/** What a new card starts with: a copy of a template, or a built-in quick template. Nothing is saved until the editor saves. */
export interface CardSeed {
  values: Partial<FormValues>;
  /** A Fast Hack being copied: the menu item holding its order and nutrition. */
  menuItem?: AdminItem | null;
}

// The dish with its ingredients and macros comes first. A hack's Review step only joins the
// stepper once there is a photo to review, matching the design: nothing to check before then.
const RECIPE_STEPS: { key: StepKey; label: string }[] = [
  { key: "details", label: "Recipe details" },
  { key: "method", label: "Instructions" },
  { key: "image", label: "Dish photo" },
  { key: "preview", label: "Review" },
];
const hackSteps = (hasPhoto: boolean): { key: StepKey; label: string }[] => [
  { key: "details", label: "Fast Food Hack details" },
  { key: "order", label: "Start your order" },
  { key: "benefits", label: "Compared to the usual" },
  { key: "image", label: "Dish photo" },
  ...(hasPhoto ? [{ key: "preview" as const, label: "Review" }] : []),
];

/** The step that owns a field, so "finish this" lands in the right place. */
const STEP_FOR_FIELD: Record<string, StepKey> = {
  ingredients: "details",
  steps: "method",
  orderLine: "order",
  why: "benefits",
  calories: "details",
  protein: "details",
  carbs: "details",
  fat: "details",
  imageUrl: "image",
};

/** What the API insists on before a new item can be created at all. */
const NEEDED_TO_CREATE = { recipes: ["title", "description"], "fast-hacks": ["title", "description", "restaurantId"] };

const BENEFITS: FieldDef = { key: "goalTags", label: "Goal benefits", type: "list" };
const REASONS: FieldDef = { key: "why", label: "Reasons", type: "list" };

const rows = (v: string | undefined) => (v ?? "").split("\n").map((l) => l.trim()).filter(Boolean);
const noRef = () => {};

function Chips({
  label,
  choices,
  value,
  onPick,
}: {
  label: string;
  choices: readonly string[];
  value: string;
  onPick: (value: string) => void;
}) {
  return (
    <div>
      <p className="mb-1.5 text-xs font-semibold text-text-primary">{label}</p>
      <div role="group" aria-label={label} className="flex flex-wrap gap-2">
        {choices.map((c) => {
          const on = value.toLowerCase() === c.toLowerCase();
          return (
            <button
              key={c}
              type="button"
              aria-pressed={on}
              onClick={() => onPick(on ? "" : c)}
              className={cn(
                "inline-flex h-8 items-center gap-1 rounded-full border px-3 text-xs disabled:opacity-60",
                on
                  ? "border-[var(--admin-selected)] bg-[var(--admin-selected)] font-semibold text-[var(--admin-on-selected)]"
                  : "border-border-default bg-white text-text-primary",
              )}
            >
              {on && <Icon name="tick" size={12} />}
              {c}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function OpenExisting({ type, onOpen }: { type: ContentType; onOpen: (id: string) => void }) {
  const [q, setQ] = useState("");
  const [term, setTerm] = useState("");
  useEffect(() => {
    const t = setTimeout(() => setTerm(q.trim()), 300);
    return () => clearTimeout(t);
  }, [q]);
  const found = useApiResource(() => adminApi.list(type.kind, { search: term, page: 1, limit: 30 }), [type.kind, term]);
  const shown = (found.data?.items ?? []).filter((i) => itemName(type, i).toLowerCase().includes(term.toLowerCase()));
  return (
    <>
      <input type="search" aria-label="Search dishes" placeholder={`Search ${type.singular}s…`} value={q} onChange={(e) => setQ(e.target.value)} className={FIELD} />
      {found.error && <p className="mt-2 text-sm text-error-ink">{found.error}</p>}
      {!found.data && !found.error && <Loading compact />}
      <ul className="mt-3 divide-y divide-border-divider">
        {found.data && shown.length === 0 && <li className="px-2 py-3 text-sm text-text-secondary">No matches.</li>}
        {shown.map((i) => (
          <li key={i.id}>
            <button type="button" onClick={() => onOpen(i.id)} className="w-full px-2 py-2.5 text-left text-sm text-text-primary hover:bg-navy-soft">
              {itemName(type, i)}
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

/** Recipes and Fast Hacks, new or existing, one step at a time. */
export function CreatorFlow({ type, item, seed }: { type: ContentType; item: AdminItem | null; seed?: CardSeed }) {
  const kind = type.kind as "recipes" | "fast-hacks";
  const recipe = kind === "recipes";
  const navigate = useNavigate();
  // The menu item saves with the restaurant's name, so it needs the list the editor hook loads below.
  const [restaurantList, setRestaurantList] = useState<AdminItem[]>([]);
  const hack = useHackMenuItem(!recipe, item, restaurantList, seed?.menuItem ?? null);
  const editor = useItemEditor(type, item, hack.record, seed?.values);
  const { values, set, setValues, status, id, busy, missing, reqs, dirty, placeholder, pendingGenerated, restaurants } = editor;
  if (restaurants.data && restaurants.data.items !== restaurantList) setRestaurantList(restaurants.data.items);

  const hasPhoto = !!(values.imageUrl || pendingGenerated?.src || placeholder?.src);
  const steps = recipe ? RECIPE_STEPS : hackSteps(hasPhoto);
  const [rawIndex, setIndex] = useState(0);
  // Removing a hack's photo can drop the Review step out from under the current index.
  const index = Math.min(rawIndex, steps.length - 1);
  const step = steps[index].key;
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [manual, setManual] = useState(false);
  const [dialog, setDialog] = useState<"unpublish" | null>(null);
  /** The Image Studio and photo library open over the creator and hand a chosen photo back. */
  const [photoTool, setPhotoTool] = useState<"studio" | "library" | null>(null);
  const [paste, setPaste] = useState("");
  /** Measured ingredients for a hack's estimate; the API has nowhere to keep them. */
  const [hackFoods, setHackFoods] = useState("");
  const [hackServings, setHackServings] = useState("1");

  const fresh = !id;
  const editable = fresh || status === "DRAFT" || status === "REJECTED";
  const note = typeof item?.reviewNotes === "string" ? item.reviewNotes : "";
  const list = `${ROUTES.adminCatalogue}?type=${kind}`;
  const noun = recipe ? "recipe" : "Fast Hack";

  const show = (key: StepKey) => {
    const i = steps.findIndex((s) => s.key === key);
    if (i >= 0) setIndex(i);
    setSheet(null);
    setManual(false);
    window.scrollTo({ top: 0 });
  };

  const creatable = NEEDED_TO_CREATE[kind].every((k) => values[k]?.trim());

  /** Moving on saves drafts. Anything already submitted is read-only here. */
  const go = async (key: StepKey) => {
    if (dirty && editable && (id || creatable)) {
      if (!(await editor.run("draft", undefined, true))) return;
    }
    show(key);
  };

  const jumpTo = (r: Requirement) => {
    show(STEP_FOR_FIELD[r.field] ?? "details");
    if (r.field === "prepTimeMinutes") setSheet("timing");
    if (MACROS.some(([k]) => k === r.field)) setManual(true);
  };

  const copy = async () => {
    editor.setBusy(true);
    try {
      const title = `${values.title} (copy)`;
      const { payload, error } = buildPayload(type, { ...values, title }, null);
      if (error) throw new Error(error);
      if (!recipe) payload.menuItemId = await hack.duplicate({ ...values, title });
      const created = await adminApi.create(kind, { ...payload, status: "DRAFT" });
      toast.success("Editable copy created");
      navigate(ROUTES.adminCatalogueItem(kind, created.id));
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
    editor.setBusy(false);
  };

  const applyPaste = () => {
    const parsed = parseRecipe(paste);
    if (!parsed.ingredients.length && !parsed.steps.length && !parsed.title) {
      toast.error("No recipe found in that text.");
      return;
    }
    setValues((v) => ({
      ...v,
      title: v.title || parsed.title,
      prepTimeMinutes: parsed.minutes || v.prepTimeMinutes,
      servings: parsed.servings || v.servings,
      ingredients: parsed.ingredients.join("\n") || v.ingredients,
      steps: parsed.steps.join("\n") || v.steps,
    }));
    toast.success(parsed.unclear.length ? `Filled in. ${parsed.unclear.length} line(s) could not be placed.` : "Recipe filled in");
    setSheet(null);
  };

  // Recipe macros are fields of the recipe; a hack's belong to its menu item.
  const macros = Object.fromEntries(MACROS.map(([k]) => [k, recipe ? (values[k] ?? "") : hack.order[k]])) as Record<Macro, string>;
  const setMacro = (k: Macro, v: string) => (recipe ? set(k, v) : hack.change({ [k]: v }));
  const applyMacros = (m: Record<Macro, number>) => {
    const text = Object.fromEntries(MACROS.map(([k]) => [k, String(m[k])])) as Record<Macro, string>;
    if (recipe) setValues((v) => ({ ...v, ...text }));
    else hack.change(text);
    toast.success("Nutrition filled in from the ingredients");
  };

  const tags = values.goalTags ?? "";
  const difficulty = recipe ? pickedTag(tags, DIFFICULTIES) : "";
  const category = recipe ? (values.category ?? "") : pickedTag(tags, CATEGORIES);
  const freeTags = otherTags(tags, recipe ? DIFFICULTIES : CATEGORIES);
  const setFreeTags = (next: string) => set("goalTags", withOthers(tags, recipe ? DIFFICULTIES : CATEGORIES, next));

  const image = values.imageUrl || pendingGenerated?.src || placeholder?.src || null;
  const restaurantName = String(restaurants.data?.items.find((r) => r.id === values.restaurantId)?.name ?? "");
  const restaurantRecord = restaurants.data?.items.find((r) => r.id === values.restaurantId);
  const restaurantOptions = (restaurants.data?.items ?? []).map((r) => ({ id: r.id, label: String(r.name ?? r.id) }));
  const numeric = (v: string | undefined) => (Number.isFinite(Number(v)) ? Number(v) : 0);
  const totals = { calories: numeric(macros.calories), protein: numeric(macros.protein), carbs: numeric(macros.carbs), fat: numeric(macros.fat) };
  const orderLines = rows(hack.order.line).length + rows(hack.order.extra).length;
  const livePreview = (
    <FoodCardPreview
      kind={kind}
      title={values.title ?? ""}
      description={values.description ?? ""}
      place={restaurantName}
      logoUrl={restaurantRecord ? String(restaurantRecord.logoUrl ?? "") : null}
      tags={[category, ...rows(freeTags)].filter(Boolean)}
      imageSrc={image}
      totals={totals}
      ingredientCount={rows(values.ingredients).length}
      stepCount={recipe ? rows(values.steps).length : orderLines}
      nutritionPending={!totals.calories}
    />
  );
  const complete: Record<StepKey, boolean> = {
    details:
      !!values.title?.trim() &&
      !!values.description?.trim() &&
      totals.calories > 0 &&
      (recipe ? rows(values.ingredients).length > 0 : !!values.restaurantId),
    method: rows(values.steps).length > 0,
    order: !!hack.order.base.trim() && !!hack.order.line.trim(),
    benefits: rows(hack.order.why).length > 0,
    image: !!image,
    preview: missing.length === 0 && !fresh,
  };
  const dish: DishPreview = {
    title: values.title ?? "",
    description: values.description ?? "",
    image,
    restaurant: recipe ? null : restaurantName,
    meta: [category, recipe && values.prepTimeMinutes ? `${values.prepTimeMinutes} min` : "", difficulty].filter(Boolean),
    lists: recipe
      ? [
          { heading: "Ingredients", items: rows(values.ingredients), empty: "No ingredients yet." },
          { heading: "Method", items: rows(values.steps), numbered: true, empty: "No steps yet." },
        ]
      : [
          {
            heading: "How to order",
            items: [...rows(hack.order.line), ...rows(hack.order.extra), ...(hack.order.tip ? [`Tip: ${hack.order.tip}`] : [])],
            numbered: true,
            empty: "No ordering line yet.",
          },
          { heading: "Why it works", items: rows(hack.order.why), empty: "No reasons yet." },
        ],
    macros,
  };

  const title =
    step === "image" ? "Create or choose an image" : step === "preview" ? `Preview your ${noun}` : steps[index].label;
  const reviewing = step === "preview";
  const subtitle = fresh
    ? recipe
      ? "Name the recipe and tell readers what to expect."
      : "Name the hack and pick where to order it."
    : values.title?.trim() || "Untitled draft";

  const takePhoto = (photo: { imageUrl: string }) => {
    set("imageUrl", photo.imageUrl);
    setPhotoTool(null);
    toast.success("Photo added to this card");
  };
  const guard = useLeaveGuard(dirty && editable);
  const savable = !!id || creatable;

  if (hack.loading) return <Loading />;

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-3 pb-10">
      <Link
        to={fresh ? `${ROUTES.adminCatalogue}?create=${kind}` : list}
        className="inline-flex w-fit items-center gap-1.5 text-[13px] font-semibold text-text-secondary hover:text-brand-navy"
      >
        <Icon name="chevronLeft" size={14} />
        Back to Content
      </Link>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-[1.75rem] font-bold leading-tight tracking-tight text-brand-navy">
          {fresh ? "Create" : "Edit"} {recipe ? "recipe" : "Fast Hack"}
        </h1>
        {!fresh && <StatusBadge status={status} />}
      </div>

      <CreatorProgress
        steps={steps.map((x) => x.label)}
        complete={steps.map((x) => complete[x.key])}
        current={index + 1}
        type={recipe ? "Recipe" : "Fast Food Hack"}
        onSelect={(n) => void go(steps[n - 1].key)}
      />
      <div className="flex justify-end xl:hidden">
        <Button variant="secondary" size="sm" icon="eye" aria-haspopup="dialog" onClick={() => setSheet("card")}>
          Preview the card
        </Button>
      </div>

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
      {/* One card per step, its parts divided by rules rather than boxed again. */}
      <div className="flex min-w-0 flex-col gap-5 rounded-2xl border border-border-default bg-white p-5 shadow-card sm:p-6 [&>section]:rounded-none [&>section]:border-x-0 [&>section]:border-b-0 [&>section]:border-t [&>section]:border-border-divider [&>section]:px-0 [&>section]:pb-0 [&>section]:pt-5 [&>fieldset>section]:rounded-none [&>fieldset>section]:border-x-0 [&>fieldset>section]:border-b-0 [&>fieldset>section]:border-t [&>fieldset>section]:border-border-divider [&>fieldset>section]:px-0 [&>fieldset>section]:pb-0 [&>fieldset>section]:pt-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="mb-1 text-[11px] font-bold uppercase tracking-wide text-accent-ink">
            {String(index + 1).padStart(2, "0")} · {steps[index].label}
          </p>
          <h1 className="text-[28px] font-bold leading-tight tracking-tight text-brand-navy">{title}</h1>
          <p className="truncate text-[13px] text-text-secondary">{subtitle}</p>
        </div>
        {!fresh && editable && (
          <div className="flex items-center gap-2 text-xs text-text-secondary">
            <span role="status" className={cn(dirty && "text-accent-ink")}>
              {busy ? "Saving…" : dirty ? "Unsaved edits" : "Saved"}
            </span>
            <Button variant="ghost" size="sm" disabled={busy} onClick={() => void editor.run("draft")}>
              Save draft
            </Button>
          </div>
        )}
      </div>

      {(editor.error || hack.error) && (
        <p role="alert" className="rounded-lg bg-error-red/10 px-3 py-2 text-sm text-error-ink">
          {editor.error || `The linked menu item couldn’t be loaded: ${hack.error}`}
        </p>
      )}

      {!editable && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border-default bg-white px-4 py-3 text-sm text-text-primary">
          <Icon name="alert" size={15} />
          <span>This item is {status === "IN_REVIEW" ? "in review" : status.toLowerCase()}. Its details are read-only here.</span>
          {(status === "APPROVED" || status === "UNPUBLISHED") && (
            <Button variant="secondary" size="sm" disabled={busy} onClick={() => void editor.moveTo("DRAFT", "Back in draft. You can edit it now.")}>
              Return to draft to edit
            </Button>
          )}
          <Button variant="ghost" size="sm" disabled={busy} onClick={() => void copy()}>
            Create an editable copy
          </Button>
        </div>
      )}

      <fieldset
        disabled={!editable}
        className="flex min-w-0 flex-col gap-3 border-0 p-0 [&:disabled_:is(input,textarea,select)]:bg-brand-warm-gray [&:disabled_:is(input,textarea,select)]:text-text-secondary"
      >
        {step === "details" && (
          <Card title="Basics" hint="What people see first in the app.">
            <Labelled label="Title" htmlFor="f-title">
              <input id="f-title" value={values.title} placeholder={recipe ? "e.g. Roasted sweet potato bowl" : "e.g. Crispy chicken sandwich hack"} onChange={(e) => set("title", e.target.value)} className={FIELD} />
            </Labelled>
            {!recipe && (
              <Labelled label="Restaurant" htmlFor="f-restaurantId">
                <div className="flex items-center gap-2">
                  <RestaurantLogo name={restaurantName} logoUrl={restaurantRecord ? String(restaurantRecord.logoUrl ?? "") : null} kind="fast-hacks" />
                  <div className="min-w-0 flex-1">
                    <RestaurantAutocomplete
                      inputId="f-restaurantId"
                      options={restaurantOptions}
                      value={values.restaurantId}
                      onChange={(rid) => set("restaurantId", rid)}
                      placeholder={restaurants.data ? "Search restaurants" : "Loading restaurants…"}
                    />
                  </div>
                </div>
                <p className="mt-1 text-[11px] text-text-secondary">
                  Not listed? Add it under <Link to={`${ROUTES.adminCatalogue}?type=restaurants`} className="font-semibold underline">Restaurants &amp; menu items</Link>.
                </p>
              </Labelled>
            )}
            <Chips
              label="Category"
              choices={CATEGORIES}
              value={category}
              onPick={(c) => (recipe ? set("category", c) : set("goalTags", withPicked(tags, CATEGORIES, c)))}
            />
            <Labelled label="Description" htmlFor="f-description">
              <textarea id="f-description" rows={3} maxLength={160} value={values.description} onChange={(e) => set("description", e.target.value)} className={FIELD} />
              <p className="mt-1 text-[11px] text-text-secondary">{values.description.length} / 160</p>
            </Labelled>
          </Card>
        )}

        {step === "method" && (
          <Card title="How is it made?" hint="Type a step and press Enter. Each Enter starts the next step.">
            <StepEntry value={values.steps} onChange={(v) => set("steps", v)} />
          </Card>
        )}

        {step === "order" && (
          <Card title="Start your order" hint="Name the order and show exactly what to ask for. The ordering line is written for you.">
            <FastHackOrderStep order={hack.order} change={hack.change} />
          </Card>
        )}

        {step === "benefits" && (
          <>
            <Card title="Why it is the better order" hint="Reasons and goal benefits shown with the hack.">
              <div>
                <p className="mb-1.5 text-xs font-semibold text-text-primary">Why it works</p>
                <ListEditor id="f-why" field={REASONS} value={hack.order.why} onChange={(v) => hack.change({ why: v })} inputRef={noRef} />
              </div>
              <div>
                <p className="mb-1.5 text-xs font-semibold text-text-primary">Goal benefits</p>
                <ListEditor id="f-goalTags" field={BENEFITS} value={freeTags} onChange={setFreeTags} inputRef={noRef} />
              </div>
            </Card>
            <Card title="Compared to the usual" hint="Compare this hack with the usual order at the same restaurant. Leave blank if you can't verify the figures.">
              <Labelled label="Usual order name" htmlFor="f-usual">
                <input id="f-usual" value={hack.order.usualName} maxLength={120} placeholder="e.g. Regular chicken burrito" onChange={(e) => hack.change({ usualName: e.target.value })} className={FIELD} />
              </Labelled>
              <div className="grid grid-cols-2 gap-3">
                <Labelled label="Usual order calories (kcal)" htmlFor="f-usual-cal">
                  <input id="f-usual-cal" type="number" min={0} max={10000} value={hack.order.usualCalories} onChange={(e) => hack.change({ usualCalories: e.target.value })} className={FIELD} />
                </Labelled>
                <Labelled label="Usual order protein (g)" htmlFor="f-usual-protein">
                  <input id="f-usual-protein" type="number" min={0} max={1000} value={hack.order.usualProtein} onChange={(e) => hack.change({ usualProtein: e.target.value })} className={FIELD} />
                </Labelled>
              </div>
              {Number(hack.order.usualCalories) > 0 && Number(hack.order.calories) > 0 && (
                <p className="text-sm text-text-secondary">
                  This hack is {Math.abs(Number(hack.order.usualCalories) - Number(hack.order.calories))} kcal{" "}
                  {Number(hack.order.calories) <= Number(hack.order.usualCalories) ? "lighter" : "heavier"} than the usual order.
                </p>
              )}
            </Card>
          </>
        )}
      </fieldset>

      {step === "details" && (
        <>
          <fieldset disabled={!editable} className="min-w-0 border-0 p-0">
            <Card
              title="Ingredients & macros"
              hint={
                recipe
                  ? "Search or pick a suggestion, then add the amount you use."
                  : "What is in the final order. Used for the estimate; not saved with the hack."
              }
            >
              <div data-ingredients>
                <IngredientStep
                  value={recipe ? values.ingredients : hackFoods}
                  onChange={recipe ? (v) => set("ingredients", v) : setHackFoods}
                />
              </div>
            </Card>
          </fieldset>
          <CreatorNutrition
            disabled={!editable}
            values={macros}
            onChange={setMacro}
            onApply={applyMacros}
            ingredients={recipe ? values.ingredients : hackFoods}
            onAddIngredients={() => document.querySelector<HTMLInputElement>('[data-ingredients] input')?.focus()}
            servings={recipe ? values.servings : hackServings}
            onServings={(v) => (recipe ? set("servings", v) : setHackServings(v))}
            result={editor.nutritionResult}
            onResult={editor.setNutritionResult}
            manual={manual}
            onManual={setManual}
          />
        </>
      )}

      {step === "details" && (
        <div className="flex flex-wrap items-center gap-2">
          {recipe && (
            <Button variant="secondary" size="sm" onClick={() => setSheet("timing")}>
              Timing and difficulty · {[values.prepTimeMinutes && `${values.prepTimeMinutes} min`, difficulty].filter(Boolean).join(", ") || "Not set"}
            </Button>
          )}
          {editable && (
            <Button variant="ghost" size="sm" onClick={() => setSheet("tags")}>
              Goal tags{rows(freeTags).length ? ` · ${rows(freeTags).length}` : ""}
            </Button>
          )}
          {!recipe && editable && (
            <Button variant="ghost" size="sm" onClick={() => setSheet("outcome")}>
              Outcome line{values.outcome ? " · Set" : ""}
            </Button>
          )}
          {fresh && recipe && (
            <Button variant="ghost" size="sm" onClick={() => setSheet("paste")}>
              Paste a recipe instead
            </Button>
          )}
          {fresh && (
            <Button variant="ghost" size="sm" onClick={() => setSheet("existing")}>
              Open an existing dish
            </Button>
          )}
        </div>
      )}

      {step === "image" &&
        (editable ? (
          <section className="rounded-2xl border border-border-default bg-white p-5">
            <div className="grid h-40 place-items-center overflow-hidden rounded-xl border border-border-default bg-white sm:max-w-xl">
              {image ? (
                <AppImage src={image} alt={values.title || "Dish photo"} className="h-full w-full object-contain" />
              ) : (
                <span aria-hidden className="relative grid size-12 place-items-center text-brand-navy">
                  <Icon name="image" size={22} />
                  {["left-0 top-0", "right-0 top-0", "bottom-0 left-0", "bottom-0 right-0"].map((corner) => (
                    <i key={corner} className={cn("absolute size-2.5 rounded-[3px] border-2 border-accent-ink", corner)} />
                  ))}
                </span>
              )}
            </div>
            <p className="mt-4 inline-block rounded-md bg-accent-soft px-2 py-1 text-[11px] font-semibold text-accent-ink">Image Studio</p>
            <h2 className="mt-2 text-base font-bold text-brand-navy">{image ? "Your current photo" : "Give your dish a photo"}</h2>
            <p className="mt-1 max-w-md text-xs text-text-secondary">
              Your dish details are already filled in. Generate photos, pick a favorite and refine it, or choose one from the library.
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <Button icon="sparkles" disabled={busy} onClick={() => setPhotoTool("studio")}>
                Open Image Studio
              </Button>
              <Button variant="secondary" icon="folder" disabled={busy} onClick={() => setPhotoTool("library")}>
                Choose from the library
              </Button>
              {image && (
                <Button variant="ghost" onClick={() => { set("imageUrl", ""); void editor.linkImage(null); editor.setPendingGenerated(null); }}>
                  Remove photo
                </Button>
              )}
            </div>
            <div className="mt-4 sm:max-w-xl">
              <Labelled label="Hosted image URL (this is what the app shows)" htmlFor="f-imageUrl">
                <input id="f-imageUrl" type="url" value={values.imageUrl} placeholder="https://…" onChange={(e) => set("imageUrl", e.target.value)} className={FIELD} />
              </Labelled>
              <p className="mt-1 text-[11px] text-text-secondary">A photo needs its own approval before it is published. Image and content approval are separate decisions.</p>
            </div>
            {!values.imageUrl && placeholder && (
              <p className="mt-3 text-xs text-text-secondary">This photo is stored in this browser only. Paste a hosted image URL before publishing.</p>
            )}
          </section>
        ) : (
          <p className="text-sm text-text-secondary">The current image is shown in the preview.</p>
        ))}

      {reviewing && (
        <Card
          title={missing.length ? `${missing.length} ${missing.length === 1 ? "item" : "items"} to finish` : "Ready for review"}
          hint={missing.length ? "Open the checklist to go straight to any missing detail." : "Check how it looks in the app before handing it off."}
        >
          <div className="flex flex-wrap items-center gap-3">
            {missing.length > 0 && (
              <Button variant="secondary" size="sm" onClick={() => setSheet("checks")}>
                Open checklist
              </Button>
            )}
            <Button variant="ghost" size="sm" onClick={() => setSheet("detail")}>
              Preview detail page
            </Button>
            {id && (
              <Button variant="ghost" size="sm" onClick={() => editor.setConfirmDelete(true)}>
                Delete this {noun}
              </Button>
            )}
          </div>
          <p className="text-xs text-text-secondary">
            {reqs.length - missing.length} of {reqs.length} checks done
          </p>
          {note && <p className="text-sm text-text-secondary">Reviewer feedback: {note}</p>}
        </Card>
      )}

      <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border-divider pt-4">
        {index > 0 ? (
          <Button variant="secondary" onClick={() => void go(steps[index - 1].key)} disabled={busy}>
            ← Back
          </Button>
        ) : fresh ? (
          <Button variant="ghost" disabled={busy} onClick={() => void editor.run("draft")}>
            Save draft
          </Button>
        ) : (
          <span />
        )}
        {index < steps.length - 1 ? (
          <Button loading={busy} onClick={() => void go(steps[index + 1].key)}>
            {step === "image" && !image ? "Skip photo for now" : "Continue →"}
          </Button>
        ) : editable ? (
          <Button loading={busy} onClick={() => void editor.run("submit", jumpTo)}>
            Send for review
          </Button>
        ) : status === "IN_REVIEW" && id ? (
          <Button onClick={() => navigate(ROUTES.adminReviewItem(kind, id))}>Open in review</Button>
        ) : status === "APPROVED" || status === "UNPUBLISHED" ? (
          <Button loading={busy} onClick={() => void editor.run("publish", jumpTo)}>
            Publish
          </Button>
        ) : status === "PUBLISHED" ? (
          <Button variant="secondary" disabled={busy} onClick={() => setDialog("unpublish")}>
            Unpublish
          </Button>
        ) : (
          <span />
        )}
      </footer>
      </div>
      <aside aria-label="Live card preview" className="sticky top-4 hidden xl:block">
        <p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-text-secondary">Live preview</p>
        {livePreview}
      </aside>
      </div>

      {(sheet === "card" || sheet === "detail") && (
        <SideSheet title="App preview" onClose={() => setSheet(null)}>
          <div role="group" aria-label="Preview format" className="mb-4 flex gap-2">
            {(["card", "detail"] as const).map((f) => (
              <Button key={f} size="sm" variant={sheet === f ? "primary" : "secondary"} aria-pressed={sheet === f} onClick={() => setSheet(f)}>
                {f === "card" ? "App card" : "Detail page"}
              </Button>
            ))}
          </div>
          {sheet === "card" ? livePreview : <DetailPreview dish={dish} />}
        </SideSheet>
      )}
      {sheet === "checks" && (
        <SideSheet title="Before you send for review" onClose={() => setSheet(null)}>
          <ul className="divide-y divide-border-divider">
            {missing.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-3 py-2.5 text-sm text-text-primary">
                {r.label}
                <Button variant="secondary" size="sm" aria-label={`Fix ${r.label}`} onClick={() => jumpTo(r)}>
                  Fix
                </Button>
              </li>
            ))}
          </ul>
        </SideSheet>
      )}
      {sheet === "timing" && (
        <SideSheet title="Timing and difficulty" onClose={() => setSheet(null)}>
          <fieldset disabled={!editable} className="flex min-w-0 flex-col gap-4 border-0 p-0">
            <Labelled label="Time (minutes)" htmlFor="f-prepTimeMinutes">
              <input id="f-prepTimeMinutes" type="number" min={1} value={values.prepTimeMinutes} onChange={(e) => set("prepTimeMinutes", e.target.value)} className={FIELD} />
            </Labelled>
            <Chips label="Difficulty" choices={DIFFICULTIES} value={difficulty} onPick={(d) => set("goalTags", withPicked(tags, DIFFICULTIES, d))} />
          </fieldset>
          <div className="mt-5 flex justify-end">
            <Button onClick={() => setSheet(null)}>Done</Button>
          </div>
        </SideSheet>
      )}
      {sheet === "tags" && (
        <SideSheet title="Goal tags" onClose={() => setSheet(null)}>
          <ListEditor id="f-goalTags" field={type.fields.find((f) => f.key === "goalTags")!} value={freeTags} onChange={setFreeTags} inputRef={noRef} />
          <div className="mt-5 flex justify-end">
            <Button onClick={() => setSheet(null)}>Done</Button>
          </div>
        </SideSheet>
      )}
      {sheet === "outcome" && (
        <SideSheet title="Outcome line" onClose={() => setSheet(null)}>
          <Labelled label="Outcome" htmlFor="f-outcome">
            <input id="f-outcome" value={values.outcome} placeholder="e.g. Under 500 kcal, 40 g protein" onChange={(e) => set("outcome", e.target.value)} className={FIELD} />
            <p className="mt-1 text-xs text-text-secondary">Shown with the hack in the app. Left empty, the description is used.</p>
          </Labelled>
          <div className="mt-5 flex justify-end">
            <Button onClick={() => setSheet(null)}>Done</Button>
          </div>
        </SideSheet>
      )}
      {sheet === "paste" && (
        <SideSheet title="Paste a recipe" onClose={() => setSheet(null)}>
          <textarea aria-label="Recipe text" rows={12} value={paste} onChange={(e) => setPaste(e.target.value)} placeholder={"Title\n\nIngredients\n…\n\nMethod\n…"} className={FIELD} />
          <div className="mt-4 flex justify-end">
            <Button disabled={!paste.trim()} onClick={applyPaste}>
              Use this recipe
            </Button>
          </div>
        </SideSheet>
      )}
      {sheet === "existing" && (
        <SideSheet title="Open an existing dish" onClose={() => setSheet(null)}>
          <OpenExisting type={type} onOpen={(other) => navigate(ROUTES.adminCatalogueItem(kind, other))} />
        </SideSheet>
      )}
      {dialog === "unpublish" && (
        <Dialog title="Unpublish this dish?" role="alertdialog" onClose={() => setDialog(null)} className="max-w-md">
          <p className="text-sm text-text-secondary">People will no longer see it. You can publish it again later.</p>
          <div className="mt-5 flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setDialog(null)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                setDialog(null);
                void editor.moveTo("UNPUBLISHED", "Unpublished");
              }}
            >
              Unpublish
            </Button>
          </div>
        </Dialog>
      )}
      {editor.confirmDelete && (
        <Dialog title={`Delete ${editor.name}?`} role="alertdialog" onClose={() => editor.setConfirmDelete(false)} className="max-w-md">
          <p className="text-sm text-text-secondary">This removes it for everyone and cannot be undone.</p>
          <div className="mt-5 flex justify-end gap-2">
            <Button variant="secondary" onClick={() => editor.setConfirmDelete(false)}>
              Cancel
            </Button>
            <Button variant="danger" loading={busy} onClick={() => void editor.remove()}>
              Delete
            </Button>
          </div>
        </Dialog>
      )}
      <ImageStudioDrawer
        open={photoTool === "studio"}
        onClose={() => setPhotoTool(null)}
        seed={{
          title: values.title ?? "",
          kind: recipe ? "recipe" : "fast_hack",
          chain: recipe ? undefined : restaurantName || undefined,
          imageUrl: image ?? undefined,
          entityId: id ?? undefined,
        }}
        onUsePhoto={takePhoto}
      />
      <LibraryView open={photoTool === "library"} onClose={() => setPhotoTool(null)} onUsePhoto={takePhoto} />
      <LeaveDialog
        guard={guard}
        saving={busy}
        onSave={savable ? async () => !!(await editor.run("draft", undefined, true)) : undefined}
      />
    </div>
  );
}
