"use client";

import { useId, useState, useSyncExternalStore } from "react";
import { Icon } from "@/components/Icon";
import { PageContainer } from "@/components/Layout";
import { ConfirmDialog } from "@/components/Collections";
import { PrimaryButton, SecondaryButton } from "@/components/Button";
import { CenteredShell, StatePanel } from "@/components/Feedback";
import {
  HistoryHeader,
  HistoryPrivate,
  LogSectionTitle,
  TodayPanel,
  TrackLogLayout,
} from "@/components/Track/LogParts";
import { isoDate } from "@/lib/nutrition";
import { HistoryBody, type HistoryEntry } from "@/components/Track/HistoryBody";
import { Link, useBack, useNavigate, useParams } from "@/lib/nav";
import { useNow } from "@/lib/hooks";
import {
  doseStatus,
  firstNameOf,
  timeToMinutes,
  toast,
  useAppSession,
  useMedications,
  useProfile,
  useRequireAccount,
  type DoseStatus,
  type Medication,
  type MedicationReminderSetting,
} from "@/lib/store";
import { MedicationAlertSettings } from "@/components/Track/MedicationAlerts";
import {
  ChoiceSheet,
  FREQUENCIES,
  isScheduleValid,
  MedicationScheduleFields,
  newSchedule,
  PickerField,
  scheduleInput,
  scheduleOf,
  type ScheduleValue,
} from "@/components/Track/MedicationScheduleFields";
import { cn } from "@/lib/utils";

const noopSub = () => () => {};
/** False during SSR / hydration so device-local data doesn't flash a "not found" state. */
const useHydrated = () =>
  useSyncExternalStore(
    noopSub,
    () => true,
    () => false,
  );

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

const HEADING = "mb-2.5 block text-[0.9375rem] type-item-title leading-[19px] text-text-primary";
const FIELD =
  "block h-14 w-full rounded-2xl border border-border-default bg-white px-4 text-base type-body text-text-primary placeholder:text-text-neutral-500 focus:border-primary focus:outline-1 focus:outline-primary";
const EDIT_FIELD =
  "block h-12 w-full rounded-xl border border-border-default bg-white px-3.5 text-base type-body text-text-primary focus:border-primary focus:outline-none";

function ChipRail({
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

const clock = (iso: string) =>
  new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });

function MissingMedication() {
  return (
    <CenteredShell>
      <StatePanel
        icon="medication"
        title="That medication isn't here"
        body="It may have been deleted from today's schedule."
        primary={{ label: "Back to medication", to: "/track/medication" }}
        secondary={{ label: "Go to Track", to: "/track" }}
      />
    </CenteredShell>
  );
}

function PageHeading({ title, subtitle }: { title: string; subtitle?: string }) {
  const back = useBack("/track/medication");
  return (
    <header className="flex items-start gap-3">
      <button
        type="button"
        aria-label="Go back"
        onClick={back}
        className="flex size-10 shrink-0 items-center justify-center rounded-full border border-border-default bg-white"
      >
        <Icon name="arrowBack" size={20} color="var(--color-text-primary)" />
      </button>
      <div>
        <h1 className="text-2xl type-display text-brand-navy" style={{ letterSpacing: "-1.08px" }}>
          {title}
        </h1>
        {subtitle && <p className="mt-1 text-sm text-text-secondary">{subtitle}</p>}
      </div>
    </header>
  );
}

const statusPill = (s: DoseStatus) =>
  s === "Logged"
    ? "bg-brand-teal-soft text-brand-navy"
    : s === "Missed"
      ? "bg-missed-dose-surface text-primary"
      : "bg-brand-warm-gray text-text-neutral-500";

/* ----------------------------------------------------------- Schedule */

