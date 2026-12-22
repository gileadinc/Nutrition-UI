"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { AppImage } from "@/components/AppImage";
import { Icon } from "@/components/Icon";
import { adminImagesApi, getErrorMessage } from "@/lib/api";
import type { QaMetrics } from "@/lib/api/endpoints/adminImages";
import { toast } from "@/lib/store/toast";
import { cn } from "@/lib/utils";
import { entries, useCatalogue } from "../catalogue";
import { Button, Input, Notice, Progress, Select } from "../primitives";
import { ImageStudioDrawer } from "../studio/ImageStudioDrawer";
import { StudioModal } from "../studio/StudioModal";
import { compileStudioPrompt, STUDIO_NEGATIVE_PROMPT, type FoodAngle } from "../studio/studioBrief";
import { assetTypeOf, failsWhiteEdge, optionError } from "../studio/studioSession";
import { useStudioConfig, presetsOf, openAiModelKey } from "../studio/styleOptions";
import { saveToLibrary } from "../studio/useShoot";
import { MAX_BYTES, readDocument } from "./documentReader";
import { checkRow, MAX_ROWS, prioritize, rowsFromCandidates, rowsFromCsv, runPool, sampleCsv, type BulkRow } from "./bulkRows";

const CONCURRENCY = 3;
const ACCEPT = ".csv,.pdf,.png,.jpg,.jpeg,text/csv,application/pdf,image/png,image/jpeg";
const STAGE = { reading: "Reading the file", recognising: "Recognising text (scans take longer the first time)", mapping: "Matching fields" } as const;

type Kind = "fast_hack" | "recipe";

/**
 * Bulk upload: a menu CSV, or a PDF or photo of one, becomes a list of dishes. Review them, run the studio on the ones
 * that are ready (three at a time), then open each result in the Image Studio to check and approve it.
 * Nothing is approved or published from here.
 */
