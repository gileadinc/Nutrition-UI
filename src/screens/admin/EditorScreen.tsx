"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AppImage } from "@/components/AppImage";
import { Dialog } from "@/components/Collections";
import { Icon } from "@/components/Icon";
import { adminApi, adminImagesApi, getErrorMessage, type AdminContentKind, type AdminItem, type NutritionResult } from "@/lib/api";
import { ROUTES } from "@/lib/constants/routes";
import { useApiResource } from "@/lib/hooks";
import { Link, useNavigate, useSearchParams } from "@/lib/nav";
import { fetchAllPages } from "@/lib/store/catalog";
import { toast } from "@/lib/store/toast";
import { cn } from "@/lib/utils";
import { AllergenCard, OrderStepsCard } from "./ContentChecks";
import { macroCheck, requirements, type Requirement } from "./checks";
import { buildPayload, contentType, itemName, toFormValues, type ContentType, type FieldDef, type FormValues } from "./contentTypes";
import { EDITOR_STEPS, PLACEHOLDERS, UNITS } from "./editorSteps";
import { linkPlaceholder, placeholderFor, useLibrary, type LibraryImage } from "./imageLibrary";
import { CreatorFlow } from "./creator/CreatorFlow";
import { NewCard } from "./forkstudio/NewCard";
import { NutritionCalculator } from "./NutritionCalculator";
import type { RecipeContext } from "./imagePrompt";
import { GENERATABLE, GenerateImageDialog, ImagePickerDialog, UploadDialog, type GeneratedDraftImage } from "./ImageDialogs";
import { CATEGORIES, useAdminSettings } from "./settingsStore";
import { Button } from "./primitives";
import { BTN_DARK, BTN_LIGHT, CARD, FIELD, Loading, StatusBadge } from "./ui";

/** /admin/catalogue/[kind]/new and /admin/catalogue/[kind]/[id]. */
export function EditorScreen({ kind, id }: { kind: string; id: string | null }) {
  const type = contentType(kind);
  const [params] = useSearchParams();
  const item = useApiResource(() => adminApi.get(type.kind, id!), [type.kind, id], { enabled: id !== null });
  if (id !== null && item.error) {
    return (
      <div className={CARD}>
        <p role="alert" className="text-sm text-error-ink">
          {item.error}
        </p>
        <Button variant="secondary" onClick={item.refetch} className="mt-3">
          Try again
        </Button>
      </div>
    );
  }
  if (id !== null && !item.data) return <Loading />;
  const data = id === null ? null : item.data;
  // Recipes and Fast Hacks use the six-step creator; restaurants and menu items keep the form below.
  if (type.kind === "recipes" || type.kind === "fast-hacks") {
    if (id === null) return <NewCard type={type} />;
    const flow = <CreatorFlow key={id} type={type} item={data} />;
    if (!data) return flow;
    return (
      <div className="flex flex-col gap-5">
        {flow}
        <AllergenCard key={`allergens-${id}`} kind={type.kind} item={data} />
        {type.kind === "fast-hacks" && <OrderStepsCard key={id} item={data} />}
      </div>
    );
  }
  return <Editor key={id ?? "new"} type={type} item={data} typedName={id === null ? (params.get("title")?.trim() ?? "") : ""} />;
}

function useRestaurants(enabled: boolean) {
  return useApiResource(
    () => fetchAllPages((page) => adminApi.list("restaurants", { page, limit: 100 })),
    [],
    { enabled },
  );
}

/** Something edited alongside the item and saved with it (a Fast Hack's menu item). */
export interface LinkedRecord {
  dirty: boolean;
  menuItemId: string;
  /** Requirements that live on the linked record. */
  checks?: Requirement[];
  /** Saves it and returns its id. */
  save: (values: FormValues) => Promise<string>;
}

