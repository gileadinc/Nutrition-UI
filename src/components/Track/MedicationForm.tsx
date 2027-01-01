"use client";

/** Register a medication in three answers: what, how much, when (forkthis-web `MedicationForm`). */

import { useState } from "react";
import { PrimaryButton, SecondaryButton } from "@/components/Button";
import { AppTextField } from "@/components/TextField";
import { useMedications, useRequireAccount } from "@/lib/store";
import { cn } from "@/lib/utils";
import {
  FREQUENCIES,
  isScheduleValid,
  MedicationScheduleFields,
  newSchedule,
  scheduleInput,
} from "./MedicationScheduleFields";

const COMMON_MEDICATIONS = [
  "Vitamin D",
  "Vitamin B12",
  "Iron",
  "Omega-3",
  "Multivitamin",
  "Magnesium",
] as const;
const DOSE_UNITS = ["mg", "mcg", "IU", "tablet", "capsule"] as const;
type DoseUnit = (typeof DOSE_UNITS)[number];

/** "500mg", "2 tablets": counted units take a space and a plural. */
const joinDose = (amount: string, unit: DoseUnit) =>
  unit === "tablet" || unit === "capsule"
    ? `${amount} ${unit}${Number(amount) === 1 ? "" : "s"}`
    : `${amount}${unit}`;

export function ChipRail({
  label,
  options,
  value,
  onPick,
}: {
  label: string;
  options: readonly string[];
  value: string;
  onPick: (value: string) => void;
}) {
  return (
    <div role="group" aria-label={label} className="rail-scroll mt-2.5 flex gap-2 overflow-x-auto">
      {options.map((o) => (
        <button
          key={o}
          type="button"
          aria-pressed={o === value}
          onClick={() => onPick(o)}
          className={cn(
            "tap-44 relative h-10 shrink-0 rounded-full border px-4 text-[0.8125rem] type-item-title focus-visible:outline-2 focus-visible:outline-focus",
            o === value
              ? "border-brand-navy bg-navy-soft text-brand-navy"
              : "border-border-default bg-white text-text-primary",
          )}
        >
          {o}
        </button>
      ))}
    </div>
  );
}

export function MedicationForm({
  onAdded,
  className,
}: {
  onAdded: (name: string, dose: string, when: string, another: boolean) => void;
  className?: string;
}) {
  const requireAccount = useRequireAccount();
  const { meds, reminders, add } = useMedications();
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const [unit, setUnit] = useState<DoseUnit>("mg");
  const [schedule, setSchedule] = useState(newSchedule);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const trimmed = name.trim();
  const dose = joinDose(amount, unit);
  const ready = trimmed !== "" && Number(amount) > 0 && isScheduleValid(schedule);

  const rename = (value: string) => {
    setName(value);
    setError(null);
  };
  const submit = async (another = false) => {
    if (!ready || saving || !requireAccount("Tracking")) return;
    if ([...reminders, ...meds].some((m) => m.name.toLowerCase() === trimmed.toLowerCase())) {
      setError(`${trimmed} is already on your list.`);
      return;
    }
    setSaving(true);
    const created = await add({ name: trimmed, dose, ...scheduleInput(schedule) });
    setSaving(false);
    if (!created) return;
    const when = `${FREQUENCIES[schedule.frequency]} · ${scheduleInput(schedule).times.join(", ")}`;
    if (another) {
      setName("");
      setAmount("");
      setUnit("mg");
      setSchedule(newSchedule());
      setError(null);
    }
    onAdded(trimmed, dose, when, another);
  };

  return (
    <form
      noValidate
      className={className}
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <AppTextField
        label="What are you taking?"
        labelAbove
        value={name}
        onChange={rename}
        placeholder="Medication or supplement"
        autoCapitalize="words"
        autoComplete="off"
      />
      <ChipRail
        label="Common medications"
        options={COMMON_MEDICATIONS}
        value={name}
        onPick={rename}
      />
      <AppTextField
        label="How much?"
        labelAbove
        className="mt-[22px]"
        value={amount}
        onChange={(v) => setAmount(v.replace(/[^0-9.-]/g, ""))}
        error={amount !== "" && !(Number(amount) > 0) ? "Enter a dose above zero." : undefined}
        placeholder="Amount, e.g. 500"
        type="number"
        autoComplete="off"
      />
      <ChipRail
        label="Unit"
        options={DOSE_UNITS}
        value={unit}
        onPick={(v) => setUnit(v as DoseUnit)}
      />
      <div className="mt-[22px]">
        <MedicationScheduleFields value={schedule} onChange={setSchedule} />
      </div>
      {error && (
        <p role="alert" className="mt-2 text-[0.8125rem] type-meta text-error-ink">
          {error}
        </p>
      )}
      <div className="mt-2 border-t border-border-divider pb-1 pt-3">
        <p className="mb-2 text-center text-xs type-meta leading-4 text-text-secondary">
          {ready
            ? `${trimmed} · ${dose} · ${FREQUENCIES[schedule.frequency]}`
            : "Add a name and amount, and check your schedule."}
        </p>
        <div className="grid gap-2">
          <PrimaryButton
            type="submit"
            label={saving ? "Adding..." : "Add medication"}
            disabled={!ready || saving}
          />
          <SecondaryButton
            label="Save and add another"
            disabled={!ready || saving}
            onPress={() => void submit(true)}
          />
        </div>
      </div>
    </form>
  );
}
