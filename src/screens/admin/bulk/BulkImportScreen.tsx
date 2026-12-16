"use client";

import { useRef, useState } from "react";
import { Dialog } from "@/components/Collections";
import { Icon } from "@/components/Icon";
import { adminApi } from "@/lib/api";
import { ROUTES } from "@/lib/constants/routes";
import { useApiResource } from "@/lib/hooks";
import { Link } from "@/lib/nav";
import { fetchAllPages } from "@/lib/store/catalog";
import { toast } from "@/lib/store/toast";
import { cn } from "@/lib/utils";
import { Button } from "../primitives";
import { useAdminSettings } from "../settingsStore";
import { FIELD } from "../ui";
import { LOW_CONFIDENCE, type ImportCandidate, type ImportKind } from "./documentReader";
import {
  addCandidate,
  addFile,
  commitJob,
  missingFor,
  removeJob,
  updateCandidate,
  useImportJobs,
  valueOf,
  type ImportJob,
} from "./importStore";

const KINDS: { kind: ImportKind; label: string }[] = [
  { kind: "recipes", label: "Recipe" },
  { kind: "fast-hacks", label: "Fast hack" },
  { kind: "restaurants", label: "Restaurant" },
];
const kindLabel = (kind: ImportKind) => KINDS.find((k) => k.kind === kind)!.label;

type Filter = "all" | "review" | "failed" | "done";
const FILTERS: { id: Filter; label: string; match: (j: ImportJob) => boolean }[] = [
  { id: "all", label: "All", match: () => true },
  { id: "review", label: "Needs review", match: (j) => j.status === "extracted" },
  { id: "failed", label: "Failed", match: (j) => j.status === "failed" },
  { id: "done", label: "Drafts created", match: (j) => j.status === "committed" },
];

const STATUS: Record<ImportJob["status"], [string, string]> = {
  extracting: ["Reading", "bg-navy-soft text-text-secondary"],
  extracted: ["Needs review", "bg-accent-soft text-accent-ink"],
  committed: ["Drafts created", "bg-teal-action/15 text-positive-ink"],
  failed: ["Failed", "border border-border-default text-error-ink"],
};
const STAGE = { reading: "Reading the file", recognising: "Recognising text", mapping: "Matching fields" };

const LABEL: Record<string, string> = {
  title: "Dish name",
  name: "Restaurant name",
  description: "Description",
  summary: "Summary",
  ingredients: "Ingredients",
  steps: "Preparation steps",
  whatToOrder: "How to order",
  calories: "Calories",
  protein: "Protein (g)",
  carbs: "Carbs (g)",
  fat: "Fat (g)",
};
const LONG = new Set(["description", "summary", "ingredients", "steps", "whatToOrder"]);
const WIDE = new Set(["description", "summary"]);