export function BulkRunnerView({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { config } = useStudioConfig();
  const presets = useMemo(() => presetsOf(config), [config]);
  const modelKey = openAiModelKey(config);
  const cat = useCatalogue();
  const catalogue = useMemo(() => (cat.data ? entries(cat.data, ["recipes", "fast-hacks"]) : []), [cat.data]);

  const [kind, setKind] = useState<Kind>("fast_hack");
  const [file, setFile] = useState<{ name: string; type: "csv" | "document" } | null>(null);
  const [rows, setRows] = useState<BulkRow[]>([]);
  const [reading, setReading] = useState<{ progress: number; stage: keyof typeof STAGE } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [drag, setDrag] = useState(false);
  const [running, setRunning] = useState(false);
  const [confirmRun, setConfirmRun] = useState(false);
  const [reviewing, setReviewing] = useState<string | null>(null);
  const stop = useRef(false);
  const input = useRef<HTMLInputElement>(null);

  const checks = useMemo(() => new Map(rows.map((r) => [r.id, checkRow(r, presets)])), [rows, presets]);
  const scoreOf = useCallback((r: BulkRow) => checks.get(r.id)?.score ?? 0, [checks]);
  const ordered = useMemo(() => prioritize(rows, scoreOf), [rows, scoreOf]);
  const review = ordered.filter((r) => checks.get(r.id)?.level !== "ready");
  const ready = ordered.filter((r) => checks.get(r.id)?.level === "ready");
  const runnable = rows.filter((r) => r.status !== "done" && r.status !== "running" && checks.get(r.id)?.level === "ready");
  const completed = rows.filter((r) => r.status === "done" || r.status === "failed").length;
  const matchFor = (r: BulkRow) => catalogue.find((e) => e.kind === (r.kind === "fast_hack" ? "fast-hacks" : "recipes") && e.name.trim().toLowerCase() === r.name.trim().toLowerCase());

  const patchRow = useCallback((id: string, patch: Partial<BulkRow>) => setRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r))), []);

  /* ---------- reading a file ---------- */

  async function take(f: File | undefined) {
    if (!f || reading || running) return;
    const name = f.name.toLowerCase();
    const csv = name.endsWith(".csv") || f.type === "text/csv";
    const doc = /\.(pdf|png|jpe?g)$/.test(name);
    setError(null);
    setNotice(null);
    setConfirmRun(false);
    if (!csv && !doc) return setError("Choose a .csv, .pdf, .png or .jpg file.");
    if (f.size > MAX_BYTES) return setError("Please choose a file smaller than 25 MB.");
    if (rows.some((r) => r.result) && !window.confirm("Replace the current list? Results that you haven’t opened in the Image Studio or saved to the library are lost.")) return;
    try {
      if (csv) {
        const out = rowsFromCsv(await f.text(), kind);
        if (out.error) return setError(out.error);
        setRows(out.rows);
        setFile({ name: f.name, type: "csv" });
        setNotice(out.truncated ? `Only the first ${MAX_ROWS} rows were loaded.` : `Loaded ${out.rows.length} row${out.rows.length === 1 ? "" : "s"}.`);
      } else {
        setReading({ progress: 0, stage: "reading" });
        const { candidates, pages } = await readDocument(f, kind === "recipe" ? "recipes" : "fast-hacks", (progress, stage) => setReading({ progress, stage }));
        const next = rowsFromCandidates(candidates, kind);
        setRows(next);
        setFile({ name: f.name, type: "document" });
        setNotice(`Read ${pages} page${pages === 1 ? "" : "s"} and found ${next.length} item${next.length === 1 ? "" : "s"}. Text was read in your browser, so check each name and detail against the source.`);
      }
    } catch (e) {
      setError(getErrorMessage(e));
    } finally {
      setReading(null);
      if (input.current) input.current.value = "";
    }
  }

  function downloadSample() {
    const url = URL.createObjectURL(new Blob([sampleCsv()], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "sample_menu_batch.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  /* ---------- generating ---------- */

  const generate = useCallback(
    async (row: BulkRow) => {
      const check = checkRow(row, presets);
      if (!("brief" in check.brief)) return patchRow(row.id, { status: "failed", error: check.guidance });
      const brief = check.brief.brief;
      const entry = matchFor(row);
      patchRow(row.id, { status: "running", error: undefined });
      try {
        const res = await adminImagesApi.preview({
          ...(entry && { entityId: entry.item.id }),
          entityType: row.kind,
          assetType: assetTypeOf(row.kind),
          title: brief.dish,
          cameraAngle: brief.cameraAngle,
          customPrompt: compileStudioPrompt(brief, 0),
          customNegativePrompt: STUDIO_NEGATIVE_PROMPT,
          ...(modelKey && { modelKey }),
          ...(check.preset && row.kind === "fast_hack" && { restaurantKey: check.preset.key }),
        });
        const src = res.urls?.hero ?? res.urls?.feed;
        if (!src || !res.stagingKeys) throw new Error("The image service returned no image. Try again.");
        patchRow(row.id, { status: "done", result: { src, keys: res.stagingKeys, qa: res.qaMetrics, qaProof: res.urls?.qa_proof, model: res.usedModelKey } });
      } catch (e) {
        patchRow(row.id, { status: "failed", error: optionError(e) });
      }
    },
    // matchFor reads the catalogue snapshot; rows and presets are the real inputs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [presets, modelKey, patchRow, catalogue],
  );

  async function runAll() {
    if (running || runnable.length === 0) return;
    setConfirmRun(false);
    stop.current = false;
    setRunning(true);
    await runPool(runnable, CONCURRENCY, generate, () => stop.current);
    setRunning(false);
    if (stop.current) toast.info("Stopped. Rows already running will finish.");
  }

  const reviewRow = rows.find((r) => r.id === reviewing && r.result);

  if (!open) return null;

  return (
    <>
      <StudioModal title="Bulk upload" icon="cloudUpload" size="xl" onClose={onClose} initialFocus="#bulk-browse">
        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border-default pb-4">
            <div>
              <h3 className="text-lg font-bold text-brand-navy">Bulk upload and menu reading</h3>
              <p className="mt-0.5 max-w-2xl text-xs text-text-secondary">
                Add a menu CSV, or a PDF or photo of a menu. Check what was found, generate photos for the dishes that are ready, then open each one in the Image Studio to check and approve it.
              </p>
            </div>
            <Button variant="ghost" size="sm" icon="copy" onClick={downloadSample}>
              Sample CSV
            </Button>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <span id="bulk-kind-label" className="text-xs font-semibold text-text-primary">
              Rows without a type are
            </span>
            <div role="group" aria-labelledby="bulk-kind-label" className="inline-flex rounded-full bg-[var(--admin-icon-well)] p-1">
              {(["fast_hack", "recipe"] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  aria-pressed={kind === k}
                  disabled={!!reading || running}
                  onClick={() => setKind(k)}
                  className={cn("rounded-full px-3 py-1 text-xs font-semibold", kind === k ? "bg-[var(--admin-selected)] text-[var(--admin-on-selected)]" : "text-brand-navy")}
                >
                  {k === "fast_hack" ? "Fast Hacks" : "Recipes"}
                </button>
              ))}
            </div>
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
              void take(e.dataTransfer.files?.[0]);
            }}
            className={cn(
              "flex items-center gap-4 rounded-2xl border-2 border-dashed px-5 py-4 transition-colors",
              rows.length ? "justify-between" : "flex-col py-9 text-center",
              drag ? "border-focus bg-navy-soft" : "border-border-default bg-[var(--color-background-warm)]/60",
            )}
          >
            <div className={cn("flex items-center gap-3", !rows.length && "flex-col")}>
              <span className="grid size-10 shrink-0 place-items-center rounded-2xl border border-border-default bg-white text-accent-ink">
                <Icon name="cloudUpload" size={20} />
              </span>
              <div className={rows.length ? "text-left" : "text-center"}>
                <p className="text-sm font-semibold text-text-primary">{file ? `${file.name} · ${rows.length} item${rows.length === 1 ? "" : "s"}` : "Drop a menu CSV, PDF or photo here"}</p>
                <p className="text-[11px] text-text-secondary">CSV, PDF, PNG or JPG, up to 25 MB and {MAX_ROWS} dishes. PDFs and photos are read in your browser, with text recognition for scans.</p>
              </div>
            </div>
            <Button id="bulk-browse" variant={rows.length ? "secondary" : "primary"} size="sm" disabled={!!reading || running} onClick={() => input.current?.click()}>
              {rows.length ? "Replace file" : "Browse files"}
            </Button>
            <input ref={input} type="file" accept={ACCEPT} aria-label="Choose a menu file" className="sr-only" tabIndex={-1} onChange={(e) => void take(e.target.files?.[0])} />
          </div>

          {reading && (
            <div role="status">
              <Progress label={`${STAGE[reading.stage]}…`} value={Math.round(reading.progress * 100)} />
            </div>
          )}
          {error && (
            <Notice tone="error" actions={<button type="button" onClick={() => setError(null)} className="font-semibold underline">Dismiss</button>}>
              {error}
            </Notice>
          )}
          {notice && !error && <Notice tone="info">{notice}</Notice>}

          {rows.length > 0 && (
            <section aria-label="Run" className="space-y-3 rounded-2xl border border-border-default bg-white p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="rounded-full bg-accent-soft px-2.5 py-1 font-semibold text-accent-ink">{review.length} need review</span>
                  <span className="rounded-full bg-brand-teal-soft px-2.5 py-1 font-semibold text-positive-ink">{ready.length} ready</span>
                  <span className="rounded-full bg-navy-soft px-2.5 py-1 font-semibold text-brand-navy">{rows.filter((r) => r.status === "done").length} generated</span>
                  {rows.some((r) => r.status === "failed") && <span className="rounded-full border border-error-red/40 px-2.5 py-1 font-semibold text-error-ink">{rows.filter((r) => r.status === "failed").length} failed</span>}
                </p>
                <div className="flex items-center gap-2">
                  {running ? (
                    <Button variant="secondary" size="sm" onClick={() => (stop.current = true)}>
                      Stop starting new ones
                    </Button>
                  ) : confirmRun ? (
                    <>
                      <span className="text-xs text-text-secondary">
                        {runnable.length} paid generation{runnable.length === 1 ? "" : "s"}. Continue?
                      </span>
                      <Button size="sm" variant="secondary" onClick={() => setConfirmRun(false)}>
                        Cancel
                      </Button>
                      <Button size="sm" icon="sparkles" onClick={() => void runAll()}>
                        Generate {runnable.length}
                      </Button>
                    </>
                  ) : (
                    <Button size="sm" icon="play" disabled={runnable.length === 0} onClick={() => setConfirmRun(true)}>
                      Generate ready ({runnable.length})
                    </Button>
                  )}
                </div>
              </div>
              <Progress label={running ? "Generating" : "Generated or failed"} value={completed} max={rows.length} />
              <p className="text-[11px] text-text-secondary">Each image is a paid generation, made {CONCURRENCY} at a time. Only dishes with everything the studio needs are run; the rest are listed under Needs review.</p>
            </section>
          )}

          {review.length > 0 && (
            <section aria-label="Needs review" className="space-y-3">
              <h4 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-brand-navy">
                <Icon name="alert" size={14} className="text-accent-ink" /> Needs review ({review.length})
              </h4>
              <ul className="space-y-3">
                {review.map((r) => (
                  <RowCard key={r.id} row={r} presets={presets} canRun={!!checks.get(r.id) && "brief" in checks.get(r.id)!.brief} guidance={checks.get(r.id)?.guidance ?? ""} score={checks.get(r.id)?.score ?? 0} match={matchFor(r)?.name} busy={running} onChange={(p) => patchRow(r.id, p)} onGenerate={() => void generate(r)} onReview={() => setReviewing(r.id)} onRemove={() => setRows((p) => p.filter((x) => x.id !== r.id))} />
                ))}
              </ul>
            </section>
          )}
          {ready.length > 0 && (
            <section aria-label="Ready" className="space-y-3">
              <h4 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-brand-navy">
                <Icon name="checkCircle" size={14} className="text-positive-ink" /> Ready ({ready.length})
              </h4>
              <ul className="space-y-3">
                {ready.map((r) => (
                  <RowCard key={r.id} row={r} presets={presets} canRun={!!checks.get(r.id) && "brief" in checks.get(r.id)!.brief} guidance={checks.get(r.id)?.guidance ?? ""} score={100} match={matchFor(r)?.name} busy={running} onChange={(p) => patchRow(r.id, p)} onGenerate={() => void generate(r)} onReview={() => setReviewing(r.id)} onRemove={() => setRows((p) => p.filter((x) => x.id !== r.id))} />
                ))}
              </ul>
            </section>
          )}
          {rows.length === 0 && !reading && (
            <p className="text-center text-xs text-text-secondary">
              Nothing loaded yet. Not sure about the format? Download the sample CSV. Zip download of results and creating catalogue cards in bulk aren’t available from here: open a result in the Image Studio to approve it for a dish.
            </p>
          )}
        </div>
      </StudioModal>

      {reviewRow?.result && (
        <ImageStudioDrawer
          open
          onClose={() => setReviewing(null)}
          seed={{
            title: reviewRow.name,
            kind: reviewRow.kind,
            chain: reviewRow.chain || undefined,
            entityId: matchFor(reviewRow)?.item.id,
            preload: { src: reviewRow.result.src, keys: reviewRow.result.keys, qa: reviewRow.result.qa as QaMetrics | undefined, qaProof: reviewRow.result.qaProof, model: reviewRow.result.model },
          }}
        />
      )}
    </>
  );
}

