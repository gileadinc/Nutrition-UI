"use client";

import { useRef, useState } from "react";
import { Icon } from "@/components/Icon";
import { useSession } from "@/lib/auth";
import { cn } from "@/lib/utils";
import { addImage, fileToDataUrl, type LibraryImage } from "../imageLibrary";
import { Button, Checkbox, Input, Notice } from "../primitives";
import { StudioModal } from "./StudioModal";

/** Reads a chosen file into a small JPEG, or says in plain words why it can't be used. */
export async function readUpload(file: File | undefined): Promise<{ name: string; src: string } | { error: string }> {
  if (!file) return { error: "Choose an image first." };
  if (!file.size) return { error: "That file is empty." };
  try {
    return { name: file.name, src: await fileToDataUrl(file) };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "That file couldn’t be used." };
  }
}

/** Upload an image into the browser library, with alt text and a rights confirmation recorded against the upload. */
export function UploadPhotoModal({ onClose, onSaved }: { onClose: () => void; onSaved: (image: LibraryImage) => void }) {
  const { email } = useSession();
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<{ name: string; src: string } | null>(null);
  const [alt, setAlt] = useState("");
  const [rights, setRights] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [drag, setDrag] = useState(false);
  const [reading, setReading] = useState(false);

  async function take(f: File | undefined) {
    if (!f) return;
    setError(null);
    setReading(true);
    const result = await readUpload(f);
    setReading(false);
    if ("error" in result) {
      setFile(null);
      setError(result.error);
    } else setFile(result);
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

  const blockers = [!file && "Choose an image.", !alt.trim() && "Add alt text.", !rights && "Confirm you have the right to use it."].filter(Boolean) as string[];

  return (
    <StudioModal title="Upload an image" icon="cloudUpload" size="sm" onClose={onClose} initialFocus="#upload-choose">
      <div className="min-h-0 flex-1 overflow-y-auto p-5">
        <p className="text-sm text-text-secondary">JPEG, PNG or WebP, up to 10 MB. Uploads are kept in this browser’s library only.</p>
        <button
          id="upload-choose"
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
          className={cn("mt-3 grid h-52 w-full place-items-center overflow-hidden rounded-xl border border-dashed text-sm", drag ? "border-focus bg-navy-soft" : "border-border-default bg-white")}
        >
          {file ? (
            // eslint-disable-next-line @next/next/no-img-element -- local preview
            <img src={file.src} alt="Preview of the chosen file" className="size-full object-contain" />
          ) : (
            <span className="flex flex-col items-center gap-2 text-text-primary">
              <Icon name="cloudUpload" size={20} className="text-text-secondary" />
              {reading ? "Reading the file…" : "Drop an image or choose a file"}
            </span>
          )}
        </button>
        <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" aria-label="Choose an image file" className="sr-only" tabIndex={-1} onChange={(e) => void take(e.target.files?.[0])} />
        <label className="mt-4 block text-xs font-semibold text-text-primary">
          Alt text
          <Input value={alt} onChange={(e) => setAlt(e.target.value)} className="mt-1" />
          <span className="mt-1 block text-[11px] font-normal text-text-secondary">Describes the image for anyone who cannot see it.</span>
        </label>
        <label className="mt-3 flex items-start gap-2 text-xs text-text-primary">
          <Checkbox checked={rights} onChange={(e) => setRights(e.target.checked)} className="mt-0.5" />
          <span>
            We have the right to use this image
            <span className="block text-[11px] text-text-secondary">Recorded with the upload, with your name and the date.</span>
          </span>
        </label>
        {error && (
          <Notice tone="error" className="mt-3">
            {error}
          </Notice>
        )}
        <div className="mt-5 flex items-center justify-end gap-2">
          {blockers.length > 0 && <span className="mr-auto text-[11px] text-text-secondary">{blockers[0]}</span>}
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button disabled={blockers.length > 0} onClick={save}>
            Save to library
          </Button>
        </div>
      </div>
    </StudioModal>
  );
}
