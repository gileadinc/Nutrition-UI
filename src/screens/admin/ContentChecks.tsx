"use client";

import { useState } from "react";
import { Dialog } from "@/components/Collections";
import { adminChecksApi, getErrorMessage, type AdminItem } from "@/lib/api";
import type { OrderScriptStatus, Report, ReviewKind } from "@/lib/api/endpoints/adminContentChecks";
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
function Job({ name, run, onSaved }: { name: string; run: (dryRun: boolean) => Promise<Report>; onSaved: () => void }) {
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
        <Button size="sm" disabled={!preview || !!busy} onClick={() => setConfirming(true)}>
          Run {name.toLowerCase()}
        </Button>
      </div>
      {preview && (
        <div className="rounded-xl bg-[var(--admin-icon-well)] p-3">
          <p className="mb-2 text-xs font-semibold text-brand-navy">Preview — nothing has been saved</p>
          <Numbers report={preview} label={`${name} preview`} />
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

function AllergenDialog({ kind, item, onClose, onSaved }: { kind: ReviewKind; item: AdminItem; onClose: () => void; onSaved: () => void }) {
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

  return (
    <Dialog title={String(item.title ?? "Allergens")} onClose={onClose} className="max-w-xl">
      {listOf(item.ingredients).length > 0 && <p className="mb-4 text-xs text-text-secondary">Ingredients: {listOf(item.ingredients).join(", ")}</p>}
      {group("Contains", contains, setContains, mayContain, setMayContain)}
      {group("May contain", mayContain, setMayContain, contains, setContains)}
      <label className="block text-xs font-semibold text-text-primary">
        Notes
        <textarea rows={2} maxLength={500} value={notes} onChange={(e) => setNotes(e.target.value)} className={cn(FIELD, "mt-1")} />
      </label>
      <div className="mt-5 flex flex-wrap justify-end gap-2">
        <Button variant="secondary" loading={busy === "needs_review"} disabled={!!busy} onClick={() => void save("needs_review")}>
          Save, still unverified
        </Button>
        <Button loading={busy === "verified"} disabled={!!busy} onClick={() => void save("verified")}>
          Verify
        </Button>
      </div>
    </Dialog>
  );
}

function StepsDialog({ item, onClose, onSaved }: { item: AdminItem; onClose: () => void; onSaved: () => void }) {
  const original = listOf((item.orderScriptReview as { original?: unknown } | undefined)?.original);
  const [text, setText] = useState(listOf(item.orderScript).join("\n"));
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const steps = text.split("\n").map((s) => s.trim()).filter(Boolean);

  async function approve() {
    setBusy(true);
    try {
      await adminChecksApi.saveOrderScript(item.id, { orderScript: steps, orderScriptStatus: "approved", orderScriptNotes: notes.trim() || undefined });
      toast.success("Order steps approved");
      onSaved();
      onClose();
    } catch (error) {
      toast.error(getErrorMessage(error));
      setBusy(false);
    }
  }

  return (
    <Dialog title={String(item.title ?? "Order steps")} onClose={onClose} className="max-w-3xl">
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
        <input value={notes} maxLength={500} onChange={(e) => setNotes(e.target.value)} className={cn(FIELD, "mt-1")} />
      </label>
      <div className="mt-5 flex items-center justify-between gap-2">
        <p className="text-[11px] text-text-secondary">{steps.length ? `${steps.length} steps` : "Saving with no steps removes them."}</p>
        <Button loading={busy} onClick={() => void approve()}>
          Approve steps
        </Button>
      </div>
    </Dialog>
  );
}

/** Allergen flags and Fast Hack order steps: run the server's jobs and work through what needs a person. */
export function ContentChecks() {
  const [kind, setKind] = useState<ReviewKind>("recipes");
  const [stepStatus, setStepStatus] = useState<OrderScriptStatus>("needs_review");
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
        <Job name="Backfill" run={adminChecksApi.backfill} onSaved={reload} />
        <div className="border-t border-border-divider pt-3">
          <div className="mb-2 flex gap-2">
            <Chip on={kind === "recipes"} onClick={() => setKind("recipes")}>
              Recipes
            </Chip>
            <Chip on={kind === "fast-hacks"} onClick={() => setKind("fast-hacks")}>
              Fast Hacks
            </Chip>
          </div>
          <ReviewList key={`${kind}-${version}`} label="Allergens needing review" deps={[kind, version]} load={(page) => adminChecksApi.needingAllergenReview(kind, page)} onOpen={setAllergenItem} />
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
            <Chip on={stepStatus === "missing"} onClick={() => setStepStatus("missing")}>
              No steps yet
            </Chip>
          </div>
          <ReviewList key={`${stepStatus}-${version}`} label="Order steps needing work" deps={[stepStatus, version]} load={(page) => adminChecksApi.hacksByStepStatus(stepStatus, page)} onOpen={setStepItem} />
        </div>
      </section>

      {allergenItem && <AllergenDialog kind={kind} item={allergenItem} onClose={() => setAllergenItem(null)} onSaved={reload} />}
      {stepItem && <StepsDialog item={stepItem} onClose={() => setStepItem(null)} onSaved={reload} />}
    </div>
  );
}
