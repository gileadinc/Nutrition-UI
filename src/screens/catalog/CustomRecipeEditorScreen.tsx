"use client";

import { useId, useMemo, useRef, useState, type ReactNode } from "react";
import { AppImage } from "@/components/AppImage";
import { PrimaryButton, SecondaryButton } from "@/components/Button";
import { Icon } from "@/components/Icon";
import { AppSelect, AppTextField } from "@/components/TextField";
import { SheetFrame } from "@/components/Track/LogSheet";
import { CenteredShell, StatePanel } from "@/components";
import { useNavigate, useParams, useSearchParams } from "@/lib/nav";
import {
  UNIT_LABEL,
  deleteCustomRecipe,
  emptyRecipe,
  fillAmounts,
  ingredientMacros,
  newIngredient,
  parseIngredients,
  recipeNutrition,
  recipeProblems,
  rescaleIngredient,
  saveCustomRecipe,
  stepsOf,
  rememberApiFood,
  searchFoods,
  type Food,
  unitsFor,
  useCustomRecipe,
  type CustomRecipe,
  applyNutritionResults,
  toNutritionInput,
  type IngredientUnit,
  type Macros,
  type RecipeIngredient,
} from "@/lib/store/customRecipes";
import {
  fitnessApi,
  foodsApi,
  getErrorMessage,
  isApiError,
  nutritionApi,
  type NutritionResult,
} from "@/lib/api";
import { useApiResource, useDebouncedValue } from "@/lib/hooks";
import { toast, useRequireAccount } from "@/lib/store";
import { cn } from "@/lib/utils";

const MAX_PHOTO = 12 * 1024 * 1024;
const STEP_LABELS = ["Details", "Steps", "Review"];
const LAST_STEP = STEP_LABELS.length - 1;
const MAX_STEPS = 30;
const CARD = "rounded-[20px] border border-border-default bg-white shadow-card";

/* An unfinished recipe the person chose to keep, on this device only. */
const DRAFT_KEY = "forkthis.recipeDraft.";
function readDraft(key: string): CustomRecipe | null {
  try {
    const raw = window.localStorage.getItem(DRAFT_KEY + key);
    const d = raw ? (JSON.parse(raw) as CustomRecipe) : null;
    return d && Array.isArray(d.ingredients) && Array.isArray(d.steps) ? d : null;
  } catch {
    return null;
  }
}
function writeDraft(key: string, draft: CustomRecipe) {
  try {
    window.localStorage.setItem(DRAFT_KEY + key, JSON.stringify(draft));
    return true;
  } catch {
    return false;
  }
}
function clearDraft(key: string) {
  try {
    window.localStorage.removeItem(DRAFT_KEY + key);
  } catch {
    /* Storage is unavailable; there is nothing to clear. */
  }
}

/** Downscale a chosen photo to a small JPEG data URL so it fits in local storage. */
async function readPhoto(
  file: File,
  maxSide = 720,
  quality = 0.8,
): Promise<{ ok: true; dataUrl: string } | { ok: false; reason: string }> {
  if (!file.type.startsWith("image/")) return { ok: false, reason: "Choose an image file." };
  if (file.size > MAX_PHOTO)
    return { ok: false, reason: "That photo is over 12 MB. Try a smaller one." };
  try {
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error("decode"));
        el.src = url;
      });
      const k = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(img.naturalWidth * k));
      canvas.height = Math.max(1, Math.round(img.naturalHeight * k));
      const ctx = canvas.getContext("2d");
      if (!ctx) return { ok: false, reason: "This browser could not read that photo." };
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      return { ok: true, dataUrl: canvas.toDataURL("image/jpeg", quality) };
    } finally {
      URL.revokeObjectURL(url);
    }
  } catch {
    return { ok: false, reason: "That photo could not be opened. Try another." };
  }
}

const PROBLEM_TEXT = {
  title: "Give the recipe a name.",
  servings: "Enter how many servings it makes (1–100).",
  ingredients: "Add at least one ingredient.",
} as const;

export function CustomRecipeEditorScreen() {
  const { id } = useParams<{ id?: string }>();
  const [params] = useSearchParams();
  const existing = useCustomRecipe(id);
  if (id && !existing)
    return (
      <CenteredShell>
        <StatePanel
          icon="search"
          title="That Recipe Isn't Here"
          body="It may have been deleted. Meals you logged from it are still in your log."
          primary={{ label: "My recipes", to: "/recipes" }}
          secondary={{ label: "Go to Home", to: "/home" }}
        />
      </CenteredShell>
    );
  const key = id ?? `new-${params.get("fromMeal") ?? ""}`;
  return <Editor key={key} draftKey={key} existing={existing} />;
}

function Notice({ children }: { children: ReactNode }) {
  return (
    <div
      role="status"
      className="flex items-start gap-2.5 rounded-2xl border p-3"
      style={{
        backgroundColor: "var(--color-missed-dose-surface)",
        borderColor: "color-mix(in srgb, var(--color-status-over) 35%, transparent)",
      }}
    >
      <span className="mt-0.5 shrink-0">
        <Icon name="alert" size={16} color="var(--color-status-over)" />
      </span>
      <p className="text-onb-body text-text-primary">{children}</p>
    </div>
  );
}