/** Form state, saving, submitting, publishing and deleting for one catalogue item. */
export function useItemEditor(type: ContentType, item: AdminItem | null, linked?: LinkedRecord, seed?: Partial<FormValues>) {
  const navigate = useNavigate();
  const settings = useAdminSettings();
  const library = useLibrary();
  const [initial, setInitial] = useState<FormValues>(() => {
    const v = toFormValues(type, item);
    if (!item && "category" in v && type.kind === "recipes") v.category = settings.defaultCategory;
    return v;
  });
  // A seeded new item (a copy of a template) starts unsaved: its values differ from the blank form.
  const [values, setValues] = useState<FormValues>(() => (!item && seed ? ({ ...initial, ...seed } as FormValues) : initial));
  // Kept here (not in the calculator) so it survives Back / Next between steps.
  const [nutritionResult, setNutritionResult] = useState<NutritionResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** A library image chosen before the item exists; linked once it is created. */
  const [pendingImage, setPendingImage] = useState<LibraryImage | null>(null);
  /** An AI image generated for an unsaved draft; published once the draft is created. */
  const [pendingGenerated, setPendingGenerated] = useState<GeneratedDraftImage | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [createdId, setCreatedId] = useState<string | null>(null);
  const id = item?.id ?? createdId;
  /** Set after unpublishing or returning to draft, ahead of the next fetch. */
  const [movedTo, setMovedTo] = useState<string | null>(null);
  // A Fast Hack needs an outcome line; the creator has no required box for it, so it falls back to the description.
  const effective =
    type.kind === "fast-hacks" && !values.outcome?.trim()
      ? { ...values, outcome: values.description?.trim() || values.title?.trim() || "" }
      : values;

  const needsRestaurants = type.fields.some((f) => f.key === "restaurantId");
  const restaurants = useRestaurants(needsRestaurants);

  const placeholder = id ? placeholderFor(library, type.kind, id) : pendingImage;
  const reqs = [...requirements(type.kind, effective, settings, !!placeholder || !!pendingGenerated), ...(linked?.checks ?? [])];
  const missing = reqs.filter((r) => !r.met);
  const dirty =
    type.fields.some(({ key }) => values[key] !== initial[key]) ||
    (!id && (!!pendingImage || !!pendingGenerated)) ||
    !!linked?.dirty;
  const status = movedTo ?? (item ? String(item.status ?? "DRAFT").toUpperCase() : "DRAFT");
  const name = values[type.nameKey]?.trim() || "Untitled";

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const set = (key: string, value: string) => setValues((v) => ({ ...v, [key]: value }));

  /** Create or update; returns the saved item's id. */
  async function save(): Promise<string | null> {
    const { payload, error: invalid } = buildPayload(type, effective, id ? initial : null);
    if (invalid) {
      setError(invalid);
      return null;
    }
    if (type.kind === "menu-items" && payload.restaurantId) {
      const chosen = restaurants.data?.items.find((r) => r.id === payload.restaurantId);
      if (chosen) payload.restaurantName = String(chosen.name);
    }
    // A Fast Hack's order and nutrition live on its menu item: save that first, then point the hack at it.
    if (linked?.dirty) {
      const menuItemId = await linked.save(values);
      if (menuItemId !== values.menuItemId) {
        payload.menuItemId = menuItemId;
        setValues((v) => ({ ...v, menuItemId }));
      }
    }
    if (id) {
      if (Object.keys(payload).length) await adminApi.update(type.kind, id, payload);
      setInitial({ ...values, ...(typeof payload.menuItemId === "string" ? { menuItemId: payload.menuItemId } : {}) });
      return id;
    }
    const created = await adminApi.create(type.kind, { ...payload, status: "DRAFT" });
    if (pendingImage) linkPlaceholder(type.kind, created.id, pendingImage.id);
    const spec = GENERATABLE[type.kind];
    if (pendingGenerated && spec) {
      try {
        await adminImagesApi.approve([{ entityType: spec.entityType, entityId: created.id, stagingKeys: pendingGenerated.keys }]);
      } catch (err) {
        toast.error(`Draft saved, but the generated image couldn’t be published: ${getErrorMessage(err)}`);
      }
    }
    setCreatedId(created.id);
    setPendingImage(null);
    setPendingGenerated(null);
    setInitial({ ...values, ...(typeof payload.menuItemId === "string" ? { menuItemId: payload.menuItemId } : {}) });
    return created.id;
  }

  /** Returns the saved item's id, or null when nothing was saved. `quiet` skips the "saved" toast. */
  async function run(action: "draft" | "submit" | "publish", jumpTo?: (r: Requirement) => void, quiet = false): Promise<string | null> {
    if (busy) return null;
    if ((action === "submit" || action === "publish") && missing.length) {
      setError(`${missing.length} left before it can be ${action === "submit" ? "submitted" : "published"}.`);
      jumpTo?.(missing[0]);
      return null;
    }
    setBusy(true);
    setError(null);
    try {
      const savedId = await save();
      if (!savedId) {
        setBusy(false);
        return null;
      }
      if (action === "submit") {
        await adminApi.publish(type.kind, savedId, { status: "IN_REVIEW" });
        toast.success(`${name} sent for review`);
        navigate(ROUTES.adminCatalogue + `?type=${type.kind}`);
        return savedId;
      }
      if (action === "publish") {
        // The app reads the order from the menu item, so it goes live with the hack.
        if (linked?.menuItemId) await adminApi.publish("menu-items", linked.menuItemId, { status: "PUBLISHED" });
        await adminApi.publish(type.kind, savedId, { status: "PUBLISHED" });
        toast.success(`${name} is live`);
        navigate(ROUTES.adminCatalogue + `?type=${type.kind}`);
        return savedId;
      }
      if (!quiet) toast.success(id ? "Changes saved" : "Draft saved");
      setBusy(false);
      return savedId;
    } catch (err) {
      setError(getErrorMessage(err));
      setBusy(false);
      return null;
    }
  }

  /** Unpublish, or bring an approved item back to draft. */
  async function moveTo(next: "DRAFT" | "UNPUBLISHED", done: string) {
    if (!id || busy) return;
    setBusy(true);
    setError(null);
    try {
      await adminApi.publish(type.kind, id, { status: next });
      setMovedTo(next);
      toast.success(done);
    } catch (err) {
      setError(getErrorMessage(err));
    }
    setBusy(false);
  }

  const linkImage = (img: LibraryImage | null) => (id ? linkPlaceholder(type.kind, id, img?.id ?? null) : setPendingImage(img));

  async function remove() {
    if (!id) return;
    setBusy(true);
    try {
      await adminApi.remove(type.kind, id);
      linkPlaceholder(type.kind, id, null);
      toast.success(`${name} deleted`);
      navigate(ROUTES.adminCatalogue + `?type=${type.kind}`, { replace: true });
    } catch (err) {
      setError(getErrorMessage(err));
      setBusy(false);
      setConfirmDelete(false);
    }
  }

  return {
    values,
    setValues,
    set,
    nutritionResult,
    setNutritionResult,
    busy,
    error,
    setError,
    pendingImage,
    setPendingImage,
    pendingGenerated,
    setPendingGenerated,
    confirmDelete,
    setConfirmDelete,
    restaurants,
    settings,
    placeholder,
    reqs,
    missing,
    dirty,
    status,
    name,
    id,
    run,
    remove,
    linkImage,
    moveTo,
    setBusy,
  };
}

