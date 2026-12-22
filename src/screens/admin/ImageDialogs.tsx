"use client";

import { useEffect, useRef, useState } from "react";
import { Dialog } from "@/components/Collections";
import { Icon } from "@/components/Icon";
import { adminApi, adminImagesApi, getErrorMessage, type AdminContentKind } from "@/lib/api";
import { useSession } from "@/lib/auth";
import { toast } from "@/lib/store/toast";
import { cn } from "@/lib/utils";
import { addImage, fileToDataUrl, useLibrary, usedBy, type LibraryImage } from "./imageLibrary";
import { withRecipeContext, type RecipeContext } from "./imagePrompt";
import { Button } from "./primitives";
import { FIELD, Spinner } from "./ui";
import type { ImageStudioConfig } from "@/lib/api/endpoints/adminImages";
import { openAiModelKey } from "./studio/styleOptions";

/** Choose an image from the browser library. */
export function ImagePickerDialog({
  onClose,
  onPick,
  onUpload,
  onGenerate,
  generateDisabled,
}: {
  onClose: () => void;
  onPick: (img: LibraryImage) => void;
  onUpload: () => void;
  /** Present when the image can be generated for this item. */
  onGenerate?: () => void;
  /** Why generating isn't available yet (e.g. the item isn't saved). Shows a disabled button with this as its hint. */
  generateDisabled?: string;
}) {
  const library = useLibrary();
  const { images } = library;
  return (
    <Dialog title="Choose from the library" onClose={onClose} className="max-w-2xl">
      {images.length === 0 ? (
        <p className="text-sm text-text-secondary">The library is empty. {onGenerate ? "Generate an image with AI, or upload one." : "Upload an image."}</p>
      ) : (
        <ul className="grid max-h-[60vh] grid-cols-2 gap-3 overflow-y-auto sm:grid-cols-3">
          {images.map((img) => (
            <li key={img.id}>
              <button type="button" onClick={() => onPick(img)} className="w-full rounded-xl border border-border-default p-1.5 text-left hover:border-focus">
                {/* eslint-disable-next-line @next/next/no-img-element -- local data URL */}
                <img src={img.src} alt={img.alt} className="aspect-[4/3] w-full rounded-lg object-cover" />
                <span className="mt-1 flex items-center gap-1.5 px-0.5 text-[10px] text-text-secondary">
                  <span className="rounded border border-border-default px-1 font-semibold uppercase">{img.source}</span>
                  {usedBy(library, img.id) ? `Used by ${usedBy(library, img.id)}` : "Unused"}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-3 text-[11px] text-text-secondary">
        Library images are stored in this browser only and used as placeholders — the app only shows a hosted image URL.
      </p>
      {!onGenerate && generateDisabled && <p className="mt-2 text-[11px] text-text-secondary">{generateDisabled}</p>}
      <div className="mt-4 flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        {(onGenerate || generateDisabled) && (
          <Button variant="secondary" onClick={onGenerate} disabled={!onGenerate} title={generateDisabled} icon="sparkles">
            Generate with AI
          </Button>
        )}
        <Button variant="primary" onClick={onUpload}>
          Upload an image
        </Button>
      </div>
    </Dialog>
  );
}

/** A default prompt for an unsaved draft, which has no catalogue record for the service to build one from. */
function draftPrompt(draft?: RecipeContext): string {
  const withs = (draft?.ingredients ?? []).slice(0, 5).join(", ");
  return `Natural editorial food photograph of ${draft?.title.trim() || "a dish"}${withs ? `, made with ${withs}` : ""}. One honest single-serving portion on a matte warm-white ceramic plate, pale wood or warm linen surface, soft daylight from the upper left, native 4:3 framing with room to spare. No people, hands, text, logos or numerals.`;
}

/** Catalogue kinds the image service can generate and publish for. */
export const GENERATABLE: Partial<Record<AdminContentKind, { entityType: "recipe" | "fast_hack"; assetType: "dish_hero" | "fast_hack" }>> = {
  recipes: { entityType: "recipe", assetType: "dish_hero" },
  "fast-hacks": { entityType: "fast_hack", assetType: "fast_hack" },
};

/**
 * Generate an image for a saved catalogue item with the image service, review it, and publish it.
 * Publishing updates the item's image; the new hosted URL is handed back so the form shows it.
 */
export type GeneratedDraftImage = { src: string; keys: { hero?: string; feed?: string; cook_banner?: string } };

export function GenerateImageDialog({
  kind,
  itemId,
  draft,
  onClose,
  onPublished,
  onUseDraft,
}: {
  kind: AdminContentKind;
  /** null for a draft that hasn't been saved yet. */
  itemId: string | null;
  /** The recipe as currently filled in on the form; sent with the request so the prompt knows the dish. */
  draft?: RecipeContext;
  onClose: () => void;
  onPublished: (url: string) => void;
  /** Unsaved drafts: keep the result and publish it when the draft is saved. */
  onUseDraft?: (img: GeneratedDraftImage) => void;
}) {
  const spec = GENERATABLE[kind];
  const [config, setConfig] = useState<ImageStudioConfig | null>(null);
  const [pickedModel, setModelKey] = useState<string | null>(null);
  const models = config?.models ?? [];
  const modelKey = pickedModel ?? openAiModelKey(config);
  const [prompt, setPrompt] = useState("");
  const [result, setResult] = useState<{ src: string; qa?: string; keys: { hero?: string; feed?: string; cook_banner?: string }; model?: string } | null>(null);
  const [busy, setBusy] = useState<"generate" | "publish" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    let cancelled = false;
    adminImagesApi.getConfig().then((r) => !cancelled && setConfig(r)).catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  if (!spec) return null;

  /** What goes in `customPrompt`: the editor's text plus the recipe's details; an edit sends only the instruction. */
  function customPromptFor(): string {
    const text = prompt.trim();
    const editing = !!(result && text && (result.keys.hero ?? result.keys.feed));
    if (editing) return text;
    if (!draft) return text;
    if (text) return withRecipeContext(text, draft);
    return itemId ? "" : draftPrompt(draft);
  }

  async function generate() {
    if (!spec || busy) return;
    setBusy("generate");
    setError(null);
    setChecked(false);
    try {
      const res = await adminImagesApi.preview({
        ...(itemId ? { entityId: itemId } : { title: draft?.title }),
        entityType: spec.entityType,
        assetType: spec.assetType,
        ...(customPromptFor() && { customPrompt: customPromptFor() }),
        ...(modelKey && { modelKey }),
        // Re-prompting after a result edits that image instead of starting over.
        ...(result && prompt.trim() && (result.keys.hero ?? result.keys.feed) && { sourceStagingKey: result.keys.hero ?? result.keys.feed, editStrength: 0.65 }),
      });
      const src = res.urls?.hero ?? res.urls?.feed;
      if (!src || !res.stagingKeys) throw new Error("The image service returned no image. Try again.");
      setResult({ src, qa: res.urls?.qa_proof, keys: res.stagingKeys, model: res.usedModelKey });
    } catch (e) {
      setError(getErrorMessage(e));
    } finally {
      setBusy(null);
    }
  }

  async function publish() {
    if (!spec || !result || busy) return;
    if (!itemId) {
      onUseDraft?.({ src: result.src, keys: result.keys });
      return;
    }
    setBusy("publish");
    setError(null);
    try {
      await adminImagesApi.approve([{ entityType: spec.entityType, entityId: itemId, stagingKeys: result.keys }]);
      // Approving updates the record itself; read the new hosted URL back for the form.
      const fresh = await adminApi.get(kind, itemId).catch(() => null);
      const url = typeof fresh?.imageUrl === "string" ? fresh.imageUrl : "";
      toast.success("Image published");
      onPublished(url);
    } catch (e) {
      setError(getErrorMessage(e));
      setBusy(null);
    }
  }

  return (
    <Dialog title="Generate an image" onClose={onClose} className="max-w-2xl">
      <p className="text-sm text-text-secondary">
        {itemId
          ? "Made by the image service in the house style from this item’s details. Nothing is published until you approve it."
          : "Made by the image service from the title and ingredients you’ve entered so far. It’s published when you save the draft."}
      </p>
      <label htmlFor="gen-prompt" className="mt-4 block text-xs font-semibold text-text-primary">
        {result ? "Change this image" : "Custom prompt"} <span className="font-normal text-text-secondary">{result ? "(describe what to change)" : "(optional — replaces the standard prompt)"}</span>
      </label>
      <textarea
        id="gen-prompt"
        rows={2}
        value={prompt}
        onChange={(e) => setPrompt(e.target.value)}
        placeholder={result ? "e.g. Keep the same plate and angle, add fresh blueberries on top" : "Leave empty to use the standard prompt"}
        className={cn(FIELD, "mt-1")}
      />
      <label htmlFor="gen-model-select" className="mt-3 block text-xs font-semibold text-text-primary">
        Model <span className="font-normal text-text-secondary">(this image only)</span>
      </label>
      <select id="gen-model-select" value={modelKey} onChange={(e) => setModelKey(e.target.value)} className={cn(FIELD, "mt-1")}>
        <option value="">Studio default</option>
        {models.map((m) => (
          <option key={m.key} value={m.key} disabled={m.configured === false}>
            {(m.label ?? m.key) + (m.configured === false ? " (not set up yet)" : "")}
          </option>
        ))}
      </select>

      {busy === "generate" && (
        <div role="status" className="mt-4 grid aspect-[4/3] place-items-center rounded-xl bg-navy-100 motion-safe:animate-pulse">
          <span className="flex flex-col items-center gap-2 text-xs text-text-secondary">
            <Spinner size={22} /> Generating — this can take up to a minute…
          </span>
        </div>
      )}
      {error && (
        <p role="alert" className="mt-4 rounded-xl border border-border-default bg-white px-4 py-2.5 text-xs text-error-ink">
          {error}
        </p>
      )}
      {result && busy !== "generate" && (
        <div className="mt-4">
          {/* eslint-disable-next-line @next/next/no-img-element -- expiring S3 link */}
          <img src={result.src} alt="Generated option" className="aspect-[4/3] w-full rounded-xl object-cover" />
          {result.model && <p className="mt-1 text-[11px] text-text-secondary">Model: {result.model}</p>}
          {result.qa && (
            <details className="mt-2">
              <summary className="cursor-pointer text-xs font-semibold text-text-primary">QA proof (safe zones)</summary>
              {/* eslint-disable-next-line @next/next/no-img-element -- expiring S3 link */}
              <img src={result.qa} alt="Image with the safe-zone overlay drawn on top" className="mt-2 aspect-[4/3] w-full rounded-xl object-cover" />
            </details>
          )}
          <label className="mt-3 flex items-start gap-2 text-xs text-text-secondary">
            <input type="checkbox" checked={checked} onChange={(e) => setChecked(e.target.checked)} className="mt-0.5" />
            <span>I’ve checked it for recipe fidelity, portion integrity and visual artifacts.</span>
          </label>
        </div>
      )}
      <div className="mt-4 flex flex-wrap justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button
          variant="secondary"
          onClick={() => void generate()}
          disabled={!itemId && !draft?.title.trim()}
          loading={busy === "generate"}
          title={!itemId && !draft?.title.trim() ? "Add a title on the Basics step first" : undefined}
          icon="sparkles"
        >
          {result ? (prompt.trim() ? "Apply change" : "Generate again") : "Generate"}
        </Button>
        {result && (
          <Button
            variant="primary"
            onClick={() => void publish()}
            disabled={!checked}
            loading={busy === "publish"}
            loadingLabel="Publishing…"
          >
            {itemId ? "Approve & publish" : "Use this image"}
          </Button>
        )}
      </div>
    </Dialog>
  );
}

/** Upload an image into the browser library (with alt text and a rights confirmation). */
export function UploadDialog({ onClose, onSaved }: { onClose: () => void; onSaved: (img: LibraryImage) => void }) {
  const { email } = useSession();
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<{ name: string; src: string } | null>(null);
  const [alt, setAlt] = useState("");
  const [rights, setRights] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [drag, setDrag] = useState(false);

  async function take(f: File | undefined) {
    if (!f) return;
    setError(null);
    try {
      setFile({ name: f.name, src: await fileToDataUrl(f) });
    } catch (err) {
      setError(err instanceof Error ? err.message : "That file couldn't be used.");
    }
  }

  function save() {
    if (!file) return;
    const { image, error: storeError } = addImage({
      source: "uploaded",
      src: file.src,
      alt: alt.trim(),
      title: `${file.name} · rights confirmed by ${email ?? "admin"} on ${new Date().toLocaleDateString()}`,
    });
    if (storeError) return setError(storeError);
    onSaved(image);
  }

  return (
    <Dialog title="Upload an image" description="JPEG, PNG or WebP, up to 10 MB." onClose={onClose} className="max-w-lg">
      <button
        type="button"
        onClick={() => input.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          void take(e.dataTransfer.files[0]);
        }}
        className={cn(
          "grid h-56 w-full place-items-center overflow-hidden rounded-xl border border-dashed text-sm",
          drag ? "border-focus bg-navy-soft" : "border-border-default bg-background-base",
        )}
      >
        {file ? (
          // eslint-disable-next-line @next/next/no-img-element -- local preview
          <img src={file.src} alt="" className="h-full w-full object-contain" />
        ) : (
          <span className="flex flex-col items-center gap-2 text-text-primary">
            <Icon name="shareMore" size={20} className="text-text-secondary" />
            Drop an image or choose a file
          </span>
        )}
      </button>
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="sr-only"
        tabIndex={-1}
        onChange={(e) => void take(e.target.files?.[0])}
      />
      <label className="mt-4 block text-xs font-semibold text-text-primary" htmlFor="upload-alt">
        Alt text
      </label>
      <input id="upload-alt" value={alt} onChange={(e) => setAlt(e.target.value)} className={cn(FIELD, "mt-1")} />
      <p className="mt-1 text-[11px] text-text-secondary">Describes the image for anyone who cannot see it.</p>
      <label className="mt-3 flex items-start gap-2 text-xs text-text-primary">
        <input type="checkbox" checked={rights} onChange={(e) => setRights(e.target.checked)} className="mt-0.5" />
        <span>
          We have the right to use this image
          <span className="block text-[11px] text-text-secondary">Recorded with the upload, with your name and the date.</span>
        </span>
      </label>
      {error && (
        <p role="alert" className="mt-3 text-xs text-error-ink">
          {error}
        </p>
      )}
      <div className="mt-5 flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button variant="primary" disabled={!file || !rights || !alt.trim()} onClick={save}>
          Save to library
        </Button>
      </div>
    </Dialog>
  );
}