function NextDoseCard({ meds, now }: { meds: Medication[]; now: Date }) {
  const taken = meds.filter((m) => m.taken).length;
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const pending = meds.filter((m) => !m.taken);
  const upcoming = pending.find((m) => timeToMinutes(m.time) >= nowMin);
  const overdue = pending.find((m) => timeToMinutes(m.time) < nowMin);
  const dur = (min: number) => {
    const h = Math.floor(min / 60);
    const m = min % 60;
    return h ? (m ? `${h}h ${m}m` : `${h}h`) : `${m}m`;
  };
  let value: string;
  let unit = "";
  let sub: string;
  let alert = false;
  // An overdue dose comes before anything later today.
  if (overdue) {
    value = "Due now";
    alert = true;
    sub = `${overdue.name} · ${overdue.time}, ${dur(nowMin - timeToMinutes(overdue.time))} ago`;
  } else if (upcoming) {
    value = dur(timeToMinutes(upcoming.time) - nowMin);
    unit = "to go";
    sub = `${upcoming.name} at ${upcoming.time}`;
  } else {
    value = "All done";
    sub = "No more doses today";
  }
  return (
    <section className="panel p-4" aria-label="Next dose">
      <div className="flex items-center gap-2">
        <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-brand-warm-gray">
          <Icon name="medication" size={14} color="var(--color-brand-navy)" />
        </span>
        <p className="text-[13px] type-item-title text-text-secondary">Next dose</p>
      </div>
      <p className="mt-3 flex items-center gap-1.5">
        {alert && <Icon name="alert" size={18} color="var(--color-accent-ink)" />}
        <span className={cn("text-[24px] type-numeral leading-[1.1] tracking-[-0.9px]", alert ? "text-primary" : "text-text-primary")}>{value}</span>
        {unit && <span className="text-xs type-meta text-text-secondary">{unit}</span>}
      </p>
      <p className="mt-1 truncate text-xs type-meta text-text-secondary">{sub}</p>
      <p className="mt-3 text-xs type-meta text-text-secondary">
        {taken === meds.length ? "All taken today" : `${taken} of ${meds.length} taken today`}
      </p>
    </section>
  );
}