function Editor({ type, item, typedName = "" }: { type: ContentType; item: AdminItem | null; typedName?: string }) {
  const steps = EDITOR_STEPS[type.kind];
  const {
    values, setValues, set, nutritionResult, setNutritionResult, busy, error, setPendingImage,
    pendingGenerated, setPendingGenerated, confirmDelete, setConfirmDelete, restaurants, settings, placeholder, reqs,
    missing, dirty, status, name, run: runAction, remove,
  } = useItemEditor(type, item, undefined, typedName ? { [type.nameKey]: typedName } : undefined);
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const fieldRefs = useRef<Record<string, HTMLElement | null>>({});

  const jumpTo = (r: Requirement) => {
    const i = steps.findIndex((s) => s.fields.includes(r.field));
    if (i >= 0) setStep(i);
    // The step's fields mount on the next commit; focus once they exist.
    requestAnimationFrame(() => fieldRefs.current[r.field]?.focus());
  };

  async function run(action: "draft" | "submit" | "publish") {
    const savedId = await runAction(action, jumpTo);
    // A new item moves to its own address once it exists.
    if (savedId && action === "draft" && !item) navigate(ROUTES.adminCatalogueItem(type.kind, savedId), { replace: true });
  }

  const primary =
    status === "APPROVED"
      ? { label: "Publish", action: "publish" as const }
      : status === "DRAFT" || status === "REJECTED" || status === "UNPUBLISHED"
        ? { label: "Submit for review", action: "submit" as const }
        : null;

  const current = steps[step];
  const last = step === steps.length - 1;

  return (
    <div className="flex flex-col gap-5">
      {/* Header */}
      <div className="-mx-4 -mt-6 flex flex-wrap items-center gap-3 border-b border-border-default bg-background-base px-4 py-3 md:-mx-6 md:px-6">
        <Link
          to={ROUTES.adminCatalogue + `?type=${type.kind}`}
          aria-label="Back to the catalogue"
          className="grid size-8 place-items-center rounded-lg text-brand-navy hover:bg-navy-soft"
        >
          <Icon name="chevronLeft" size={16} />
        </Link>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-lg type-display text-brand-navy">{item ? name : `New ${type.singular}`}</h1>
          <p className="text-[11px] text-text-secondary">
            {type.label} ·{" "}
            {!item ? "Not saved yet" : dirty ? <span className="text-accent-ink">Unsaved changes</span> : "Saved"}
          </p>
        </div>
        <StatusBadge status={status} />
        {missing.length > 0 && (
          <Button variant="secondary" size="sm" onClick={() => jumpTo(missing[0])} icon="alert">
            {missing.length} left to publish
          </Button>
        )}
        <Button variant="secondary" size="sm" loading={busy} onClick={() => void run("draft")}>
          {item ? "Save changes" : "Save draft"}
        </Button>
        {primary && (
          <Button variant="primary" size="sm" loading={busy} onClick={() => void run(primary.action)}>
            {primary.label}
          </Button>
        )}
        {status === "IN_REVIEW" && item && (
          <Link to={ROUTES.adminReviewItem(type.kind, item.id)} className={cn(BTN_DARK, "h-8 text-xs")}>
            Open in review
          </Link>
        )}
      </div>

      {error && (
        <p role="alert" className="rounded-lg bg-error-red/10 px-3 py-2 text-sm text-error-ink">
          {error}
        </p>
      )}

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="flex min-w-0 flex-col gap-4">
          {/* Stepper */}
          <ol className="grid grid-cols-2 gap-2 md:grid-cols-4">
            {steps.map((s, i) => {
              const left = reqs.filter((r) => !r.met && s.fields.includes(r.field)).length;
              const done = left === 0 && reqs.some((r) => s.fields.includes(r.field));
              return (
                <li key={s.id}>
                  <button
                    type="button"
                    aria-current={i === step ? "step" : undefined}
                    onClick={() => setStep(i)}
                    className={cn(
                      "flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left",
                      i === step ? "bg-navy-soft" : "bg-white hover:bg-navy-soft",
                    )}
                  >
                    <span
                      className={cn(
                        "grid size-7 shrink-0 place-items-center rounded-full",
                        done ? "bg-teal-action text-white" : i === step ? "bg-teal-action/15 text-positive-ink" : "bg-navy-soft text-text-secondary",
                      )}
                    >
                      <Icon name={done ? "tick" : s.icon} size={14} />
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-[13px] font-semibold text-brand-navy">{s.label}</span>
                      <span className="block truncate text-[10px] text-text-secondary">
                        Step {i + 1}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>

          {!item && step === 0 && type.kind === "recipes" && (
            <div className={CARD}>
              <p className="text-[15px] type-display text-brand-navy">How do you want to start?</p>
              <p className="text-xs text-text-secondary">Or just start typing below — a blank recipe is the default.</p>
              <div className="mt-3 grid gap-3 md:grid-cols-2">
                <CopyExisting type={type} onPick={(src) => setValues({ ...toFormValues(type, src), title: `${itemName(type, src)} (copy)` })} />
                <Link to={ROUTES.adminStudio} className="rounded-xl border border-border-default p-3 hover:bg-navy-soft">
                  <span className="block text-[13px] font-semibold text-text-primary">Make the picture first</span>
                  <span className="block text-xs text-text-secondary">Open the Studio, then come back and describe it.</span>
                </Link>
              </div>
            </div>
          )}

          {/* Current step */}
          <section className={CARD} aria-labelledby={`step-${current.id}`}>
            <div className="flex items-start gap-3">
              <span className="grid size-6 shrink-0 place-items-center rounded-full bg-navy-soft text-[11px] text-text-secondary">
                {step + 1}
              </span>
              <div>
                <h2 id={`step-${current.id}`} className="text-[15px] type-display text-brand-navy">
                  {current.label}
                </h2>
                <p className="text-xs text-text-secondary">{current.intro}</p>
              </div>
            </div>
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              {current.fields.map((key) => {
                const field = type.fields.find((f) => f.key === key);
                if (!field) return null;
                const required = reqs.some((r) => r.field === key);
                return (
                  <FieldInput
                    key={key}
                    kind={type.kind}
                    field={field}
                    value={values[key] ?? ""}
                    onChange={(v) => set(key, v)}
                    required={required}
                    inputRef={(el) => (fieldRefs.current[key] = el)}
                    restaurants={restaurants.data?.items ?? []}
                    houseStyle={settings.houseStyle}
                    placeholderImage={key === "imageUrl" ? placeholder : null}
                    onPlaceholder={(img) =>
                      item ? linkPlaceholder(type.kind, item.id, img?.id ?? null) : setPendingImage(img)
                    }
                    studioLink={item ? `${ROUTES.adminStudio}?for=${type.kind}:${item.id}` : null}
                    itemId={item?.id ?? null}
                    generatedPreview={key === "imageUrl" ? pendingGenerated?.src : undefined}
                    draft={{ title: values[type.nameKey] ?? "", description: values.description, category: values.category, ingredients: (values.ingredients ?? "").split("\n").map((l) => l.trim()).filter(Boolean) }}
                    onDraftImage={setPendingGenerated}
                  />
                );
              })}
            </div>
            {current.id === "nutrition" && <MacroWarning values={values} />}
            {current.id === "nutrition" && type.kind === "recipes" && (
              <NutritionCalculator
                saved={nutritionResult}
                onSaved={setNutritionResult}
                ingredients={values.ingredients ?? ""}
                servings={values.servings ?? ""}
                onApply={(m) => {
                  setValues((v) => ({ ...v, calories: String(m.calories), protein: String(m.protein), carbs: String(m.carbs), fat: String(m.fat) }));
                  toast.success("Nutrition filled in from the ingredients");
                }}
              />
            )}
          </section>

          <div className="flex items-center justify-between gap-3 border-t border-border-divider pt-3">
            <span className="text-xs text-text-secondary">
              Step {step + 1} of {steps.length}
            </span>
            <div className="flex gap-2">
              {step > 0 && (
                <Button variant="secondary" onClick={() => setStep(step - 1)} icon="chevronLeft">
                  Back
                </Button>
              )}
              {!last ? (
                <Button variant="primary" onClick={() => setStep(step + 1)} icon="chevronRight">
                  Next: {steps[step + 1].label}
                </Button>
              ) : primary ? (
                <Button variant="primary" loading={busy} onClick={() => void run(primary.action)}>
                  {primary.label}
                </Button>
              ) : (
                <Button variant="primary" loading={busy} onClick={() => void run("draft")}>
                  Save changes
                </Button>
              )}
            </div>
          </div>

          {item && (
            <section className={CARD}>
              <h2 className="text-[15px] type-display text-brand-navy">Danger zone</h2>
              <p className="text-xs text-text-secondary">
                Deleting removes this {type.singular} for everyone. It cannot be undone.
              </p>
              <Button variant="danger" onClick={() => setConfirmDelete(true)} className="mt-3">
                Delete this {type.singular}
              </Button>
            </section>
          )}
        </div>

        {/* Side column */}
        <aside className="flex flex-col gap-4 xl:sticky xl:top-4">
          <p className="flex items-center gap-1.5 text-xs text-text-secondary">
            <Icon name="eye" size={13} /> Live preview
          </p>
          <PreviewCard type={type} values={values} placeholder={placeholder} />
          {reqs.length > 0 && <Checklist reqs={reqs} onJump={jumpTo} />}
          {"imageUrl" in values && !values.imageUrl && !placeholder && !pendingGenerated && (
            <div className={CARD}>
              <p className="text-[13px] font-semibold text-text-primary">Need a picture?</p>
              <p className="mt-1 text-xs text-text-secondary">
                {item
                  ? `Open the Studio with “${name}” already filled in.`
                  : GENERATABLE[type.kind] ? "Use Generate on the Image step. It works before you save." : "Save a draft first, then generate options for it in the Studio."}
              </p>
              {item ? (
                <Link to={`${ROUTES.adminStudio}?for=${type.kind}:${item.id}`} className={cn(BTN_LIGHT, "mt-3 h-8 text-xs")}>
                  <Icon name="sparkles" size={13} /> Open the Studio
                </Link>
              ) : (
                <Button variant="secondary" size="sm" disabled className="mt-3">
                  <Icon name="sparkles" size={13} /> Open the Studio
                </Button>
              )}
            </div>
          )}
        </aside>
      </div>

      {confirmDelete && (
        <Dialog title={`Delete ${name}?`} role="alertdialog" onClose={() => setConfirmDelete(false)} className="max-w-md">
          <p className="text-sm text-text-secondary">This removes it for everyone and cannot be undone.</p>
          <div className="mt-5 flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setConfirmDelete(false)}>
              Cancel
            </Button>
            <Button variant="danger" loading={busy} onClick={() => void remove()}>
              Delete
            </Button>
          </div>
        </Dialog>
      )}
    </div>
  );
}

export function CopyExisting({ type, onPick }: { type: ContentType; onPick: (item: AdminItem) => void }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [term, setTerm] = useState("");
  // Wait for a pause in typing, and don't search until there is at least one character.
  useEffect(() => {
    const t = setTimeout(() => setTerm(q.trim()), 300);
    return () => clearTimeout(t);
  }, [q]);
  const searching = open && term.length >= 1;
  // Only the top 100 matches are fetched, not the whole catalogue.
  const list = useApiResource(
    () => adminApi.list(type.kind, { search: term, page: 1, limit: 100 }),
    [type.kind, term],
    { enabled: searching },
  );
  const needle = term.toLowerCase();
  const shown = (list.data?.items ?? []).filter((i) => itemName(type, i).toLowerCase().includes(needle)).slice(0, 100);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="rounded-xl border border-border-default p-3 text-left hover:bg-navy-soft">
        <span className="block text-[13px] font-semibold text-text-primary">Copy an existing {type.singular}</span>
        <span className="block text-xs text-text-secondary">Start from one that is close, then change it.</span>
      </button>
      {open && (
        <Dialog title={`Copy a ${type.singular}`} onClose={() => setOpen(false)} className="max-w-lg">
          <input
            type="search"
            aria-label="Search"
            placeholder={`Search ${type.singular}s…`}
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className={FIELD}
          />
          <ul className="mt-3 max-h-80 divide-y divide-border-divider overflow-y-auto">
            {!searching && <p className="px-2 py-3 text-sm text-text-secondary">Type at least one character to search.</p>}
            {searching && !list.data && !list.error && (
              <li>
                <Loading compact />
              </li>
            )}
            {searching && list.data && shown.length === 0 && <p className="px-2 py-3 text-sm text-text-secondary">No matches.</p>}
            {searching && list.error && <p className="text-sm text-error-ink">{list.error}</p>}
            {searching && shown.map((i) => (
              <li key={i.id}>
                <button
                  type="button"
                  onClick={async () => {
                    const full = await adminApi.get(type.kind, i.id).catch(() => i);
                    onPick(full);
                    setOpen(false);
                  }}
                  className="w-full px-2 py-2.5 text-left text-sm text-text-primary hover:bg-navy-soft"
                >
                  {itemName(type, i)}
                </button>
              </li>
            ))}
          </ul>
        </Dialog>
      )}
    </>
  );
}

export function MacroWarning({ values }: { values: FormValues }) {
  const m = macroCheck(values);
  if (!m?.off) return null;
  return (
    <p className="mt-3 text-xs font-semibold text-accent-ink">
      Protein, carbs and fat add up to about {m.implied} kcal — check the calories.
    </p>
  );
}

interface FieldInputProps {
  kind: AdminContentKind;
  field: FieldDef;
  value: string;
  onChange: (v: string) => void;
  required: boolean;
  inputRef: (el: HTMLElement | null) => void;
  restaurants: AdminItem[];
  houseStyle: string;
  placeholderImage: LibraryImage | null;
  onPlaceholder: (img: LibraryImage | null) => void;
  studioLink: string | null;
  itemId: string | null;
  generatedPreview?: string;
  draft: RecipeContext;
  onDraftImage: (img: GeneratedDraftImage) => void;
}

function FieldInput(p: FieldInputProps) {
  const { field, value, onChange, required, inputRef } = p;
  const id = `f-${field.key}`;
  const wide = field.type === "long" || field.type === "list" || field.key === "imageUrl" || field.key === "category";
  const label = (
    <div className="mb-1.5 flex items-baseline justify-between gap-2">
      <label htmlFor={id} className="text-xs font-semibold text-text-primary">
        {field.label.replace(/ \((g|minutes|miles)\)$/, "")}
      </label>
      {required && <span className="text-[10px] text-text-secondary">Required to publish</span>}
    </div>
  );

  let control: React.ReactNode;
  if (field.key === "category" && p.kind === "recipes") {
    control = (
      <div role="group" aria-label="Category" className="flex flex-wrap gap-2">
        {CATEGORIES.map((c) => {
          const on = value.toLowerCase() === c.toLowerCase();
          return (
            <button
              key={c}
              id={c === CATEGORIES[0] ? id : undefined}
              ref={c === CATEGORIES[0] ? inputRef : undefined}
              type="button"
              aria-pressed={on}
              onClick={() => onChange(on ? "" : c)}
              className={cn(
                "inline-flex h-8 items-center gap-1 rounded-full border px-3 text-xs",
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
    );
  } else if (field.key === "restaurantId") {
    control = (
      <select id={id} ref={inputRef} value={value} onChange={(e) => onChange(e.target.value)} className={FIELD}>
        <option value="">Choose a restaurant</option>
        {p.restaurants.map((r) => (
          <option key={r.id} value={r.id}>
            {String(r.name ?? r.id)}
          </option>
        ))}
      </select>
    );
  } else if (field.type === "long") {
    const max = field.key === "description" ? 160 : undefined;
    control = (
      <>
        <textarea
          id={id}
          ref={inputRef}
          rows={3}
          value={value}
          maxLength={max}
          onChange={(e) => onChange(e.target.value)}
          className={cn(FIELD, "resize-y")}
        />
        {max && (
          <p className="mt-1 text-[10px] text-text-secondary">
            {value.length} / {max}
          </p>
        )}
      </>
    );
  } else if (field.type === "list") {
    control = <ListEditor id={id} field={field} value={value} onChange={onChange} inputRef={inputRef} />;
  } else if (field.key === "imageUrl") {
    control = <ImageField {...p} id={id} />;
  } else {
    const unit = UNITS[field.key];
    control = (
      <div className="relative">
        <input
          id={id}
          ref={inputRef}
          type={field.type === "number" ? "number" : field.key.endsWith("Url") ? "url" : "text"}
          inputMode={field.type === "number" ? "decimal" : undefined}
          value={value}
          placeholder={PLACEHOLDERS[field.key] ?? (field.type === "number" ? "0" : "")}
          onChange={(e) => onChange(e.target.value)}
          className={cn(FIELD, unit && "pr-12")}
        />
        {unit && <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-text-secondary">{unit}</span>}
      </div>
    );
  }
  return (
    <div className={wide ? "md:col-span-2" : undefined}>
      {label}
      {control}
    </div>
  );
}

/** Tag values the live catalogue already uses, offered as one-click suggestions. */
const TAG_SUGGESTIONS = [
  "high_protein",
  "weight_loss",
  "muscle_gain",
  "balanced_energy",
  "keto_friendly",
  "fast_food",
  "breakfast_fuel",
];

const isTagField = (key: string) => key === "goalTags" || key === "bestForGoals";

const TAG_LIBRARY_KEY = "forkthis-admin-tag-library-v1";
const cleanTag = (raw: string) => raw.normalize("NFKC").trim().replace(/\s+/gu, " ");
const tagKey = (s: string) => cleanTag(s).toLowerCase();
const uniqueTags = (tags: string[]) =>
  tags.reduce<string[]>((acc, value) => {
    const label = cleanTag(value);
    if (label && !acc.some((s) => tagKey(s) === tagKey(label))) acc.push(label);
    return acc;
  }, []);
function readTagLibrary(): string[] {
  try {
    const raw = localStorage.getItem(TAG_LIBRARY_KEY);
    if (raw === null) return [];
    const v: unknown = JSON.parse(raw);
    if (!Array.isArray(v) || v.some((s) => typeof s !== "string")) return [];
    return uniqueTags(v);
  } catch {
    return [];
  }
}
function rememberTag(label: string) {
  try {
    localStorage.setItem(TAG_LIBRARY_KEY, JSON.stringify(uniqueTags([...readTagLibrary(), label])));
  } catch {
    // Remembered only for this draft; the local tag library couldn't be written.
  }
}

/**
 * Chip-based tag picker: typing filters suggestions drawn from the live catalogue's common tags
 * plus any tag used before on this browser (remembered in localStorage, same as other admin
 * drafts). Selecting a suggestion or pressing Enter adds a chip; freeform tags are allowed too.
 */
function TagChipField({
  id,
  label,
  rows,
  update,
  inputRef,
}: {
  id: string;
  label: string;
  rows: string[];
  update: (next: string[]) => void;
  inputRef: (el: HTMLElement | null) => void;
}) {
  const [remembered] = useState<string[]>(() => readTagLibrary());
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const selected = rows.map((r) => r.trim()).filter(Boolean);
  const taken = new Set(selected.map(tagKey));
  const options = uniqueTags([...remembered, ...TAG_SUGGESTIONS]);
  const matches = options.filter((o) => !taken.has(tagKey(o)) && tagKey(o).includes(tagKey(text))).slice(0, 8);

  const add = (raw: string) => {
    const clean = cleanTag(raw);
    if (!clean || taken.has(tagKey(clean))) return;
    const canonical = options.find((o) => tagKey(o) === tagKey(clean)) ?? clean;
    rememberTag(canonical);
    update([...selected, canonical]);
    setText("");
    setOpen(false);
  };
  const remove = (tag: string) => update(selected.filter((s) => tagKey(s) !== tagKey(tag)));

  return (
    <div className="flex flex-col gap-2">
      {selected.length > 0 && (
        <ul aria-label={`Selected ${label.toLowerCase()}`} className="flex flex-wrap gap-1.5">
          {selected.map((tag) => (
            <li key={tagKey(tag)}>
              <button
                type="button"
                aria-label={`Remove ${tag}`}
                onClick={() => remove(tag)}
                className="inline-flex h-7 items-center gap-1 rounded-full border border-[var(--admin-selected)] bg-[var(--admin-selected)] px-2.5 text-xs font-semibold text-[var(--admin-on-selected)]"
              >
                {tag} <Icon name="close" size={11} />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="flex gap-2">
        <input
          id={id}
          ref={inputRef as (el: HTMLInputElement | null) => void}
          value={text}
          aria-label={`Search or create a ${label.toLowerCase().replace(/s$/, "")}`}
          placeholder={`Search or create a ${label.toLowerCase().replace(/s$/, "")}`}
          onChange={(e) => {
            setText(e.target.value);
            setOpen(true);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              add(text);
            } else if (e.key === "Escape") setOpen(false);
          }}
          className={cn(FIELD, "flex-1")}
        />
        <Button variant="secondary" size="sm" onClick={() => add(text)}>
          Add
        </Button>
      </div>
      {open && matches.length > 0 && (
        <div role="listbox" aria-label={`Matching ${label.toLowerCase()}`} className="flex flex-wrap gap-1.5">
          {matches.map((t) => (
            <button
              key={tagKey(t)}
              type="button"
              role="option"
              aria-selected={false}
              onClick={() => add(t)}
              className="inline-flex h-7 items-center gap-1 rounded-full border border-border-default bg-white px-2.5 text-xs text-text-primary hover:bg-navy-soft"
            >
              <Icon name="plusSign" size={11} />
              {t}
            </button>
          ))}
        </div>
      )}
      <p className="text-xs text-text-secondary">Choose a suggestion or type your own. None are added automatically.</p>
    </div>
  );
}

/**
 * One input per line, stored as newline-separated text. The rows live in local state because the
 * text form can't tell "no rows" from "one empty row" — without that, "Add the first …" would add a
 * row that vanishes straight away.
 */
export function ListEditor({
  id,
  field,
  value,
  onChange,
  inputRef,
}: {
  id: string;
  field: FieldDef;
  value: string;
  onChange: (v: string) => void;
  inputRef: (el: HTMLElement | null) => void;
}) {
  const [rows, setRows] = useState<string[]>(() => (value ? value.split("\n") : []));
  // The value changed from outside (e.g. "Copy an existing recipe"): follow it.
  if (value !== rows.join("\n")) setRows(value ? value.split("\n") : []);

  const update = (next: string[]) => {
    setRows(next);
    onChange(next.join("\n"));
  };
  const singular = field.label.toLowerCase().replace(/s$/, "");
  const numbered = field.key === "steps";
  const tags = isTagField(field.key);
  /** Focus the newest row once it has rendered. */
  const focusLast = () =>
    requestAnimationFrame(() => {
      const all = document.querySelectorAll<HTMLInputElement>(`input[aria-label^="${field.label} "]`);
      all[all.length - 1]?.focus();
    });

  if (tags) return <TagChipField id={id} label={field.label} rows={rows} update={update} inputRef={inputRef} />;

  return (
    <div className="flex flex-col gap-2">
      {rows.map((row, i) => (
        <div key={i} className="flex items-center gap-2">
          <span className="w-5 text-right text-xs text-text-secondary">{numbered ? `${i + 1}.` : "•"}</span>
          <input
            id={i === 0 ? id : undefined}
            ref={i === 0 ? inputRef : undefined}
            aria-label={`${field.label} ${i + 1}`}
            value={row}
            placeholder={PLACEHOLDERS[field.key]}
            onChange={(e) => update(rows.map((r, j) => (j === i ? e.target.value : r)))}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                update([...rows.slice(0, i + 1), "", ...rows.slice(i + 1)]);
                requestAnimationFrame(() => document.querySelectorAll<HTMLInputElement>(`[aria-label^="${field.label} "]`)[i + 1]?.focus());
              }
            }}
            className={FIELD}
          />
          <button
            type="button"
            aria-label={`Remove ${singular} ${i + 1}`}
            onClick={() => update(rows.filter((_, j) => j !== i))}
            className="grid size-8 shrink-0 place-items-center rounded-lg text-text-secondary hover:bg-navy-soft"
          >
            <Icon name="close" size={14} />
          </button>
        </div>
      ))}
      <button
        id={rows.length === 0 ? id : undefined}
        ref={rows.length === 0 ? inputRef : undefined}
        type="button"
        onClick={() => {
          update([...rows, ""]);
          focusLast();
        }}
        className="flex h-10 items-center justify-center gap-1.5 rounded-lg border border-dashed border-border-default bg-navy-soft/50 text-xs type-button text-brand-navy hover:bg-navy-soft"
      >
        <Icon name="plusSign" size={13} />
        {rows.length === 0 ? `Add the first ${singular}` : tags ? `Type your own ${singular}` : `Add another ${singular}`}
      </button>
    </div>
  );
}

export function ImageField({
  id,
  value,
  onChange,
  placeholderImage,
  onPlaceholder,
  studioLink,
  itemId,
  generatedPreview,
  draft,
  onDraftImage,
  kind,
  houseStyle,
  inputRef,
}: FieldInputProps & { id: string }) {
  const [dialog, setDialog] = useState<"library" | "upload" | "generate" | null>(null);
  const canGenerate = !!GENERATABLE[kind];
  const shown = value || generatedPreview || placeholderImage?.src;
  return (
    <div className="flex flex-col gap-3">
      {shown ? (
        <div className="flex flex-wrap items-start gap-4 rounded-xl border border-border-default p-3">
          <AppImage src={shown} alt="" className="h-40 w-56 rounded-lg bg-brand-warm-gray object-cover" />
          <div className="min-w-0 flex-1 text-xs">
            <p className="font-semibold text-text-primary">
              {value ? "Hosted image" : generatedPreview ? "Generated image" : placeholderImage?.source === "generated" ? "Simulated placeholder" : "Uploaded placeholder"}
            </p>
            <p className="mt-0.5 break-all text-text-secondary">
              {value || (generatedPreview ? "Published to the catalogue when you save this draft." : `${placeholderImage?.title} · stored in this browser only — replace with a hosted image URL before publishing.`)}
            </p>
            <div className="mt-2 flex gap-2">
              <Button variant="secondary" size="sm" onClick={() => setDialog("library")}>
                Replace
              </Button>
              <button
                type="button"
                onClick={() => (value ? onChange("") : onPlaceholder(null))}
                className="h-7 px-2 text-xs font-semibold text-error-ink"
              >
                Remove
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-2 rounded-xl border border-dashed border-border-default p-3">
          {canGenerate ? (
            <button type="button" onClick={() => setDialog("generate")} className="flex flex-col items-center gap-1 rounded-lg p-3 hover:bg-navy-soft">
              <Icon name="sparkles" size={18} className="text-text-secondary" />
              <span className="text-xs font-semibold text-text-primary">Generate</span>
              <span className="text-[10px] text-text-secondary">In the house style</span>
            </button>
          ) : studioLink ? (
            <Link to={studioLink} className="flex flex-col items-center gap-1 rounded-lg p-3 text-center hover:bg-navy-soft">
              <Icon name="sparkles" size={18} className="text-text-secondary" />
              <span className="text-xs font-semibold text-text-primary">Generate</span>
              <span className="text-[10px] text-text-secondary">In the house style</span>
            </Link>
          ) : (
            <span className="flex flex-col items-center gap-1 rounded-lg p-3 text-center opacity-50" title="Save a draft first">
              <Icon name="sparkles" size={18} className="text-text-secondary" />
              <span className="text-xs font-semibold text-text-primary">Generate</span>
              <span className="text-[10px] text-text-secondary">Save a draft first</span>
            </span>
          )}
          <button type="button" onClick={() => setDialog("library")} className="flex flex-col items-center gap-1 rounded-lg p-3 hover:bg-navy-soft">
            <Icon name="image" size={18} className="text-text-secondary" />
            <span className="text-xs font-semibold text-text-primary">Library</span>
            <span className="text-[10px] text-text-secondary">Reuse an image</span>
          </button>
          <button type="button" onClick={() => setDialog("upload")} className="flex flex-col items-center gap-1 rounded-lg p-3 hover:bg-navy-soft">
            <Icon name="shareMore" size={18} className="text-text-secondary" />
            <span className="text-xs font-semibold text-text-primary">Upload</span>
            <span className="text-[10px] text-text-secondary">JPEG, PNG or WebP</span>
          </button>
        </div>
      )}
      <div>
        <label htmlFor={id} className="mb-1 block text-[11px] text-text-secondary">
          Or paste a hosted image URL (this is what the app shows)
        </label>
        <input
          id={id}
          ref={inputRef}
          type="url"
          value={value}
          placeholder="https://…"
          onChange={(e) => onChange(e.target.value)}
          className={FIELD}
        />
      </div>
      <p className="text-[11px] text-text-secondary">
        <span className="font-semibold">House style:</span> {houseStyle}
      </p>
      {dialog === "library" && (
        <ImagePickerDialog
          onClose={() => setDialog(null)}
          onPick={(img) => {
            onPlaceholder(img);
            setDialog(null);
          }}
          onUpload={() => setDialog("upload")}
          onGenerate={canGenerate ? () => setDialog("generate") : undefined}
          generateDisabled={canGenerate ? undefined : "AI generation is available for recipes and fast hacks."}
        />
      )}
      {dialog === "generate" && canGenerate && (
        <GenerateImageDialog
          kind={kind}
          itemId={itemId}
          draft={draft}
          onUseDraft={(img) => {
            onDraftImage(img);
            setDialog(null);
          }}
          onClose={() => setDialog(null)}
          onPublished={(url) => {
            if (url) onChange(url);
            setDialog(null);
          }}
        />
      )}
      {dialog === "upload" && (
        <UploadDialog
          onClose={() => setDialog(null)}
          onSaved={(img) => {
            onPlaceholder(img);
            setDialog(null);
          }}
        />
      )}
    </div>
  );
}

/** "As people see it in the app" card. */
export function PreviewCard({
  type,
  values,
  placeholder,
}: {
  type: ContentType;
  values: Record<string, unknown>;
  placeholder: LibraryImage | null;
}) {
  const s = (k: string) => (values[k] == null ? "" : String(values[k]).trim());
  const img = s("imageUrl") || placeholder?.src || null;
  const lines = (k: string) => (Array.isArray(values[k]) ? (values[k] as unknown[]).length : s(k).split("\n").filter((l) => l.trim()).length);
  const hasMacros = type.fields.some((f) => f.key === "calories");
  const macro = (k: string, unit = "") => (s(k) ? `${Number(s(k))}${unit}` : "—");
  return (
    <div className="overflow-hidden rounded-2xl bg-white shadow-[0_1px_2px_rgba(16,24,40,0.05),0_4px_16px_rgba(16,24,40,0.05)]">
      {img ? (
        <AppImage src={img} alt="" className="aspect-[4/3] w-full bg-brand-warm-gray object-cover" />
      ) : (
        <div className="grid aspect-[4/3] w-full place-items-center bg-navy-soft text-text-secondary">
          <Icon name="image" size={22} />
        </div>
      )}
      <div className="p-4">
        <p className="text-lg type-display text-brand-navy">{s(type.nameKey) || "Untitled"}</p>
        {(s("category") || s("outcome")) && <p className="text-xs text-text-secondary">{s("category") || s("outcome")}</p>}
        <p className="mt-2 text-xs text-text-primary">{s("description") || s("summary") || "Description…"}</p>
        {hasMacros && (
          <dl className="mt-3 grid grid-cols-4 gap-2 border-t border-border-divider pt-3 text-xs">
            {[
              ["Cal", macro("calories")],
              ["Protein", macro("protein", "g")],
              ["Carbs", macro("carbs", "g")],
              ["Fat", macro("fat", "g")],
            ].map(([k, v]) => (
              <div key={k}>
                <dd className="font-semibold text-text-primary">{v}</dd>
                <dt className="text-[10px] text-text-secondary">{k}</dt>
              </div>
            ))}
          </dl>
        )}
        {type.kind === "recipes" && (
          <p className="mt-3 border-t border-border-divider pt-3 text-xs font-semibold text-text-primary">
            {lines("ingredients")} ingredients · {lines("steps")} steps · {s("prepTimeMinutes") || "—"} min
          </p>
        )}
      </div>
    </div>
  );
}

function Checklist({ reqs, onJump }: { reqs: Requirement[]; onJump: (r: Requirement) => void }) {
  const met = reqs.filter((r) => r.met).length;
  const left = reqs.length - met;
  const pct = reqs.length ? met / reqs.length : 1;
  const ring = useMemo(() => {
    const c = 2 * Math.PI * 16;
    return { c, dash: c * pct };
  }, [pct]);
  return (
    <div className={CARD}>
      <div className="flex items-center gap-3">
        <svg viewBox="0 0 40 40" className="size-11 shrink-0 -rotate-90" aria-hidden>
          <circle cx="20" cy="20" r="16" fill="none" stroke="var(--color-navy-100)" strokeWidth="4" />
          <circle cx="20" cy="20" r="16" fill="none" stroke="var(--color-teal-action)" strokeWidth="4" strokeDasharray={`${ring.dash} ${ring.c}`} strokeLinecap="round" />
        </svg>
        <div>
          <p className="text-[13px] font-semibold text-text-primary">
            {left ? `${left} left before it can be published` : "Ready to submit"}
          </p>
          <p className="text-xs text-text-secondary">
            {met}/{reqs.length} done{left ? " · select one to jump to it" : ""}
          </p>
        </div>
      </div>
      {left > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {reqs
            .filter((r) => !r.met)
            .map((r) => (
              <button key={r.id} type="button" onClick={() => onJump(r)} className="h-7 rounded-full border border-border-default px-2.5 text-xs text-text-primary hover:bg-navy-soft">
                {r.label}
              </button>
            ))}
        </div>
      )}
    </div>
  );
}
