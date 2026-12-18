"use client";

import { useEffect, useRef, useState } from "react";
import { AppImage } from "@/components/AppImage";
import { Icon } from "@/components/Icon";
import { cn } from "@/lib/utils";
import { Button, Notice } from "../primitives";
import { RestaurantPrompts } from "./RestaurantPrompts";
import { StudioComposer } from "./StudioComposer";
import { StudioInspector } from "./StudioInspector";
import { StudioModal } from "./StudioModal";
import { StudioStream } from "./StudioStream";
import { matchPreset } from "./studioSession";
import { useImageStudio, type StudioSeed } from "./useImageStudio";

/** Ready-made starting points, from the handoff's quick presets. They only fill the composer. */
const QUICK_STARTS: { label: string; sub: string; kind: "fast_hack" | "recipe"; chain?: string; text: string }[] = [
  {
    label: "Chipotle carnitas bowl",
    sub: "90° overhead · bowl",
    kind: "fast_hack",
    chain: "Chipotle",
    text: "High-protein double carnitas burrito bowl — cilantro-lime rice, black beans, braised pork carnitas, roasted chili-corn salsa, diced tomato salsa, guacamole",
  },
  {
    label: "Chick-fil-A deluxe sandwich",
    sub: "0° eye level · sandwich",
    kind: "fast_hack",
    chain: "Chick-fil-A",
    text: "Crispy chicken deluxe sandwich — pressure-cooked chicken breast on a toasted brioche bun, Colby-Jack cheese, two dill pickle slices, lettuce, tomato",
  },
  {
    label: "Lemon-herb salmon plate",
    sub: "90° overhead · plate",
    kind: "recipe",
    text: "Pan-seared lemon-herb salmon with quinoa — crispy-skin salmon fillet with dill and lemon zest, tri-color quinoa, blistered cherry tomatoes, charred asparagus",
  },
];

/**
 * The Image Studio: a conversation that turns a brief into four photo options on pure white, lets the operator pick
 * one, refine it in plain language, and approve it for a dish. Everything runs against the image service
 * (`/api/admin/images/*`); nothing is stored but the browser library the operator chooses to save into.
 */
