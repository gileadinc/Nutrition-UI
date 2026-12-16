"use client";

import { useEffect, useState } from "react";
import { adminImagesApi } from "@/lib/api";
import { useApiResource } from "@/lib/hooks";
import { ROUTES } from "@/lib/constants/routes";
import { Link } from "@/lib/nav";
import { cn } from "@/lib/utils";
import { Button } from "./primitives";
import { CATEGORIES, DEFAULT_SETTINGS, updateSettings, useAdminSettings, type AdminSettings, type RuleKey } from "./settingsStore";
import { CARD, Chip, EmptyNote, FIELD } from "./ui";

const GROUPS: { label: string; rules: { key: RuleKey; label: string }[] }[] = [
  {
    label: "Text",
    rules: [
      { key: "title", label: "Title" },
      { key: "description", label: "Description" },
      { key: "category", label: "Category" },
    ],
  },
  { label: "Image", rules: [{ key: "image", label: "Image" }] },
  {
    label: "Nutrition",
    rules: [
      { key: "calories", label: "Calories" },
      { key: "protein", label: "Protein" },
      { key: "carbs", label: "Carbs" },
      { key: "fat", label: "Fat" },
    ],
  },
];

const ALWAYS: [string, string[]][] = [
  ["Recipe", ["Time", "At least one ingredient", "At least one step"]],
  ["Fast hack", ["Outcome", "Restaurant", "At least one order-script line", "At least one “why it works” point"]],
  ["Menu item", ["Restaurant", "Name", "Description"]],
  ["Restaurant", ["Name"]],
];

const SECTIONS = [
  { id: "publishing", label: "Publishing rules" },
  { id: "new-content", label: "New content" },
  { id: "images", label: "Images" },
];

export function SettingsScreen() {
  const saved = useAdminSettings();
  // Remounts once the browser's saved settings are read, so the form starts from them.
  return <SettingsForm key={JSON.stringify(saved)} saved={saved} />;
}

