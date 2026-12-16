"use client";

import { useSyncExternalStore } from "react";
import { adminApi, getErrorMessage, type AdminPayload } from "@/lib/api";
import { LOW_CONFIDENCE, readDocument, type ImportCandidate, type ImportKind, type ReadStage } from "./documentReader";

export interface ImportJob {
  id: string;
  fileName: string;
  kind: ImportKind;
  status: "extracting" | "extracted" | "committed" | "failed";
  stage?: ReadStage;
  progress?: number;
  pages?: number;
  candidates: ImportCandidate[];
  /** The drafts made from this file. */
  drafts: { id: string; title: string }[];
  failure?: string;
  updatedAt: string;
}

const KEY = "forkthis.admin.imports";
const EMPTY: ImportJob[] = [];
let jobs: ImportJob[] | null = null;
const listeners = new Set<() => void>();

function load(): ImportJob[] {
  if (jobs) return jobs;
  try {
    const stored = JSON.parse(localStorage.getItem(KEY) ?? "[]") as ImportJob[];
    // A file can't be re-read after a reload: the browser no longer holds it.
    jobs = stored.map((j) =>
      j.status === "extracting" ? { ...j, status: "failed", failure: "Reading was interrupted. Add the file again." } : j,
    );
  } catch {
    jobs = [];
  }
  return jobs;
}

function write(next: ImportJob[]) {
  jobs = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next.slice(0, 20)));
  } catch {
    // Storage full or blocked: the list still works until the page closes.
  }
  listeners.forEach((l) => l());
}

const patch = (id: string, change: Partial<ImportJob>) =>
  write(load().map((j) => (j.id === id ? { ...j, ...change, updatedAt: new Date().toISOString() } : j)));

export function useImportJobs(): ImportJob[] {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    load,
    () => EMPTY,
  );
}

export function addFile(file: File, kind: ImportKind) {
  const id = `import-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  write([
    { id, fileName: file.name, kind, status: "extracting", candidates: [], drafts: [], updatedAt: new Date().toISOString() },
    ...load(),
  ]);
  void readDocument(file, kind, (progress, stage) => patch(id, { progress, stage }))
    .then(({ candidates, pages }) => patch(id, { status: "extracted", candidates, pages }))
    .catch((err) => patch(id, { status: "failed", failure: getErrorMessage(err) }));
}

export const removeJob = (id: string) => write(load().filter((j) => j.id !== id));

export function updateCandidate(
  jobId: string,
  candidateId: string,
  change: { selected?: boolean; field?: string; value?: string },
) {
  const job = load().find((j) => j.id === jobId);
  if (!job) return;
  patch(jobId, {
    candidates: job.candidates.map((c) =>
      c.id !== candidateId
        ? c
        : {
            ...c,
            selected: change.selected ?? c.selected,
            fields: c.fields.map((f) =>
              f.field === change.field
                ? { ...f, value: change.value ?? "", confidence: Math.max(f.confidence, LOW_CONFIDENCE) }
                : f,
            ),
          },
    ),
  });
}

/** A second item found in the same page: a blank copy to fill in from the source text. */
export function addCandidate(jobId: string, afterId: string) {
  const job = load().find((j) => j.id === jobId);
  const source = job?.candidates.find((c) => c.id === afterId);
  if (!job || !source) return;
  const blank: ImportCandidate = {
    ...source,
    id: `item-${Date.now()}`,
    fields: source.fields.map((f) => ({ ...f, value: "", confidence: 0 })),
  };
  patch(jobId, { candidates: [...job.candidates, blank] });
}

export const valueOf = (c: ImportCandidate, field: string) => c.fields.find((f) => f.field === field)?.value.trim() ?? "";

/** What a selected item still needs before the API will accept it. */
export function missingFor(kind: ImportKind, c: ImportCandidate, restaurantId: string): string[] {
  const need = kind === "restaurants" ? ["name"] : ["title", "description"];
  const missing = need.filter((f) => !valueOf(c, f)).map((f) => `a ${f}`);
  if (kind === "fast-hacks" && !restaurantId) missing.push("a restaurant");
  return missing;
}

const lines = (v: string) => v.split("\n").map((l) => l.trim()).filter(Boolean);
const numbers = (c: ImportCandidate): AdminPayload =>
  Object.fromEntries(
    ["calories", "protein", "carbs", "fat"]
      .filter((k) => valueOf(c, k) && Number.isFinite(Number(valueOf(c, k))))
      .map((k) => [k, Number(valueOf(c, k))]),
  );

async function createDraft(
  kind: ImportKind,
  c: ImportCandidate,
  restaurant: { id: string; name: string },
  category: string,
) {
  if (kind === "restaurants") {
    const name = valueOf(c, "name");
    const summary = valueOf(c, "summary");
    const made = await adminApi.create("restaurants", { name, ...(summary ? { summary } : {}), status: "DRAFT" });
    return { id: made.id, title: name };
  }
  const title = valueOf(c, "title");
  const description = valueOf(c, "description");
  if (kind === "recipes") {
    const made = await adminApi.create("recipes", {
      title,
      description,
      category,
      ingredients: lines(valueOf(c, "ingredients")),
      steps: lines(valueOf(c, "steps")),
      ...numbers(c),
      status: "DRAFT",
    });
    return { id: made.id, title };
  }
  // A Fast Hack's order and nutrition are kept on its menu item.
  const menu = await adminApi.create("menu-items", {
    restaurantId: restaurant.id,
    restaurantName: restaurant.name,
    name: title,
    description,
    whatToOrder: lines(valueOf(c, "whatToOrder")),
    ...numbers(c),
    status: "DRAFT",
  });
  const made = await adminApi.create("fast-hacks", {
    title,
    description,
    outcome: description,
    restaurantId: restaurant.id,
    menuItemId: menu.id,
    status: "DRAFT",
  });
  return { id: made.id, title };
}

/** Creates a draft for each selected item. Items that fail stay in the file so they can be retried. */
export async function commitJob(jobId: string, restaurant: { id: string; name: string }, category: string) {
  const job = load().find((j) => j.id === jobId);
  if (!job) return { made: 0, error: null as string | null };
  const drafts = [...job.drafts];
  const left: ImportCandidate[] = [];
  let error: string | null = null;
  let made = 0;
  for (const c of job.candidates) {
    if (!c.selected) continue;
    try {
      drafts.push(await createDraft(job.kind, c, restaurant, category));
      made += 1;
    } catch (err) {
      left.push(c);
      error = getErrorMessage(err);
    }
  }
  patch(jobId, { drafts, candidates: left, status: left.length ? "extracted" : "committed" });
  return { made, error };
}
