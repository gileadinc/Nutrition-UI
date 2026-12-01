"use client";

import { useRef, useState } from "react";
import { Dialog } from "@/components/Collections";
import { Icon } from "@/components/Icon";
import { useSession } from "@/lib/auth";
import { cn } from "@/lib/utils";
import { addImage, fileToDataUrl, useLibrary, usedBy, type LibraryImage } from "./imageLibrary";
import { BTN_DARK, BTN_LIGHT, FIELD } from "./ui";

/** Choose an image from the browser library. */
export function ImagePickerDialog({
  onClose,
  onPick,
  onUpload,
}: {
  onClose: () => void;
  onPick: (img: LibraryImage) => void;
  onUpload: () => void;
}) {
  const library = useLibrary();
  const { images } = library;
  return (
    <Dialog title="Choose from the library" onClose={onClose} className="max-w-2xl">
      {images.length === 0 ? (
        <p className="text-sm text-text-secondary">The library is empty. Upload an image or generate one in the Studio.</p>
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
      <div className="mt-4 flex justify-end gap-2">
        <button type="button" onClick={onClose} className={BTN_LIGHT}>
          Cancel
        </button>
        <button type="button" onClick={onUpload} className={BTN_DARK}>
          Upload an image
        </button>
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
          drag ? "border-focus bg-navy-soft" : "border-border-default bg-brand-cream",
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
        <button type="button" onClick={onClose} className={BTN_LIGHT}>
          Cancel
        </button>
        <button type="button" disabled={!file || !rights || !alt.trim()} onClick={save} className={BTN_DARK}>
          Save to library
        </button>
      </div>
    </Dialog>
  );
}
