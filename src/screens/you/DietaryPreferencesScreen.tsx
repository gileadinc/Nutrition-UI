"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import { Icon } from "@/components/Icon";
import { CheckMark } from "@/components/Layout";
import { AppTextField } from "@/components/TextField";
import { ProfileLayout } from "@/components/Track/ProfileParts";
import { ALLERGENS, DIETARY_PREFERENCES, addCustomEntry } from "@/lib/nutrition";
import { getErrorMessage } from "@/lib/api";
import { toast, useProfile, useRequireAccount } from "@/lib/store";
import { SELECTED_CHIP } from "@/components/styles";

function ChipPicker({
  label,
  presets,
  selected,
  onChange,
  otherLabel,
  otherPlaceholder,
}: {
  label: string;
  presets: readonly string[];
  selected: string[];
  onChange: (next: string[]) => void;
  otherLabel: string;
  otherPlaceholder: string;
}) {
  const [text, setText] = useState("");
  const custom = selected.filter((s) => !presets.includes(s));
  const toggle = (v: string) =>
    onChange(selected.includes(v) ? selected.filter((s) => s !== v) : [...selected, v]);
  const add = () => {
    const next = text
      .split(",")
      .reduce((acc, part) => addCustomEntry(acc, part, presets), selected);
    if (next !== selected) onChange(next);
    setText("");
  };
  return (
    <div>
      <div role="group" aria-label={label} className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {presets.map((p) => {
          const on = selected.includes(p);
          return (
            <button
              key={p}
              type="button"
              aria-pressed={on}
              onClick={() => toggle(p)}
              className={cn(
                "flex min-h-11 items-center justify-between gap-1.5 rounded-xl border px-3 text-left text-[13px] transition-colors",
                on
                  ? cn(SELECTED_CHIP, "type-button")
                  : "type-button-secondary border-border-default bg-white text-text-secondary hover:border-text-neutral-400",
              )}
            >
              <span className="min-w-0 break-words">{p}</span>
              <span
                aria-hidden
                className={cn(
                  "flex size-4 shrink-0 items-center justify-center rounded-full border",
                  on ? "border-current" : "border-border-default",
                )}
              >
                {on && <Icon name="tick" size={11} color="currentColor" />}
              </span>
            </button>
          );
        })}
        {custom.map((c) => (
          <span
            key={c}
            className={cn(
              "flex min-h-10 max-w-full items-center gap-1 rounded-full py-1 pl-3.5 pr-1 text-[13px] type-button",
              SELECTED_CHIP,
            )}
          >
            <CheckMark />
            <span className="min-w-0 break-words">{c}</span>
            <button
              type="button"
              aria-label={`Remove ${c}`}
              onClick={() => toggle(c)}
              className="flex size-8 shrink-0 items-center justify-center rounded-full"
            >
              <Icon name="close" size={14} color="var(--color-on-selected)" />
            </button>
          </span>
        ))}
      </div>
      <form
        className="mt-4 flex items-end gap-2 border-t border-border-divider pt-4"
        onSubmit={(e) => {
          e.preventDefault();
          add();
        }}
      >
        <AppTextField
          className="min-w-0 flex-1"
          label={otherLabel}
          placeholder={otherPlaceholder}
          value={text}
          onChange={setText}
        />
        <button
          type="submit"
          disabled={!text.trim()}
          className="panel h-14 shrink-0 px-5 text-sm type-button-secondary text-brand-navy disabled:text-text-neutral-400"
        >
          Add
        </button>
      </form>
    </div>
  );
}

const count = (n: number) => (n === 0 ? "None selected" : `${n} selected`);

