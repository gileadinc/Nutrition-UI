"use client";

import { useState } from "react";
import type { ImageStudioConfig, StyleOptions } from "@/lib/api/endpoints/adminImages";
import { cn } from "@/lib/utils";
import { FIELD } from "../ui";
import { choicesFor, defaultFor, labelOf, presetsOf, SELECTORS, type SelectorField } from "./styleOptions";

interface NumberSpec {
  field: "guidanceScale" | "numInferenceSteps" | "seed" | "editStrength";
  label: string;
  min: number;
  max: number;
  step: number;
  hint: string;
}

const NUMBERS: NumberSpec[] = [
  { field: "guidanceScale", label: "Guidance scale", min: 0, max: 20, step: 0.5, hint: "0–20. Higher follows the prompt more closely." },
  { field: "numInferenceSteps", label: "Inference steps", min: 1, max: 100, step: 1, hint: "1–100. More steps is slower." },
  { field: "seed", label: "Seed", min: 0, max: 2147483647, step: 1, hint: "Reuse a seed to get a similar result again." },
  { field: "editStrength", label: "Edit strength", min: 0, max: 1, step: 0.05, hint: "0–1. Only used when editing an existing photo." },
];

/**
 * The studio's look and generation controls (background, camera, plate, packaging, restaurant preset, lighting,
 * shadows, garnish, and the reproducibility numbers). Leaving a control on "Default" sends nothing for it.
 */
export function StyleOptionsPanel({
  config,
  value,
  onChange,
  disabled,
  show = ["surfaceStyle", "cameraAngle", "plateStyle", "packagingStyle", "lightingMood", "shadowStyle", "garnishLevel"],
  restaurant = true,
  advanced = true,
}: {
  config: ImageStudioConfig | null;
  value: StyleOptions;
  onChange: (next: StyleOptions) => void;
  disabled?: boolean;
  /** Which selectors to show. */
  show?: SelectorField[];
  /** Offer the restaurant-chain presets (Fast Hacks). */
  restaurant?: boolean;
  /** Offer guidance scale, steps, seed and edit strength. */
  advanced?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const set = <K extends keyof StyleOptions>(k: K, v: StyleOptions[K] | undefined) => onChange({ ...value, [k]: v });
  const presets = presetsOf(config);

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {SELECTORS.filter((s) => show.includes(s.field)).map(({ field, label, hint }) => {
        const def = defaultFor(config, field);
        return (
          <label key={field} className="block text-xs font-semibold text-text-primary">
            {label}
            <select disabled={disabled} value={value[field] ?? ""} onChange={(e) => set(field, e.target.value || undefined)} className={cn(FIELD, "mt-1")}>
              <option value="">Default{def ? ` (${labelOf({ key: def })})` : ""}</option>
              {choicesFor(config, field).map((c) => (
                <option key={c.key} value={c.key}>
                  {labelOf(c)}
                </option>
              ))}
            </select>
            {hint && <span className="mt-1 block font-normal text-text-secondary">{hint}</span>}
          </label>
        );
      })}
      {restaurant && (
        <label className="block text-xs font-semibold text-text-primary sm:col-span-2">
          Restaurant preset
          <select disabled={disabled} value={value.restaurantKey ?? ""} onChange={(e) => set("restaurantKey", e.target.value || undefined)} className={cn(FIELD, "mt-1")}>
            <option value="">Match from the Fast Hack’s restaurant</option>
            {presets.map((p) => (
              <option key={p.key} value={p.key}>
                {p.displayName ?? p.key}
                {p.packagingType ? ` · ${p.packagingType}` : ""}
              </option>
            ))}
          </select>
          <span className="mt-1 block font-normal text-text-secondary">Unbranded packaging and a camera angle that suits the chain. Chain names and logos are never drawn.</span>
        </label>
      )}
      {advanced && (
        <div className="sm:col-span-2">
          <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="text-xs font-semibold text-brand-navy underline-offset-2 hover:underline">
            {open ? "Hide" : "Show"} generation controls
          </button>
          {open && (
            <div className="mt-2 grid gap-3 sm:grid-cols-2">
              {NUMBERS.map((n) => (
                <label key={n.field} className="block text-xs font-semibold text-text-primary">
                  {n.label}
                  <input
                    type="number"
                    inputMode="decimal"
                    disabled={disabled}
                    min={n.min}
                    max={n.max}
                    step={n.step}
                    value={value[n.field] ?? ""}
                    placeholder="Default"
                    onChange={(e) => {
                      const raw = e.target.value;
                      if (raw === "") return set(n.field, undefined);
                      const num = Number(raw);
                      if (Number.isFinite(num)) set(n.field, Math.min(n.max, Math.max(n.min, n.field === "seed" || n.field === "numInferenceSteps" ? Math.round(num) : num)));
                    }}
                    className={cn(FIELD, "mt-1")}
                  />
                  <span className="mt-1 block font-normal text-text-secondary">{n.hint}</span>
                </label>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
