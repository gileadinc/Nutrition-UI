"use client";

import { useState, type FormEvent } from "react";
import { adminChecksApi, getErrorMessage } from "@/lib/api";
import { useApiResource } from "@/lib/hooks";
import { cn } from "@/lib/utils";
import { Button, Field, Input } from "./primitives";
import { CARD, Loading } from "./ui";

/** Extra allergen names the team keeps track of, saved on the server for every admin. */
export function CustomAllergens() {
  const res = useApiResource(() => adminChecksApi.customAllergens(), []);
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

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
    <section id="allergens" aria-labelledby="allergens-title" className={cn(CARD, "scroll-mt-4")}>
      <h2 id="allergens-title" className="text-[15px] type-display text-brand-navy">
        Custom allergens
      </h2>
      <p className="text-xs text-text-secondary">Names your team watches for. They don’t change what the app shows.</p>
      <form onSubmit={add} noValidate className="mt-4 flex flex-wrap items-end gap-3">
        <div className="min-w-0 flex-1">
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
              <button type="button" disabled={busy} aria-label={`Remove ${x.name}`} onClick={() => void change(() => adminChecksApi.removeCustomAllergen(x.id))} className="grid size-6 place-items-center rounded-full hover:bg-navy-soft">
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
