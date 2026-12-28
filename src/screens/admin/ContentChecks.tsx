"use client";

import { useState, type ReactNode } from "react";
import { Dialog } from "@/components/Collections";
import { adminApi, adminChecksApi, getErrorMessage, type AdminItem } from "@/lib/api";
import type { AllergenStatus, OrderScriptStatus, RecipeStepsStatus, Report, ReviewKind } from "@/lib/api/endpoints/adminContentChecks";
import type { AllergenInfo, AllergenKey } from "@/lib/api/models";
import { useApiResource } from "@/lib/hooks";
import { toast } from "@/lib/store/toast";
import { cn } from "@/lib/utils";
import { listOf } from "./catalogue";
import { Button } from "./primitives";
import { CARD, Chip, FIELD, Loading, StatusBadge } from "./ui";

const ALLERGENS: AllergenKey[] = ["milk", "egg", "peanut", "tree_nut", "wheat", "gluten", "soy", "fish", "shellfish", "sesame"];
const words = (key: string) => key.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/[_.]/g, " ").toLowerCase();

/** Every number in a report, with its path as the label. */
function numbers(value: unknown, path = ""): [string, number][] {
  if (typeof value === "number") return [[words(path), value]];
  if (!value || typeof value !== "object" || Array.isArray(value)) return [];
  return Object.entries(value).flatMap(([k, v]) => numbers(v, path ? `${path} ${k}` : k));
}

function Numbers({ report, label }: { report: Report; label: string }) {
  const rows = numbers(report);
  if (!rows.length) return <p className="text-xs text-text-secondary">The server sent no counts.</p>;
  return (
    <dl aria-label={label} className="grid grid-cols-2 gap-x-6 gap-y-2 sm:grid-cols-4">
      {rows.map(([k, v]) => (
        <div key={k}>
          <dt className="text-[11px] text-text-secondary">{k}</dt>
          <dd className="text-lg type-numeral text-brand-navy">{v.toLocaleString()}</dd>
        </div>
      ))}
    </dl>
  );
}