function Editor({
  existing,
  draftKey,
}: {
  existing: CustomRecipe | undefined;
  draftKey: string;
}) {
  const navigate = useNavigate();
  const requireAccount = useRequireAccount();
  const editing = existing !== undefined;
  const [blank] = useState<CustomRecipe>(() =>
    existing
      ? {
          ...existing,
          ingredients: fillAmounts(existing.ingredients),
          steps: Array.isArray(existing.steps) ? existing.steps : [],
        }
      : emptyRecipe(),
  );
  const [stored] = useState(() => (typeof window === "undefined" ? null : readDraft(draftKey)));
  const [restored, setRestored] = useState(stored !== null);
  const [draftStatus, setDraftStatus] = useState<"saved" | "failed" | null>(null);
  const [draft, setDraft] = useState<CustomRecipe>(stored ?? blank);
  const [servings, setServings] = useState(String(draft.servings));
  const [finished, setFinished] = useState(
    draft.finishedGrams === null ? "" : String(draft.finishedGrams),
  );
  const [tried, setTried] = useState(false);
  const [step, setStep] = useState(0);
  const [reached, setReached] = useState(editing ? LAST_STEP : 0);
  const [leaving, setLeaving] = useState(false);
  const [initial] = useState(() => JSON.stringify(blank));
  const scroller = useRef<HTMLDivElement>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [paste, setPaste] = useState(false);
  const [pasteText, setPasteText] = useState("");
  const [review, setReview] = useState<Set<string>>(new Set());
  const [open, setOpen] = useState<Set<string>>(new Set());
  const [calc, setCalc] = useState<NutritionResult | null>(null);
  const [calcBusy, setCalcBusy] = useState(false);
  const [calcError, setCalcError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const titleId = "custom-recipe-editor-title";

  const patch = (p: Partial<CustomRecipe>) => setDraft((d) => ({ ...d, ...p }));
  const setIngredient = (i: RecipeIngredient) => {
    setDraft((d) => ({ ...d, ingredients: d.ingredients.map((x) => (x.id === i.id ? i : x)) }));
    setReview((s) => {
      if (!s.has(i.id)) return s;
      const n = new Set(s);
      n.delete(i.id);
      return n;
    });
  };
  const addIngredients = (list: RecipeIngredient[]) =>
    setDraft((d) => ({ ...d, ingredients: [...d.ingredients, ...list] }));
  const removeIngredient = (id: string) =>
    setDraft((d) => ({ ...d, ingredients: d.ingredients.filter((x) => x.id !== id) }));

  const setStepText = (i: number, text: string) =>
    setDraft((d) => ({ ...d, steps: d.steps.map((s, j) => (j === i ? text : s)) }));
  const addStep = () => setDraft((d) => ({ ...d, steps: [...d.steps, ""] }));
  const removeStep = (i: number) =>
    setDraft((d) => ({ ...d, steps: d.steps.filter((_, j) => j !== i) }));
  const moveStep = (i: number, by: -1 | 1) =>
    setDraft((d) => {
      const steps = [...d.steps];
      const j = i + by;
      if (j < 0 || j >= steps.length) return d;
      [steps[i], steps[j]] = [steps[j], steps[i]];
      return { ...d, steps };
    });

  const nutrition = useMemo(() => recipeNutrition(draft), [draft]);

  async function calculate() {
    if (calcBusy || draft.ingredients.length === 0) return;
    setCalcBusy(true);
    setCalcError(null);
    try {
      const res = await nutritionApi.calculateIngredients(draft.ingredients.map(toNutritionInput));
      setCalc(res);
      setDraft((d) => ({
        ...d,
        ingredients: applyNutritionResults(d.ingredients, res.ingredients),
      }));
    } catch (e) {
      setCalc(null);
      const status = isApiError(e) ? e.status : undefined;
      setCalcError(
        status === 401
          ? "Please sign in again to calculate nutrition."
          : status === 404
            ? "The nutrition service couldn’t be reached. Try again in a moment."
            : status === 422
              ? `Some ingredients couldn’t be read. ${getErrorMessage(e)}`
              : getErrorMessage(e),
      );
    } finally {
      setCalcBusy(false);
    }
  }
  const calcEstimated = calc?.ingredients.some((r) => r.gramsEstimated);
  const calcRequired = calc?.attributions.filter((a) => a.required) ?? [];
  const calcNotCounted =
    calc && !calc.complete ? (calc.unmatched.length > 0 ? calc.unmatched : calc.notCounted) : [];
  const aiNames = draft.ingredients
    .filter((i) => i.calc?.aiEstimated)
    .map((i) => i.calc?.matchName ?? i.name);
  const problems = useMemo(() => recipeProblems(draft), [draft]);
  const err = (k: keyof typeof PROBLEM_TEXT) =>
    tried && problems.includes(k) ? PROBLEM_TEXT[k] : undefined;

  const weightError =
    finished.trim() === "" || Number(finished) > 0 ? undefined : "Enter a positive weight.";
  const goTo = (n: number) => {
    setStep(n);
    setReached((r) => Math.max(r, n));
    if (scroller.current) scroller.current.scrollTop = 0;
  };
  const next = () => {
    setTried(true);
    if (step === 0 && (problems.length > 0 || weightError)) return;
    setTried(false);
    goTo(Math.min(LAST_STEP, step + 1));
  };
  const leave = () => navigate(-1);
  const back = () => (JSON.stringify(draft) !== initial ? setLeaving(true) : leave());
  const saveDraft = () => {
    const ok = writeDraft(draftKey, draft);
    setDraftStatus(ok ? "saved" : "failed");
    return ok;
  };
  const discardDraft = () => {
    clearDraft(draftKey);
    setDraft(blank);
    setServings(String(blank.servings));
    setFinished(blank.finishedGrams === null ? "" : String(blank.finishedGrams));
    setRestored(false);
    setDraftStatus(null);
  };

  const onServings = (v: string) => {
    setServings(v);
    const n = Number(v);
    patch({ servings: Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : 0 });
  };
  const onFinished = (v: string) => {
    setFinished(v);
    const n = Number(v);
    patch({ finishedGrams: v.trim() !== "" && Number.isFinite(n) && n > 0 ? n : null });
  };
  const onPhoto = async (file: File | undefined) => {
    if (!file) return;
    const r = await readPhoto(file);
    if (r.ok) {
      setPhotoError(null);
      patch({ photo: r.dataUrl });
    } else setPhotoError(r.reason);
  };
  const readIngredients = () => {
    const list = parseIngredients(pasteText);
    if (list.length === 0) {
      toast.info("No ingredients found", {
        body: "Put one ingredient on each line, like “200 g chicken breast”.",
      });
      return;
    }
    addIngredients(list);
    setReview((s) => new Set([...s, ...list.map((x) => x.id)]));
    setPasteText("");
    setPaste(false);
    toast.success(`${list.length} ${list.length === 1 ? "ingredient" : "ingredients"} added`, {
      body: "Check each one before you save.",
    });
  };
  const save = () => {
    setTried(true);
    if (problems.length > 0 || weightError) return goTo(0);
    if (!requireAccount("Saving recipes")) return;
    clearDraft(draftKey);
    const saved = saveCustomRecipe({ ...draft, steps: stepsOf(draft).map((s) => s.trim()) });
    toast.success(editing ? `${saved.title} updated` : `${saved.title} saved`, {
      body: editing
        ? "Meals you already logged are unchanged."
        : "Find it under CookThis! › My recipes.",
    });
    navigate(`/recipes/mine/${saved.id}`, { replace: true });
  };
  const remove = () => {
    if (!existing) return;
    clearDraft(draftKey);
    deleteCustomRecipe(existing.id);
    toast.success(`${existing.title} deleted`, {
      body: "Meals you logged from it are still in your log.",
    });
    navigate("/recipes", { replace: true });
  };

  const perServing = nutrition.perServing;

  return (
    <SheetFrame labelledBy={titleId} onClose={back} fullScreen>
      <header className="shrink-0 border-b border-border-divider bg-white">
        <div className="relative mx-auto flex h-16 max-w-6xl items-center justify-center px-4 md:justify-start md:gap-4 md:px-8">
          <button
            type="button"
            aria-label="Go back"
            onClick={back}
            className="absolute left-2 flex size-11 items-center justify-center rounded-full hover:bg-navy-soft md:static md:border md:border-border-default"
          >
            <Icon name="arrowBack" size={22} color="var(--color-text-primary)" />
          </button>
          <h1 id={titleId} className="text-xl leading-7 type-display text-brand-navy md:text-2xl">
            {editing ? "Edit Recipe" : "Create a Recipe"}
          </h1>
        </div>
      </header>
      <nav
        aria-label="Recipe progress"
        className="shrink-0 border-b border-border-divider bg-white px-4 py-2 md:px-8"
      >
        <ol className="mx-auto grid max-w-5xl grid-cols-3 gap-1 md:gap-3">
          {STEP_LABELS.map((label, i) => (
            <li key={label}>
              <button
                type="button"
                disabled={i > reached}
                aria-current={i === step ? "step" : undefined}
                aria-label={`Step ${i + 1} of ${STEP_LABELS.length}, ${label}`}
                onClick={() => goTo(i)}
                className={cn(
                  "flex min-h-[52px] w-full flex-col items-stretch justify-center rounded-xl px-1.5 py-2 motion-safe:transition-colors",
                  i === step ? "bg-navy-soft" : i <= reached && "hover:bg-navy-soft/60",
                )}
              >
                <span
                  aria-hidden
                  className={cn(
                    "text-center text-[11px] type-button tabular-nums",
                    i === step ? "text-accent-ink" : "text-text-secondary",
                  )}
                >
                  {i + 1}
                </span>
                <span
                  className={cn(
                    "mt-1.5 text-center text-[13px] leading-[17px] md:text-sm",
                    i === step
                      ? "font-bold text-primary"
                      : i <= reached
                        ? "type-item-title text-text-primary"
                        : "type-item-title text-text-secondary",
                  )}
                >
                  {label}
                </span>
              </button>
            </li>
          ))}
        </ol>
      </nav>
      <form
        noValidate
        className="flex min-h-0 flex-1 flex-col"
        onSubmit={(e) => {
          e.preventDefault();
          if (step < LAST_STEP) next();
          else save();
        }}
      >
        <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto">
          <div
            className={cn(
              "mx-auto grid max-w-6xl grid-cols-1 items-start gap-5 px-4 pb-8 pt-5 sm:px-6 md:pt-8 lg:gap-8 lg:px-8",
              step < LAST_STEP && "lg:grid-cols-[minmax(0,1fr)_20rem]",
            )}
          >
          <div className={cn("flex min-w-0 flex-col gap-4", step === LAST_STEP && "mx-auto w-full max-w-3xl")}>
            {restored && (
              <section
                aria-label="Restored recipe draft"
                className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border-default bg-navy-soft px-4 py-2"
              >
                <div>
                  <p className="text-sm type-section-title text-brand-navy">Draft restored</p>
                  <p className="text-xs type-meta text-text-secondary">Saved on this device.</p>
                </div>
                <button type="button" onClick={discardDraft} className="min-h-11 px-3 text-sm type-button text-primary">
                  Discard draft
                </button>
              </section>
            )}
            {step === 0 && (
              <>
                <StepHeading
                  eyebrow="Step 1 of 3"
                  title="Recipe Details"
                  subtitle="Name your recipe, choose servings, and add your ingredients. Add a photo if you like."
                />
                <section aria-label="Recipe" className={cn(CARD, "grid gap-5 p-4 sm:p-6 md:grid-cols-2")}>
                  <div className="md:col-span-2">
                    <AppTextField
                      labelAbove
                      label="Recipe name"
                      value={draft.title}
                      onChange={(v) => patch({ title: v })}
                      error={err("title")}
                    />
                  </div>
                  <AppTextField
                    labelAbove
                    label="Serving size"
                    type="number"
                    value={servings}
                    onChange={onServings}
                    error={err("servings")}
                    hint="Choose how many servings you ate when logging."
                  />
                  <AppTextField
                    labelAbove
                    label="Finished weight in grams (optional)"
                    type="number"
                    value={finished}
                    onChange={onFinished}
                    error={tried ? weightError : undefined}
                    hint="Used when logging by weight."
                  />
                </section>
                <div className="mt-4">
                  <StepHeading
                    title="Ingredients"
                    subtitle="Search for ingredients or paste a list. Check the amount for each ingredient."
                  />
                </div>
                <div
                  role="group"
                  aria-label="Per serving so far"
                  className="flex items-center gap-3 rounded-2xl bg-navy-soft p-4"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-xs type-button text-accent-ink">Per serving so far</p>
                    <p className="mt-1 text-[22px] leading-7 type-section-title text-brand-navy">
                      {draft.ingredients.length === 0
                        ? "Add a food to start"
                        : `${perServing.calories}kcal`}
                    </p>
                  </div>
                  {draft.ingredients.length > 0 && (
                    <p className="text-right text-[13px] type-meta text-text-secondary">
                      P {perServing.protein}g · C {perServing.carbs}g · F {perServing.fat}g
                    </p>
                  )}
                </div>
                <section aria-labelledby="ingredients-heading" className={cn(CARD, "p-4 sm:p-6")}>
                  <div className="flex items-center gap-2">
                    <h3
                      id="ingredients-heading"
                      className="flex-1 whitespace-nowrap text-onb-body type-section-title text-brand-navy"
                    >
                      Ingredients{" "}
                      <span>({draft.ingredients.length})</span>
                    </h3>
                    <button
                      type="button"
                      aria-expanded={paste}
                      onClick={() => setPaste((v) => !v)}
                      className="flex min-h-11 items-center gap-2 rounded-xl border border-border-default px-3 text-sm type-button text-primary hover:bg-navy-soft"
                    >
                      <Icon name="copy" size={16} color="currentColor" />
                      {paste ? "Close paste" : "Paste ingredients"}
                    </button>
                  </div>
                  {paste && (
                    <div className="mt-3 flex flex-col gap-2 rounded-2xl bg-brand-warm-gray p-3">
                      <label
                        htmlFor="paste-recipe"
                        className="text-[13px] type-item-title text-text-primary"
                      >
                        One ingredient per line
                      </label>
                      <textarea
                        id="paste-recipe"
                        value={pasteText}
                        onChange={(e) => setPasteText(e.target.value)}
                        rows={5}
                        placeholder={
                          "200 g chicken breast\n2 cups cooked rice\n1 tbsp olive oil\n3 eggs"
                        }
                        className="w-full rounded-xl border border-border-default bg-white p-3 text-sm leading-5 text-text-primary outline-none focus:border-focus focus:ring-[3px] focus:ring-focus/15"
                      />
                      <p className="text-onb-meta type-meta text-text-secondary">
                        We read the amounts and match what we can. You check every line before
                        saving.
                      </p>
                      <SecondaryButton
                        label="Read ingredients"
                        className="h-11 text-onb-body"
                        onPress={readIngredients}
                        disabled={!pasteText.trim()}
                      />
                    </div>
                  )}
                  {err("ingredients") && (
                    <p
                      role="alert"
                      className="mt-3 flex items-center gap-1.5 text-xs type-meta text-error-red"
                    >
                      <Icon name="alert" size={14} color="currentColor" />
                      {err("ingredients")}
                    </p>
                  )}
                  {draft.ingredients.length > 0 && (
                    <ul className="mt-3 flex flex-col divide-y divide-border-divider">
                      {draft.ingredients.map((i) => (
                        <IngredientRow
                          key={i.id}
                          ingredient={i}
                          needsReview={review.has(i.id)}
                          defaultOpen={open.has(i.id)}
                          onChange={setIngredient}
                          onRemove={() => removeIngredient(i.id)}
                        />
                      ))}
                    </ul>
                  )}
                  {draft.ingredients.length === 0 && (
                    <p className="mt-3 text-onb-meta type-meta text-text-secondary">
                      Search a food below to add it, or paste a whole recipe. Totals update as you
                      go.
                    </p>
                  )}
                  <AddIngredient
                    onAdd={(i, own) => {
                      addIngredients([i]);
                      if (own) setOpen((s) => new Set(s).add(i.id));
                    }}
                  />
                </section>
              </>
            )}

            {step === 1 && (
              <>
                <StepHeading
                  eyebrow="Step 2 of 3"
                  title="Add Cooking Steps"
                  subtitle="Optional. One step per card. Add a time like “10 minutes” and the cook timer will pick it up."
                />
                <section aria-label="Cooking steps" className="flex flex-col gap-3">
                  {draft.steps.length === 0 ? (
                    <div className="rounded-2xl bg-navy-soft p-4">
                      <p className="text-onb-body type-item-title text-text-primary">
                        No Steps Yet
                      </p>
                      <p className="mt-1 text-onb-meta type-meta text-text-secondary">
                        Skip this if you just want to track the macros. If you add steps,
                        they&apos;ll show as a timeline on your recipe.
                      </p>
                    </div>
                  ) : (
                    <ol className="flex flex-col gap-3">
                      {draft.steps.map((text, i) => (
                        <li
                          key={i}
                          className="rounded-2xl border border-border-default bg-white p-3"
                        >
                          <div className="flex items-center gap-2">
                            <span
                              aria-hidden
                              className="flex size-6 shrink-0 items-center justify-center rounded-full bg-navy-soft text-[12px] type-row-figure text-brand-navy"
                            >
                              {i + 1}
                            </span>
                            <span className="flex-1 text-[13px] type-item-title text-text-primary">
                              Step {i + 1}
                            </span>
                            <button
                              type="button"
                              aria-label={`Move step ${i + 1} up`}
                              disabled={i === 0}
                              onClick={() => moveStep(i, -1)}
                              className="tap-44 relative flex size-9 items-center justify-center rounded-full text-text-secondary disabled:opacity-30"
                            >
                              <Icon name="arrowUpSmall" size={16} color="currentColor" />
                            </button>
                            <button
                              type="button"
                              aria-label={`Move step ${i + 1} down`}
                              disabled={i === draft.steps.length - 1}
                              onClick={() => moveStep(i, 1)}
                              className="tap-44 relative flex size-9 items-center justify-center rounded-full text-text-secondary disabled:opacity-30"
                            >
                              <Icon name="arrowDownSmall" size={16} color="currentColor" />
                            </button>
                            <button
                              type="button"
                              aria-label={`Remove step ${i + 1}`}
                              onClick={() => removeStep(i)}
                              className="tap-44 relative flex size-9 items-center justify-center rounded-full text-text-secondary"
                            >
                              <Icon name="trash" size={16} color="currentColor" />
                            </button>
                          </div>
                          <textarea
                            aria-label={`Step ${i + 1}`}
                            value={text}
                            rows={2}
                            maxLength={500}
                            placeholder="e.g. Bake at 400°F for 12 minutes."
                            onChange={(e) => setStepText(i, e.target.value)}
                            className="mt-2 w-full rounded-xl border border-border-default bg-white p-3 text-sm leading-5 text-text-primary outline-none focus:border-focus focus:ring-[3px] focus:ring-focus/15"
                          />
                        </li>
                      ))}
                    </ol>
                  )}
                  {draft.steps.length < MAX_STEPS && (
                    <SecondaryButton
                      label={draft.steps.length === 0 ? "Add the first step" : "Add a step"}
                      className="h-11 text-onb-body"
                      onPress={addStep}
                    />
                  )}
                </section>
              </>
            )}

            {step === 2 && (
              <>
                <StepHeading
                  eyebrow="Step 3 of 3"
                  title="Review and Save"
                  subtitle="Review the ingredients, serving size, and nutrition before saving."
                />
                <ReviewCard title="Recipe" onEdit={() => goTo(0)}>
                  <div className="flex items-start gap-3.5">
                    {draft.photo && (
                      <AppImage
                        src={draft.photo}
                        alt=""
                        className="size-16 shrink-0 rounded-xl object-cover"
                      />
                    )}
                    <div className="min-w-0">
                      <p className="break-words text-lg leading-6 type-section-title text-brand-navy">
                        {draft.title.trim()}
                      </p>
                      <p className="mt-1 text-[13px] type-meta text-text-secondary">
                        {draft.servings} {draft.servings === 1 ? "serving" : "servings"}
                        {draft.finishedGrams ? ` · ${draft.finishedGrams}g finished` : ""}
                      </p>
                    </div>
                  </div>
                </ReviewCard>
                <section aria-label="Nutrition" className={cn(CARD, "flex flex-col gap-3 p-4")}>
                  <p className="onb-eyebrow">Nutrition per Serving</p>
                  <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {(
                      [
                        ["Calories", perServing.calories, "kcal"],
                        ["Protein", perServing.protein, "g"],
                        ["Carbs", perServing.carbs, "g"],
                        ["Fat", perServing.fat, "g"],
                      ] as const
                    ).map(([label, value, unit], i) => (
                      <div
                        key={label}
                        className={cn("min-w-0 rounded-xl px-2.5 py-3", i === 0 ? "bg-primary text-white" : "bg-navy-soft")}
                      >
                        <dt className={cn("truncate text-xs leading-4", i === 0 ? "text-white" : "text-text-secondary")}>
                          {label}
                        </dt>
                        <dd className={cn("mt-0.5 whitespace-nowrap text-lg type-numeral tabular-nums", i === 0 ? "text-white" : "text-primary")}>
                          {value}
                          <span className="text-xs type-meta">{unit}</span>
                        </dd>
                      </div>
                    ))}
                  </dl>
                  <p className="text-onb-meta type-meta text-text-secondary">
                    Whole recipe: {nutrition.total.calories.toLocaleString("en-US")} kcal ·{" "}
                    {nutrition.total.protein}g protein · {nutrition.total.carbs}g carbs ·{" "}
                    {nutrition.total.fat}g fat
                  </p>
                  {nutrition.incomplete > 0 && (
                    <Notice>
                      {nutrition.incomplete}{" "}
                      {nutrition.incomplete === 1 ? "ingredient has" : "ingredients have"} no
                      nutrition yet, so the totals leave{" "}
                      {nutrition.incomplete === 1 ? "it" : "them"} out. You can still save.
                    </Notice>
                  )}
                  <div className="flex flex-col gap-2 rounded-xl bg-navy-soft p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-onb-meta type-meta text-text-secondary">
                        Look up each ingredient in the nutrition database (USDA and Open Food
                        Facts).
                      </p>
                      <SecondaryButton
                        label={
                          calcBusy ? "Calculating…" : calc ? "Recalculate" : "Calculate nutrition"
                        }
                        onPress={() => void calculate()}
                      />
                    </div>
                    {calcError && (
                      <p role="alert" className="text-onb-meta type-meta text-error-ink">
                        {calcError}
                      </p>
                    )}
                    {calcNotCounted.length > 0 && (
                      <p className="text-onb-meta type-button text-accent-ink">
                        Not counted: {calcNotCounted.join(", ")}
                      </p>
                    )}
                    {calcEstimated && (
                      <p className="text-onb-meta type-meta text-text-secondary">
                        Some amounts estimated.
                      </p>
                    )}
                    {aiNames.length > 0 && (
                      <p className="text-onb-meta type-meta text-text-secondary">
                        AI estimated — verify: {aiNames.join(", ")}.
                      </p>
                    )}
                    {calc?.warnings.map((w) => (
                      <p key={w} className="text-onb-meta type-meta text-text-secondary">
                        {w}
                      </p>
                    ))}
                    {calc?.ingredients.map((row, idx) =>
                      row.warnings?.map((w) => (
                        <p
                          key={`${idx}-${w}`}
                          className="text-onb-meta type-meta text-text-secondary"
                        >
                          {row.input.name ?? row.input.text}: {w}
                        </p>
                      )),
                    )}
                    {calcRequired.map((a) => (
                      <p key={a.source} className="text-onb-meta type-meta text-text-secondary">
                        {a.text}
                        {a.url && (
                          <>
                            {" "}
                            <a href={a.url} target="_blank" rel="noreferrer" className="underline">
                              {a.name}
                            </a>
                          </>
                        )}
                      </p>
                    ))}
                  </div>
                  <p className="text-onb-meta type-meta text-text-secondary">
                    These are estimates. Check labels if you need exact figures, and follow your
                    care team&apos;s guidance.
                  </p>
                </section>
                <ReviewCard
                  title={`Ingredients (${draft.ingredients.length})`}
                  onEdit={() => goTo(0)}
                >
                  <ul>
                    {draft.ingredients.map((i) => (
                      <li
                        key={i.id}
                        className="py-[3px] text-base leading-[21px] text-text-primary"
                      >
                        {i.quantity === null ? "" : `${i.quantity} ${UNIT_LABEL[i.unit]} · `}
                        {i.name}
                      </li>
                    ))}
                  </ul>
                </ReviewCard>
                <ReviewCard
                  title={stepsOf(draft).length ? `Method (${stepsOf(draft).length})` : "Method"}
                  onEdit={() => goTo(1)}
                  editLabel={stepsOf(draft).length ? "Edit" : "Add steps"}
                >
                  {stepsOf(draft).length === 0 ? (
                    <p className="text-[13px] type-meta text-text-secondary">
                      No steps added. This is optional.
                    </p>
                  ) : (
                    <ol>
                      {stepsOf(draft).map((text, i) => (
                        <li
                          key={i}
                          className="line-clamp-2 py-[3px] text-base leading-[21px] text-text-primary"
                        >
                          {i + 1}. {text}
                        </li>
                      ))}
                    </ol>
                  )}
                </ReviewCard>
                {editing && !confirmDelete && (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="min-h-11 self-center text-sm type-button text-primary"
                  >
                    Delete recipe
                  </button>
                )}
                {editing && confirmDelete && (
                  <div
                    role="alertdialog"
                    aria-label="Delete This Recipe?"
                    className={cn(CARD, "flex flex-col gap-3 p-4")}
                  >
                    <p className="text-onb-body text-text-primary">
                      Delete “{existing?.title}”? Meals you already logged from it stay in your log
                      exactly as they are.
                    </p>
                    <div className="flex gap-3">
                      <SecondaryButton label="Keep it" onPress={() => setConfirmDelete(false)} />
                      <PrimaryButton label="Delete" onPress={remove} />
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
          {step < LAST_STEP && (
            <aside
              aria-label={step === 0 ? "Recipe photo" : "Recipe draft summary"}
              className={cn("min-w-0 lg:sticky lg:top-0 lg:pt-[110px]", step > 0 && "hidden lg:block")}
            >
              {step === 0 ? (
                <section aria-label="Photo" className={cn(CARD, "flex flex-col gap-4 p-4 sm:p-5")}>
                  {draft.photo ? (
                    <AppImage
                      src={draft.photo}
                      alt=""
                      className="aspect-[4/3] w-full rounded-2xl object-cover"
                    />
                  ) : (
                    <div className="flex min-h-44 flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-border-default bg-navy-soft/45 px-4 py-5 text-center">
                      <span
                        aria-hidden
                        className="flex size-14 items-center justify-center rounded-full bg-white"
                      >
                        <Icon name="image" size={26} color="var(--color-primary)" />
                      </span>
                      <span>
                        <span className="block text-sm type-section-title text-text-primary">
                          Cover photo
                        </span>
                        <span className="block text-[13px] type-meta text-text-secondary">
                          Optional. Makes it easy to spot.
                        </span>
                      </span>
                    </div>
                  )}
                  <SecondaryButton
                    label={
                      <span className="inline-flex items-center gap-2">
                        <Icon name="image" size={16} color="currentColor" />
                        {draft.photo ? "Replace photo" : "Add a photo (optional)"}
                      </span>
                    }
                    className="h-14 text-onb-body"
                    onPress={() => fileRef.current?.click()}
                  />
                  {draft.photo && (
                    <button
                      type="button"
                      className="min-h-11 self-center text-sm type-button text-primary"
                      onClick={() => patch({ photo: null })}
                    >
                      Remove photo
                    </button>
                  )}
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    aria-label="Choose a recipe photo"
                    tabIndex={-1}
                    onChange={(e) => {
                      void onPhoto(e.target.files?.[0]);
                      e.target.value = "";
                    }}
                  />
                  {photoError && (
                    <p
                      role="alert"
                      className="flex items-center gap-1.5 text-xs type-meta text-error-red"
                    >
                      <Icon name="alert" size={14} color="currentColor" />
                      {photoError}
                    </p>
                  )}
                </section>
              ) : (
                <section className={cn(CARD, "overflow-hidden")}>
                  {draft.photo && (
                    <AppImage src={draft.photo} alt="" className="aspect-[4/3] w-full object-cover" />
                  )}
                  <div className="p-5">
                    <p className="text-sm type-item-title text-text-secondary">Recipe draft</p>
                    <p className="mt-1 break-words text-xl type-display text-brand-navy">
                      {draft.title.trim() || "Untitled recipe"}
                    </p>
                    <dl className="mt-4 flex flex-col divide-y divide-border-divider">
                      {(
                        [
                          ["Servings", draft.servings],
                          ["Ingredients", draft.ingredients.length],
                          ["Cooking steps", stepsOf(draft).length],
                        ] as const
                      ).map(([label, amount]) => (
                        <div key={label} className="flex items-center justify-between gap-3 py-3">
                          <dt className="text-sm type-meta text-text-secondary">{label}</dt>
                          <dd className="type-section-title tabular-nums text-brand-navy">{amount}</dd>
                        </div>
                      ))}
                    </dl>
                    <p className="mt-3 rounded-xl bg-navy-soft px-3 py-3 text-xs leading-5 text-text-secondary">
                      Only you can see your own recipes. Review and save when you’re ready.
                    </p>
                  </div>
                </section>
              )}
            </aside>
          )}
          </div>
        </div>
        <div className="shrink-0 border-t border-border-divider bg-white px-5 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3">
          {leaving ? (
            <div role="alertdialog" aria-label="Leave Without Saving?" className="mx-auto max-w-xl">
              <p className="text-sm text-text-primary">
                Leave without saving? What you added to this recipe will be lost.
              </p>
              <button
                type="button"
                onClick={() => {
                  if (saveDraft()) leave();
                }}
                className="min-h-11 text-sm type-button text-primary"
              >
                Save draft and leave
              </button>
              <div className="mt-3 flex gap-3">
                <SecondaryButton
                  label="Keep editing"
                  onPress={() => setLeaving(false)}
                  className="flex-1"
                />
                <PrimaryButton label="Discard" onPress={leave} className="flex-1" />
              </div>
            </div>
          ) : (
            <div className="mx-auto flex max-w-6xl flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
              <div className="flex min-w-0 flex-1 items-center justify-between gap-2 sm:justify-start sm:gap-5">
                <div className="min-w-0">
                  <p className="hidden text-sm type-section-title text-brand-navy sm:block">
                    Step {step + 1} of {STEP_LABELS.length}
                  </p>
                  <p role="status" className="text-xs type-meta text-text-secondary">
                    {draftStatus === "saved"
                      ? "Saved on this device"
                      : draftStatus === "failed"
                        ? "Draft not saved"
                        : "Draft stays on this device"}
                  </p>
                </div>
                <button type="button" onClick={saveDraft} className="min-h-11 whitespace-nowrap px-2 text-sm type-button text-primary">
                  Save draft
                </button>
              </div>
              <div className="flex items-center gap-3">
                {step > 0 && (
                  <SecondaryButton
                    label="Back"
                    onPress={() => {
                      setTried(false);
                      goTo(step - 1);
                    }}
                    className="h-14 flex-[2] sm:w-36 sm:flex-none"
                  />
                )}
                <PrimaryButton
                  type="submit"
                  label={step < LAST_STEP ? "Continue" : editing ? "Save changes" : "Save recipe"}
                  className="h-14 flex-[3] sm:w-56 sm:flex-none"
                />
              </div>
            </div>
          )}
        </div>
      </form>
    </SheetFrame>
  );
}

function StepHeading({
  eyebrow,
  title,
  subtitle,
}: {
  eyebrow?: string;
  title: string;
  subtitle: string;
}) {
  return (
    <div>
      {eyebrow && <p className="mb-2 text-xs type-meta text-accent-ink">{eyebrow}</p>}
      <h2
        className={cn(
          "type-display text-brand-navy",
          eyebrow ? "text-[30px] leading-9" : "text-2xl leading-8",
        )}
      >
        {title}
      </h2>
      <p className="mt-2 text-sm leading-[19px] text-text-primary">{subtitle}</p>
    </div>
  );
}

function ReviewCard({
  title,
  onEdit,
  editLabel = "Edit",
  children,
}: {
  title: string;
  onEdit: () => void;
  editLabel?: string;
  children: ReactNode;
}) {
  return (
    <section aria-label={title} className={cn(CARD, "p-4 sm:p-5")}>
      <div className="flex items-center gap-2">
        <h3 className="flex-1 text-sm type-section-title text-text-primary">{title}</h3>
        <button
          type="button"
          onClick={onEdit}
          aria-label={`${editLabel} ${title}`}
          className="min-h-11 px-3 text-sm type-button text-primary"
        >
          {editLabel}
        </button>
      </div>
      <div className="pr-2">{children}</div>
    </section>
  );
}

const MACRO_FIELDS: { key: keyof Macros; label: string }[] = [
  { key: "calories", label: "Calories" },
  { key: "protein", label: "Protein (g)" },
  { key: "carbs", label: "Carbs (g)" },
  { key: "fat", label: "Fat (g)" },
];

function IngredientRow({
  ingredient: i,
  needsReview,
  defaultOpen,
  onChange,
  onRemove,
}: {
  ingredient: RecipeIngredient;
  needsReview: boolean;
  defaultOpen: boolean;
  onChange: (i: RecipeIngredient) => void;
  onRemove: () => void;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const amountId = useId();
  const unitId = useId();
  const { macros, source } = ingredientMacros(i);
  const units = unitsFor(i.refId);
  // The last version with an amount: clearing the box to retype it must not lose what to scale from.
  const base = useRef(i);
  const changeAmount = (next: RecipeIngredient) => {
    const scaled = rescaleIngredient(base.current, next);
    if (scaled.quantity) base.current = scaled;
    onChange(scaled);
  };
  const setMacro = (k: keyof Macros, v: string) => {
    const n = Number(v);
    const next = { ...i, macros: { ...macros, [k]: Number.isFinite(n) && n >= 0 ? n : 0 } };
    base.current = next;
    onChange(next);
  };
  return (
    <li className="py-3" data-testid="ingredient-row">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <p className="truncate text-onb-body type-item-title text-text-primary">{i.name}</p>
          <p className="text-onb-meta type-meta text-text-secondary">
            {source === "none"
              ? "No nutrition yet"
              : `${Math.round(macros.calories)} kcal · ${Math.round(macros.protein)}g protein · ${Math.round(macros.carbs)}g carbs · ${Math.round(macros.fat)}g fat · ${i.calc ? "from the nutrition database" : source === "typed" ? "your values" : "estimate"}`}
          </p>
          {i.calc?.aiEstimated && (
            <p className="text-onb-meta type-button text-accent-ink">AI estimated — verify</p>
          )}
          {i.calc?.warnings?.map((w) => (
            <p key={w} className="text-onb-meta type-meta text-text-secondary">
              {w}
            </p>
          ))}
        </div>
        <button
          type="button"
          aria-label={`Remove ${i.name}`}
          onClick={onRemove}
          className="flex size-11 shrink-0 items-center justify-center rounded-full text-text-secondary hover:bg-brand-warm-gray"
        >
          <Icon name="close" size={16} color="var(--color-text-secondary)" />
        </button>
      </div>
      {needsReview && (
        <p className="mt-1 inline-block rounded-full bg-primary-soft px-2.5 py-0.5 text-onb-meta type-meta text-primary">
          Check the amount and match
        </p>
      )}
      <div className="mt-2 grid grid-cols-[1fr_7rem] gap-2">
        <label htmlFor={amountId} className="sr-only">
          Amount of {i.name}
        </label>
        <input
          id={amountId}
          type="number"
          inputMode="decimal"
          min="0"
          value={i.quantity === null ? "" : String(i.quantity)}
          placeholder="Amount"
          onChange={(e) => {
            const n = Number(e.target.value);
            changeAmount({
              ...i,
              quantity: e.target.value.trim() === "" || !Number.isFinite(n) ? null : Math.max(0, n),
            });
          }}
          className="panel h-12 w-full px-4 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none text-sm text-text-primary outline-none hover:border-text-neutral-400 focus:border-focus focus:ring-[3px] focus:ring-focus/15"
        />
        <label htmlFor={unitId} className="sr-only">
          Unit for {i.name}
        </label>
        <AppSelect
          id={unitId}
          value={units.includes(i.unit) ? i.unit : units[0]}
          onValueChange={(v) => changeAmount({ ...i, unit: v as IngredientUnit })}
          className="h-12 px-3 text-sm focus-visible:ring-[3px] focus-visible:ring-focus/15"
        >
          {units.map((u) => (
            <option key={u} value={u}>
              {UNIT_LABEL[u]}
            </option>
          ))}
        </AppSelect>
      </div>
      {source === "none" && (
        <div className="mt-2">
          <Notice>
            {i.refId
              ? "Add an amount to work out nutrition for this ingredient."
              : "We couldn’t find nutrition for this ingredient. Add your own values, or save without it."}
          </Notice>
        </div>
      )}
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="tap-44 relative mt-1 text-[13px] type-button text-primary"
      >
        {open ? "Hide nutrition" : source === "none" ? "Add nutrition" : "Edit nutrition"}
      </button>
      {open && (
        <div className="mt-1 flex flex-col gap-2 rounded-2xl bg-brand-warm-gray p-3">
          <p className="text-onb-meta type-meta text-text-secondary">
            For the amount above, not per 100 g.
          </p>
          <div className="grid grid-cols-2 gap-2">
            {MACRO_FIELDS.map((m) => (
              <AppTextField
                key={m.key}
                label={m.label}
                type="number"
                value={
                  source === "none" && i.macros === null
                    ? ""
                    : String(Math.round(macros[m.key] * 10) / 10)
                }
                onChange={(v) => setMacro(m.key, v)}
              />
            ))}
          </div>
          {i.macros !== null && i.refId && (
            <button
              type="button"
              onClick={() => onChange({ ...i, macros: null })}
              className="tap-44 relative self-start text-[13px] type-button text-primary"
            >
              Use the estimate again
            </button>
          )}
        </div>
      )}
    </li>
  );
}

/** Search the API's food database; fall back to the built-in list if it fails. */
function useFoodSearch(q: string): Food[] {
  const term = useDebouncedValue(q.trim(), 250);
  const res = useApiResource(
    () =>
      foodsApi
        .searchFoods({ q: term, limit: 8 })
        .then((r) => fitnessApi.itemsOf(r).map(rememberApiFood)),
    [term],
    { enabled: term.length >= 2 },
  );
  if (q.trim().length < 2 || res.error || (!res.data && !res.isLoading)) return searchFoods(q);
  return res.data ?? searchFoods(q);
}

function AddIngredient({ onAdd }: { onAdd: (i: RecipeIngredient, own?: boolean) => void }) {
  const [q, setQ] = useState("");
  const found = useFoodSearch(q);
  const term = q.trim();
  const listId = useId();
  const add = (i: RecipeIngredient, own = false) => {
    onAdd(i, own);
    setQ("");
  };
  return (
    <div className="mt-4 border-t border-border-divider pt-4">
      <AppTextField
        labelAbove
        label="Add an ingredient"
        value={q}
        onChange={setQ}
      />
      {term && (
        <ul
          id={listId}
          aria-label="Matching ingredients"
          className="panel mt-2 flex flex-col overflow-hidden"
        >
          {found.map((food) => (
            <li key={food.id} className="border-b border-border-divider last:border-b-0">
              <button
                type="button"
                onClick={() => {
                  const picked = newIngredient(food, food.name);
                  // A starting amount, so the totals mean something straight away.
                  add({ ...picked, quantity: picked.unit === "piece" ? 1 : 100 });
                }}
                className="flex min-h-12 w-full items-center gap-3 px-4 py-2 text-left hover:bg-brand-warm-gray"
              >
                <span className="min-w-0 flex-1 truncate text-onb-body text-text-primary">
                  {food.name}
                </span>
                <span className="shrink-0 text-onb-meta type-meta tabular-nums text-text-secondary">
                  {food.per100g.calories} kcal / 100 g
                </span>
              </button>
            </li>
          ))}
          {found.length === 0 && (
            <li className="px-4 py-3 text-onb-meta type-meta text-text-secondary">
              No match for “{term}”.
            </li>
          )}
          <li className="border-t border-border-divider">
            <button
              type="button"
              onClick={() => add(newIngredient(null, term), true)}
              className="flex min-h-12 w-full items-center gap-2 px-4 py-2 text-left text-onb-body type-button text-primary hover:bg-brand-warm-gray"
            >
              <Icon name="plusSign" size={16} color="var(--color-primary)" />
              Add “{term}” with my own nutrition
            </button>
          </li>
          <li className="border-t border-border-divider">
            <button
              type="button"
              onClick={() => add(newIngredient(null, term))}
              className="flex min-h-12 w-full items-center gap-2 px-4 py-2 text-left text-onb-body text-text-secondary hover:bg-brand-warm-gray"
            >
              Add “{term}” without nutrition
            </button>
          </li>
        </ul>
      )}
    </div>
  );
}
