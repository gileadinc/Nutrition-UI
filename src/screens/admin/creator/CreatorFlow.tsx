"use client";

import { useEffect, useState, type ReactNode } from "react";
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
import { buildPayload, itemName, type ContentType, type FieldDef } from "../contentTypes";
import { ListEditor, PreviewCard, useItemEditor } from "../EditorScreen";
import { GENERATABLE, GenerateImageDialog, ImagePickerDialog, UploadDialog } from "../ImageDialogs";
import { Button } from "../primitives";
import { CATEGORIES } from "../settingsStore";
import { SideSheet } from "../SideSheet";
import { FIELD, Loading, StatusBadge } from "../ui";
import { CreatorNutrition, MACROS, type Macro } from "./CreatorNutrition";
import { DetailPreview, type DishPreview } from "./DetailPreview";
import { parseRecipe } from "./parseRecipe";
import { Card, IngredientEntry, Labelled, OrderBuilder, StepEntry } from "./steps";
import { DIFFICULTIES, otherTags, pickedTag, withOthers, withPicked } from "./tags";
import { useHackMenuItem } from "./useHackMenuItem";

type StepKey = "details" | "ingredients" | "method" | "order" | "benefits" | "nutrition" | "image" | "preview";
type Sheet =
  | "steps" | "card" | "detail" | "timing" | "tags" | "paste" | "existing" | "outcome"
  | "notes" | "comparison" | "photo" | "checks" | "ingredients";

const STEPS: Record<"recipes" | "fast-hacks", { key: StepKey; label: string }[]> = {
  recipes: [
    { key: "details", label: "Dish details" },
    { key: "ingredients", label: "Ingredients" },
    { key: "method", label: "Method" },
    { key: "nutrition", label: "Nutrition" },
    { key: "image", label: "Image" },
    { key: "preview", label: "Preview" },
  ],
  "fast-hacks": [
    { key: "details", label: "Dish details" },
    { key: "order", label: "Order" },
    { key: "benefits", label: "Benefits" },
    { key: "nutrition", label: "Nutrition" },
    { key: "image", label: "Image" },
    { key: "preview", label: "Preview" },
  ],
};

/** The step that owns a field, so "finish this" lands in the right place. */
const STEP_FOR_FIELD: Record<string, StepKey> = {
  ingredients: "ingredients",
  steps: "method",
  orderLine: "order",
  why: "benefits",
  calories: "nutrition",
  protein: "nutrition",
  carbs: "nutrition",
  fat: "nutrition",
  imageUrl: "image",
};

/** What the API insists on before a new item can be created at all. */
const NEEDED_TO_CREATE = { recipes: ["title", "description"], "fast-hacks": ["title", "description", "restaurantId"] };

const BENEFITS: FieldDef = { key: "goalBenefits", label: "Goal benefits", type: "list" };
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