export function MedicationScreen() {
  const requireAccount = useRequireAccount();
  const { meds, take, untake } = useMedications();
  const hydrated = useHydrated();
  const now = useNow(60_000);
  const list = hydrated ? meds : [];
  const missed = list.find((m) => doseStatus(m, now) === "Missed");
  const taken = list.filter((m) => m.taken).length;

  const onTake = (m: Medication) => {
    if (!requireAccount("Tracking")) return;
    void take(m.id).then((ok) => {
      if (ok)
        toast.success(`${m.name} taken`, {
          action: { label: "Undo", run: () => void untake(m.id) },
        });
    });
  };

  return (
    <TrackLogLayout
      title="Medication"
      subtitle={now.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}
      asideLabel="Medication"
      aside={
        <section className="panel px-4 pb-2 pt-3.5" aria-label="Today's doses">
          <h2 className="eyebrow text-[12px]">Today</h2>
          <p className="mt-1 text-[15px] type-row-figure tabular-nums text-text-primary">
            {taken} of {list.length}{" "}
            <span className="type-unit text-text-secondary">doses taken</span>
          </p>
          <ul className="mt-2 divide-y divide-border-divider border-t border-border-divider">
            {[
              {
                to: "/track/medication/history",
                label: "Medication history",
                icon: "history" as const,
              },
              { to: "/track/medication/reminders", label: "Reminders", icon: "bell" as const },
            ].map((l) => (
              <li key={l.to}>
                <Link
                  to={l.to}
                  className="flex min-h-11 items-center gap-3 text-[13px] type-item-title text-text-primary"
                >
                  <Icon name={l.icon} size={16} color="var(--color-text-secondary)" />
                  <span className="flex-1">{l.label}</span>
                  <Icon name="chevronRight" size={14} color="var(--color-text-neutral-400)" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      }
    >
      {missed && (
        <Link
          to="/track/medication/missed"
          className="mb-3 flex items-center gap-3 rounded-2xl bg-missed-dose-surface p-4"
        >
          <Icon name="alert" size={22} color="var(--color-accent-ink)" />
          <span className="min-w-0 flex-1">
            <span className="block text-sm type-item-title text-text-primary">Missed dose</span>
            <span className="block truncate text-xs type-meta text-text-neutral-600">
              {missed.name} was due at {missed.time}
            </span>
          </span>
        </Link>
      )}
      {list.length > 0 && <NextDoseCard meds={list} now={now} />}
      <section className="mt-6" aria-label="Today's schedule">
        <LogSectionTitle
          action={
            <span className="text-[12px] type-meta tabular-nums text-text-secondary">
              {taken} of {list.length} taken
            </span>
          }
        >
          Today&apos;s Schedule
        </LogSectionTitle>
        <div className="panel overflow-hidden">
          {list.length === 0 ? (
            <p className="p-4 text-[13px] type-meta text-text-secondary">
              Nothing scheduled yet. Add a medication or supplement to get reminders.
            </p>
          ) : (
            <ul className="divide-y divide-border-divider">
              {list.map((m) => {
                const s = doseStatus(m, now);
                return (
                  <li key={m.key} className="flex min-h-[64px] items-center gap-3 px-4 py-2.5">
                    <span className="w-[60px] shrink-0 text-[12px] type-meta tabular-nums text-text-secondary">
                      {m.time}
                    </span>
                    <Link to={`/track/medication/detail/${m.id}`} className="min-w-0 flex-1">
                      <span className="block truncate text-sm type-item-title text-text-primary">
                        {m.name}
                      </span>
                      <span
                        className={cn(
                          "block truncate text-xs type-meta",
                          s === "Missed" ? "text-primary" : "text-text-secondary",
                        )}
                      >
                        {m.dose} ·{" "}
                        {s === "Logged"
                          ? `Taken${m.loggedAt ? ` at ${clock(m.loggedAt)}` : ""}`
                          : s}
                      </span>
                    </Link>
                    {m.taken ? (
                      <span className="flex h-9 shrink-0 items-center gap-1 rounded-full bg-brand-teal-soft px-3 text-[12px] type-meta text-brand-navy">
                        <Icon name="tick" size={14} color="var(--color-brand-navy)" />
                        Taken
                      </span>
                    ) : (
                      <button
                        type="button"
                        aria-label={`Take ${m.name}`}
                        onClick={() => onTake(m)}
                        className="h-9 shrink-0 rounded-full bg-primary px-4 text-[13px] type-button text-white"
                      >
                        Take
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          <Link
            to="/track/medication/add"
            className="flex min-h-12 items-center gap-2 border-t border-border-divider px-4 text-[13px] type-button text-primary"
          >
            <Icon name="plusSign" size={16} color="var(--color-primary)" />
            Add a medication
          </Link>
        </div>
      </section>
    </TrackLogLayout>
  );
}

/* --------------------------------------------------------------- Form */

export function MedicationFormScreen({ mode }: { mode: "add" | "edit" }) {
  const hydrated = useHydrated();
  const { id = "" } = useParams<{ id: string }>();
  const { reminders, isLoading } = useMedications();
  if (!hydrated || isLoading) return null;
  if (mode === "add") return <AddMedicationForm />;
  const medication = reminders.find((r) => r.id === id);
  if (!medication) return <MissingMedication />;
  return <EditMedicationForm key={medication.id} medication={medication} />;
}

function AddMedicationForm() {
  const id = useId();
  const navigate = useNavigate();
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
  const submit = async () => {
    if (!ready || saving || !requireAccount("Tracking")) return;
    if ([...reminders, ...meds].some((m) => m.name.toLowerCase() === trimmed.toLowerCase())) {
      setError(`${trimmed} is already on your list.`);
      return;
    }
    setSaving(true);
    const created = await add({ name: trimmed, dose, ...scheduleInput(schedule) });
    setSaving(false);
    if (!created) return;
    toast.success(`${trimmed} added`, { body: dose });
    navigate("/track/medication");
  };

  return (
    <TrackLogLayout
      title="Add Medication"
      subtitle="Choose when this appears in your schedule."
      asideLabel="Today's schedule"
      aside={
        <TodayPanel
          title="Today's Schedule"
          empty="Nothing scheduled yet."
          rows={meds.map((m) => ({ id: m.key, title: m.name, meta: `${m.dose} · ${m.time}` }))}
        />
      }
    >
      <form
        noValidate
        className="panel p-5"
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
          <PrimaryButton
            type="submit"
            label={saving ? "Adding..." : "Add medication"}
            disabled={!ready || saving}
          />
        </div>
      </form>
    </TrackLogLayout>
  );
}

function EditMedicationForm({ medication }: { medication: MedicationReminderSetting }) {
  const fieldId = useId();
  const navigate = useNavigate();
  const requireAccount = useRequireAccount();
  const { update } = useMedications();
  const [name, setName] = useState(medication.name);
  const [dose, setDose] = useState(medication.dose);
  const [schedule, setSchedule] = useState(() => scheduleOf(medication.times, medication.days));
  const [error, setError] = useState(false);
  const [saving, setSaving] = useState(false);

  const save = async () => {
    if (!name.trim() || !dose.trim() || !isScheduleValid(schedule)) return setError(true);
    if (saving || !requireAccount("Tracking")) return;
    setSaving(true);
    const ok = await update(medication.id, {
      name: name.trim(),
      dose: dose.trim(),
      ...scheduleInput(schedule),
    });
    setSaving(false);
    if (!ok) return;
    toast.success("Medication updated", { body: name.trim() });
    navigate(`/track/medication/detail/${medication.id}`);
  };

  return (
    <PageContainer variant="focused">
      <PageHeading title="Edit Medication" subtitle="Keep the schedule up to date." />
      <form
        noValidate
        className="mt-5"
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <label
          htmlFor={`${fieldId}-name`}
          className="mb-2 block text-sm type-button leading-[18px] text-text-primary"
        >
          Medication name
        </label>
        <input
          id={`${fieldId}-name`}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Vitamin D3"
          className={EDIT_FIELD}
        />
        <label
          htmlFor={`${fieldId}-dose`}
          className="mb-2 mt-4 block text-sm type-button leading-[18px] text-text-primary"
        >
          Dose
        </label>
        <input
          id={`${fieldId}-dose`}
          value={dose}
          onChange={(e) => setDose(e.target.value)}
          placeholder="e.g. 2000 IU"
          className={EDIT_FIELD}
        />
        <div className="mt-4">
          <MedicationScheduleFields value={schedule} onChange={setSchedule} />
        </div>
        {error && (
          <p
            role="alert"
            className="mt-3 rounded-xl bg-error-soft p-3 text-[0.8125rem] type-meta text-error-ink"
          >
            Complete the medication name, dose, and time.
          </p>
        )}
        <div className="mt-6">
          <PrimaryButton
            type="submit"
            label={saving ? "Saving..." : "Save changes"}
            disabled={saving}
          />
        </div>
      </form>
    </PageContainer>
  );
}

/* ------------------------------------------------------------- Detail */

export function MedicationDetailScreen() {
  const hydrated = useHydrated();
  const { id = "" } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const requireAccount = useRequireAccount();
  const { find, take, remove, isLoading } = useMedications();
  const [confirming, setConfirming] = useState(false);
  const now = useNow(60_000);
  if (!hydrated || isLoading) return null;
  const m = find(id);
  if (!m) return <MissingMedication />;
  const status = doseStatus(m, now);
  return (
    <PageContainer variant="focused">
      <PageHeading title={m.name} subtitle="Medication details and reminders." />
      <section className="panel mt-4 p-5">
        <p className="text-[24px] type-numeral tracking-[-0.9px] text-brand-navy">{m.dose}</p>
        <p className="mt-1.5 text-[15px] tracking-[-0.675px] text-text-secondary">
          Scheduled for {m.time}
        </p>
        <p
          className={cn(
            "mt-3 inline-flex rounded-xl px-3 py-1.5 text-xs type-meta tracking-[-0.54px]",
            statusPill(status),
          )}
        >
          {status}
        </p>
        {m.loggedAt && (
          <p className="mt-2 text-xs type-meta tracking-[-0.54px] text-text-secondary">
            Logged at {clock(m.loggedAt)}
          </p>
        )}
      </section>
      <div className="mt-4 flex flex-col gap-3">
        <PrimaryButton
          label={m.taken ? "Logged today" : "Log medication"}
          disabled={m.taken}
          onPress={() => {
            if (!requireAccount("Tracking")) return;
            void take(m.id);
            navigate("/track/medication");
          }}
        />
        <SecondaryButton
          label="Manage reminders"
          onPress={() => navigate("/track/medication/reminders")}
        />
        <SecondaryButton
          label="Edit medication"
          onPress={() => navigate(`/track/medication/edit/${m.id}`)}
        />
        <button
          type="button"
          onClick={() => setConfirming(true)}
          className="inline-flex min-h-12 w-full items-center justify-center gap-2 px-3 text-sm type-button-secondary text-error-ink focus-visible:outline-2 focus-visible:outline-focus"
        >
          <Icon name="trash" size={18} color="currentColor" />
          Delete medication
        </button>
      </div>
      {confirming && (
        <ConfirmDialog
          title={`Delete ${m.name}?`}
          body="The medication and its reminders will be removed. Doses you've already logged stay in your history."
          confirmLabel="Yes, delete it"
          onConfirm={() => {
            if (!requireAccount("Tracking")) return setConfirming(false);
            void remove(m.id);
            navigate("/track/medication");
          }}
          onCancel={() => setConfirming(false)}
        />
      )}
    </PageContainer>
  );
}

/* ------------------------------------------------------------- Missed */

export function MissedDoseScreen() {
  const hydrated = useHydrated();
  const navigate = useNavigate();
  const requireAccount = useRequireAccount();
  const { profile } = useProfile();
  const { meds, take, untake, isLoading } = useMedications();
  const now = useNow(60_000);
  if (!hydrated || isLoading) return null;
  const m = meds.find((x) => doseStatus(x, now) === "Missed");
  if (!m) {
    return (
      <PageContainer variant="focused">
        <PageHeading title="Missed doses" subtitle="Still outstanding for today." />
        <div className="panel mt-6 p-6 text-center">
          <Icon name="checkCircle" size={24} color="var(--color-status-good)" />
          <p className="mt-2 text-sm type-section-title text-text-primary">Nothing outstanding</p>
          <p className="mt-1 text-[13px] type-meta text-text-secondary">
            No dose has gone past its time today.
          </p>
        </div>
      </PageContainer>
    );
  }
  const h = now.getHours();
  const greeting = h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
  const first = firstNameOf(profile);
  return (
    <PageContainer variant="focused">
      <header>
        <h1 className="text-[24px] type-display leading-[1.33] tracking-[-0.9px] text-brand-navy">
          {greeting}
          {first ? `, ${first}` : ""}
        </h1>
        <p className="mt-1 text-xs type-meta leading-4 tracking-[-0.54px] text-text-neutral-500">
          {now.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}
        </p>
      </header>
      <div className="mt-6 flex items-center gap-3 rounded-2xl bg-missed-dose-surface p-4">
        <Icon name="alert" size={24} color="var(--color-accent-ink)" />
        <span className="min-w-0 flex-1">
          <span className="block text-sm type-item-title tracking-[-0.63px] text-text-primary">
            Missed Dose
          </span>
          <span className="block truncate text-xs type-meta leading-4 tracking-[-0.54px] text-text-neutral-600">
            You missed your {m.time} dose of {m.name}
          </span>
        </span>
      </div>
      <h2 className="mt-5 text-base type-section-title tracking-[-0.72px] text-text-primary">
        Today&apos;s Schedule
      </h2>
      <div className="panel mt-3 flex items-center gap-3 p-4">
        <span aria-hidden className="size-2.5 shrink-0 rounded-full bg-primary" />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm type-item-title tracking-[-0.63px] text-text-primary">
            {m.name}
          </span>
          <span className="block truncate text-xs type-meta leading-4 tracking-[-0.54px] text-text-secondary">
            {m.dose} · Daily at {m.time}
          </span>
        </span>
        <span className="shrink-0 rounded-xl bg-missed-dose-surface px-3 py-1.5 text-xs type-meta tracking-[-0.54px] text-primary">
          Missed
        </span>
      </div>
      <div className="mt-5 flex flex-col gap-3">
        <PrimaryButton
          label="Log Now"
          onPress={() => {
            if (!requireAccount("Tracking")) return;
            void take(m.id).then((ok) => {
              if (ok)
                toast.success(`${m.name} logged`, {
                  body: "It is on today's schedule.",
                  action: { label: "Undo", run: () => void untake(m.id) },
                });
            });
            navigate("/track/medication");
          }}
        />
      </div>
    </PageContainer>
  );
}

/* ---------------------------------------------------------- Reminders */

export function MedicationRemindersScreen() {
  const navigate = useNavigate();
  const requireAccount = useRequireAccount();
  const { reminders, update, setReminder, isLoading } = useMedications();
  const [choosing, setChoosing] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [schedule, setSchedule] = useState<ScheduleValue | null>(null);
  const [enabled, setEnabled] = useState(true);
  const [saving, setSaving] = useState(false);
  const selected = reminders.find((r) => r.id === selectedId);

  const save = async () => {
    if (!selected || !schedule || !requireAccount("Tracking")) return;
    setSaving(true);
    const ok =
      (await update(selected.id, {
        name: selected.name,
        dose: selected.dose,
        ...scheduleInput(schedule),
      })) &&
      (enabled === selected.enabled || (await setReminder(selected.id, enabled)));
    setSaving(false);
    if (!ok) return;
    toast.success("Reminders saved");
    navigate("/track/medication");
  };

  return (
    <PageContainer variant="focused">
      <PageHeading title="Set Reminders" subtitle="Choose when each dose appears in your schedule." />
      <MedicationAlertSettings className="mt-4" />
      <div className="mt-4">
        {reminders.length === 0 ? (
          <p className="text-sm type-body text-text-primary">
            {isLoading ? "Loading your medications..." : "Add a medication to set its schedule."}
          </p>
        ) : (
          <PickerField
            label="Medication"
            value={selected?.name ?? "Choose a medication"}
            icon="medication"
            onPress={() => setChoosing(true)}
          />
        )}
      </div>
      {selected && schedule && (
        <>
          <div className="mt-[18px]">
            <MedicationScheduleFields key={selected.id} value={schedule} onChange={setSchedule} />
          </div>
          <label className="panel mt-4 flex min-h-14 items-center justify-between gap-3 px-4 text-sm type-item-title text-text-primary">
            Reminders on
            <input
              type="checkbox"
              checked={enabled}
              onChange={(e) => setEnabled(e.target.checked)}
              className="size-5 accent-primary"
            />
          </label>
          <div className="mt-[18px]">
            <PrimaryButton
              label={saving ? "Saving..." : "Save reminders"}
              disabled={saving || !isScheduleValid(schedule)}
              onPress={() => void save()}
            />
          </div>
        </>
      )}
      {choosing && (
        <ChoiceSheet
          title="Choose a Medication"
          selected={selected?.id}
          options={reminders.map((r) => ({ value: r.id, label: r.name }))}
          onPick={(id) => {
            const r = reminders.find((x) => x.id === id)!;
            setSelectedId(id);
            setSchedule(scheduleOf(r.times, r.days));
            setEnabled(r.enabled);
          }}
          onClose={() => setChoosing(false)}
        />
      )}
    </PageContainer>
  );
}

/* ------------------------------------------------------------ History */


export function MedicationHistoryScreen() {
  const hydrated = useHydrated();
  const { history } = useMedications({ history: true });
  const session = useAppSession();
  const signedOut = session.ready && !session.isSignedIn;
  const today = isoDate(new Date());
  const all: HistoryEntry[] = (hydrated ? history : []).flatMap((d) =>
    d.meds.map((m) => {
      const status = m.taken ? "Taken" : d.date < today ? "Missed" : "Not taken";
      return {
        id: `${d.date}-${m.key}`,
        date: d.date,
        at: m.loggedAt,
        title: m.name,
        summary: [m.dose, status, m.taken ? "" : m.time].filter(Boolean).join(" · "),
        bucket: m.taken ? "Logged" : "Due",
        value: m.taken ? 1 : 0,
        details: [
          ...(m.dose ? [["Dose", m.dose] as [string, string]] : []),
          ["Scheduled", m.time],
          ["Status", status],
        ],
      };
    }),
  );
  return (
    <PageContainer variant="focused" pathname="/track/medication/history">
      <HistoryHeader kind="medication" />
      {signedOut ? (
        <HistoryPrivate kind="medication" />
      ) : (
        <HistoryBody kind="medication" entries={all} />
      )}
    </PageContainer>
  );
}