export function BulkImportScreen() {
  const jobs = useImportJobs();
  const [kind, setKind] = useState<ImportKind>("recipes");
  const [filter, setFilter] = useState<Filter>("all");
  const [openId, setOpenId] = useState<string | null>(null);
  const [drag, setDrag] = useState(false);
  const [about, setAbout] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const shown = jobs.filter(FILTERS.find((f) => f.id === filter)!.match);
  const open = jobs.find((j) => j.id === openId && j.status === "extracted");

  const take = (files: FileList | null) => {
    if (!files?.length) return;
    Array.from(files).forEach((f) => addFile(f, kind));
    setFilter("all");
  };

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      <header>
        <Link to={ROUTES.adminCatalogue} className="text-[13px] font-semibold text-brand-navy hover:underline">
          ← Content library
        </Link>
        <h1 className="mt-3 text-4xl font-medium tracking-tight text-brand-navy">Bulk import</h1>
        <p className="mt-2 text-[13px] text-text-secondary">Add files, check what was found, then create drafts.</p>
      </header>

      <section className="rounded-2xl bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-bold text-brand-navy">Add files</h2>
          <select
            aria-label="Content type to import as"
            value={kind}
            onChange={(e) => setKind(e.target.value as ImportKind)}
            className={cn(FIELD, "w-40")}
          >
            {KINDS.map((k) => (
              <option key={k.kind} value={k.kind}>
                {k.label}
              </option>
            ))}
          </select>
        </div>
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDrag(true);
          }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDrag(false);
            take(e.dataTransfer.files);
          }}
          className={cn(
            "mt-4 flex flex-col items-center gap-1 rounded-xl border border-dashed border-transparent py-8 text-center",
            drag && "border-focus bg-navy-soft",
          )}
        >
          <span className="grid size-10 place-items-center rounded-xl bg-[var(--admin-icon-well)] text-brand-navy">
            <Icon name="cloudUpload" size={20} />
          </span>
          <p className="mt-1 text-sm font-semibold text-text-primary">Choose a file or drag &amp; drop it here</p>
          <p className="text-xs text-text-secondary">PDF, PNG, JPG and JPEG formats, up to 25 MB</p>
          <Button variant="ghost" size="sm" onClick={() => input.current?.click()} className="mt-2">
            Browse file
          </Button>
          <input
            ref={input}
            type="file"
            multiple
            hidden
            aria-label="Choose files to import"
            accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
            onChange={(e) => {
              take(e.target.files);
              e.target.value = "";
            }}
          />
        </div>
        <button type="button" aria-expanded={about} onClick={() => setAbout(!about)} className="text-xs font-semibold text-brand-navy">
          About text recognition
        </button>
        <p className="mt-1 text-xs text-text-secondary">
          Files are read in your browser. Scanned pages may take longer the first time. Check extracted values against your source
          before creating drafts.
        </p>
        {about && (
          <p className="mt-1 text-xs text-text-secondary">
            PDF text is read directly. Scans and photos use text recognition, which downloads its English data the first time it
            runs. Files up to 20 pages; fields the file doesn’t contain are left empty for you to fill.
          </p>
        )}
      </section>

      {jobs.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-bold text-brand-navy">Imports</h2>
          <div role="group" aria-label="Filter imports by state" className="flex flex-wrap gap-2">
            {FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                aria-pressed={filter === f.id}
                onClick={() => setFilter(f.id)}
                className={cn(
                  "h-8 rounded-full border px-3 text-xs",
                  filter === f.id
                    ? "border-[var(--admin-selected)] bg-[var(--admin-selected)] font-semibold text-[var(--admin-on-selected)]"
                    : "border-border-default bg-white text-text-primary",
                )}
              >
                {f.label} {jobs.filter(f.match).length}
              </button>
            ))}
          </div>
        </div>
      )}

      {shown.length === 0 ? (
        <div className="rounded-2xl border border-border-default bg-white px-6 py-9 text-center">
          <p className="text-sm font-semibold text-text-primary">{jobs.length ? "Nothing here right now" : "Nothing imported yet"}</p>
          <p className="mt-1 text-xs text-text-secondary">
            {jobs.length ? "No imports are in this state." : "Your files will appear here as they’re read."}
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-border-default bg-white">
          <table className="w-full text-left text-[13px]">
            <thead className="border-b border-border-divider text-xs text-text-secondary">
              <tr>
                <th className="px-4 py-2.5 font-medium">File</th>
                <th className="px-4 py-2.5 font-medium">Status</th>
                <th className="px-4 py-2.5 font-medium max-sm:hidden">Updated</th>
                <th className="px-4 py-2.5 text-right font-medium">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-divider">
              {shown.map((job) => (
                <JobRow key={job.id} job={job} onReview={() => setOpenId(job.id)} />
              ))}
            </tbody>
          </table>
        </div>
      )}

      {open && <Review job={open} onClose={() => setOpenId(null)} />}
    </div>
  );
}

function JobRow({ job, onReview }: { job: ImportJob; onReview: () => void }) {
  return (
    <tr className="align-top">
      <td className="px-4 py-3">
        <span className="block font-medium text-text-primary">{job.fileName}</span>
        <span className="text-xs text-text-secondary">
          {kindLabel(job.kind)}
          {job.pages ? ` · ${job.pages} page${job.pages === 1 ? "" : "s"}` : ""}
          {job.status === "extracted" ? ` · ${job.candidates.length} detected` : ""}
        </span>
      </td>
      <td className="px-4 py-3">
        <span className={cn("inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold", STATUS[job.status][1])}>
          {STATUS[job.status][0]}
        </span>
        {job.status === "extracting" && (
          <span className="mt-1.5 block w-48">
            <span className="text-[11px] text-text-secondary">{STAGE[job.stage ?? "reading"]}…</span>
            <progress max={1} value={job.progress ?? 0} aria-label="Reading progress" className="block h-1 w-full" />
          </span>
        )}
        {job.failure && <span className="mt-1.5 block max-w-md text-xs text-error-ink">{job.failure}</span>}
      </td>
      <td className="whitespace-nowrap px-4 py-3 text-text-secondary max-sm:hidden">
        {new Date(job.updatedAt).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}
      </td>
      <td className="px-4 py-3 text-right">
        <div className="flex flex-col items-end gap-1">
          {job.status === "extracted" && (
            <Button variant="secondary" size="sm" onClick={onReview}>
              Review
            </Button>
          )}
          {job.drafts.map((d) => (
            <Link key={d.id} to={ROUTES.adminCatalogueItem(job.kind, d.id)} className="text-xs font-semibold text-brand-navy underline">
              {d.title}
            </Link>
          ))}
          {job.status !== "extracting" && (
            <button type="button" onClick={() => removeJob(job.id)} className="text-xs text-text-secondary hover:underline">
              Remove
            </button>
          )}
        </div>
      </td>
    </tr>
  );
}

