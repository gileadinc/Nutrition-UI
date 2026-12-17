"use client";

import { useState } from "react";
import { adminImagesApi, getErrorMessage, type ImageAssetType, type ImageEntityType } from "@/lib/api";
import type { PreviewRequest, QaMetrics } from "@/lib/api/endpoints/adminImages";
import { addImage, fileToDataUrl } from "../imageLibrary";

export interface Candidate {
  id: string;
  src: string;
  batch: number;
  option: number;
  stagingKeys: { hero?: string; feed?: string; cook_banner?: string };
  qaProof?: string;
  /** The image service's automatic checks (corners, white background, sizes). */
  qa?: QaMetrics;
  model?: string;
}

export interface Batch {
  number: number;
  /** What was asked for, shown above the batch. */
  request: string;
  at: Date;
  images: Candidate[];
}

export interface Target {
  entityId?: string;
  entityType: ImageEntityType;
  assetType: ImageAssetType;
}

export const OPTIONS_PER_RUN = 4;

/** Generation runs against the image service. A failure is shown; nothing is substituted for it. */
export function useShoot() {
  const [batches, setBatches] = useState<Batch[]>([]);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(target: Target, request: Partial<PreviewRequest>, label: string, count = OPTIONS_PER_RUN) {
    if (pending) return [];
    setPending(true);
    setError(null);
    const number = batches.length + 1;
    const results = await Promise.allSettled(
      Array.from({ length: count }, () => adminImagesApi.preview({ ...request, ...target })),
    );
    const images: Candidate[] = [];
    let failure = "";
    for (const r of results) {
      if (r.status === "rejected") {
        failure = getErrorMessage(r.reason);
        continue;
      }
      const src = r.value.urls?.hero ?? r.value.urls?.feed;
      if (!src || !r.value.stagingKeys) {
        failure = "The image service returned no image. Try again.";
        continue;
      }
      images.push({
        id: `${number}-${images.length + 1}-${Date.now()}`,
        src,
        batch: number,
        option: images.length + 1,
        stagingKeys: r.value.stagingKeys,
        qaProof: r.value.urls?.qa_proof,
        qa: r.value.qaMetrics,
        model: r.value.usedModelKey,
      });
    }
    if (images.length) setBatches((prev) => [...prev, { number, request: label, at: new Date(), images }]);
    if (failure) setError(images.length ? `${count - images.length} of ${count} options failed: ${failure}` : failure);
    setPending(false);
    return images;
  }

  return { batches, pending, error, setError, run, reset: () => setBatches([]) };
}

/** Copies a generated photo into this browser's media library. Staged links expire, so the file itself is kept. */
export async function saveToLibrary(src: string, title: string) {
  let blob: Blob;
  try {
    blob = await (await fetch(src)).blob();
  } catch {
    throw new Error("The photo couldn’t be copied here. Open it full size, download it, then upload it to the library.");
  }
  const data = await fileToDataUrl(new File([blob], "generated", { type: blob.type || "image/jpeg" }));
  const { error } = addImage({ source: "generated", src: data, alt: title, title });
  if (error) throw new Error(error);
}
