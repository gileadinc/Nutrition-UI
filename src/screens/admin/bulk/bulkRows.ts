import type { RestaurantPreset } from "@/lib/api/endpoints/adminImages";
import { angleFromPreset, resolveBrief, type BriefKind, type BriefResult, type FoodAngle } from "../studio/studioBrief";
import { matchPreset } from "../studio/studioSession";
import type { ImportCandidate } from "./documentReader";

/** One dish in a bulk run: what to shoot, what's known about it, and where its generation stands. */
export interface BulkRow {
  id: string;
  /** Position in the file (1-based), kept so a row can be found again after sorting. */
  n: number;
  name: string;
  /** A restaurant preset key, or the chain name as the file wrote it. */
  chain: string;
  details: string;
  kind: BriefKind;
  /** Chosen by hand when neither the dish nor the restaurant decides the camera. */
  angle?: FoodAngle;
  status: "pending" | "running" | "done" | "failed";
  error?: string;
  result?: { src: string; keys?: { hero?: string; feed?: string; cook_banner?: string }; qa?: Record<string, unknown>; qaProof?: string; model?: string };
}

export const MAX_ROWS = 100;

/** Quote-aware CSV: commas and line breaks inside "quotes" belong to the cell, and "" is a quote. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const src = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          cell += '"';
          i++;
        } else quoted = false;
      } else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") {
      row.push(cell.trim());
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && src[i + 1] === "\n") i++;
      row.push(cell.trim());
      cell = "";
      if (row.some((c) => c)) rows.push(row);
      row = [];
    } else cell += ch;
  }
  row.push(cell.trim());
  if (row.some((c) => c)) rows.push(row);
  return rows;
}

const pick = (rec: Record<string, string>, ...keys: string[]) => keys.map((k) => rec[k]).find((v) => v && v.trim())?.trim() ?? "";

const kindOf = (raw: string, fallback: BriefKind): BriefKind => {
  const v = raw.toLowerCase().replace(/[\s-]+/g, "_");
  if (/^(recipe|home_cook|home_cooked|home)$/.test(v)) return "recipe";
  if (/^(fast_hack|restaurant|fast_food|qsr)$/.test(v)) return "fast_hack";
  return fallback;
};

const angleOf = (raw: string): FoodAngle | undefined => (raw ? angleFromPreset(raw.trim()) : undefined);

/** Rows from a CSV with a header: `item_name`/`dish_name`, `category`/`chain_slug`, `visual_description`/`ingredients_list`, optional `dish_type`, `camera_angle`. */
export function rowsFromCsv(text: string, fallbackKind: BriefKind): { rows: BulkRow[]; truncated: boolean; error?: string } {
  const table = parseCsv(text);
  if (table.length < 2) return { rows: [], truncated: false, error: "That file has no data rows. The first line should be the column names." };
  const headers = table[0].map((h) => h.toLowerCase().replace(/\s+/g, "_"));
  if (!headers.some((h) => ["item_name", "dish_name", "name", "title"].includes(h))) {
    return { rows: [], truncated: false, error: "No item_name (or dish_name) column found. Use the sample CSV as a starting point." };
  }
  const body = table.slice(1);
  const rows = body.slice(0, MAX_ROWS).map((cells, i): BulkRow => {
    const rec: Record<string, string> = {};
    headers.forEach((h, j) => (rec[h] = cells[j] ?? ""));
    return {
      id: `row-${i + 1}`,
      n: i + 1,
      name: pick(rec, "item_name", "dish_name", "name", "title"),
      chain: pick(rec, "category", "chain_slug", "restaurant", "chain"),
      details: pick(rec, "visual_description", "ingredients_list", "ingredients", "description"),
      kind: kindOf(pick(rec, "dish_type", "mode", "type"), fallbackKind),
      angle: angleOf(pick(rec, "camera_angle")),
      status: "pending",
    };
  });
  return { rows: rows.filter((r) => r.name), truncated: body.length > MAX_ROWS };
}

const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