export function ImageStudioDrawer({
  open,
  onClose,
  seed,
  onUsePhoto,
}: {
  open: boolean;
  onClose: () => void;
  seed?: StudioSeed;
  onUsePhoto?: (photo: { imageUrl: string; filename?: string }) => void;
}) {
  const studio = useImageStudio({ open, seed, onUsePhoto, onClose });
  const [prompts, setPrompts] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const { turns, generating, started, selected } = studio;

  // Keep the newest request in view as results arrive.
  useEffect(() => {
    const el = scroller.current;
    if (el && typeof el.scrollTo === "function") el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [turns.length, studio.briefing.length, generating]);

  if (!open) return null;

  const inspecting = !!selected && selected.state === "ready";
  const pendingCount = turns.flatMap((t) => t.options).filter((o) => o.state === "pending").length;

  return (
    <>
      <StudioModal
        title="Image Studio"
        icon="camera"
        onClose={onClose}
        closeLabel={onUsePhoto ? "Back to the dish" : "Close"}
        initialFocus="textarea"
        actions={
          <>
            <Button variant="ghost" size="sm" icon="restaurantMenu" onClick={() => setPrompts(true)}>
              Restaurant prompts
            </Button>
            {started && (
              <Button
                variant="ghost"
                size="sm"
                icon="refresh"
                disabled={generating}
                onClick={() => {
                  if (turns.length && !window.confirm("Start a new brief? The current options stay only if you saved them to the library or approved them.")) return;
                  studio.reset();
                }}
              >
                New brief
              </Button>
            )}
          </>
        }
      >
        <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
          <div className="flex min-h-0 min-w-0 flex-1 flex-col bg-[var(--color-background-warm)]/40">
            <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto px-4 pb-3 pt-6 sm:px-8">
              <div className="mx-auto max-w-[56rem] space-y-7">
                {studio.configError && (
                  <Notice tone="warning" title="Studio options unavailable">
                    {studio.configError} You can still make images; model, restaurant and style choices use the defaults.
                  </Notice>
                )}
                {studio.error && (
                  <div role="alert" className="flex items-start gap-2.5 rounded-xl border border-error-red/30 bg-error-red/5 p-3.5">
                    <Icon name="alert" size={18} className="mt-0.5 shrink-0 text-error-ink" />
                    <div className="flex-1 text-xs">
                      <p className="font-bold text-error-ink">Image Studio needs your attention</p>
                      <p className="mt-0.5 text-error-ink">{studio.error}</p>
                    </div>
                    <button type="button" aria-label="Dismiss image error" onClick={() => studio.setError(null)} className="text-error-ink">
                      <Icon name="close" size={14} />
                    </button>
                  </div>
                )}

                {!started ? (
                  <Welcome studio={studio} seed={seed} />
                ) : (
                  <StudioStream studio={studio} />
                )}

                {generating && (
                  <div className="flex flex-wrap items-center gap-3 text-xs text-text-secondary">
                    <p role="status">
                      {pendingCount > 1 ? `Generating ${pendingCount} options. This can take up to a minute.` : "Generating. This can take up to a minute."}
                    </p>
                    <Button variant="secondary" size="sm" onClick={studio.stopWaiting}>
                      Stop waiting
                    </Button>
                  </div>
                )}
              </div>
            </div>

            <div className="shrink-0 border-t border-border-divider bg-white/95 px-3 pb-3 pt-3 sm:px-6 sm:pb-4">
              <div className="mx-auto w-full max-w-[52rem]">
                <StudioComposer studio={studio} hasSeedDish={studio.dishLocked} seedImage={seed?.imageUrl} />
              </div>
            </div>
          </div>
          {inspecting && <StudioInspector studio={studio} />}
        </div>
      </StudioModal>
      {prompts && (
        <RestaurantPrompts
          presets={studio.presets}
          onClose={() => setPrompts(false)}
          onUse={(key, dish) => {
            studio.set("kind", "fast_hack");
            studio.set("mode", "brief");
            if (key) studio.set("restaurantKey", key);
            if (dish) studio.setText(dish);
          }}
        />
      )}
    </>
  );
}

function Welcome({ studio, seed }: { studio: ReturnType<typeof useImageStudio>; seed?: StudioSeed }) {
  const { presets, settings, set } = studio;
  const chips = presets.slice(0, 4);
  return (
    <div className="mt-2 space-y-7 sm:mt-6">
      <div className="space-y-2.5 text-center">
        <p className="inline-flex items-center gap-1.5 rounded-full border border-border-default bg-white px-3 py-1 text-[11px] font-semibold text-brand-navy shadow-sm">
          <Icon name="sparkles" size={13} className="text-accent-ink" />
          Pure #FFFFFF studio photography
        </p>
        <h3 className="text-2xl font-bold tracking-tight text-brand-navy sm:text-[26px]">{seed?.title ? `Shooting ${seed.title}` : "What are we shooting today?"}</h3>
        <p className="mx-auto max-w-md text-sm leading-relaxed text-text-secondary">
          Start from a dish below, or describe your own in the bar. The studio asks only what it needs, then makes four options.
        </p>
      </div>

      {seed?.imageUrl && (
        <div className="mx-auto flex max-w-md items-center gap-3 rounded-2xl border border-border-default bg-white p-3">
          <AppImage src={seed.imageUrl} alt="The dish’s current photo" className="size-16 shrink-0 rounded-xl border border-border-default bg-white object-contain" />
          <div className="min-w-0 text-xs text-text-secondary">
            <p className="font-semibold text-text-primary">Current photo</p>
            <label className="mt-1 flex items-start gap-2">
              <input type="checkbox" checked={settings.useSeedImage} onChange={(e) => set("useSeedImage", e.target.checked)} className="mt-0.5 size-4 accent-[var(--admin-control-on)]" />
              <span>Start from it: the options are variations of this photo.</span>
            </label>
          </div>
        </div>
      )}

      <ul className="grid grid-cols-1 gap-3.5 sm:grid-cols-3" aria-label="Quick starts">
        {QUICK_STARTS.map((q) => (
          <li key={q.label}>
            <button
              type="button"
              onClick={() => {
                if (!studio.dishLocked) set("kind", q.kind);
                set("mode", "brief");
                const match = q.chain ? matchPreset(presets, q.chain) : undefined;
                if (match) set("restaurantKey", match.key);
                studio.setText(q.text);
              }}
              className={cn(
                "group flex h-full w-full flex-col gap-2 rounded-2xl border border-border-default bg-white p-4 text-left transition-all",
                "hover:-translate-y-0.5 hover:border-brand-navy hover:shadow-[var(--admin-shadow-raised)] motion-reduce:transition-none motion-reduce:hover:translate-y-0",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2",
              )}
            >
              <span className="grid size-9 place-items-center rounded-xl bg-[var(--admin-icon-well)] text-brand-navy">
                <Icon name={q.kind === "recipe" ? "kitchenUtensils" : "restaurant"} size={17} />
              </span>
              <span className="text-sm font-bold text-text-primary">{q.label}</span>
              <span className="text-[11px] text-text-secondary">{q.sub}</span>
              <span className="mt-auto inline-flex items-center gap-1 text-[11px] font-semibold text-accent-ink">
                Use this setup <Icon name="arrowUpSmall" size={11} />
              </span>
            </button>
          </li>
        ))}
      </ul>

      {chips.length > 0 && !studio.dishLocked && (
        <div className="flex flex-wrap items-center justify-center gap-2">
          <span className="mr-1 text-[11px] font-medium text-text-secondary">Or start with:</span>
          {chips.map((p) => (
            <button
              key={p.key}
              type="button"
              aria-pressed={studio.restaurantKey === p.key}
              onClick={() => {
                set("kind", "fast_hack");
                set("restaurantKey", p.key);
              }}
              className="rounded-full border border-border-default bg-white px-3 py-1 text-xs font-medium text-text-primary hover:bg-navy-soft aria-pressed:border-[var(--admin-selected)] aria-pressed:bg-[var(--admin-selected)] aria-pressed:text-white"
            >
              {(p.displayName ?? p.key).replace(/\s+Style$/i, "")} packaging
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