/** "Preview" runs the job without saving; saving is offered only after a preview, and asks first. */
function Job({ name, run, onSaved, previewOnly }: { name: string; run: (dryRun: boolean) => Promise<Report>; onSaved: () => void; previewOnly?: boolean }) {
  const [preview, setPreview] = useState<Report | null>(null);
  const [busy, setBusy] = useState<"" | "preview" | "save">("");
  const [confirming, setConfirming] = useState(false);

  async function go(dryRun: boolean) {
    setBusy(dryRun ? "preview" : "save");
    try {
      const report = await run(dryRun);
      if (dryRun) setPreview(report ?? {});
      else {
        toast.success(`${name} finished`);
        setPreview(null);
        onSaved();
      }
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setBusy("");
      setConfirming(false);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" size="sm" loading={busy === "preview"} disabled={!!busy} onClick={() => void go(true)}>
          Preview {name.toLowerCase()}
        </Button>
        {!previewOnly && (
          <Button size="sm" disabled={!preview || !!busy} onClick={() => setConfirming(true)}>
            Run {name.toLowerCase()}
          </Button>
        )}
      </div>
      {preview && (
        <div className="rounded-xl bg-[var(--admin-icon-well)] p-3">
          <p className="mb-2 text-xs font-semibold text-brand-navy">Preview — nothing has been saved</p>
          <Numbers report={preview} label={`${name} preview`} />
          <details className="mt-2 text-xs">
            <summary className="cursor-pointer font-semibold text-brand-navy">Full report</summary>
            <pre className="mt-2 max-h-72 overflow-auto whitespace-pre-wrap text-[11px] text-text-primary">{JSON.stringify(preview, null, 2)}</pre>
          </details>
        </div>
      )}
      {confirming && (
        <Dialog title={`Run ${name.toLowerCase()}?`} role="alertdialog" onClose={() => setConfirming(false)}>
          <p className="text-sm text-text-secondary">This saves the changes to live content.</p>
          <div className="mt-5 flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setConfirming(false)}>
              Cancel
            </Button>
            <Button loading={busy === "save"} onClick={() => void go(false)}>
              Run it
            </Button>
          </div>
        </Dialog>
      )}
    </div>
  );
}

function ReviewList({ label, load, deps, onOpen }: { label: string; load: (page: number) => ReturnType<typeof adminChecksApi.needingAllergenReview>; deps: unknown[]; onOpen: (item: AdminItem) => void }) {
  const [page, setPage] = useState(1);
  const res = useApiResource(() => load(page), [page, ...deps]);
  if (res.error)
    return (
      <p role="alert" className="text-sm text-error-ink">
        {res.error}
      </p>
    );
  if (!res.data) return <Loading />;
  const { items, pagination } = res.data;
  if (!items.length) return <p className="text-xs text-text-secondary">Nothing waiting here.</p>;
  return (
    <>
      <p className="text-xs text-text-secondary">{pagination?.total ?? items.length} items</p>
      <ul aria-label={label} className="divide-y divide-border-divider">
        {items.map((item) => (
          <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
            <span className="min-w-0 truncate text-[13px] font-semibold text-text-primary">{String(item.title ?? "Untitled")}</span>
            <span className="flex items-center gap-2">
              <StatusBadge status={item.status} />
              <Button variant="secondary" size="sm" aria-label={`Review ${String(item.title ?? "item")}`} onClick={() => onOpen(item)}>
                Review
              </Button>
            </span>
          </li>
        ))}
      </ul>
      {(pagination?.totalPages ?? 1) > 1 && (
        <div className="mt-2 flex items-center justify-end gap-2 text-xs text-text-secondary">
          <Button variant="ghost" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>
            Previous
          </Button>
          Page {page} of {pagination.totalPages}
          <Button variant="ghost" size="sm" disabled={page >= pagination.totalPages} onClick={() => setPage(page + 1)}>
            Next
          </Button>
        </div>
      )}
    </>
  );
}

function AllergenForm({ kind, item, onClose, onSaved }: { kind: ReviewKind; item: AdminItem; onClose: () => void; onSaved: () => void }) {
  const info = item.allergens as AllergenInfo | undefined;
  const [contains, setContains] = useState<AllergenKey[]>(info?.contains ?? []);
  const [mayContain, setMayContain] = useState<AllergenKey[]>(info?.mayContain ?? []);
  const [notes, setNotes] = useState(info?.notes ?? "");
  const [busy, setBusy] = useState("");

  async function save(status: "verified" | "needs_review") {
    setBusy(status);
    try {
      await adminChecksApi.saveAllergens(kind, item.id, { status, contains, mayContain, notes: notes.trim() || undefined });
      toast.success(status === "verified" ? "Allergens verified" : "Allergens saved");
      onSaved();
      onClose();
    } catch (error) {
      toast.error(getErrorMessage(error));
      setBusy("");
    }
  }

  const group = (legend: string, list: AllergenKey[], set: (l: AllergenKey[]) => void, other: AllergenKey[], setOther: (l: AllergenKey[]) => void) => (
    <fieldset className="mb-4">
      <legend className="mb-2 text-xs font-semibold text-text-primary">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {ALLERGENS.map((a) => (
          <Chip
            key={a}
            on={list.includes(a)}
            onClick={() => {
              if (list.includes(a)) return set(list.filter((x) => x !== a));
              set([...list, a]);
              // One allergen can't be in both lists.
              setOther(other.filter((x) => x !== a));
            }}
          >
            {words(a)}
          </Chip>
        ))}
      </div>
    </fieldset>
  );

  const evidence = (item.allergens as { evidence?: unknown } | undefined)?.evidence;

  return (
    <>
      {listOf(item.ingredients).length > 0 && <p className="mb-4 text-xs text-text-secondary">Ingredients: {listOf(item.ingredients).join(", ")}</p>}
      {evidence != null && (
        <p className="mb-4 break-words rounded-xl bg-[var(--admin-icon-well)] p-3 text-xs text-text-primary">
          <span className="font-semibold">Words found: </span>
          {evidenceText(evidence)}
        </p>
      )}
      {group("Contains", contains, setContains, mayContain, setMayContain)}
      {group("May contain", mayContain, setMayContain, contains, setContains)}
      <label className="block text-xs font-semibold text-text-primary">
        Notes
        <textarea rows={3} maxLength={1000} value={notes} onChange={(e) => setNotes(e.target.value)} className={cn(FIELD, "mt-1")} />
      </label>
      <div className="mt-5 flex flex-wrap justify-end gap-2">
        <Button variant="secondary" loading={busy === "needs_review"} disabled={!!busy} onClick={() => void save("needs_review")}>
          Save, still unverified
        </Button>
        <Button loading={busy === "verified"} disabled={!!busy} onClick={() => void save("verified")}>
          Verify
        </Button>
      </div>
    </>
  );
}

/** The backfill's evidence has no documented shape: a list of words, or words under each allergen. */
function evidenceText(value: unknown): string {
  if (Array.isArray(value)) return value.map(evidenceText).join(", ");
  if (value && typeof value === "object")
    return Object.entries(value)
      .map(([k, v]) => `${words(k)}: ${evidenceText(v)}`)
      .join("; ");
  return String(value);
}

/** A list row may not carry everything, and saving a part-loaded item would overwrite the rest. */
function FullItem({ kind, id, children }: { kind: ReviewKind; id: string; children: (item: AdminItem) => ReactNode }) {
  const res = useApiResource(() => adminApi.get(kind, id), [kind, id]);
  if (res.error)
    return (
      <p role="alert" className="text-sm text-error-ink">
        {res.error}
      </p>
    );
  if (!res.data) return <Loading />;
  return children(res.data);
}

function OrderStepsForm({ item, onSaved }: { item: AdminItem; onSaved: () => void }) {
  const review = item.orderScriptReview as { original?: unknown; notes?: unknown } | undefined;
  const original = listOf(review?.original);
  const reviewNotes = listOf(review?.notes);
  const saved = listOf(item.orderScript);
  const [text, setText] = useState(saved.join("\n"));
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const steps = text.split("\n").map((s) => s.trim()).filter(Boolean);

  const tooLong = steps.length > 30 || steps.some((s) => s.length > 300);

  async function save(status: "approved" | "needs_review") {
    setBusy(true);
    try {
      await adminChecksApi.saveOrderScript(item.id, { orderScript: steps, orderScriptStatus: status, orderScriptNotes: notes.trim() || undefined });
      toast.success(status === "approved" ? "Order steps approved" : "Saved, still needs review");
      onSaved();
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
    setBusy(false);
  }

  return (
    <>
      {reviewNotes.length > 0 && (
        <p className="mb-3 rounded-xl bg-[var(--admin-icon-well)] p-3 text-xs text-text-primary">
          <span className="font-semibold">Reviewer notes: </span>
          {reviewNotes.join(" ")}
        </p>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <h3 className="mb-1 text-xs font-semibold text-text-primary">Before cleanup</h3>
          {original.length ? (
            <ol className="list-decimal space-y-1 rounded-xl bg-[var(--admin-icon-well)] py-3 pl-8 pr-3 text-[13px] text-text-primary">
              {original.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ol>
          ) : (
            <p className="text-xs text-text-secondary">No earlier version was kept.</p>
          )}
        </div>
        <label className="block text-xs font-semibold text-text-primary">
          How to order (one step per line)
          <textarea rows={9} value={text} onChange={(e) => setText(e.target.value)} className={cn(FIELD, "mt-1")} />
        </label>
      </div>
      <label className="mt-4 block text-xs font-semibold text-text-primary">
        Notes (optional)
        <input value={notes} maxLength={1000} onChange={(e) => setNotes(e.target.value)} className={cn(FIELD, "mt-1")} />
      </label>
      <div className="mt-5 flex items-center justify-between gap-2">
        <p className={cn("text-[11px]", tooLong ? "text-error-ink" : "text-text-secondary")}>
          {tooLong ? "Up to 30 steps, each up to 300 characters." : steps.length ? `${steps.length} steps` : "Saving with no steps removes them."}
        </p>
        <span className="flex flex-wrap justify-end gap-2">
          <Button variant="secondary" disabled={busy || tooLong || !steps.length} onClick={() => void save("needs_review")}>
            Save as needs review
          </Button>
          <Button loading={busy} disabled={tooLong || (!steps.length && !saved.length)} onClick={() => void save("approved")}>
            Approve steps
          </Button>
        </span>
      </div>
    </>
  );
}

/** The Fast Hack editor's "How to Order", saved on its own. */
export function OrderStepsCard({ item }: { item: AdminItem }) {
  return (
    <section aria-labelledby="order-steps-title" className={CARD}>
      <h2 id="order-steps-title" className="mb-3 text-[15px] type-display text-brand-navy">
        How to Order
      </h2>
      <OrderStepsForm item={item} onSaved={() => {}} />
    </section>
  );
}

function RecipeStepsForm({ recipe, onRewritten, onClose, onSaved }: { recipe: AdminItem; onRewritten: () => void; onClose: () => void; onSaved: () => void }) {
  const review = recipe.stepsReview as { notes?: unknown; original?: unknown } | undefined;
  const saved = listOf(recipe.steps).join("\n");
  const original = listOf(review?.original);
  const notes = listOf(review?.notes);
  const [text, setText] = useState(saved);
  const [stepsNotes, setStepsNotes] = useState("");
  const [busy, setBusy] = useState<"" | "approve" | "keep" | "write" | "undo">("");
  const [confirmingUndo, setConfirmingUndo] = useState(false);
  const [confirmingWrite, setConfirmingWrite] = useState(false);
  const steps = text.split("\n").map((s) => s.trim()).filter(Boolean);

  async function save(stepsStatus: "approved" | "needs_review") {
    setBusy(stepsStatus === "approved" ? "approve" : "keep");
    try {
      // Steps go only when edited, so saving never replaces what the server holds.
      await adminApi.update("recipes", recipe.id, {
        stepsStatus,
        ...(text === saved ? {} : { steps }),
        ...(stepsNotes.trim() ? { stepsNotes: stepsNotes.trim() } : {}),
      });
      toast.success(stepsStatus === "approved" ? "Recipe steps approved" : "Saved, still needs review");
      onSaved();
      onClose();
    } catch (error) {
      toast.error(getErrorMessage(error));
      setBusy("");
    }
  }

  async function undo() {
    setBusy("undo");
    try {
      await adminChecksApi.undoRecipeSteps({ ids: [recipe.id], dryRun: false });
      toast.success("AI steps undone");
      onSaved();
      onClose();
    } catch (error) {
      toast.error(getErrorMessage(error));
      setBusy("");
      setConfirmingUndo(false);
    }
  }

  async function write() {
    setConfirmingWrite(false);
    setBusy("write");
    try {
      const item = (await adminChecksApi.generateRecipeSteps([recipe.id]))?.items?.[0];
      // A 200 can still mean nothing was written; the note says why.
      if (item && item.result !== "updated") {
        toast.error(item.notes || (item.result === "insufficient_data" ? "The recipe doesn’t hold enough to write steps. Type them here." : "No steps were written."));
        setBusy("");
        return;
      }
      onRewritten();
    } catch (error) {
      toast.error(getErrorMessage(error));
      setBusy("");
    }
  }

  return (
    <>
      {listOf(recipe.ingredients).length > 0 && <p className="mb-3 text-xs text-text-secondary">Ingredients: {listOf(recipe.ingredients).join(", ")}</p>}
      {notes.length > 0 && (
        <p className="mb-3 rounded-xl bg-[var(--admin-icon-well)] p-3 text-xs text-text-primary">
          <span className="font-semibold">Reviewer notes: </span>
          {notes.join(" ")}
        </p>
      )}
      {original.length > 0 && (
        <details className="mb-3 text-xs text-text-secondary">
          <summary className="cursor-pointer font-semibold text-brand-navy">Before AI</summary>
          <ol className="mt-2 list-decimal space-y-1 pl-5">
            {original.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ol>
        </details>
      )}
      <label className="block text-xs font-semibold text-text-primary">
        Preparation steps (one per line)
        <textarea rows={10} value={text} onChange={(e) => setText(e.target.value)} className={cn(FIELD, "mt-1")} />
      </label>
      <p className="mt-2 text-[11px] text-text-secondary">
        {steps.length ? `${steps.length} steps` : "No steps yet. If AI can’t write them from this recipe’s data, type them here."}
      </p>
      <label className="mt-3 block text-xs font-semibold text-text-primary">
        Notes (optional)
        <input value={stepsNotes} maxLength={1000} onChange={(e) => setStepsNotes(e.target.value)} className={cn(FIELD, "mt-1")} />
      </label>
      <div className="mt-4 flex flex-wrap justify-end gap-2">
        {/* Only AI-written steps still waiting for review carry what was there before. */}
        {recipe.stepsStatus === "needs_review" && review && (
          <Button variant="secondary" className="mr-auto" disabled={!!busy} onClick={() => setConfirmingUndo(true)}>
            Undo AI steps
          </Button>
        )}
        {!saved && (
          <Button variant="secondary" loading={busy === "write"} disabled={!!busy} onClick={() => setConfirmingWrite(true)}>
            Write steps with AI
          </Button>
        )}
        <Button variant="secondary" loading={busy === "keep"} disabled={!!busy || !steps.length} onClick={() => void save("needs_review")}>
          Save as needs review
        </Button>
        <Button loading={busy === "approve"} disabled={!!busy || !steps.length} onClick={() => void save("approved")}>
          Approve steps
        </Button>
      </div>
      {confirmingWrite && (
        <Dialog title="Write steps with AI?" role="alertdialog" onClose={() => setConfirmingWrite(false)}>
          <p className="text-sm text-text-secondary">The steps are saved to this recipe straight away, marked as needing review.</p>
          <div className="mt-5 flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setConfirmingWrite(false)}>
              Cancel
            </Button>
            <Button onClick={() => void write()}>Write them</Button>
          </div>
        </Dialog>
      )}
      {confirmingUndo && (
        <Dialog title="Undo AI steps?" role="alertdialog" onClose={() => setConfirmingUndo(false)}>
          <p className="text-sm text-text-secondary">
            The AI’s steps are removed and {original.length ? "the steps from before come back" : "the recipe is left with no steps, as it was before"}.
          </p>
          <div className="mt-5 flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setConfirmingUndo(false)}>
              Cancel
            </Button>
            <Button loading={busy === "undo"} onClick={() => void undo()}>
              Undo steps
            </Button>
          </div>
        </Dialog>
      )}
    </>
  );
}

type RecipeStepsProps = { item: AdminItem; onClose: () => void; onSaved: () => void };

/** Loads the whole recipe: a list row may not carry its steps and review notes. */
function RecipeStepsLoader({ item, onRewritten, onClose, onSaved }: RecipeStepsProps & { onRewritten: () => void }) {
  const res = useApiResource(() => adminApi.get("recipes", item.id), [item.id]);
  if (res.error)
    return (
      <p role="alert" className="text-sm text-error-ink">
        {res.error}
      </p>
    );
  if (!res.data) return <Loading />;
  return <RecipeStepsForm recipe={res.data} onRewritten={onRewritten} onClose={onClose} onSaved={onSaved} />;
}

function RecipeStepsDialog({ item, onClose, onSaved }: RecipeStepsProps) {
  // Bumped after AI writes, to load the recipe afresh.
  const [attempt, setAttempt] = useState(0);
  return (
    <Dialog title={String(item.title ?? "Recipe steps")} onClose={onClose} className="max-w-2xl">
      <RecipeStepsLoader
        key={attempt}
        item={item}
        onClose={onClose}
        onSaved={onSaved}
        onRewritten={() => {
          // Saved on the server now, so the list behind is out of date too.
          onSaved();
          setAttempt((a) => a + 1);
        }}
      />
    </Dialog>
  );
}

const ALLERGEN_FILTERS: [AllergenStatus, string][] = [
  ["needs_review", "To review"],
  ["unknown", "No data"],
  ["verified", "Verified"],
];

/** The recipe and Fast Hack editors' allergen flags, saved on their own. */
export function AllergenCard({ kind, item }: { kind: ReviewKind; item: AdminItem }) {
  const status = (item.allergens as AllergenInfo | undefined)?.status ?? "unknown";
  return (
    <section aria-labelledby="allergen-card-title" className={CARD}>
      <h2 id="allergen-card-title" className="text-[15px] type-display text-brand-navy">
        Allergens
      </h2>
      <p className="mb-3 text-xs text-text-secondary">
        {status === "verified" ? "Verified." : status === "needs_review" ? "Needs review: the app says these are not yet checked." : "Not checked yet."}
      </p>
      <AllergenForm kind={kind} item={item} onClose={() => {}} onSaved={() => {}} />
    </section>
  );
}

/** Allergen flags, recipe steps and Fast Hack order steps: run the server's jobs and work through what needs a person. */
export function ContentChecks() {
  const [kind, setKind] = useState<ReviewKind>("recipes");
  const [allergenStatus, setAllergenStatus] = useState<AllergenStatus>("needs_review");
  const [stepStatus, setStepStatus] = useState<OrderScriptStatus>("needs_review");
  const [recipeStatus, setRecipeStatus] = useState<RecipeStepsStatus>("needs_review");
  const [recipeItem, setRecipeItem] = useState<AdminItem | null>(null);
  const [allergenItem, setAllergenItem] = useState<AdminItem | null>(null);
  const [stepItem, setStepItem] = useState<AdminItem | null>(null);
  const [version, setVersion] = useState(0);
  const coverage = useApiResource(() => adminChecksApi.coverage(), [version]);
  const reload = () => setVersion((v) => v + 1);

  return (
    <div className="flex flex-col gap-4">
      <section aria-labelledby="allergen-checks" className={cn(CARD, "flex flex-col gap-4")}>
        <div>
          <h2 id="allergen-checks" className="text-[15px] type-display text-brand-navy">
            Allergens
          </h2>
          <p className="text-xs text-text-secondary">The app shows a flag as fact only once it is verified.</p>
        </div>
        {coverage.error ? (
          <p role="alert" className="text-sm text-error-ink">
            {coverage.error}
          </p>
        ) : coverage.data ? (
          <Numbers report={coverage.data} label="Allergen coverage" />
        ) : (
          <Loading />
        )}
        <div>
          <p className="mb-2 text-xs text-text-secondary">The backfill preview shows what reading the ingredients would flag. The backend team runs the real one.</p>
          <Job name="Backfill" run={adminChecksApi.backfill} onSaved={reload} previewOnly />
        </div>
        <div className="border-t border-border-divider pt-3">
          <div className="mb-2 flex gap-2">
            <Chip on={kind === "recipes"} onClick={() => setKind("recipes")}>
              Recipes
            </Chip>
            <Chip on={kind === "fast-hacks"} onClick={() => setKind("fast-hacks")}>
              Fast Hacks
            </Chip>
          </div>
          <div role="group" aria-label="Allergen status" className="mb-2 flex flex-wrap gap-2">
            {ALLERGEN_FILTERS.map(([value, label]) => (
              <Chip key={value} on={allergenStatus === value} onClick={() => setAllergenStatus(value)}>
                {label}
              </Chip>
            ))}
          </div>
          <ReviewList key={`${kind}-${allergenStatus}-${version}`} label="Allergens needing review" deps={[kind, allergenStatus, version]} load={(page) => adminChecksApi.needingAllergenReview(kind, page, allergenStatus)} onOpen={setAllergenItem} />
        </div>
      </section>

      <section aria-labelledby="recipe-step-checks" className={cn(CARD, "flex flex-col gap-4")}>
        <div>
          <h2 id="recipe-step-checks" className="text-[15px] type-display text-brand-navy">
            Recipe steps
          </h2>
          <p className="text-xs text-text-secondary">Steps to review already show in the app. Check them against the ingredients, then approve.</p>
        </div>
        <div>
          <p className="mb-2 text-xs text-text-secondary">Undo removes every AI-written step nobody has reviewed yet.</p>
          <Job name="Undo" run={(dryRun) => adminChecksApi.undoRecipeSteps({ dryRun })} onSaved={reload} />
        </div>
        <div>
          <div className="mb-2 flex flex-wrap gap-2">
            <Chip on={recipeStatus === "needs_review"} onClick={() => setRecipeStatus("needs_review")}>
              Steps to review
            </Chip>
            <Chip on={recipeStatus === "unreviewed"} onClick={() => setRecipeStatus("unreviewed")}>
              Never reviewed
            </Chip>
            <Chip on={recipeStatus === "missing"} onClick={() => setRecipeStatus("missing")}>
              Missing steps
            </Chip>
            <Chip on={recipeStatus === "incomplete"} onClick={() => setRecipeStatus("incomplete")}>
              Incomplete
            </Chip>
          </div>
          <ReviewList key={`${recipeStatus}-${version}`} label="Recipe steps needing work" deps={[recipeStatus, version]} load={(page) => adminChecksApi.recipesByStepStatus(recipeStatus, page)} onOpen={setRecipeItem} />
        </div>
      </section>

      <section aria-labelledby="step-checks" className={cn(CARD, "flex flex-col gap-4")}>
        <div>
          <h2 id="step-checks" className="text-[15px] type-display text-brand-navy">
            How to Order steps
          </h2>
          <p className="text-xs text-text-secondary">Cleanup tidies the steps; review them against what was there before.</p>
        </div>
        <Job name="Cleanup" run={adminChecksApi.cleanupOrderSteps} onSaved={reload} />
        <div className="border-t border-border-divider pt-3">
          <div className="mb-2 flex gap-2">
            <Chip on={stepStatus === "needs_review"} onClick={() => setStepStatus("needs_review")}>
              Needs review
            </Chip>
            <Chip on={stepStatus === "unreviewed"} onClick={() => setStepStatus("unreviewed")}>
              Never reviewed
            </Chip>
            <Chip on={stepStatus === "missing"} onClick={() => setStepStatus("missing")}>
              No steps yet
            </Chip>
          </div>
          <ReviewList key={`${stepStatus}-${version}`} label="Order steps needing work" deps={[stepStatus, version]} load={(page) => adminChecksApi.hacksByStepStatus(stepStatus, page)} onOpen={setStepItem} />
        </div>
      </section>

      {allergenItem && (
        <Dialog title={String(allergenItem.title ?? "Allergens")} onClose={() => setAllergenItem(null)} className="max-w-xl">
          <FullItem kind={kind} id={allergenItem.id}>
            {(item) => <AllergenForm kind={kind} item={item} onClose={() => setAllergenItem(null)} onSaved={reload} />}
          </FullItem>
        </Dialog>
      )}
      {recipeItem && <RecipeStepsDialog item={recipeItem} onClose={() => setRecipeItem(null)} onSaved={reload} />}
      {stepItem && (
        <Dialog title={String(stepItem.title ?? "Order steps")} onClose={() => setStepItem(null)} className="max-w-3xl">
          <FullItem kind="fast-hacks" id={stepItem.id}>
            {(item) => (
              <OrderStepsForm
                item={item}
                onSaved={() => {
                  reload();
                  setStepItem(null);
                }}
              />
            )}
          </FullItem>
        </Dialog>
      )}
    </div>
  );
}
