"use client";

import { useEffect, useRef, useState } from "react";
import { customRestaurants } from "./promptSystem/restaurantStore";
import { AppImage } from "@/components/AppImage";
import { Icon } from "@/components/Icon";
import { toast } from "@/lib/store/toast";
import { cn } from "@/lib/utils";
import { Select } from "../primitives";
import { Segmented } from "../ui";
import { RestaurantAutocomplete } from "../forkstudio/RestaurantAutocomplete";
import { DishAutocomplete } from "./DishAutocomplete";
import { StyleOptionsPanel } from "./StyleOptionsPanel";
import { choicesFor, instructionFor, type SelectorField } from "./styleOptions";
import { VARIATIONS, type StudioMode, type ImageStudio } from "./useImageStudio";

const MODES: { value: StudioMode; label: string; hint: string }[] = [
  { value: "brief", label: "Studio brief", hint: "Describe the dish. The studio asks what it needs, then makes the photo on pure white." },
  { value: "studio", label: "Studio rules", hint: "Make photos from a saved dish’s details and the style options. Needs a dish." },
  { value: "custom", label: "Custom prompt", hint: "Your words go to the image model as written. The house avoid-list still applies." },
  { value: "chat", label: "Conversation", hint: "Ask for changes in plain English, one image at a time. Needs a saved dish." },
];

/** Style choices the conversation has no field for, so they go as words. */
const WORDED_FIELDS: SelectorField[] = ["plateStyle", "packagingStyle", "lightingMood", "shadowStyle", "garnishLevel"];

const QUICK_EDITS = ["Brighter", "Warmer", "Zoom in", "Crisper", "More space"];

