"use client";

import { useState } from "react";
import { Dialog } from "@/components/Collections";
import { adminImagesApi, getErrorMessage } from "@/lib/api";
import { useApiResource } from "@/lib/hooks";
import { toast } from "@/lib/store/toast";
import { cn } from "@/lib/utils";
import { Button } from "../primitives";
import { Loading } from "../ui";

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
    </Dialog>
  );
}
