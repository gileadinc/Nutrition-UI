"use client";

import { useState, type FormEvent } from "react";
import { AppImage } from "@/components/AppImage";
import { adminApi, getErrorMessage, type AdminItem } from "@/lib/api";
import { useApiResource } from "@/lib/hooks";
import { useSearchParams } from "@/lib/nav";
import { fetchAllPages } from "@/lib/store/catalog";
import { toast } from "@/lib/store/toast";
import { contentType, itemName, type ContentType } from "./contentTypes";
import { BUTTON, INPUT, LoadError, TypePicker } from "./parts";

export function ImagesScreen() {
  const [params, setParams] = useSearchParams();
  const type = contentType(params.get("type"));
  return (
    <div className="flex flex-col gap-4">
      <p role="note" className="rounded-2xl bg-missed-dose-surface p-4 text-sm text-text-primary">
        Image generation isn’t available yet: the API has no endpoint to generate or review images.
        For now you can find items without a picture and attach one by URL.
      </p>
      <TypePicker selected={type} onSelect={(kind) => setParams({ type: kind })} />
      <ImageList key={type.kind} type={type} />
    </div>
  );
}

function ImageList({ type }: { type: ContentType }) {
  const [missingOnly, setMissingOnly] = useState(true);
  // Every page: the API can't filter by "has no image", so a single page would undercount.
  const list = useApiResource(
    () => fetchAllPages((page) => adminApi.list(type.kind, { page, limit: 100 })),
    [type.kind],
  );

  if (list.error) return <LoadError message={list.error} onRetry={list.refetch} />;
  if (!list.data) {
    return (
      <p role="status" className="text-sm text-text-secondary">
        Loading…
      </p>
    );
  }

  const missing = list.data.items.filter((item) => !item.imageUrl);
  const shown = missingOnly ? missing : list.data.items;

  return (
    <>
      <label className="flex items-center gap-2 text-sm text-text-primary">
        <input
          type="checkbox"
          checked={missingOnly}
          onChange={(e) => setMissingOnly(e.target.checked)}
        />
        Only items without an image ({missing.length} of {list.data.items.length})
      </label>
      {shown.length === 0 ? (
        <p className="text-sm text-text-secondary">Nothing to show.</p>
      ) : (
        <ul className="divide-y divide-border-divider rounded-2xl border border-border-default bg-white">
          {shown.map((item) => (
            <ImageRow key={item.id} type={type} item={item} onSaved={list.refetch} />
          ))}
        </ul>
      )}
    </>
  );
}

function ImageRow({
  type,
  item,
  onSaved,
}: {
  type: ContentType;
  item: AdminItem;
  onSaved: () => void;
}) {
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const name = itemName(type, item);

  async function save(e: FormEvent) {
    e.preventDefault();
    const imageUrl = url.trim();
    if (!/^https:\/\/\S+$/i.test(imageUrl)) {
      return setError("Enter a full image address starting with https://");
    }
    setBusy(true);
    setError(null);
    try {
      await adminApi.update(type.kind, item.id, { imageUrl });
      toast.success(`Image saved for ${name}`);
      setUrl("");
      onSaved();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <li className="flex flex-wrap items-center gap-3 p-4">
      <AppImage src={item.imageUrl} alt={name} className="size-16 rounded-xl object-cover" />
      <span className="min-w-40 flex-1 text-sm text-text-primary">{name}</span>
      <form onSubmit={save} noValidate className="flex w-full gap-2 md:w-96">
        <input
          type="url"
          aria-label={`Image URL for ${name}`}
          placeholder="https://…"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          className={INPUT}
        />
        <button type="submit" disabled={busy || !url.trim()} className={BUTTON}>
          {item.imageUrl ? "Replace" : "Attach"}
        </button>
      </form>
      {error && (
        <p role="alert" className="w-full text-sm text-error-ink">
          {error}
        </p>
      )}
    </li>
  );
}
