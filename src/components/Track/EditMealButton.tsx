"use client";

/** "Edit" on a logged meal: its name, meal and figures, saved with a PATCH. */

import { useState } from "react";
import { PrimaryButton } from "@/components/Button";
import { Dialog } from "@/components/Collections/Dialog";
import { Icon } from "@/components/Icon";
import { AppSelect, AppTextField } from "@/components/TextField";
import { getErrorMessage } from "@/lib/api";
import { MEAL_TYPES, mealApi, type MealLabel } from "@/lib/nutrition";
import { toast, useRequireAccount, useTrackingActions } from "@/lib/store";
import type { TrackMeal } from "@/lib/track";
import { cn } from "@/lib/utils";

const FIELDS = [
  { key: "calories", label: "Calories", max: 5000 },
  { key: "protein", label: "Protein (g)", max: 1000 },
  { key: "carbs", label: "Carbs (g)", max: 1000 },
  { key: "fat", label: "Fat (g)", max: 1000 },
] as const;
type Key = (typeof FIELDS)[number]["key"];

export function EditMealButton({ meal, className }: { meal: TrackMeal; className?: string }) {
  const requireAccount = useRequireAccount();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        aria-label={`Edit ${meal.title}`}
        onClick={() => requireAccount("Tracking") && setOpen(true)}
        className={cn("inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 hover:bg-brand-warm-gray", className)}
      >
        <Icon name="pencilEdit" size={14} color="currentColor" />
        Edit
      </button>
      {open && <EditMealDialog meal={meal} onClose={() => setOpen(false)} />}
    </>
  );
}

function EditMealDialog({ meal, onClose }: { meal: TrackMeal; onClose: () => void }) {
  const { update } = useTrackingActions();
  const [title, setTitle] = useState(meal.title);
  const [type, setType] = useState<MealLabel>(meal.mealType);
  const [values, setValues] = useState<Record<Key, string>>({
    calories: String(meal.calories),
    protein: String(meal.protein),
    carbs: String(meal.carbs),
    fat: String(meal.fat),
  });
  const [saving, setSaving] = useState(false);
  const errorOf = (key: Key, max: number) => {
    const v = values[key].trim();
    const n = Number(v);
    return v !== "" && n >= 0 && n <= max ? undefined : `Enter 0 to ${max.toLocaleString("en-US")}.`;
  };
  const ok = title.trim() !== "" && FIELDS.every((f) => !errorOf(f.key, f.max));

  const save = async () => {
    if (!ok || saving) return;
    setSaving(true);
    // Only what changed: the figures shown are rounded, so resending them would lose precision.
    const changed = Object.fromEntries(
      FIELDS.filter((f) => Number(values[f.key]) !== meal[f.key]).map((f) => [f.key, Number(values[f.key])]),
    );
    try {
      await update(meal.id, {
        ...changed,
        ...(type !== meal.mealType ? { mealType: mealApi(type) } : {}),
        ...(title.trim() !== meal.title ? { notes: title.trim() } : {}),
      });
      toast.success(`${title.trim()} updated`);
      onClose();
    } catch (e) {
      toast.error("Couldn't save that entry", { body: getErrorMessage(e) });
      setSaving(false);
    }
  };

  return (
    <Dialog title="Edit Entry" onClose={onClose}>
      <form
        noValidate
        className="mt-3 flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <AppTextField labelAbove label="Name" value={title} onChange={setTitle} />
        <AppSelect aria-label="Meal" value={type} onValueChange={(v) => setType(v as MealLabel)} className="h-12 px-3 text-sm">
          {MEAL_TYPES.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </AppSelect>
        <div className="grid grid-cols-2 gap-2">
          {FIELDS.map((f) => (
            <AppTextField
              key={f.key}
              labelAbove
              label={f.label}
              type="number"
              value={values[f.key]}
              error={errorOf(f.key, f.max)}
              onChange={(v) => setValues((s) => ({ ...s, [f.key]: v }))}
            />
          ))}
        </div>
        <PrimaryButton type="submit" label={saving ? "Saving..." : "Save changes"} disabled={!ok || saving} />
      </form>
    </Dialog>
  );
}
