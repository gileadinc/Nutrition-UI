import { authHeader } from "@/lib/auth/session";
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

/** Image generation can take a while; a dry run returns quickly and costs nothing. */
export function preview(body: PreviewRequest) {
  return apiClient.post<ImagePreview>(imageUrl("/api/admin/images/preview"), body, {
    headers: authHeader(),
    timeoutMs: body.dryRun ? 30000 : body.referenceImageBase64 || body.referenceImageUrl || body.sourceStagingKey ? 180000 : 120000,
  });
}

/** Copies the staged crops to permanent storage and updates the catalogue record's image. */
export function approve(items: ApproveItem[]) {
  return apiClient.post<unknown>(imageUrl("/api/admin/images/approve"), { items }, {
    headers: authHeader(),
    timeoutMs: 60000,
  });
}
