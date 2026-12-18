"use client";

import { useMemo, useState } from "react";
import type { RestaurantPreset } from "@/lib/api/endpoints/adminImages";
import { Button, Input, Select } from "../primitives";
import { StudioModal } from "./StudioModal";
import { angleFromPreset, COMPOSITION_VARIANTS, compileStudioPrompt, type FoodAngle, type VisualBrief } from "./studioBrief";
import { PRESETS } from "./studioData";

interface Row {
  key: string;
  name: string;
  angle?: FoodAngle;
  packaging?: string;
}

/** A read-only look at the prompt the Studio would send for a restaurant or a recipe. It never calls the image service. */
export function RestaurantPrompts({
  presets,
  onUse,
  onClose,
}: {
  presets: RestaurantPreset[];
  /** Load the restaurant into the studio's composer. */
  onUse?: (restaurantKey: string, dish: string) => void;
  onClose: () => void;
}) {
  const rows: Row[] = useMemo(() => {
    if (presets.length > 0) {
      return presets.map((p) => ({ key: p.key, name: (p.displayName ?? p.key).replace(/\s+Style$/i, ""), angle: angleFromPreset(p.defaultCameraAngle), packaging: p.packagingType }));
    }
    // The studio config hasn't loaded: show the packaging notes bundled with the console instead.
    return PRESETS.map((p) => ({ key: "", name: p.name, packaging: p.packaging }));
  }, [presets]);

  const [view, setView] = useState<"fast_hack" | "recipe">("fast_hack");
  const [search, setSearch] = useState("");
  const [pick, setPick] = useState(rows[0]?.name ?? "");
  const [dish, setDish] = useState("");
  const [angle, setAngle] = useState<"" | FoodAngle>("");
  const [variant, setVariant] = useState(0);
  const [copied, setCopied] = useState("");

  const list = rows.filter((r) => r.name.toLowerCase().includes(search.trim().toLowerCase()));
  const selected = rows.find((r) => r.name === pick) ?? list[0];
  const camera: FoodAngle = angle || (view === "fast_hack" ? (selected?.angle ?? "eye_level_0deg") : "overhead_90deg");
  const dishName = dish.trim() || (view === "recipe" ? "Lemon-herb salmon with quinoa" : "Signature item");
  const brief: VisualBrief =
    view === "recipe"
      ? { kind: "recipe", dish: dishName, visibleDetails: "", cameraAngle: camera, background: "#FFFFFF", vessel: "plain_dishware" }
      : { kind: "fast_hack", dish: dishName, restaurant: selected?.name, visibleDetails: "", cameraAngle: camera, background: "#FFFFFF", vessel: "clear_unbranded_packaging" };
  const prompt = compileStudioPrompt(brief, variant);

  return (
    <StudioModal title="Restaurant prompts" icon="restaurantMenu" onClose={onClose} size="lg" initialFocus="#restaurant-prompt-search">
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-5">
        <p className="text-sm text-text-secondary">
          Read-only. This previews the prompt the studio compiles from a restaurant’s preset and a dish name; it doesn’t generate an image. Chain names and logos are never drawn.
        </p>
        <div role="group" aria-label="Prompt type" className="flex gap-2">
          {(["fast_hack", "recipe"] as const).map((k) => (
            <button
              key={k}
              type="button"
              aria-pressed={view === k}
              onClick={() => {
                setView(k);
                setCopied("");
              }}
              className="rounded-full border border-border-default px-3 py-1.5 text-sm font-semibold text-brand-navy aria-pressed:border-[var(--admin-selected)] aria-pressed:bg-[var(--admin-selected)] aria-pressed:text-white"
            >
              {k === "fast_hack" ? "Fast Hacks" : "Recipe rules"}
            </button>
          ))}
        </div>

        <div className="grid min-w-0 gap-5 md:grid-cols-[minmax(0,16rem)_minmax(0,1fr)]">
          <div className="min-w-0 space-y-2">
            {view === "fast_hack" ? (
              <>
                <label htmlFor="restaurant-prompt-search" className="block text-sm font-semibold text-text-primary">
                  Find a restaurant
                </label>
                <Input id="restaurant-prompt-search" value={search} onChange={(e) => { setSearch(e.target.value); setCopied(""); }} placeholder="Search restaurants" />
                <ul className="max-h-80 space-y-1 overflow-auto" aria-label="Restaurants">
                  {list.map((r) => (
                    <li key={r.name}>
                      <button
                        type="button"
                        aria-pressed={r.name === selected?.name}
                        onClick={() => {
                          setPick(r.name);
                          setCopied("");
                        }}
                        className="w-full rounded-lg border border-border-default p-2 text-left text-sm aria-pressed:border-[var(--admin-selected)] aria-pressed:bg-[var(--admin-icon-well)]"
                      >
                        <span className="block font-semibold text-text-primary">{r.name}</span>
                        {r.packaging && <span className="block truncate text-xs text-text-secondary">{r.packaging}</span>}
                      </button>
                    </li>
                  ))}
                </ul>
                {list.length === 0 && (
                  <p role="status" className="text-sm text-text-secondary">
                    No matching restaurants.
                  </p>
                )}
              </>
            ) : (
              <p className="text-sm text-text-secondary">Recipe rules: plain white ceramic dishware, no takeout packaging. Sandwiches and burgers are shot at eye level; bowls, soups, salads and plates overhead.</p>
            )}
          </div>

          <section aria-label="Compiled prompt" className="min-w-0 space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-xs font-semibold text-text-primary">
                Dish name
                <Input value={dish} onChange={(e) => { setDish(e.target.value); setCopied(""); }} placeholder={view === "recipe" ? "Lemon-herb salmon with quinoa" : "Signature item"} className="mt-1" />
              </label>
              <label className="block text-xs font-semibold text-text-primary">
                Camera
                <Select value={angle} onChange={(e) => { setAngle(e.target.value as "" | FoodAngle); setCopied(""); }} className="mt-1">
                  <option value="">{view === "fast_hack" ? "Preset default" : "Overhead (recipes)"}</option>
                  <option value="overhead_90deg">90° overhead</option>
                  <option value="eye_level_0deg">0° eye level</option>
                </Select>
              </label>
            </div>
            <p className="text-sm text-text-secondary">
              Pure white background · {camera === "overhead_90deg" ? "90° overhead" : "0° eye level"} · {view === "recipe" ? "White dishware" : "Clear, unbranded packaging"}
              {view === "fast_hack" && selected?.packaging ? ` · Preset packaging note: ${selected.packaging}` : ""}
            </p>
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <label htmlFor="restaurant-prompt-variant">Option</label>
              <Select id="restaurant-prompt-variant" value={variant} onChange={(e) => { setVariant(Number(e.target.value)); setCopied(""); }} className="!w-auto">
                {COMPOSITION_VARIANTS.map((name, i) => (
                  <option key={name} value={i}>
                    {i + 1}. {name}
                  </option>
                ))}
              </Select>
              <div className="ml-auto flex gap-2">
                {onUse && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      onUse(view === "fast_hack" ? (presetKey(presets, selected)) : "", dish.trim());
                      onClose();
                    }}
                  >
                    Use in the studio
                  </Button>
                )}
                <Button
                  variant="secondary"
                  size="sm"
                  icon="copy"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(prompt);
                      setCopied("Prompt copied.");
                    } catch {
                      setCopied("Couldn’t copy automatically. Select the prompt and copy it manually.");
                    }
                  }}
                >
                  Copy prompt
                </Button>
              </div>
            </div>
            <pre className="whitespace-pre-wrap break-words rounded-lg border border-border-default bg-[var(--color-background-warm)] p-3 text-xs leading-relaxed text-text-primary">{prompt}</pre>
            <p role="status" className="text-xs text-text-secondary">
              {copied}
            </p>
          </section>
        </div>
      </div>
    </StudioModal>
  );
}

const presetKey = (presets: RestaurantPreset[], row: Row | undefined) => presets.find((p) => (p.displayName ?? p.key).replace(/\s+Style$/i, "") === row?.name)?.key ?? "";