export function DietaryPreferencesScreen() {
  const { profile, update } = useProfile();
  const requireAccount = useRequireAccount();
  const save = async (patch: { dietaryPreferences?: string[]; allergies?: string[] }) => {
    if (!requireAccount("Food Preferences")) return;
    try {
      await update(patch);
    } catch (err) {
      toast.error("Couldn't save your preferences", { body: getErrorMessage(err) });
    }
  };
  const [tab, setTab] = useState<"diet" | "allergies">("diet");
  const diet = profile?.dietaryPreferences ?? [];
  const allergies = profile?.allergies ?? [];
  return (
    <ProfileLayout
      wide
      title="Food Preferences"
      subtitle="Choose what you prefer and what you need to avoid. Changes save automatically."
    >
      <div
        role="group"
        aria-label="Food preference categories"
        className="mb-4 grid grid-cols-2 gap-1 rounded-2xl bg-navy-soft p-1 lg:hidden"
      >
        {(
          [
            ["diet", "Diet", "leaf", diet.length],
            ["allergies", "Allergies", "shield", allergies.length],
          ] as const
        ).map(([key, label, icon, n]) => (
          <button
            key={key}
            type="button"
            aria-pressed={tab === key}
            onClick={() => setTab(key)}
            className={cn(
              "flex min-h-12 items-center justify-center gap-2 rounded-xl border px-2 text-sm type-item-title text-primary",
              tab === key ? "border-border-divider bg-white shadow-sm" : "border-transparent",
            )}
          >
            <Icon name={icon} size={19} color="currentColor" />
            {label}
            <span className="text-xs tabular-nums text-text-secondary">{n}</span>
          </button>
        ))}
      </div>
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-2 lg:gap-6">
        <section aria-label="Dietary preferences" className={cn(tab !== "diet" && "max-lg:hidden", "rounded-2xl border border-border-divider bg-white p-3.5 sm:p-5")}>
          <header className="mb-4 flex items-start gap-3">
            <span aria-hidden className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-navy-soft text-primary">
              <Icon name="leaf" size={23} color="currentColor" />
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="text-lg type-section-title text-brand-navy">Dietary preferences</h2>
              <p className="mt-1 text-xs type-meta text-text-secondary">Vegetarian, vegan, pescatarian, halal, kosher and “-free” diets hide food that doesn’t fit.</p>
            </div>
            <span className="shrink-0 rounded-lg bg-navy-soft px-2 py-1 text-xs text-primary">{count(diet.length)}</span>
          </header>
          <ChipPicker
            label="Diet"
            presets={DIETARY_PREFERENCES}
            selected={diet}
            onChange={(dietaryPreferences) => void save({ dietaryPreferences })}
            otherLabel="Other preferences"
            otherPlaceholder="e.g. Low FODMAP, halal"
          />
        </section>
        <section aria-label="Food allergies" className={cn(tab !== "allergies" && "max-lg:hidden", "rounded-2xl border border-border-divider bg-white p-3.5 sm:p-5")}>
          <header className="mb-4 flex items-start gap-3">
            <span aria-hidden className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent-ink">
              <Icon name="shield" size={23} color="currentColor" />
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="text-lg type-section-title text-brand-navy">Food allergies</h2>
              <p className="mt-1 text-xs type-meta text-text-secondary">Choose ingredients you need to avoid.</p>
            </div>
            <span className="shrink-0 rounded-lg bg-navy-soft px-2 py-1 text-xs text-primary">{count(allergies.length)}</span>
          </header>
          <div className="mb-3 flex items-start gap-2.5 rounded-xl bg-missed-dose-surface p-3 text-text-primary">
            <Icon name="alert" size={16} color="var(--color-text-secondary)" />
            <p className="min-w-0 flex-1 type-meta text-[13px] leading-5">
              We hide recipes and Fast Hacks that name something you avoid. We match on words, so we
              can&apos;t see unlisted ingredients, cross-contamination or a restaurant&apos;s recipe
              changes. This is not a guarantee a dish is safe — check the packaging and ask the
              restaurant.
            </p>
          </div>
          <ChipPicker
            label="Allergies"
            presets={ALLERGENS}
            selected={allergies}
            onChange={(a) => void save({ allergies: a })}
            otherLabel="Other allergies"
            otherPlaceholder="e.g. Mustard, celery"
          />
        </section>
      </div>
    </ProfileLayout>
  );
}
