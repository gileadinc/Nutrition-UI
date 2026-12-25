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

/** A selector value: its API `key` and a label for people. */
export interface StudioChoice {
  key: string;
  label?: string;
}

/** A restaurant-chain preset (`restaurantKey`): unbranded packaging and a default camera angle. */
export interface RestaurantPreset {
  key: string;
  displayName?: string;
  defaultCameraAngle?: string;
  packagingType?: string;
}

export interface ImageStudioConfig {
  config: { activeModelKey?: string; fallbackModelKey?: string; [k: string]: unknown };
  models: ImageModel[];
  lockedGuardrails?: string[];
  cameraAngles?: StudioChoice[];
  restaurantPresets?: RestaurantPreset[];
  /** Valid keys for each style selector (`surfaceStyle`, `plateStyle`, …); the exact shape is the backend's. */
  amendmentOptions?: Record<string, unknown>;
  [k: string]: unknown;
}

/** Studio look and generation controls. All optional: the backend uses its defaults for what's left out. */
export interface StyleOptions {
  surfaceStyle?: string;
  cameraAngle?: string;
  plateStyle?: string;
  packagingStyle?: string;
  /** One of `restaurantPresets`; auto-matched from a Fast Hack's restaurant when left out. */
  restaurantKey?: string;
  lightingMood?: string;
  shadowStyle?: string;
  garnishLevel?: string;
  /** 0–20 */
  guidanceScale?: number;
  /** 1–100 */
  numInferenceSteps?: number;
  /** 0–2147483647 */
  seed?: number;
  /** Image-to-image strength, 0.0–1.0. */
  editStrength?: number;
}

/** Automated checks on a generated image (guide §6). */
export interface QaMetrics {
  heroResolution?: string;
  feedResolution?: string;
  cookBannerResolution?: string;
  topLeftCornerClear?: boolean;
  topRightCornerClear?: boolean;
  pureWhiteBackground?: boolean;
  whiteEdgeVerified?: boolean;
  overallQaPass?: boolean;
  [k: string]: unknown;
}

export interface PreviewRequest extends StyleOptions {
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
  dryRun?: boolean;
}

export type PreviewMode = "template" | "custom" | "reference" | "edit" | (string & {});

export interface ImagePreview {
  /** Crops (1h expiring S3 links): hero 1206×905, feed 1206×1206, cook_banner 1086×517, qa_proof. */
  urls?: { hero?: string; feed?: string; cook_banner?: string; qa_proof?: string };
  qaMetrics?: QaMetrics;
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

interface ImageJobStatus<R = ImagePreview> {
  jobId?: string;
  status: "queued" | "running" | "done" | "failed" | (string & {});
  /** Same shape as the old synchronous response of the endpoint that started the job. */
  result?: R;
  error?: { detail?: string; message?: string } | string;
}

const JOB_POLL_INTERVAL_MS = 2500;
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

/** Polls `GET /api/admin/images/jobs/{jobId}` every 2.5s until the job is done or has failed. */
async function waitForJob<R = ImagePreview>(jobId: string): Promise<R> {
  const startedAt = Date.now();
  let pollErrors = 0;
  while (Date.now() - startedAt < JOB_MAX_WAIT_MS) {
    await sleep(JOB_POLL_INTERVAL_MS);
    let job: ImageJobStatus<R>;
    try {
      job = await apiClient.get<ImageJobStatus<R>>(imageUrl(`/api/admin/images/jobs/${encodeURIComponent(jobId)}`), {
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
 */
export async function preview(body: PreviewRequest): Promise<ImagePreview> {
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

/* ------------------------------------------------------------------ Conversational chat */

export interface ChatRequest {
  /** Omit on the first turn; then `entityType` + `entityId` start the session from a catalogue item. */
  sessionId?: string;
  entityType?: ImageEntityType;
  entityId?: string;
  /** Plain-English instruction ("Add a light drizzle of maple syrup on top"). */
  message: string;
  /**
   * Branch from this earlier turn instead of the latest. Layout changes (angle, backdrop) also
   * start a fresh variant from the intact base brief.
   */
  baseTurnIndex?: number;
  assetType?: ImageAssetType;
  modelKey?: string;
  /** Edit the current image or make a fresh one; `auto` (the default) lets the server decide. */
  mode?: ChatMode;
  aspectRatio?: ChatAspectRatio;
  surfaceStyle?: string;
  cameraAngle?: string;
  restaurantKey?: string;
  /** Keep this turn's restaurant look or packaging guidance in the restaurant library. */
  saveToRestaurantLibrary?: boolean;
  referenceImageBase64?: string;
  referenceImageUrl?: string;
  /** Edit an image made outside this conversation: pass its `stagingKeys.hero` (or `.feed`). */
  sourceStagingKey?: string;
  editStrength?: number;
  guidanceScale?: number;
  numInferenceSteps?: number;
  seed?: number;
}

export type ChatMode = "auto" | "edit" | "generate";
export type ChatAspectRatio = "1:1" | "4:5" | "4:3";

/** One turn of a chat session. Field names beyond the documented ones are read defensively. */
export interface ChatTurn {
  turnIndex: number;
  urls?: ImagePreview["urls"];
  stagingKeys?: ImagePreview["stagingKeys"];
  qaMetrics?: QaMetrics;
  assistantReply?: string;
  usedModelKey?: string;
  [k: string]: unknown;
}

export interface ChatResult extends ChatTurn {
  sessionId: string;
  /** Every turn so far, for rebuilding the thread. */
  turns?: ChatTurn[];
}

export interface ChatSession {
  sessionId: string;
  entityType?: ImageEntityType;
  entityId?: string;
  turns?: ChatTurn[];
  [k: string]: unknown;
}

/** Sends one chat turn as a background job (generation outlasts the API's 30s limit) and waits for it. */
export async function chat(body: ChatRequest): Promise<ChatResult> {
  const accepted = await apiClient.post<ImageJobAccepted | ChatResult>(
    imageUrl("/api/admin/images/chat"),
    { ...body, asyncJob: true },
    { headers: authHeader(), timeoutMs: 30000 },
  );
  if (!accepted || typeof (accepted as ImageJobAccepted).jobId !== "string") return accepted as ChatResult;
  return waitForJob<ChatResult>((accepted as ImageJobAccepted).jobId);
}

/** Reloads a session's history, e.g. after a page refresh. */
export function getChatSession(sessionId: string) {
  return apiClient.get<ChatSession>(imageUrl(`/api/admin/images/chat/${encodeURIComponent(sessionId)}`), {
    headers: authHeader(),
  });
}