/** Rows from a document read in the browser (PDF text layer or OCR). A person checks every one before anything is generated. */
export function rowsFromCandidates(candidates: ImportCandidate[], kind: BriefKind): BulkRow[] {
  const value = (c: ImportCandidate, ...fields: string[]) => fields.map((f) => c.fields.find((x) => x.field === f)?.value.trim()).find(Boolean) ?? "";
  return candidates.slice(0, MAX_ROWS).map((c, i) => ({
    id: `row-${i + 1}`,
    n: i + 1,
    name: clip(value(c, "title", "name"), 120),
    chain: "",
    details: clip(value(c, "ingredients", "whatToOrder", "description").split("\n").filter(Boolean).join(", "), 300),
    kind,
    status: "pending" as const,
  }));
}

export function sampleCsv(): string {
  return [
    "item_name,category,visual_description,dish_type,camera_angle",
    'Crispy Chicken Sandwich,Chick-fil-A,"Toasted brioche bun, pressure-cooked chicken breast, two dill pickles",fast_hack,eye_level_0deg',
    'Carnitas Burrito Bowl,Chipotle,"Cilantro-lime rice, black beans, braised pork carnitas, tomato salsa, guacamole",fast_hack,overhead_90deg',
    'Lemon Herb Salmon,,"Salmon fillet, quinoa, blistered tomatoes, asparagus",recipe,overhead_90deg',
    "",
  ].join("\n");
}

export interface RowCheck {
  /** 0–100: how much of what the studio needs the row already has. */
  score: number;
  level: "ready" | "review";
  guidance: string;
  brief: BriefResult;
  preset?: RestaurantPreset;
}

/** What the studio would do with this row, and what is still missing. Only a complete row is "ready". */
export function checkRow(row: Pick<BulkRow, "name" | "chain" | "details" | "kind" | "angle">, presets: RestaurantPreset[]): RowCheck {
  const preset = row.kind === "fast_hack" ? matchPreset(presets, row.chain) : undefined;
  const brief = resolveBrief({
    kind: row.kind,
    text: row.details ? `${row.name} — ${row.details}` : row.name,
    restaurant: preset?.displayName?.replace(/\s+Style$/i, "") ?? (row.chain || undefined),
    presetAngle: row.angle ?? angleFromPreset(preset?.defaultCameraAngle),
  });
  const gaps: string[] = [];
  let score = 0;
  if (row.name.trim().length >= 3) score += 10;
  else gaps.push("a dish name");
  if (row.kind === "recipe" || preset) score += 40;
  else gaps.push(row.chain ? `a restaurant the studio knows (“${row.chain}” isn’t one)` : "a restaurant");
  if (row.details.trim().length >= 12) score += 20;
  else if (row.details.trim().length >= 4) score += 10;
  else gaps.push("what should be visible (12+ characters)");
  if ("brief" in brief) score += 30;
  else if (brief.missing === "form") gaps.push("a camera angle (overhead or eye level)");
  else if (brief.missing === "ingredients") gaps.push("the ingredients that should be visible");
  else gaps.push("a dish name");
  const ready = gaps.length === 0 && "brief" in brief;
  return {
    score: Math.min(100, score),
    level: ready ? "ready" : "review",
    guidance: ready ? `Ready to generate${preset ? ` for ${(preset.displayName ?? preset.key).replace(/\s+Style$/i, "")}` : ""}.` : `Needs ${gaps.join(", ")}.`,
    brief,
    preset,
  };
}

/** Rows that need a look come first, the biggest gaps at the top. */
export function prioritize<T extends { n: number }>(rows: T[], scoreOf: (row: T) => number): T[] {
  return [...rows].sort((a, b) => {
    const sa = scoreOf(a);
    const sb = scoreOf(b);
    const aReady = sa >= 100 ? 1 : 0;
    const bReady = sb >= 100 ? 1 : 0;
    return aReady - bReady || sa - sb || a.n - b.n;
  });
}

/** Runs `worker` over `items` with at most `limit` in flight, stopping to start new ones once `stopped()` is true. */
export async function runPool<T>(items: T[], limit: number, worker: (item: T) => Promise<void>, stopped: () => boolean = () => false): Promise<void> {
  let next = 0;
  const lane = async () => {
    while (next < items.length && !stopped()) {
      const item = items[next++];
      await worker(item);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, lane));
}
