"use client";

import { Icon } from "@/components/Icon";
import type { QaMetrics } from "@/lib/api/endpoints/adminImages";
import { cn } from "@/lib/utils";

type Check = { label: string; ok: boolean | undefined; hint: string };

function checksOf(qa: QaMetrics): Check[] {
  return [
    { label: "Top-left corner clear", ok: qa.topLeftCornerClear, hint: "Keeps the “Fits” badge legible" },
    { label: "Top-right corner clear", ok: qa.topRightCornerClear, hint: "Keeps the save heart legible" },
    { label: "Pure white background", ok: qa.pureWhiteBackground, hint: "Only applies to the pure white surface" },
    { label: "White edges verified", ok: qa.whiteEdgeVerified, hint: "All four corner pixels are #FFFFFF" },
  ];
}

const sizes = (qa: QaMetrics): [string, string][] =>
  [
    ["Hero", qa.heroResolution],
    ["Feed card", qa.feedResolution],
    ["Cook banner", qa.cookBannerResolution],
  ].filter((r): r is [string, string] => typeof r[1] === "string");

/**
 * The automated checks on a generated image. A failed check doesn't block anything: an admin can still look
 * at the QA proof and approve, e.g. when a textured stone corner trips the white-corner check.
 */
export function QaChecks({ qa, className }: { qa: QaMetrics | undefined; className?: string }) {
  if (!qa) return null;
  const checks = checksOf(qa).filter((c) => c.ok !== undefined);
  const dims = sizes(qa);
  if (checks.length === 0 && dims.length === 0 && qa.overallQaPass === undefined) return null;
  return (
    <div className={cn("rounded-xl border border-border-default bg-white p-3", className)}>
      <p className="flex items-center gap-1.5 text-xs font-semibold text-brand-navy">
        {qa.overallQaPass !== undefined && (
          <Icon name={qa.overallQaPass ? "checkCircle" : "alert"} size={14} color={qa.overallQaPass ? "var(--color-positive-ink)" : "var(--color-status-over)"} />
        )}
        {qa.overallQaPass === undefined ? "Image checks" : qa.overallQaPass ? "Passed the automatic checks" : "Needs a look: an automatic check failed"}
      </p>
      {checks.length > 0 && (
        <ul className="mt-2 grid gap-1 sm:grid-cols-2">
          {checks.map((c) => (
            <li key={c.label} className="flex items-start gap-1.5 text-[11px] text-text-secondary">
              <span aria-hidden className={cn("mt-px font-bold", c.ok ? "text-positive-ink" : "text-error-ink")}>
                {c.ok ? "✓" : "✕"}
              </span>
              <span>
                <span className="font-semibold text-text-primary">{c.label}</span>
                <span className="sr-only">{c.ok ? ": passed" : ": failed"}</span>
                <span className="block">{c.hint}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
      {dims.length > 0 && <p className="mt-2 text-[11px] text-text-secondary">{dims.map(([k, v]) => `${k} ${v}`).join(" · ")}</p>}
      {qa.overallQaPass === false && <p className="mt-1 text-[11px] text-text-secondary">Open the QA proof to see the safe margins, then decide whether to use it.</p>}
    </div>
  );
}