const ANGLES: { value: "" | FoodAngle; label: string }[] = [
  { value: "", label: "Automatic" },
  { value: "overhead_90deg", label: "90° overhead" },
  { value: "eye_level_0deg", label: "0° eye level" },
];

function RowCard({
  row,
  presets,
  guidance,
  canRun,
  score,
  match,
  busy,
  onChange,
  onGenerate,
  onReview,
  onRemove,
}: {
  row: BulkRow;
  presets: { key: string; displayName?: string }[];
  guidance: string;
  /** The studio can build a brief from this row, even if it isn't complete. */
  canRun: boolean;
  score: number;
  match?: string;
  busy: boolean;
  onChange: (patch: Partial<BulkRow>) => void;
  onGenerate: () => void;
  onReview: () => void;
  onRemove: () => void;
}) {
  const [saving, setSaving] = useState(false);
  const id = row.id;
  const done = row.status === "done" && row.result;
  const edgeFails = !!done && failsWhiteEdge({ qa: row.result!.qa as QaMetrics | undefined, needsWhiteEdge: true });
  const chainKey = presets.find((p) => p.key === row.chain || (p.displayName ?? "").replace(/\s+Style$/i, "").toLowerCase() === row.chain.toLowerCase())?.key ?? "";

  return (
    <li className={cn("rounded-2xl border bg-white p-4", score >= 100 ? "border-border-default" : "border-accent-ink/30 bg-accent-soft/30")}>
      <div className="flex flex-col gap-4 sm:flex-row">
        <div className="grid size-24 shrink-0 place-items-center overflow-hidden rounded-xl border border-border-default bg-white">
          {done ? (
            <AppImage src={row.result!.src} alt={`${row.name}, generated`} className="size-full object-contain" />
          ) : row.status === "running" ? (
            <span role="status" className="flex flex-col items-center gap-1.5 text-[11px] text-text-secondary">
              <span aria-hidden className="size-4 animate-spin rounded-full border-2 border-current/25 border-t-current motion-reduce:animate-none" />
              Generating
            </span>
          ) : (
            <Icon name="image" size={20} className="text-text-neutral-400" />
          )}
        </div>

        <div className="min-w-0 flex-1 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="flex min-w-0 flex-wrap items-center gap-2">
              <span className="rounded-full bg-navy-soft px-2 py-0.5 text-[11px] font-bold tabular-nums text-brand-navy">{score}%</span>
              <span className="truncate text-sm font-bold text-brand-navy">{row.name}</span>
              <span className="text-[11px] text-text-secondary">{row.kind === "fast_hack" ? "Fast Hack" : "Recipe"}</span>
            </p>
            <button type="button" onClick={onRemove} disabled={row.status === "running"} aria-label={`Remove ${row.name}`} className="rounded-full p-1.5 text-text-secondary hover:bg-navy-soft disabled:opacity-40">
              <Icon name="trash" size={14} />
            </button>
          </div>
          <p className={cn("text-xs", score >= 100 ? "text-positive-ink" : "text-accent-ink")}>{guidance}</p>
          {match && <p className="text-[11px] text-text-secondary">Matches the catalogue item “{match}”, so approving the result in the Image Studio replaces that item’s image.</p>}

          <div className="grid gap-2.5 sm:grid-cols-[minmax(0,12rem)_minmax(0,1fr)_minmax(0,9rem)]">
            {row.kind === "fast_hack" ? (
              <label htmlFor={`${id}-chain`} className="block text-[11px] font-semibold text-text-secondary">
                Restaurant
                <Select id={`${id}-chain`} value={chainKey} onChange={(e) => onChange({ chain: e.target.value, status: row.status === "failed" ? "pending" : row.status })} className="mt-1 h-9 !px-2 text-xs">
                  <option value="">{row.chain ? `“${row.chain}” isn’t a known preset` : "Choose a restaurant"}</option>
                  {presets.map((p) => (
                    <option key={p.key} value={p.key}>
                      {(p.displayName ?? p.key).replace(/\s+Style$/i, "")}
                    </option>
                  ))}
                </Select>
              </label>
            ) : (
              <div className="text-[11px] font-semibold text-text-secondary">
                Vessel
                <p className="mt-1 flex h-9 items-center text-xs font-normal text-text-primary">White dishware</p>
              </div>
            )}
            <label htmlFor={`${id}-details`} className="block text-[11px] font-semibold text-text-secondary">
              What should be visible
              <Input id={`${id}-details`} value={row.details} onChange={(e) => onChange({ details: e.target.value })} className="mt-1 h-9 !px-2.5 text-xs" />
            </label>
            <label htmlFor={`${id}-angle`} className="block text-[11px] font-semibold text-text-secondary">
              Camera
              <Select id={`${id}-angle`} value={row.angle ?? ""} onChange={(e) => onChange({ angle: (e.target.value || undefined) as FoodAngle | undefined })} className="mt-1 h-9 !px-2 text-xs">
                {ANGLES.map((a) => (
                  <option key={a.value} value={a.value}>
                    {a.label}
                  </option>
                ))}
              </Select>
            </label>
          </div>

          {row.status === "failed" && row.error && (
            <p role="alert" className="text-xs text-error-ink">
              {row.error}
            </p>
          )}
          {edgeFails && (
            <p className="flex items-center gap-1.5 text-xs text-error-ink">
              <Icon name="alert" size={13} /> The outer edge isn’t pure white, so this one can’t be approved as it is. Open it in the Image Studio to edit it.
            </p>
          )}

          <div className="flex flex-wrap items-center gap-2">
            {done ? (
              <>
                <Button size="sm" icon="eye" onClick={onReview}>
                  Review &amp; approve
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  icon="bookmark"
                  loading={saving}
                  onClick={async () => {
                    setSaving(true);
                    try {
                      await saveToLibrary(row.result!.src, row.name);
                      toast.success("Saved to the media library.", { body: "The library is kept in this browser only." });
                    } catch (e) {
                      toast.error(getErrorMessage(e));
                    }
                    setSaving(false);
                  }}
                >
                  Save to library
                </Button>
                <a href={row.result!.src} target="_blank" rel="noreferrer" className="text-xs font-semibold text-brand-navy underline-offset-2 hover:underline">
                  Open full size
                </a>
                <Button size="sm" variant="ghost" icon="refresh" disabled={busy} onClick={onGenerate}>
                  Regenerate
                </Button>
              </>
            ) : (
              <Button size="sm" variant="secondary" icon={row.status === "failed" ? "refresh" : "sparkles"} disabled={busy || !canRun || row.status === "running"} onClick={onGenerate}>
                {row.status === "failed" ? "Retry" : score >= 100 ? "Generate" : "Generate anyway"}
              </Button>
            )}
          </div>
        </div>
      </div>
    </li>
  );
}
