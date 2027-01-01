"use client";

/**
 * The medication flow of the quick log sheet (forkthis-web `MedicationTab`): today's doses in
 * time order with "Mark taken", several at once, and adding a medication. Side-effect notes are
 * left out: the API has nowhere to keep them.
 */

import { useState, useSyncExternalStore } from "react";
import { Icon } from "@/components/Icon";
import { PrimaryButton, SecondaryButton } from "@/components/Button";
import { useIsDesktop, useNow } from "@/lib/hooks";
import { useNavigate } from "@/lib/nav";
import { doseStatus, timeToMinutes, useMedications, useRequireAccount, type Medication } from "@/lib/store";
import { cn } from "@/lib/utils";
import type { Result } from "./LogPanels";
import { MedicationForm } from "./MedicationForm";

const noopSub = () => () => {};
const clock = (iso: string) =>
  new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });

export function MedicationPanel({ onClose, report }: { onClose: () => void; report: (r: Result) => void }) {
  const navigate = useNavigate();
  const requireAccount = useRequireAccount();
  const { meds, reminders, take, untake, isLoading } = useMedications();
  const hydrated = useSyncExternalStore(noopSub, () => true, () => false);
  const desktop = useIsDesktop();
  const now = useNow(60_000);
  // A phone adds inside the sheet; a desktop goes to the full page.
  const [adding, setAdding] = useState(false);
  const [added, setAdded] = useState<string | null>(null);
  const [selection, setSelection] = useState<string[] | null>(null);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  if (!hydrated || isLoading) {
    return <p className="py-6 text-center text-sm text-text-secondary">Loading today’s doses…</p>;
  }

  const taken = meds.filter((m) => m.taken).length;
  const pending = meds.filter((m) => !m.taken);
  const picked = pending.filter((m) => selection?.includes(m.key));
  const waiting = pending[0];

  const record = async (requested: Medication[]) => {
    if (saving || requested.length === 0 || !requireAccount("Tracking")) return;
    setSaving(true);
    const saved: Medication[] = [];
    for (const m of requested) if (await take(m.id)) saved.push(m);
    setSaving(false);
    setSelection(null);
    setFailed(saved.length < requested.length);
    if (!saved.length) return;
    const done = taken + saved.length;
    report({
      title: saved.length === 1 ? `${saved[0].name} marked taken` : `${saved.length} doses marked taken`,
      hero: { value: `${done}/${meds.length}`, unit: "doses" },
      chips: saved.map((m) => `${m.name} · ${m.dose} · ${m.time}`),
      milestone: done === meds.length ? "All of today’s doses are done. Nicely done." : undefined,
      undo: () => {
        void (async () => {
          for (const m of [...saved].reverse()) await untake(m.id);
        })();
      },
    });
  };

  const add = () => {
    setSelection(null);
    if (desktop) {
      onClose();
      navigate("/track/medication/add");
      return;
    }
    setAdded(null);
    setAdding(true);
  };
  const addButton = (
    <button
      type="button"
      onClick={add}
      className="tap-44 relative flex min-h-[52px] w-full items-center justify-center gap-2 rounded-full border border-border-default bg-white px-5 text-[0.875rem] type-button text-primary transition-colors hover:border-brand-navy hover:bg-navy-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
    >
      <Icon name="plusSign" size={18} color="currentColor" />
      {added ? "Add another medication" : "Add a medication"}
    </button>
  );
  const addedLine = added && (
    <p role="status" className="text-[0.8125rem] type-button text-brand-navy">
      {added}
    </p>
  );

  if (adding && !desktop) {
    return (
      <div className="flex flex-col">
        <button
          type="button"
          onClick={() => setAdding(false)}
          className="tap-44 relative min-h-11 self-start px-1 text-[0.8125rem] type-button text-primary"
        >
          Back to today’s doses
        </button>
        {addedLine && <div className="mb-3">{addedLine}</div>}
        <MedicationForm
          onAdded={(name, dose, when, another) => {
            setAdded(`${name} added · ${dose}, ${when}`);
            setAdding(another);
          }}
        />
      </div>
    );
  }

  if (meds.length === 0) {
    const scheduled = reminders.length > 0;
    return (
      <div className="flex flex-col items-center gap-3 py-4 text-center">
        <span className="flex size-14 items-center justify-center rounded-full bg-brand-warm-gray">
          <Icon name="medication" size={26} color="var(--color-brand-navy)" />
        </span>
        <p className="text-[1rem] type-section-title text-brand-navy">
          {scheduled ? "No doses scheduled for today" : "Nothing to take yet"}
        </p>
        <p className="max-w-xs text-[0.8125rem] leading-5 text-text-secondary">
          {scheduled
            ? "Check the schedule to see your next dose."
            : "Add one or more medications or supplements to your schedule. Mark each dose only after taking it."}
        </p>
        <SecondaryButton label="Add a medication" onPress={add} />
        {addedLine}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-[20px] bg-navy-soft p-4">
        <p className="text-[0.75rem] type-meta text-text-secondary">
          {waiting ? "Next up" : "All done for today"}
        </p>
        <p className="mt-0.5 text-[1.125rem] type-section-title text-brand-navy">
          {waiting ? `${waiting.name} · ${waiting.time}` : `${taken} of ${meds.length} taken`}
        </p>
        <p className="mt-0.5 text-[0.75rem] type-meta text-text-secondary">
          {taken} of {meds.length} doses taken today
        </p>
      </div>

      {addedLine}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-base type-section-title text-brand-navy">Today&apos;s doses</h3>
        {(pending.length > 1 || selection) && (
          <button
            type="button"
            className="min-h-11 rounded-xl border border-border-default px-3 text-sm type-button text-primary"
            onClick={() => setSelection(selection ? null : [])}
          >
            {selection ? "Cancel selection" : "Select multiple"}
          </button>
        )}
      </div>
      <p className="text-[0.8125rem] leading-5 text-text-secondary">
        {selection
          ? "Select only doses you have already taken, then confirm. Nothing is selected automatically."
          : "Mark a dose as taken only after you’ve taken it. Undo is available if you tapped by mistake."}
      </p>
      {failed && (
        <p role="alert" className="text-sm text-accent-ink">
          Some doses could not be recorded. Check today’s schedule and try again.
        </p>
      )}
      <ul aria-label="Doses today" className="flex flex-col">
        {meds.map((m) => {
          const late = doseStatus(m, now) === "Missed" && timeToMinutes(m.time) < now.getHours() * 60 + now.getMinutes() - 30;
          return (
            <li
              key={m.key}
              className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-border-divider py-3 last:border-b-0"
            >
              {selection && !m.taken && (
                <input
                  type="checkbox"
                  className="size-5 accent-primary"
                  aria-label={`Select ${m.name}, ${m.dose}, ${m.time}`}
                  checked={selection.includes(m.key)}
                  onChange={() =>
                    setSelection(
                      selection.includes(m.key)
                        ? selection.filter((k) => k !== m.key)
                        : [...selection, m.key],
                    )
                  }
                />
              )}
              <div className="min-w-0 flex-1">
                <p className={cn("break-words text-[1rem] type-item-title", m.taken ? "text-text-secondary" : "text-text-primary")}>
                  {m.name}
                </p>
                <p className="text-[0.75rem] type-meta text-text-secondary">
                  {m.dose} ·{" "}
                  {m.taken
                    ? `Taken${m.loggedAt ? ` at ${clock(m.loggedAt)}` : ""}`
                    : late
                      ? `Not logged · due ${m.time}`
                      : `Scheduled ${m.time}`}
                </p>
              </div>
              {m.taken ? (
                <span
                  className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full bg-navy-soft px-3 text-xs type-button text-brand-navy"
                  role="img"
                  aria-label={`${m.name}: taken`}
                >
                  <Icon name="tick" size={16} color="currentColor" /> Taken
                </span>
              ) : selection ? null : (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void record([m])}
                  aria-label={`Mark ${m.name} as taken`}
                  className="tap-44 relative inline-flex min-h-11 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-border-default bg-white px-3.5 text-xs type-button text-primary hover:border-brand-navy hover:bg-navy-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                >
                  <Icon name="tick" size={16} color="currentColor" /> Mark taken
                </button>
              )}
            </li>
          );
        })}
      </ul>

      {selection ? (
        <div className="grid gap-2 rounded-2xl border border-border-divider p-3">
          <p role="status" className="text-sm type-meta text-text-secondary">
            {picked.length} selected of {pending.length} unrecorded doses
          </p>
          <PrimaryButton
            label={picked.length ? `Mark ${picked.length} ${picked.length === 1 ? "dose" : "doses"} taken` : "Mark selected doses taken"}
            disabled={!picked.length || saving}
            onPress={() => void record(picked)}
          />
        </div>
      ) : (
        addButton
      )}
    </div>
  );
}