function Review({ job, onClose }: { job: ImportJob; onClose: () => void }) {
  const settings = useAdminSettings();
  const restaurants = useApiResource(
    () => fetchAllPages((page) => adminApi.list("restaurants", { page, limit: 100 })),
    [],
    { enabled: job.kind === "fast-hacks" },
  );
  const [restaurantId, setRestaurantId] = useState("");
  const [busy, setBusy] = useState(false);
  const selected = job.candidates.filter((c) => c.selected);
  const blockers = [...new Set(selected.flatMap((c) => missingFor(job.kind, c, restaurantId)))];
  const lowCount = selected.flatMap((c) => c.fields).filter((f) => f.confidence < LOW_CONFIDENCE).length;

  async function create() {
    setBusy(true);
    const name = String(restaurants.data?.items.find((r) => r.id === restaurantId)?.name ?? "");
    const { made, error } = await commitJob(job.id, { id: restaurantId, name }, settings.defaultCategory);
    setBusy(false);
    if (error) toast.error(`${made} created; the rest failed: ${error}`);
    else {
      toast.success(`${made} ${made === 1 ? "draft" : "drafts"} created. Nothing was published.`);
      onClose();
    }
  }

  return (
    <Dialog title={`Review ${job.fileName}`} onClose={onClose} lockBackdrop className="md:!max-w-3xl">
      <p className="flex flex-wrap items-center gap-2 text-xs text-text-secondary">
        {job.pages} page{job.pages === 1 ? "" : "s"} parsed
        {lowCount > 0 && (
          <span className="rounded-full bg-accent-soft px-2 py-0.5 font-semibold text-accent-ink">
            {lowCount} field{lowCount === 1 ? "" : "s"} to check
          </span>
        )}
      </p>
      <p className="mt-2 text-[13px] text-text-secondary">Check the details against the source, then select the items you want to keep.</p>
      {job.kind === "fast-hacks" && (
        <label className="mt-3 block text-xs font-semibold text-text-primary">
          Restaurant for these hacks
          <select value={restaurantId} onChange={(e) => setRestaurantId(e.target.value)} className={cn(FIELD, "mt-1")}>
            <option value="">Choose a restaurant</option>
            {restaurants.data?.items.map((r) => (
              <option key={r.id} value={r.id}>
                {String(r.name ?? r.id)}
              </option>
            ))}
          </select>
        </label>
      )}
      <div className="mt-3 flex flex-col gap-3">
        {job.candidates.map((c, i) => (
          <Candidate key={c.id} job={job} candidate={c} index={i} />
        ))}
      </div>
      <div className="sticky bottom-0 mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border-divider bg-white pt-3">
        <span role="status" className="text-xs text-text-secondary">
          {blockers.length ? `Every selected item needs ${blockers.join(" and ")}.` : "Drafts won’t publish automatically."}
        </span>
        <Button size="sm" loading={busy} disabled={!selected.length || blockers.length > 0} onClick={() => void create()}>
          Create {selected.length} {selected.length === 1 ? "draft" : "drafts"}
        </Button>
      </div>
    </Dialog>
  );
}

function Candidate({ job, candidate, index }: { job: ImportJob; candidate: ImportCandidate; index: number }) {
  const heading = valueOf(candidate, "title") || valueOf(candidate, "name") || `Item ${index + 1}`;
  const check = candidate.fields.some((f) => f.confidence < LOW_CONFIDENCE);
  return (
    <details open={index === 0 || undefined} className="rounded-xl border border-border-default bg-[var(--admin-icon-well)] p-4">
      <summary className="cursor-pointer text-sm font-bold text-brand-navy">
        {heading}{" "}
        <span className="text-xs font-semibold text-accent-ink">
          Page {candidate.sourcePage}
          {check ? " · Check details" : ""}
        </span>
      </summary>
      <label className="mt-3 flex items-center gap-2 text-sm font-semibold text-text-primary">
        <input
          type="checkbox"
          checked={candidate.selected}
          onChange={(e) => updateCandidate(job.id, candidate.id, { selected: e.target.checked })}
        />
        Include this item
      </label>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        {candidate.fields.map((f) => {
          const change = (value: string) => updateCandidate(job.id, candidate.id, { field: f.field, value });
          return (
            <label key={f.field} className={cn("flex flex-col gap-1", WIDE.has(f.field) && "sm:col-span-2")}>
              <span className="text-xs font-semibold text-text-primary">
                {LABEL[f.field] ?? f.field}
                {f.confidence < LOW_CONFIDENCE && <small className="ml-2 text-accent-ink">Check</small>}
              </span>
              {LONG.has(f.field) ? (
                <textarea rows={WIDE.has(f.field) ? 2 : 4} value={f.value} onChange={(e) => change(e.target.value)} className={FIELD} />
              ) : (
                <input value={f.value} onChange={(e) => change(e.target.value)} className={FIELD} />
              )}
            </label>
          );
        })}
      </div>
      <details className="mt-3 text-xs text-text-secondary">
        <summary className="cursor-pointer font-semibold text-text-primary">View source text</summary>
        <p className="mt-2 whitespace-pre-wrap break-words">{candidate.sourceText}</p>
      </details>
      <Button variant="ghost" size="sm" onClick={() => addCandidate(job.id, candidate.id)} className="mt-2">
        Add another item from this source
      </Button>
    </details>
  );
}