/** A full-width row that opens the less common fields of a step. */
function RowButton({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      onClick={onClick}
      className="w-full rounded-xl border border-border-default bg-white px-3 py-2 text-left text-xs font-semibold text-brand-navy hover:bg-navy-soft"
    >
      {children}
    </button>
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
export function CreatorFlow({ type, item }: { type: ContentType; item: AdminItem | null }) {
  const kind = type.kind as "recipes" | "fast-hacks";
  const recipe = kind === "recipes";
  const navigate = useNavigate();
  // The menu item saves with the restaurant's name, so it needs the list the editor hook loads below.
  const [restaurantList, setRestaurantList] = useState<AdminItem[]>([]);
  const hack = useHackMenuItem(!recipe, item, restaurantList);
  const editor = useItemEditor(type, item, hack.record);
  const { values, set, setValues, status, id, busy, missing, reqs, dirty, placeholder, pendingGenerated, restaurants } = editor;
  if (restaurants.data && restaurants.data.items !== restaurantList) setRestaurantList(restaurants.data.items);

  const steps = STEPS[kind];
  const [index, setIndex] = useState(0);
  const step = steps[index].key;
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [manual, setManual] = useState(false);
  const [dialog, setDialog] = useState<"library" | "upload" | "generate" | "unpublish" | null>(null);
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
  const cardValues = { ...values, ...macros, category };
  const cardType = recipe ? type : { ...type, fields: [...type.fields, { key: "calories", label: "Calories", type: "number" } as FieldDef] };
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
  const subtitle = fresh
    ? recipe
      ? "Name the recipe and tell readers what to expect."
      : "Name the hack and pick where to order it."
    : values.title?.trim() || "Untitled draft";

  const generate = async () => {
    // A saved dish gets the full Studio workspace; an unsaved one generates here from what's typed.
    if (!id) return setDialog("generate");
    if (dirty && !(await editor.run("draft", undefined, true))) return;
    navigate(`${ROUTES.adminStudio}?for=${kind}:${id}&from=creator`);
  };

  if (hack.loading) return <Loading />;

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-3 pb-10">
      <p className="flex flex-wrap items-center gap-2 text-[13px] text-text-secondary">
        <Link to={fresh ? ROUTES.adminCreate : list} className="font-semibold text-brand-navy hover:underline">
          {fresh ? "Create content" : "Content library"}
        </Link>
        <span aria-hidden>/</span>
        <span>{recipe ? "Recipe" : "Fast hack"}</span>
        {!fresh && <StatusBadge status={status} />}
      </p>

      <div className="flex items-center gap-3 rounded-xl bg-[var(--admin-icon-well)] px-4 py-2 text-xs font-semibold text-brand-navy">
        <button type="button" aria-haspopup="dialog" onClick={() => setSheet("steps")} className="inline-flex items-center gap-1">
          Step {index + 1} of {steps.length} <Icon name="arrowDownSmall" size={12} />
        </button>
        <progress
          max={steps.length}
          value={index + 1}
          aria-label="Creation progress"
          className="h-1 flex-1 overflow-hidden rounded-full [&::-moz-progress-bar]:bg-[var(--admin-indicator)] [&::-webkit-progress-bar]:bg-border-default [&::-webkit-progress-value]:bg-[var(--admin-indicator)]"
        />
        <button type="button" aria-haspopup="dialog" onClick={() => setSheet("card")}>
          {step === "preview" ? "App preview" : "Preview"}
        </button>
      </div>

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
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
                <select id="f-restaurantId" value={values.restaurantId} onChange={(e) => set("restaurantId", e.target.value)} className={FIELD}>
                  <option value="">Choose a restaurant</option>
                  {restaurants.data?.items.map((r) => (
                    <option key={r.id} value={r.id}>
                      {String(r.name ?? r.id)}
                    </option>
                  ))}
                </select>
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

        {step === "ingredients" && (
          <Card title="What goes in it?" hint="Search or pick a suggestion, then add the amount you use.">
            <IngredientEntry value={values.ingredients} onChange={(v) => set("ingredients", v)} />
          </Card>
        )}

        {step === "method" && (
          <Card title="How is it made?" hint="Type a step and press Enter. Each Enter starts the next step.">
            <StepEntry value={values.steps} onChange={(v) => set("steps", v)} />
          </Card>
        )}

        {step === "order" && (
          <>
            <Card title="Build your order" hint="Start with the menu item, then add each change once. The ordering line is written for you.">
              <OrderBuilder order={hack.order} change={hack.change} />
            </Card>
            <RowButton onClick={() => setSheet("notes")}>Extra order instructions and tip</RowButton>
          </>
        )}

        {step === "benefits" && (
          <>
            <Card title="Order" hint="What to ask for at the counter, and why it is the better order.">
              <div>
                <p className="mb-1.5 text-xs font-semibold text-text-primary">Why it works</p>
                <ListEditor id="f-why" field={REASONS} value={hack.order.why} onChange={(v) => hack.change({ why: v })} inputRef={noRef} />
              </div>
              <div>
                <p className="mb-1.5 text-xs font-semibold text-text-primary">Goal benefits</p>
                <ListEditor id="f-goalTags" field={BENEFITS} value={freeTags} onChange={setFreeTags} inputRef={noRef} />
              </div>
            </Card>
            <RowButton onClick={() => setSheet("comparison")}>Compare with the usual order</RowButton>
          </>
        )}
      </fieldset>

      {step === "details" && (
        <div className="flex flex-wrap items-center gap-2">
          {recipe && (
            <Button variant="secondary" size="sm" onClick={() => setSheet("timing")}>
              Timing and difficulty · {[values.prepTimeMinutes && `${values.prepTimeMinutes} min`, difficulty].filter(Boolean).join(", ") || "Not set"}
            </Button>
          )}
          {recipe && editable && (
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

      {step === "nutrition" && (
        <CreatorNutrition
          disabled={!editable}
          values={macros}
          onChange={setMacro}
          onApply={applyMacros}
          ingredients={recipe ? values.ingredients : hackFoods}
          onAddIngredients={() => (recipe ? void go("ingredients") : setSheet("ingredients"))}
          servings={recipe ? values.servings : hackServings}
          onServings={(v) => (recipe ? set("servings", v) : setHackServings(v))}
          result={editor.nutritionResult}
          onResult={editor.setNutritionResult}
          manual={manual}
          onManual={setManual}
        />
      )}

      {step === "image" &&
        (editable ? (
          <section className="rounded-2xl border border-border-default bg-white p-5">
            <div className="grid h-28 place-items-center overflow-hidden rounded-xl border border-border-default sm:max-w-xl">
              {image ? (
                <AppImage src={image} alt={values.title || "Dish photo"} className="h-full w-full object-cover" />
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
            <p className="mt-1 max-w-sm text-xs text-text-secondary">
              Your dish details are already filled in. Generate four photos, pick a favorite, and refine it before saving.
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              {GENERATABLE[kind] && (
                <Button icon="sparkles" disabled={busy} onClick={() => void generate()}>
                  Generate an image
                </Button>
              )}
              <Button variant="ghost" onClick={() => setSheet("photo")}>
                Use an existing photo
              </Button>
            </div>
            {!values.imageUrl && placeholder && (
              <p className="mt-3 text-xs text-text-secondary">This photo is stored in this browser only. Paste a hosted image URL before publishing.</p>
            )}
          </section>
        ) : (
          <p className="text-sm text-text-secondary">The current image is shown in the preview.</p>
        ))}

      {step === "preview" && (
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

      <footer className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border-default bg-[var(--admin-icon-well)] px-4 py-3">
        {index > 0 ? (
          <Button variant="ghost" onClick={() => void go(steps[index - 1].key)} disabled={busy}>
            Back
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
            {step === "image" && !image ? "Skip photo for now" : `Continue to ${steps[index + 1].label.toLowerCase()}`}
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

      {sheet === "steps" && (
        <SideSheet title="Creation steps" onClose={() => setSheet(null)}>
          <ol className="flex flex-col gap-1">
            {steps.map((s, i) => (
              <li key={s.key}>
                <button
                  type="button"
                  aria-current={i === index ? "step" : undefined}
                  onClick={() => void go(s.key)}
                  className={cn("flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm font-semibold text-text-primary", i === index ? "bg-[var(--admin-icon-well)]" : "hover:bg-navy-soft")}
                >
                  <span className="grid size-6 place-items-center rounded-md bg-[var(--admin-icon-well)] text-xs text-text-secondary">{i + 1}</span>
                  {s.label}
                </button>
              </li>
            ))}
          </ol>
        </SideSheet>
      )}
      {(sheet === "card" || sheet === "detail") && (
        <SideSheet title="App preview" onClose={() => setSheet(null)}>
          <div role="group" aria-label="Preview format" className="mb-4 flex gap-2">
            {(["card", "detail"] as const).map((f) => (
              <Button key={f} size="sm" variant={sheet === f ? "primary" : "secondary"} aria-pressed={sheet === f} onClick={() => setSheet(f)}>
                {f === "card" ? "App card" : "Detail page"}
              </Button>
            ))}
          </div>
          {sheet === "card" ? <PreviewCard type={cardType} values={cardValues} placeholder={placeholder} /> : <DetailPreview dish={dish} />}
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
      {sheet === "notes" && (
        <SideSheet title="Extra order instructions and tip" onClose={() => setSheet(null)}>
          <fieldset disabled={!editable} className="flex min-w-0 flex-col gap-4 border-0 p-0">
            <Labelled label="Additional instructions" htmlFor="f-extra">
              <textarea id="f-extra" rows={4} value={hack.order.extra} placeholder="e.g. Ask for the dressing on the side" onChange={(e) => hack.change({ extra: e.target.value })} className={FIELD} />
              <p className="mt-1 text-xs text-text-secondary">One per line.</p>
            </Labelled>
            <Labelled label="Pro tip" htmlFor="f-tip">
              <textarea id="f-tip" rows={2} value={hack.order.tip} onChange={(e) => hack.change({ tip: e.target.value })} className={FIELD} />
            </Labelled>
          </fieldset>
          <div className="mt-5 flex justify-end">
            <Button onClick={() => setSheet(null)}>Done</Button>
          </div>
        </SideSheet>
      )}
      {sheet === "comparison" && (
        <SideSheet title="Compare with the usual order" onClose={() => setSheet(null)}>
          <fieldset disabled={!editable} className="flex min-w-0 flex-col gap-4 border-0 p-0">
            <Labelled label="Usual order" htmlFor="f-usual">
              <input id="f-usual" value={hack.order.usualName} placeholder="e.g. Crispy chicken meal" onChange={(e) => hack.change({ usualName: e.target.value })} className={FIELD} />
            </Labelled>
            <div className="grid grid-cols-2 gap-3">
              <Labelled label="Calories (kcal)" htmlFor="f-usual-cal">
                <input id="f-usual-cal" type="number" min={0} value={hack.order.usualCalories} onChange={(e) => hack.change({ usualCalories: e.target.value })} className={FIELD} />
              </Labelled>
              <Labelled label="Protein (g)" htmlFor="f-usual-protein">
                <input id="f-usual-protein" type="number" min={0} value={hack.order.usualProtein} onChange={(e) => hack.change({ usualProtein: e.target.value })} className={FIELD} />
              </Labelled>
            </div>
            {Number(hack.order.usualCalories) > 0 && Number(hack.order.calories) > 0 && (
              <p className="text-sm text-text-secondary">
                This hack is {Math.abs(Number(hack.order.usualCalories) - Number(hack.order.calories))} kcal{" "}
                {Number(hack.order.calories) <= Number(hack.order.usualCalories) ? "lighter" : "heavier"} than the usual order.
              </p>
            )}
          </fieldset>
          <div className="mt-5 flex justify-end">
            <Button onClick={() => setSheet(null)}>Done</Button>
          </div>
        </SideSheet>
      )}
      {sheet === "ingredients" && (
        <SideSheet title="Ingredients in your final order" onClose={() => setSheet(null)}>
          <div className="flex flex-col gap-3">
            <p className="text-sm text-text-secondary">Used to work out the estimate. They aren’t saved with the hack.</p>
            <IngredientEntry value={hackFoods} onChange={setHackFoods} />
            <div className="flex justify-end">
              <Button onClick={() => setSheet(null)}>Done</Button>
            </div>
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
      {sheet === "photo" && (
        <SideSheet title="Use an existing photo" onClose={() => setSheet(null)}>
          <div className="flex flex-col gap-3">
            <Button variant="secondary" onClick={() => { setSheet(null); setDialog("library"); }}>
              Choose from library
            </Button>
            <Button variant="secondary" onClick={() => { setSheet(null); setDialog("upload"); }}>
              Upload photo
            </Button>
            <Labelled label="Hosted image URL (this is what the app shows)" htmlFor="f-imageUrl">
              <input id="f-imageUrl" type="url" value={values.imageUrl} placeholder="https://…" onChange={(e) => set("imageUrl", e.target.value)} className={FIELD} />
            </Labelled>
            {image && (
              <Button variant="ghost" onClick={() => { set("imageUrl", ""); void editor.linkImage(null); editor.setPendingGenerated(null); }}>
                Remove photo
              </Button>
            )}
          </div>
        </SideSheet>
      )}
      {dialog === "library" && (
        <ImagePickerDialog
          onClose={() => setDialog(null)}
          onPick={(img) => {
            void editor.linkImage(img);
            setDialog(null);
          }}
          onUpload={() => setDialog("upload")}
        />
      )}
      {dialog === "upload" && (
        <UploadDialog
          onClose={() => setDialog(null)}
          onSaved={(img) => {
            void editor.linkImage(img);
            setDialog(null);
          }}
        />
      )}
      {dialog === "generate" && (
        <GenerateImageDialog
          kind={kind}
          itemId={id}
          draft={{ title: values.title, description: values.description, category, ingredients: rows(values.ingredients) }}
          onUseDraft={(img) => {
            editor.setPendingGenerated(img);
            setDialog(null);
          }}
          onClose={() => setDialog(null)}
          onPublished={(url) => {
            if (url) set("imageUrl", url);
            setDialog(null);
          }}
        />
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
    </div>
  );
}