/** The prompt bar at the foot of the Image Studio: brief, answers to its questions, or an edit of the selected image. */
export function StudioComposer({
  studio,
  hasSeedDish,
  seedImage,
  onAddRestaurant,
}: {
  studio: ImageStudio;
  hasSeedDish: boolean;
  seedImage?: string;
  onAddRestaurant: () => void;
}) {
  const { settings, set, text, setText, editing, selected, clarification, generating, presets, config, modelKey, dish, submit, previousOption, restorePrevious } = studio;
  const area = useRef<HTMLTextAreaElement>(null);
  const composing = useRef(false);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const mode = MODES.find((m) => m.value === settings.mode)!;
  const studioRules = settings.mode === "studio" && !editing;

  useEffect(() => {
    const el = area.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
  }, [text]);

  useEffect(() => {
    if (editing || clarification) area.current?.focus();
  }, [editing, clarification]);

  const label = editing ? "Describe the change to make" : clarification ? "Answer the question" : settings.mode === "chat" ? "Ask for a change" : "Describe the dish and what should be visible";
  const placeholder = editing
    ? "e.g. Brighter, or add a lemon wedge on the side"
    : clarification
      ? "Type your answer…"
      : studioRules
        ? "Optional: nothing typed here is sent. The studio uses the dish’s saved details."
        : settings.mode === "custom"
          ? "Write the prompt exactly as the model should read it…"
          : settings.mode === "chat"
            ? "e.g. Add a light drizzle of maple syrup on top"
            : "Describe the dish and what should be visible…";
  const action = editing ? "Make the edit" : clarification || settings.mode === "chat" ? "Send" : "Generate";
  const modelName = (config?.models ?? []).find((m) => m.key === modelKey);
  const canSend = !generating && (studioRules ? !!dish : !!text.trim());

  function pickReference(file: File | undefined) {
    if (!file) return set("refData", null);
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return toast.error("Choose a JPEG, PNG or WebP image.");
    if (file.size > 10 * 1024 * 1024) return toast.error("The reference photo must be under 10 MB.");
    const reader = new FileReader();
    reader.onload = () => {
      set("refData", { name: file.name, uri: String(reader.result) });
      set("refUrl", "");
    };
    reader.onerror = () => toast.error("Couldn’t read that file.");
    reader.readAsDataURL(file);
  }

  function addStyleToMessage() {
    const lines = WORDED_FIELDS.flatMap((field) => {
      const key = settings.style[field];
      const choice = key ? choicesFor(config, field).find((c) => c.key === key) : undefined;
      return choice ? [instructionFor(field, choice)] : [];
    });
    if (!lines.length) return;
    setText([text.trim().replace(/[.]+$/, ""), ...lines].filter(Boolean).join(". "));
    set("style", { ...settings.style, ...Object.fromEntries(WORDED_FIELDS.map((field) => [field, undefined])) });
  }

  return (
    <div className="relative w-full">
      {optionsOpen && !clarification && (
        <section
          id="studio-options"
          aria-label="Studio options"
          className="mb-3 max-h-[46dvh] space-y-4 overflow-y-auto rounded-2xl border border-border-default bg-white p-4 shadow-[var(--admin-shadow-raised)]"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold text-brand-navy">Studio options</h3>
            <button type="button" aria-label="Close studio options" onClick={() => setOptionsOpen(false)} className="grid size-7 place-items-center rounded-full hover:bg-navy-soft">
              <Icon name="close" size={14} />
            </button>
          </div>

          <fieldset>
            <legend className="text-[11px] font-semibold text-text-secondary">How to make the image</legend>
            <div className="mt-1.5 grid gap-1.5 sm:grid-cols-2">
              {MODES.map((m) => (
                <label
                  key={m.value}
                  className={cn(
                    "flex cursor-pointer items-start gap-2 rounded-xl border p-2.5 text-xs has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-focus",
                    settings.mode === m.value ? "border-[var(--admin-selected)] bg-[var(--admin-icon-well)]" : "border-border-default hover:bg-navy-soft",
                  )}
                >
                  <input type="radio" name="studio-mode" checked={settings.mode === m.value} onChange={() => set("mode", m.value)} className="mt-0.5 accent-[var(--admin-control-on)]" />
                  <span>
                    <b className="block text-text-primary">{m.label}</b>
                    <span className="text-text-secondary">{m.hint}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          {settings.mode !== "chat" && (
            <div>
              <p className="text-[11px] font-semibold text-text-secondary">Variations</p>
              <div className="mt-1.5">
                <Segmented
                  label="Variations"
                  value={String(settings.count)}
                  options={VARIATIONS.map((n) => ({ value: String(n), label: `${n}×` }))}
                  onChange={(v) => set("count", Number(v) as typeof settings.count)}
                />
              </div>
              <p className="mt-1 text-[11px] text-text-secondary">One photo is the fastest.</p>
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            {!hasSeedDish && (
              <div className="text-xs font-semibold text-text-primary">
                <label htmlFor="studio-dish">Dish this photo is for</label> {(settings.mode === "studio" || settings.mode === "chat") && <span className="font-normal text-error-ink">(required)</span>}
                <DishAutocomplete inputId="studio-dish" dishes={studio.catalogue.dishes} loading={studio.catalogue.loading} value={settings.dishKey} onChange={(v) => set("dishKey", v)} />
                {studio.catalogue.error && <span role="alert" className="mt-1 block font-normal text-error-ink">{studio.catalogue.error}</span>}
              </div>
            )}
            <label className="block text-xs font-semibold text-text-primary">
              Model <span className="font-normal text-text-secondary">(this run)</span>
              <Select value={modelKey} onChange={(e) => set("modelKey", e.target.value)} className="mt-1">
                <option value="">Studio default</option>
                {(config?.models ?? []).map((m) => (
                  <option key={m.key} value={m.key} disabled={m.configured === false}>
                    {(m.label ?? m.key) + (m.configured === false ? " (not set up yet)" : "")}
                  </option>
                ))}
              </Select>
              <span className="mt-1 block font-normal text-text-secondary">Models and their provider keys are managed on the server, never in this browser.</span>
            </label>
          </div>

          {settings.mode === "chat" && (
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-xs font-semibold text-text-primary">
                Each change
                <Select value={settings.chatMode} onChange={(e) => set("chatMode", e.target.value as typeof settings.chatMode)} className="mt-1">
                  <option value="auto">Let the studio decide</option>
                  <option value="edit">Edits the current image</option>
                  <option value="generate">Makes a new image</option>
                </Select>
              </label>
              <label className="block text-xs font-semibold text-text-primary">
                Shape
                <Select value={settings.aspectRatio} onChange={(e) => set("aspectRatio", e.target.value as typeof settings.aspectRatio)} className="mt-1">
                  <option value="">Studio default</option>
                  <option value="1:1">Square 1:1</option>
                  <option value="4:5">Portrait 4:5</option>
                  <option value="4:3">Landscape 4:3</option>
                </Select>
              </label>
              {studio.kind === "fast_hack" && studio.restaurantKey && (
                <label className="flex items-start gap-2 text-xs text-text-primary sm:col-span-2">
                  <input type="checkbox" checked={settings.saveRestaurant} onChange={(e) => set("saveRestaurant", e.target.checked)} className="mt-0.5 accent-[var(--admin-control-on)]" />
                  <span>
                    Save my next message to the restaurant library
                    <span className="block text-[11px] text-text-secondary">Its look or packaging guidance is reused for this restaurant’s other dishes.</span>
                  </span>
                </label>
              )}
            </div>
          )}

            <div className="grid gap-3 rounded-xl border border-border-default p-3 sm:grid-cols-2">
              <div>
                <label htmlFor="studio-ref-file" className="block text-xs font-semibold text-text-primary">
                  Reference photo (optional, max 10 MB)
                </label>
                <input id="studio-ref-file" type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => pickReference(e.target.files?.[0])} className="mt-1 block w-full text-xs" />
                {settings.refData ? (
                  <p className="mt-1.5 flex items-center gap-2 text-[11px] text-text-secondary">
                    <AppImage src={settings.refData.uri} alt="" className="size-8 rounded object-cover" />
                    <span className="min-w-0 truncate">{settings.refData.name}</span>
                    <button type="button" onClick={() => set("refData", null)} className="ml-auto underline">
                      Remove
                    </button>
                  </p>
                ) : (
                  <input
                    aria-label="Reference photo link"
                    value={settings.refUrl}
                    onChange={(e) => set("refUrl", e.target.value)}
                    placeholder="…or paste an https:// link"
                    className="mt-1.5 h-8 w-full rounded-lg border border-border-default bg-white px-2.5 text-xs outline-none focus:border-focus"
                  />
                )}
              </div>
              {seedImage && (
                <label className="flex items-start gap-2 text-xs text-text-primary">
                  <input type="checkbox" checked={settings.useSeedImage} onChange={(e) => set("useSeedImage", e.target.checked)} className="mt-0.5 accent-[var(--admin-control-on)]" />
                  <span className="flex items-start gap-2">
                    <AppImage src={seedImage} alt="" className="size-10 shrink-0 rounded-md border border-border-default bg-white object-contain" />
                    <span>
                      Start from the current photo
                      <span className="block text-[11px] text-text-secondary">
                        {settings.mode === "chat" ? "Sent as the reference with the first message." : "Sent as the reference, so the options are variations of it."}
                      </span>
                    </span>
                  </span>
                </label>
              )}
            </div>

          {(settings.mode === "studio" || settings.mode === "custom") && (
            <div>
              <h4 className="mb-1.5 text-[11px] font-semibold text-text-secondary">Style</h4>
              <StyleOptionsPanel
                config={config}
                value={settings.style}
                onChange={(next) => set("style", next)}
                disabled={generating}
                show={settings.mode === "studio" ? undefined : ["lightingMood", "shadowStyle", "garnishLevel"]}
                restaurant={settings.mode === "studio"}
              />
            </div>
          )}
          {settings.mode === "chat" && (
            <>
              <div>
                <h4 className="mb-1.5 text-[11px] font-semibold text-text-secondary">Style (sent with each message)</h4>
                <StyleOptionsPanel
                  config={config}
                  value={settings.style}
                  onChange={(next) => set("style", next)}
                  disabled={generating}
                  show={["surfaceStyle", "cameraAngle"]}
                  restaurant={false}
                />
              </div>
              <div>
                <h4 className="mb-1.5 text-[11px] font-semibold text-text-secondary">Quick style changes (added to your message as plain English)</h4>
                <StyleOptionsPanel
                  config={config}
                  value={settings.style}
                  onChange={(next) => set("style", next)}
                  disabled={generating}
                  show={WORDED_FIELDS}
                  restaurant={false}
                  advanced={false}
                />
                <div className="mt-2 flex justify-end">
                  <button
                    type="button"
                    disabled={!WORDED_FIELDS.some((field) => settings.style[field])}
                    onClick={addStyleToMessage}
                    className="rounded-full border border-border-default px-3 py-1 text-xs font-semibold text-brand-navy hover:bg-navy-soft disabled:opacity-40"
                  >
                    Add to message
                  </button>
                </div>
              </div>
            </>
          )}
          {settings.mode === "brief" && (
            <div>
              <h4 className="mb-1.5 text-[11px] font-semibold text-text-secondary">Generation controls</h4>
              <StyleOptionsPanel config={config} value={settings.style} onChange={(next) => set("style", next)} disabled={generating} show={[]} restaurant={false} advanced />
              <p className="mt-2 text-[11px] text-text-secondary">The studio brief fixes a pure white background, the camera angle and the vessel, so those aren’t offered here.</p>
            </div>
          )}
        </section>
      )}

      <div
        className={cn(
          "space-y-2 rounded-[24px] border bg-white px-4 py-3 shadow-[var(--admin-shadow-raised)] transition-colors",
          editing ? "border-accent-ink ring-2 ring-accent-ink/15" : "border-border-default focus-within:border-brand-navy focus-within:ring-2 focus-within:ring-brand-navy/10",
        )}
      >
        {editing && selected && (
          <div className="-mx-1 flex items-center justify-between gap-2 rounded-xl border border-accent-ink/25 bg-accent-soft px-2.5 py-1.5">
            <span className="flex min-w-0 items-center gap-2 text-[11px] font-bold text-brand-navy">
              {selected.src && <AppImage src={selected.src} alt="" className="size-6 shrink-0 rounded-md border border-accent-ink/30 bg-white object-contain" />}
              <Icon name="pencilEdit" size={13} className="shrink-0 text-accent-ink" />
              <span className="truncate">
                Editing {selected.label}
                {studio.selectedTurn ? `: ${studio.selectedTurn.title}` : ""}
              </span>
            </span>
            <button type="button" onClick={() => studio.select(selected.id, false)} className="inline-flex items-center gap-1 rounded-full border border-border-default bg-white px-2 py-0.5 text-[11px] font-semibold text-text-secondary hover:text-text-primary">
              <Icon name="close" size={11} /> Exit
            </button>
          </div>
        )}

        <div className="flex items-end gap-2">
          <textarea
            ref={area}
            rows={1}
            value={text}
            disabled={studioRules}
            onChange={(e) => setText(e.target.value)}
            aria-label={label}
            aria-describedby="studio-mode-hint"
            onCompositionStart={() => {
              composing.current = true;
            }}
            onCompositionEnd={() => {
              composing.current = false;
            }}
            onKeyDown={(e) => {
              if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing || composing.current || e.nativeEvent.keyCode === 229) return;
              e.preventDefault();
              if (!e.repeat && canSend) submit();
            }}
            placeholder={placeholder}
            className="max-h-[120px] min-h-[38px] flex-1 resize-none bg-transparent px-1 py-2 text-sm text-text-primary outline-none placeholder:text-text-neutral-400 disabled:opacity-60"
          />
          <button
            type="button"
            disabled={!canSend}
            aria-busy={generating || undefined}
            aria-keyshortcuts="Enter"
            onClick={submit}
            className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-primary px-4 text-xs font-bold text-white shadow-sm transition-colors hover:bg-primary-hover active:scale-95 disabled:opacity-40 motion-reduce:transform-none"
          >
            {generating && <span aria-hidden className="size-3.5 animate-spin rounded-full border-2 border-white/30 border-t-white" />}
            {generating ? "Working…" : action}
            {!generating && <Icon name="arrowUpSmall" size={14} />}
          </button>
        </div>
        <p id="studio-mode-hint" className="sr-only">
          {mode.label}. {mode.hint} Press Enter to send, Shift and Enter for a new line.
        </p>

        {!clarification && (
          <div className="flex items-center justify-between gap-2 border-t border-border-divider pt-2">
            {editing ? (
              <div className="flex items-center gap-1.5 overflow-x-auto" role="group" aria-label="Quick edits">
                {QUICK_EDITS.map((chip) => (
                  <button key={chip} type="button" onClick={() => setText(chip)} className="whitespace-nowrap rounded-full bg-[var(--color-background-warm)] px-2.5 py-1 text-[11px] font-medium text-text-secondary hover:bg-accent-soft">
                    {chip}
                  </button>
                ))}
                {previousOption && (
                  <button
                    type="button"
                    title="Restore previous image"
                    aria-label="Restore previous image"
                    disabled={generating}
                    onClick={restorePrevious}
                    className="ml-auto inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-1 text-[11px] font-medium text-text-secondary hover:bg-accent-soft disabled:opacity-40"
                  >
                    <Icon name="refresh" size={13} /> Restore previous
                  </button>
                )}
              </div>
            ) : (
              <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                {settings.mode !== "chat" && (
                  <div className="[&_[aria-pressed=true]]:!bg-primary [&_[aria-pressed=true]]:!text-white">
                  <Segmented
                    label="Image type"
                    value={studio.kind}
                    options={[
                      { value: "fast_hack", label: "Fast Hack", icon: "storefront" },
                      { value: "recipe", label: "Recipe", icon: "cookingPot" },
                    ]}
                    onChange={(v) => {
                      if (!dish) set("kind", v);
                    }}
                  />
                  </div>
                )}
                {studio.kind === "fast_hack" && (
                  <div className="min-w-40 max-w-60 flex-1">
                    <RestaurantAutocomplete
                      ariaLabel="Restaurant preset"
                      options={[
                        ...presets.map((p) => ({ id: p.key, label: (p.displayName ?? p.key).replace(/\s+Style$/i, "") })),
                        ...customRestaurants()
                          .filter((r) => r.status === "active")
                          .map((r) => ({ id: `local:${r.id}`, label: r.name })),
                      ]}
                      value={studio.restaurantChoice}
                      onChange={(id) => set("restaurantKey", id)}
                      onAdd={onAddRestaurant}
                      upward
                      className="h-10 !rounded-2xl !border-brand-navy text-xs"
                    />
                  </div>
                )}
                {dish && (
                  <span className="inline-flex max-w-48 items-center gap-1 truncate rounded-full bg-[var(--admin-icon-well)] px-2.5 py-1 text-[11px] font-semibold text-brand-navy">
                    <Icon name="target" size={12} /> <span className="truncate">For {dish.name}</span>
                  </span>
                )}
              </div>
            )}
            <button
              type="button"
              aria-expanded={optionsOpen}
              aria-controls="studio-options"
              onClick={() => setOptionsOpen((o) => !o)}
              className="inline-flex h-10 shrink-0 items-center gap-2 rounded-full border border-border-default px-3.5 text-xs font-semibold text-brand-navy hover:bg-navy-soft"
            >
              <Icon name="filterSliders" size={14} />
              <span className="max-w-40 truncate max-sm:sr-only">{settings.mode === "brief" ? (modelName?.label ?? modelName?.key ?? "Studio default") : mode.label}</span>
              {settings.mode !== "chat" && <span className="font-mono">{settings.count}×</span>}
              <span aria-hidden className="size-1.5 rounded-full bg-accent-ink" />
              <span className="sr-only">: model and studio options</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