function SettingsForm({ saved }: { saved: AdminSettings }) {
  const [settings, setSettings] = useState(saved);
  const change = (patch: Partial<AdminSettings>) => setSettings((s) => ({ ...s, ...patch }));
  const dirty = JSON.stringify(settings) !== JSON.stringify(saved);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl type-display text-brand-navy">Settings</h1>
          <p className="mt-1 text-xs text-text-secondary">
            Publishing rules and defaults, saved in this browser. <span role="status">· {dirty ? "Unsaved changes" : "Saved"}</span>
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="ghost" size="sm" disabled={!dirty} onClick={() => setSettings(saved)}>
            Discard
          </Button>
          <Button
            size="sm"
            disabled={!dirty}
            onClick={() => updateSettings({ ...settings, houseStyle: settings.houseStyle.trim() || DEFAULT_SETTINGS.houseStyle })}
          >
            Save
          </Button>
        </div>
      </div>
      <div className="grid items-start gap-5 lg:grid-cols-[180px_minmax(0,720px)]">
        <nav aria-label="Settings sections" className="flex gap-1 overflow-x-auto lg:sticky lg:top-4 lg:flex-col">
          {SECTIONS.map((s) => (
            <a key={s.id} href={`#${s.id}`} className="shrink-0 rounded-lg px-3 py-2 text-[13px] text-text-primary hover:bg-navy-soft">
              {s.label}
            </a>
          ))}
        </nav>

        <div className="flex flex-col gap-4">
          <section id="publishing" className={cn(CARD, "scroll-mt-4")}>
            <h2 className="text-[15px] type-display text-brand-navy">Publishing rules</h2>
            <p className="text-xs text-text-secondary">
              Fields a recipe, fast hack or menu item must have before it can be submitted or published. Restaurants aren’t affected.
            </p>
            <div className="mt-4 grid gap-4 sm:grid-cols-3">
              {GROUPS.map((g) => (
                <fieldset key={g.label}>
                  <legend className="mb-2 text-xs font-semibold text-text-secondary">{g.label}</legend>
                  <div className="flex flex-col gap-2">
                    {g.rules.map((r) => (
                      <label key={r.key} className="flex h-10 items-center gap-2.5 rounded-lg border border-border-default px-3 text-[13px] text-text-primary">
                        <input
                          type="checkbox"
                          checked={settings.rules[r.key]}
                          onChange={(e) => change({ rules: { ...settings.rules, [r.key]: e.target.checked } })}
                          className="size-4 accent-[var(--admin-control-on)]"
                        />
                        {r.label}
                      </label>
                    ))}
                  </div>
                </fieldset>
              ))}
            </div>
            <div className="mt-5 border-t border-border-divider pt-4">
              <p className="text-[13px] font-semibold text-text-primary">Always required</p>
              <p className="text-xs text-text-secondary">Part of what each kind is. These can’t be switched off.</p>
              <div className="mt-3 grid gap-4 text-xs sm:grid-cols-4">
                {ALWAYS.map(([k, list]) => (
                  <div key={k}>
                    <p className="font-semibold text-text-primary">{k}</p>
                    <ul className="mt-1 space-y-0.5 text-text-secondary">
                      {list.map((x) => (
                        <li key={x}>{x}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          </section>

          <section id="new-content" className={cn(CARD, "scroll-mt-4")}>
            <h2 className="text-[15px] type-display text-brand-navy">New content</h2>
            <p className="text-xs text-text-secondary">The category a new recipe or fast hack starts with — in the editor and for bulk imports.</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {CATEGORIES.map((c) => (
                <Chip key={c} on={settings.defaultCategory === c} onClick={() => change({ defaultCategory: c })}>
                  {c}
                </Chip>
              ))}
            </div>
          </section>

          <section id="images" className={cn(CARD, "scroll-mt-4")}>
            <h2 className="text-[15px] type-display text-brand-navy">Images</h2>
            <p className="text-xs text-text-secondary">What editors are reminded of when they add artwork.</p>
            <label htmlFor="house-style" className="mt-4 block text-xs font-semibold text-text-primary">
              Image house style
            </label>
            <textarea
              id="house-style"
              rows={3}
              maxLength={300}
              value={settings.houseStyle}
              onChange={(e) => change({ houseStyle: e.target.value })}
              className={cn(FIELD, "mt-1")}
            />
            <div className="mt-1 flex justify-between text-[11px] text-text-secondary">
              <span>Shown to editors beside the image field.</span>
              <span>{settings.houseStyle.length} characters</span>
            </div>
            <div className="mt-3">
              <EmptyNote>
                This text is a reminder for people. It doesn’t change generated images — generation always uses the fixed house style shown on the Studio’s Style tab.
              </EmptyNote>
            </div>
            <div className="mt-5 border-t border-border-divider pt-4">
              <p className="text-[13px] font-semibold text-text-primary">Image model</p>
              <ImageModelSummary />
            </div>
          </section>

          <div>
            <Button
              variant="secondary"
              icon="refresh"
              onClick={() => setSettings(DEFAULT_SETTINGS)}
            >
              Reset to defaults
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

/** The model the image service is actually using, read from its config. */
function ImageModelSummary() {
  const cfg = useApiResource(() => adminImagesApi.getConfig(), []);
  if (cfg.error) return <p role="alert" className="mt-0.5 text-sm text-error-ink">Couldn’t load the image model. {cfg.error}</p>;
  if (!cfg.data) return <p className="mt-0.5 text-sm text-text-secondary">Loading…</p>;
  const label = (key?: string) => cfg.data?.models.find((m) => m.key === key)?.label ?? key ?? "—";
  const { activeModelKey, fallbackModelKey } = cfg.data.config;
  return (
    <>
      <p className="mt-0.5 text-sm text-text-primary">
        {label(activeModelKey)} <span className="text-text-secondary">· backup {label(fallbackModelKey)}</span>
      </p>
      <p className="text-[11px] text-text-secondary">
        Change it on the Studio’s{" "}
        <Link to={`${ROUTES.adminStudio}?tab=style`} className="underline">
          Style tab
        </Link>
        .
      </p>
    </>
  );
}
