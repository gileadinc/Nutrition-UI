"use client";

/** Register a medication in three answers: what, how much, when (forkthis-web `MedicationForm`). */

import { useId, useState } from "react";
import { PrimaryButton, SecondaryButton } from "@/components/Button";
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

export const HEADING = "mb-2.5 block text-[0.9375rem] type-item-title leading-[19px] text-text-primary";
const FIELD =
  "block h-14 w-full rounded-2xl border border-border-default bg-white px-4 text-base type-body text-text-primary placeholder:text-text-neutral-500 focus:border-primary focus:outline-1 focus:outline-primary";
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
  const id = useId();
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
      <label htmlFor={`${id}-name`} className={HEADING}>
        What are you taking?
      </label>
      <input
        id={`${id}-name`}
        value={name}
        onChange={(e) => rename(e.target.value)}
        placeholder="Medication or supplement"
        autoCapitalize="words"
        autoComplete="off"
        className={FIELD}
      />
      <ChipRail
        label="Common medications"
        options={COMMON_MEDICATIONS}
        value={name}
        onPick={rename}
      />
      <label htmlFor={`${id}-amount`} className={cn(HEADING, "mt-[22px]")}>
        How much?
      </label>
      <input
        id={`${id}-amount`}
        value={amount}
        onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ""))}
        placeholder="Amount, e.g. 500"
        inputMode="decimal"
        autoComplete="off"
        className={FIELD}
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
