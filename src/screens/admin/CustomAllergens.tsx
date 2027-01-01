"use client";

import { useState, type FormEvent } from "react";
import { adminChecksApi, getErrorMessage } from "@/lib/api";
import { Dialog } from "@/components/Collections";
import { useApiResource } from "@/lib/hooks";
import { Button, Field, Input } from "./primitives";
import { Loading, SETTINGS_PANEL, SETTINGS_TITLE } from "./ui";

/** Extra allergen names the team keeps track of, saved on the server for every admin. */
export function CustomAllergens() {
  const res = useApiResource(() => adminChecksApi.customAllergens(), []);
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [removing, setRemoving] = useState<{ id: string; name: string } | null>(null);

  /** Runs one change and reloads the list; a refusal (such as a repeated name) shows under the field. */
  async function change(run: () => Promise<unknown>, done?: () => void) {
    setBusy(true);
    setError("");
    try {
      await run();
      done?.();
      res.refetch();
    } catch (err) {
      setError(getErrorMessage(err));
    }
    setBusy(false);
  }

  function add(e: FormEvent) {
    e.preventDefault();
    const value = name.trim();
    if (!value) return setError("Enter an allergen name.");
    void change(() => adminChecksApi.addCustomAllergen(value), () => setName(""));
  }

  return (
    <section id="allergens" aria-labelledby="allergens-title" className={SETTINGS_PANEL}>
      <h2 id="allergens-title" className={SETTINGS_TITLE}>
        Custom allergens
      </h2>
      <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-text-secondary">Names your team watches for. They don’t change what the app shows.</p>
      <form onSubmit={add} noValidate className="mt-4 flex flex-col items-start gap-3 sm:flex-row sm:items-end">
        <div className="w-full min-w-0 sm:flex-1">
          <Field label="Allergen name" htmlFor="custom-allergen" error={error || undefined}>
            <Input
              id="custom-allergen"
              placeholder="e.g., Lupin"
              maxLength={60}
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setError("");
              }}
            />
          </Field>
        </div>
        <Button type="submit" variant="secondary" loading={busy} disabled={busy}>
          Add allergen
        </Button>
      </form>
      {res.error ? (
        <p role="alert" className="mt-3 text-sm text-error-ink">
          {res.error}
        </p>
      ) : !res.data ? (
        <Loading />
      ) : res.data.length === 0 ? (
        <p className="mt-3 text-xs text-text-secondary">No custom allergens yet.</p>
      ) : (
        <ul aria-label="Custom allergen list" className="mt-3 flex flex-wrap gap-2">
          {res.data.map((x) => (
            <li key={x.id} className="inline-flex items-center gap-2 rounded-full border border-border-default py-1 pl-3 pr-1 text-xs text-text-primary">
              {x.name}
              <button type="button" disabled={busy} aria-label={`Remove ${x.name}`} onClick={() => setRemoving(x)} className="grid size-6 place-items-center rounded-full hover:bg-navy-soft">
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
      {removing && (
        <Dialog title={`Remove ${removing.name}?`} role="alertdialog" onClose={() => setRemoving(null)}>
          <p className="text-sm text-text-secondary">It is removed from the list for every admin.</p>
          <div className="mt-5 flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setRemoving(null)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                const { id } = removing;
                setRemoving(null);
                void change(() => adminChecksApi.removeCustomAllergen(id));
              }}
            >
              Remove
            </Button>
          </div>
        </Dialog>
      )}
    </section>
  );
}
