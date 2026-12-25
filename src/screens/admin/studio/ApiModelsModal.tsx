"use client";

import { useState } from "react";
import { Dialog } from "@/components/Collections";
import { adminImagesApi, getErrorMessage } from "@/lib/api";
import { useApiResource } from "@/lib/hooks";
import { toast } from "@/lib/store/toast";
import { cn } from "@/lib/utils";
import { Button } from "../primitives";
import { FIELD, Loading } from "../ui";

/**
 * The image models the server has configured, and which one is in use. Keys live on the server: the
 * API has no way to add a model or store a key from the browser, so there is no form for it here.
 */
export function ApiModelsModal({ onClose }: { onClose: () => void }) {
  const cfg = useApiResource(() => adminImagesApi.getConfig(), []);
  const [saving, setSaving] = useState("");
  const active = cfg.data?.config?.activeModelKey;

  async function use(key: string, label: string) {
    setSaving(key);
    try {
      await adminImagesApi.updateConfig({ activeModelKey: key });
      toast.success(`Now using ${label}`);
      cfg.refetch();
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setSaving("");
    }
  }

  return (
    <Dialog title="Image Generation APIs & Custom Models" onClose={onClose} className="max-w-2xl">
      <p className="text-sm text-text-secondary">Requests go through the server. Models and their keys are set up there.</p>
      <h3 className="mb-2 mt-5 text-xs font-bold uppercase tracking-wider text-text-secondary">Configured models</h3>
      {cfg.error ? (
        <p role="alert" className="text-sm text-error-ink">
          Couldn’t load the models. {cfg.error}
        </p>
      ) : !cfg.data ? (
        <Loading />
      ) : (
        <ul className="space-y-2">
          {(cfg.data.models ?? []).map((m) => {
            const label = m.label ?? m.key;
            const on = m.key === active;
            return (
              <li key={m.key} className={cn("flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5", on ? "border-brand-navy bg-[var(--admin-icon-well)]" : "border-border-default bg-white")}>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-text-primary">
                    {label}
                    {m.configured === false && <span className="ml-2 font-medium text-accent-ink">Key needed</span>}
                  </p>
                  {m.description && <p className="text-[11px] text-text-secondary">{m.description}</p>}
                </div>
                {on ? (
                  <span className="rounded-full bg-brand-navy px-2.5 py-1 text-[11px] font-semibold text-white">In use</span>
                ) : (
                  <Button variant="secondary" size="sm" loading={saving === m.key} disabled={!!saving || m.configured === false} onClick={() => void use(m.key, label)}>
                    Use
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <fieldset disabled className="mt-6 rounded-xl border border-border-default bg-[var(--admin-icon-well)] p-4">
        <legend className="sr-only">Add a custom image generation model</legend>
        <p className="text-xs font-bold uppercase tracking-wider text-brand-navy">Add custom image generation model</p>
        <p className="mt-1 text-xs text-text-secondary">Not available yet: the server can’t store a new model or key.</p>
        <div className="mt-3 grid gap-3 opacity-60 sm:grid-cols-2">
          {[
            ["Display name", "e.g., Flux Pro"],
            ["Model ID", "e.g., gpt-image-1"],
            ["HTTPS endpoint URL", "https://api.example.com/v1/images/generations"],
            ["API key", "Paste API key…"],
          ].map(([label, hint]) => (
            <label key={label} className="text-xs font-semibold text-text-primary">
              {label}
              <input placeholder={hint} autoComplete="off" className={cn(FIELD, "mt-1")} />
            </label>
          ))}
          {[
            ["API payload format", "OpenAI-Compatible (/v1/images/generations)"],
            ["Authentication", "Header: Authorization Bearer"],
          ].map(([label, value]) => (
            <label key={label} className="text-xs font-semibold text-text-primary">
              {label}
              <select className={cn(FIELD, "mt-1")}>
                <option>{value}</option>
              </select>
            </label>
          ))}
        </div>
        <div className="mt-3 flex justify-end">
          <Button size="sm" disabled>
            Add model
          </Button>
        </div>
      </fieldset>
    </Dialog>
  );
}
