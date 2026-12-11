import { authHeader } from "@/lib/auth/session";
import { ApiError } from "../ApiError";
import { apiClient } from "../client";
import { imageUrl } from "./aiBase";

/** AI image studio (`/api/admin/images/*`). Admin accounts only. Flow: preview → review → approve. */

export type ImageEntityType = "recipe" | "fast_hack";
export type ImageAssetType = "dish_hero" | "fast_hack" | "feed_card" | "onboarding";

export interface ImageModel {
  key: string;
  label?: string;
  description?: string;
  configured?: boolean;
  [k: string]: unknown;
}

export interface ImageStudioConfig {
  config: { activeModelKey?: string; fallbackModelKey?: string; [k: string]: unknown };
  models: ImageModel[];
  lockedGuardrails?: string[];
}

export interface PreviewRequest {
  /** Optional when `customPrompt` is given. */
  entityId?: string;
  entityType?: ImageEntityType;
  title?: string;
  assetType: ImageAssetType;
  /** Overrides the default model for this one image (see `getConfig().models`). */
  modelKey?: string;
  /** Full prompt string; bypasses the built-in template. */
  customPrompt?: string;
  customNegativePrompt?: string;
  /** Reference photo: a data URI / raw base64 (max 10 MB) or an https URL. Routes to image-to-image. */
  referenceImageBase64?: string;
  referenceImageUrl?: string;
  /** Edit a previous result: pass its `stagingKeys.hero` (or `.feed`). */
  sourceStagingKey?: string;
  /** Image-to-image strength, 0.0–1.0. */
  editStrength?: number;
  dryRun?: boolean;
}

export type PreviewMode = "template" | "custom" | "reference" | "edit" | (string & {});

export interface ImagePreview {
  /** Crops (1h expiring S3 links): hero 1206×905, feed 1206×1206, cook_banner 1086×517, qa_proof. */
  urls?: { hero?: string; feed?: string; cook_banner?: string; qa_proof?: string };
  qaMetrics?: Record<string, unknown>;
  usedModelKey?: string;
  mode?: PreviewMode;
  promptSource?: string;
  /** S3 keys the approve step needs. */
  stagingKeys?: { hero?: string; feed?: string; cook_banner?: string };
  /** Dry run only: the compiled prompt, aspect ratio and model that would be used. */
  prompt?: string;
  aspectRatio?: string;
  [k: string]: unknown;
}

export interface ApproveItem {
  entityType: ImageEntityType;
  entityId: string;
  stagingKeys: { hero?: string; cook_banner?: string; feed?: string };
}

export interface BatchItem extends Omit<PreviewRequest, "dryRun"> {}

export function resetConfig() {
  return apiClient.post<ImageStudioConfig>(imageUrl("/api/admin/images/config/reset"), {}, { headers: authHeader() });
}

/** 1–10 items, each with the same options as `preview`. */
export function generateBatch(items: BatchItem[]) {
  return apiClient.post<unknown>(imageUrl("/api/admin/images/generate-batch"), { items }, {
    headers: authHeader(),
    timeoutMs: 300000,
  });
}

export function getConfig() {
  return apiClient.get<ImageStudioConfig>(imageUrl("/api/admin/images/config"), { headers: authHeader() });
}

export function updateConfig(body: { activeModelKey?: string; fallbackModelKey?: string }) {
  return apiClient.put<ImageStudioConfig>(imageUrl("/api/admin/images/config"), body, { headers: authHeader() });
}

/** Response to a request sent with `asyncJob: true` (HTTP 202). */
interface ImageJobAccepted {
  jobId: string;
  status: "queued" | (string & {});
  statusUrl?: string;
}

interface ImageJobStatus {
  jobId?: string;
  status: "queued" | "running" | "done" | "failed" | (string & {});
  /** Same shape as the old synchronous preview response. */
  result?: ImagePreview;
  error?: { detail?: string; message?: string } | string;
}

const JOB_POLL_INTERVAL_MS = 3000;
/** Give up waiting after this long (the slowest models take ~40s). */
const JOB_MAX_WAIT_MS = 5 * 60 * 1000;
/** Tolerated consecutive failed status checks (network blips) before giving up. */
const JOB_MAX_POLL_ERRORS = 3;

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

function jobErrorMessage(error: ImageJobStatus["error"]): string {
  if (typeof error === "string" && error.trim()) return error;
  if (error && typeof error === "object") return error.detail || error.message || "Image generation failed. Try again.";
  return "Image generation failed. Try again.";
}

/** Polls `GET /api/admin/images/jobs/{jobId}` every 3s until the job is done or has failed. */
async function waitForJob(jobId: string): Promise<ImagePreview> {
  const startedAt = Date.now();
  let pollErrors = 0;
  while (Date.now() - startedAt < JOB_MAX_WAIT_MS) {
    await sleep(JOB_POLL_INTERVAL_MS);
    let job: ImageJobStatus;
    try {
      job = await apiClient.get<ImageJobStatus>(imageUrl(`/api/admin/images/jobs/${encodeURIComponent(jobId)}`), {
        headers: authHeader(),
        timeoutMs: 20000,
      });
    } catch (e) {
      // A dropped connection or timeout on one poll doesn't mean the job failed; real API errors (404, 403…) do.
      const transient = e instanceof ApiError && (e.kind === "network" || e.kind === "timeout");
      if (transient && ++pollErrors < JOB_MAX_POLL_ERRORS) continue;
      throw e;
    }
    pollErrors = 0;
    if (job.status === "done") {
      if (!job.result) throw new ApiError("The image service finished but returned no result. Try again.", { kind: "parse" });
      return job.result;
    }
    if (job.status === "failed") throw new ApiError(jobErrorMessage(job.error), { kind: "api", details: job });
  }
  throw new ApiError("Image generation is taking longer than expected. Try again in a moment.", { kind: "timeout" });
}

/**
 * Generates an image. Some models (the OpenAI ones, ~40s) outlast the API's 30s limit, so the request is
 * sent as a background job (`asyncJob: true` → 202 `{ jobId }`) and polled until it resolves, for every
 * model. Resolves with the same shape the old synchronous endpoint returned.
 * A dry run returns quickly and costs nothing, so it stays synchronous.
 */
export async function preview(body: PreviewRequest): Promise<ImagePreview> {
  if (body.dryRun) {
    return apiClient.post<ImagePreview>(imageUrl("/api/admin/images/preview"), body, {
      headers: authHeader(),
      timeoutMs: 30000,
    });
  }
  const accepted = await apiClient.post<ImageJobAccepted | ImagePreview>(
    imageUrl("/api/admin/images/preview"),
    { ...body, asyncJob: true },
    { headers: authHeader(), timeoutMs: 30000 },
  );
  // An older deployment that ignores `asyncJob` answers with the finished preview directly.
  if (!accepted || typeof (accepted as ImageJobAccepted).jobId !== "string") return accepted as ImagePreview;
  return waitForJob((accepted as ImageJobAccepted).jobId);
}

/** Copies the staged crops to permanent storage and updates the catalogue record's image. */
export function approve(items: ApproveItem[]) {
  return apiClient.post<unknown>(imageUrl("/api/admin/images/approve"), { items }, {
    headers: authHeader(),
    timeoutMs: 60000,
  });
}
