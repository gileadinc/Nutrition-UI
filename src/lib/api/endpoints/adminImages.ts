import { authHeader } from "@/lib/auth/session";
import { apiClient } from "../client";
import { aiUrl } from "./aiBase";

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
  entityId: string;
  entityType: ImageEntityType;
  assetType: ImageAssetType;
  dryRun?: boolean;
}

export interface ImagePreview {
  /** Crops (1h expiring S3 links): hero 1206×905, feed 1206×1206, cook_banner 1086×517, qa_proof. */
  urls?: { hero?: string; feed?: string; cook_banner?: string; qa_proof?: string };
  qaMetrics?: Record<string, unknown>;
  usedModelKey?: string;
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

export function getConfig() {
  return apiClient.get<ImageStudioConfig>(aiUrl("/api/admin/images/config"), { headers: authHeader() });
}

export function updateConfig(body: { activeModelKey?: string; fallbackModelKey?: string }) {
  return apiClient.put<ImageStudioConfig>(aiUrl("/api/admin/images/config"), body, { headers: authHeader() });
}

/** Image generation can take a while; a dry run returns quickly and costs nothing. */
export function preview(body: PreviewRequest) {
  return apiClient.post<ImagePreview>(aiUrl("/api/admin/images/preview"), body, {
    headers: authHeader(),
    timeoutMs: body.dryRun ? 30000 : 120000,
  });
}

/** Copies the staged crops to permanent storage and updates the catalogue record's image. */
export function approve(items: ApproveItem[]) {
  return apiClient.post<unknown>(aiUrl("/api/admin/images/approve"), { items }, {
    headers: authHeader(),
    timeoutMs: 60000,
  });
}
