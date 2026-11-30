"use client";

import { useState, type FormEvent } from "react";
import { Dialog } from "@/components/Collections";
import { adminApi, getErrorMessage, type AdminItem } from "@/lib/api";
import { useApiResource } from "@/lib/hooks";
import { fetchAllPages } from "@/lib/store/catalog";
import { toast } from "@/lib/store/toast";
import { cn } from "@/lib/utils";
import { buildPayload, itemName, toFormValues, type ContentType } from "./contentTypes";
import { BUTTON, BUTTON_PRIMARY, INPUT, LoadError } from "./parts";

const STATUSES = ["DRAFT", "IN_REVIEW", "APPROVED", "PUBLISHED", "REJECTED"];

interface EditorProps {
  type: ContentType;
  /** null creates a new item. */
  id: string | null;
  onClose: () => void;
  /** Called after any successful write. */
  onChanged: () => void;
}

export function ContentEditor({ type, id, onClose, onChanged }: EditorProps) {
  const item = useApiResource(() => adminApi.get(type.kind, id!), [type.kind, id], {
    enabled: id !== null,
  });
  return (
    <Dialog
      title={id ? `Edit ${type.singular}` : `New ${type.singular}`}
      onClose={onClose}
      lockBackdrop
      className="max-w-2xl"
    >
      {id === null ? (
        <EditorForm type={type} item={null} onClose={onClose} onChanged={onChanged} />
      ) : item.data ? (
        <EditorForm type={type} item={item.data} onClose={onClose} onChanged={onChanged} />
      ) : item.error ? (
        <LoadError message={item.error} onRetry={item.refetch} />
      ) : (
        <p role="status" className="py-6 text-sm text-text-secondary">
          Loading…
        </p>
      )}
    </Dialog>
  );
}

function EditorForm({
  type,
  item,
  onClose,
  onChanged,
}: Omit<EditorProps, "id"> & { item: AdminItem | null }) {
  const [initial] = useState(() => toFormValues(type, item));
  const [values, setValues] = useState(initial);
  const [status, setStatus] = useState("");
  const [reviewNotes, setReviewNotes] = useState("");
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const dirty = type.fields.some(({ key }) => values[key] !== initial[key]);
  const needsRestaurants = type.fields.some((f) => f.type === "restaurant");
  const restaurants = useApiResource(
    () => fetchAllPages((page) => adminApi.list("restaurants", { page, limit: 100 })),
    [],
    { enabled: needsRestaurants },
  );
  const options = restaurants.data?.items ?? [];

  async function run(action: () => Promise<unknown>, done: string) {
    setBusy(true);
    setError(null);
    try {
      await action();
      toast.success(done);
      onChanged();
      onClose();
    } catch (err) {
      setError(getErrorMessage(err));
      setBusy(false);
    }
  }

  function save(e: FormEvent) {
    e.preventDefault();
    const { payload, error: invalid } = buildPayload(type, values, item ? initial : null);
    if (invalid) return setError(invalid);
    // The picker sets the ID; the API also wants the matching name.
    if (needsRestaurants && payload.restaurantId) {
      const chosen = options.find((r) => r.id === payload.restaurantId);
      if (chosen) payload.restaurantName = String(chosen.name);
    }
    // New content starts as a draft so nothing goes live without approval.
    void run(
      () =>
        item
          ? adminApi.update(type.kind, item.id, payload)
          : adminApi.create(type.kind, { ...payload, status: "DRAFT" }),
      item ? "Changes saved" : "Draft created",
    );
  }

  const set = (key: string, value: string) => setValues((v) => ({ ...v, [key]: value }));

  return (
    <div className="flex flex-col gap-6">
      <form onSubmit={save} noValidate className="flex flex-col gap-3">
        {type.fields.map((field) => {
          const props = {
            value: values[field.key],
            className: INPUT,
            "aria-required": field.required || undefined,
          };
          return (
            <label key={field.key} className="flex flex-col gap-1 text-sm text-text-secondary">
              <span>
                {field.label}
                {field.required && " *"}
                {field.type === "list" && " (one per line)"}
              </span>
              {field.type === "long" || field.type === "list" ? (
                <textarea {...props} rows={3} onChange={(e) => set(field.key, e.target.value)} />
              ) : field.type === "restaurant" ? (
                <select {...props} onChange={(e) => set(field.key, e.target.value)}>
                  <option value="">Choose a restaurant</option>
                  {props.value && !options.some((r) => r.id === props.value) && (
                    <option value={props.value}>
                      {String(item?.restaurantName ?? props.value)}
                    </option>
                  )}
                  {options.map((r) => (
                    <option key={r.id} value={r.id}>
                      {String(r.name)}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  {...props}
                  inputMode={field.type === "number" ? "decimal" : undefined}
                  onChange={(e) => set(field.key, e.target.value)}
                />
              )}
            </label>
          );
        })}
        {restaurants.error && <p className="text-sm text-error-ink">{restaurants.error}</p>}
        <button type="submit" disabled={busy || (!!item && !dirty)} className={BUTTON_PRIMARY}>
          {item ? "Save changes" : "Create draft"}
        </button>
      </form>

      {error && (
        <p role="alert" className="text-sm text-error-ink">
          {error}
        </p>
      )}

      {item && (
        <>
          <section className="flex flex-col gap-3 border-t border-border-divider pt-4">
            <h3 className="type-section-title text-brand-navy">Review status</h3>
            <p className="text-sm text-text-secondary">
              {item.status ? `Current status: ${item.status}.` : "Current status not reported."}
              {dirty && " Save your changes before changing the status."}
            </p>
            <label className="flex flex-col gap-1 text-sm text-text-secondary">
              New status
              <select value={status} onChange={(e) => setStatus(e.target.value)} className={INPUT}>
                <option value="">Choose a status</option>
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-sm text-text-secondary">
              Review notes (optional)
              <textarea
                value={reviewNotes}
                onChange={(e) => setReviewNotes(e.target.value)}
                rows={2}
                className={INPUT}
              />
            </label>
            <button
              type="button"
              disabled={busy || dirty || !status}
              className={BUTTON}
              onClick={() =>
                void run(
                  () =>
                    adminApi.publish(type.kind, item.id, {
                      status,
                      reviewNotes: reviewNotes.trim() || undefined,
                    }),
                  `Status set to ${status}`,
                )
              }
            >
              Update status
            </button>
          </section>

          <section className="flex flex-col gap-3 border-t border-border-divider pt-4">
            {confirmingDelete ? (
              <>
                <p className="text-sm text-text-primary">
                  Permanently delete “{itemName(type, item)}”
                  {type.kind === "restaurants" && " and all of its menu items"}? This can’t be
                  undone.
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    className={cn(BUTTON, "text-error-ink")}
                    onClick={() => void run(() => adminApi.remove(type.kind, item.id), "Deleted")}
                  >
                    Yes, delete
                  </button>
                  <button
                    type="button"
                    className={BUTTON}
                    onClick={() => setConfirmingDelete(false)}
                  >
                    Keep it
                  </button>
                </div>
              </>
            ) : (
              <button
                type="button"
                className={cn(BUTTON, "self-start text-error-ink")}
                onClick={() => setConfirmingDelete(true)}
              >
                Delete
              </button>
            )}
          </section>
        </>
      )}
    </div>
  );
}
