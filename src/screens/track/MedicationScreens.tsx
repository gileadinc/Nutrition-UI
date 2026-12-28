"use client";

import { useId, useState, useSyncExternalStore } from "react";
import { Icon } from "@/components/Icon";
import { PageContainer } from "@/components/Layout";
import { ConfirmDialog } from "@/components/Collections";
import { PrimaryButton, SecondaryButton } from "@/components/Button";
import { AppTextField } from "@/components/TextField";
import { Segmented } from "@/components/Segmented";
import { Sheet } from "@/components/Sheet/Sheet";
import { CenteredShell, StatePanel } from "@/components/Feedback";
import { AdvancedFilters, FacetGroup } from "@/components/Filters";
import {
  ChipRow,
  DayGroupedList,
  HistoryHeader,
  HistoryPrivate,
  MultiChipRow,
  LogSectionTitle,
  TodayPanel,
  TrackLogLayout,
  dayGroupHeading,
  type HistoryDayGroup,
} from "@/components/Track/LogParts";
import { Link, useBack, useNavigate, useParams } from "@/lib/nav";
import { useFilterParams, useNow } from "@/lib/hooks";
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
} from "@/lib/store";
import { cn } from "@/lib/utils";

const noopSub = () => () => {};
/** False during SSR / hydration so device-local data doesn't flash a "not found" state. */
const useHydrated = () =>
  useSyncExternalStore(
    noopSub,
    () => true,
    () => false,
  );

const WHEN = ["8:00 AM", "12:00 PM", "6:00 PM", "9:00 PM"] as const;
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
const pluralUnit = (unit: string, amount: string) =>
  (unit === "tablet" || unit === "capsule") && amount.trim() !== "1" ? `${unit}s` : unit;

/** "500 mg" / "2 tablets" -> { amount: "500", unit: "mg" } (singularizing tablet/capsule). */
function splitDose(dose: string): { amount: string; unit: DoseUnit | "" } {
  const m = /^([\d.]+)\s*([A-Za-z]+?)s?$/.exec(dose.trim());
  if (!m) return { amount: "", unit: "" };
  const unit = DOSE_UNITS.find((u) => u.toLowerCase() === m[2].toLowerCase()) ?? "";
  return { amount: m[1], unit };
}
const joinDose = (amount: string, unit: string) =>
  amount.trim() && unit ? `${amount.trim()} ${pluralUnit(unit, amount)}` : amount.trim();

/**
 * "Set reminder time" sheet (forkthis-web `MedicationScreens`): separate hour/minute digit
 * entry plus an AM/PM toggle, instead of the platform's native time picker.
 */
function TimeEntrySheet({
  initial,
  onClose,
  onUse,
}: {
  initial: string;
  onClose: () => void;
  onUse: (time: string) => void;
}) {
  const titleId = useId();
  const parsed = /^(\d{1,2}):(\d{2})\s*(AM|PM)$/i.exec(initial.trim());
  const [hour, setHour] = useState(parsed ? parsed[1] : "");
  const [minute, setMinute] = useState(parsed ? parsed[2] : "");
  const [period, setPeriod] = useState<"AM" | "PM">(
    parsed ? (parsed[3].toUpperCase() as "AM" | "PM") : "AM",
  );
  const h = Number(hour);
  const m = Number(minute);
  const valid = hour !== "" && minute !== "" && h >= 1 && h <= 12 && m >= 0 && m <= 59;

  return (
    <Sheet labelledBy={titleId} closeLabel="Close set reminder time" onClose={onClose}>
      <header className="pt-3 md:pt-7">
        <h2
          id={titleId}
          className="text-xl type-section-title leading-7 tracking-[-0.9px] text-brand-navy"
        >
          Set reminder time
        </h2>
        <p className="mt-1 text-sm text-text-secondary">
          Enter the hour (1–12) and minute (0–59), then choose AM or PM.
        </p>
      </header>
      <div className="mt-5 flex items-end gap-3">
        <AppTextField
          label="Hour"
          value={hour}
          onChange={(v) => setHour(v.replace(/\D/g, "").slice(0, 2))}
          placeholder="9"
        />
        <span className="pb-3.5 text-xl text-text-secondary">:</span>
        <AppTextField
          label="Minute"
          value={minute}
          onChange={(v) => setMinute(v.replace(/\D/g, "").slice(0, 2))}
          placeholder="00"
        />
        <div className="flex shrink-0 gap-1.5 pb-1">
          {(["AM", "PM"] as const).map((p) => (
            <button
              key={p}
              type="button"
              aria-pressed={period === p}
              onClick={() => setPeriod(p)}
              className={cn(
                "tap-44 relative flex h-11 w-12 items-center justify-center rounded-xl border text-[13px] type-button transition-colors",
                period === p
                  ? "border-brand-navy bg-brand-navy text-white"
                  : "border-border-default text-text-secondary hover:border-text-neutral-400",
              )}
            >
              {p}
            </button>
          ))}
        </div>
      </div>
      <div className="mt-6 flex gap-3 pb-1">
        <SecondaryButton label="Cancel" onPress={onClose} className="flex-1" />
        <PrimaryButton
          label="Use this time"
          disabled={!valid}
          onPress={() => {
            if (!valid) return;
            onUse(`${h}:${String(m).padStart(2, "0")} ${period}`);
            onClose();
          }}
          className="flex-1"
        />
      </div>
    </Sheet>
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
  const { find, reminders, isLoading } = useMedications();
  if (!hydrated || isLoading) return null;
  const existing = mode === "edit" ? find(id) : undefined;
  if (mode === "edit" && !existing) return <MissingMedication />;
  const times = reminders.find((r) => r.id === id)?.times;
  return <MedicationForm mode={mode} existing={existing} existingTimes={times} />;
}

const MAX_DOSES = 6;

function MedicationForm({
  mode,
  existing,
  existingTimes,
}: {
  mode: "add" | "edit";
  existing?: Medication;
  existingTimes?: string[];
}) {
  const navigate = useNavigate();
  const requireAccount = useRequireAccount();
  const { meds, add, update } = useMedications();
  const [name, setName] = useState(existing?.name ?? "");
  const initialDose = splitDose(existing?.dose ?? "");
  const [amount, setAmount] = useState(initialDose.amount);
  const [unit, setUnit] = useState<DoseUnit | "">(initialDose.unit);
  const initialTimes = existingTimes?.length
    ? existingTimes
    : existing?.time
      ? [existing.time]
      : [""];
  const [times, setTimes] = useState<string[]>(initialTimes);
  const [timeSheetAt, setTimeSheetAt] = useState<number | null>(null);
  const [errors, setErrors] = useState<{ name?: string; dose?: string; time?: string }>({});

  const setCount = (raw: string) => {
    const n = Math.max(1, Math.min(MAX_DOSES, Math.floor(Number(raw)) || 1));
    setTimes((t) => (n <= t.length ? t.slice(0, n) : [...t, ...Array(n - t.length).fill("")]));
  };
  const setTimeAt = (i: number, v: string) => setTimes((t) => t.map((x, j) => (j === i ? v : x)));
  // A "When" chip fills the first empty dose (or clears the dose that already has that time).
  const toggleWhen = (w: string) =>
    setTimes((t) => {
      if (t.includes(w)) return t.map((x) => (x === w ? "" : x));
      const empty = t.findIndex((x) => !x.trim());
      const at = empty === -1 ? t.length - 1 : empty;
      return t.map((x, j) => (j === at ? w : x));
    });

  const submit = async () => {
    const n = name.trim();
    const dup = meds.some((m) => m.id !== existing?.id && m.name.toLowerCase() === n.toLowerCase());
    const cleaned = times.map((t) => t.trim().toUpperCase());
    const timeBad = cleaned.some((t) => !/^\d{1,2}:\d{2}\s*(AM|PM)$/i.test(t));
    const timeDup = new Set(cleaned).size !== cleaned.length;
    const dose = joinDose(amount, unit);
    const next = {
      name: n
        ? dup
          ? "That medication is already on today’s list."
          : undefined
        : "Name the medication.",
      dose: amount.trim() ? undefined : "Enter the amount, e.g. 200.",
      time: timeBad
        ? "Enter a scheduled time, e.g. 9:00 AM."
        : timeDup
          ? "Each dose needs its own time."
          : undefined,
    };
    setErrors(next);
    if (Object.values(next).some(Boolean) || !requireAccount("Tracking")) return;
    const input = { name: n, dose, times: cleaned };
    if (existing) {
      if (!(await update(existing.id, input))) return;
    } else {
      if (!(await add(input))) return;
      toast.success(`${n} added`, { body: `${dose} at ${cleaned.join(", ")}` });
    }
    navigate("/track/medication");
  };

  return (
    <TrackLogLayout
      title={mode === "add" ? "Add medication" : "Edit medication"}
      subtitle={
        mode === "add"
          ? "A prescription or supplement, taken daily."
          : "Keep the schedule up to date."
      }
      asideLabel="Today's schedule"
      aside={
        <TodayPanel
          title="Today's schedule"
          empty="Nothing scheduled yet."
          rows={meds.map((m) => ({ id: m.id, title: m.name, meta: `${m.dose} · ${m.time}` }))}
        />
      }
    >
      <form
        className="panel flex flex-col gap-5 p-4 md:p-5"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <AppTextField
          label="Medication name"
          value={name}
          placeholder={mode === "add" ? "e.g. Vitamin B12" : "e.g. Vitamin D3"}
          error={errors.name}
          onChange={setName}
        />
        {mode === "add" && (
          <ChipRow
            label="Common medications"
            options={COMMON_MEDICATIONS}
            value={(COMMON_MEDICATIONS as readonly string[]).includes(name) ? name : ""}
            onChange={setName}
          />
        )}
        <AppTextField
          label="Amount"
          value={amount}
          placeholder="e.g. 500"
          error={errors.dose}
          onChange={(v) => setAmount(v.replace(/[^\d.]/g, ""))}
        />
        <ChipRow label="Unit" options={DOSE_UNITS} value={unit} onChange={setUnit} />
        <AppTextField
          label="Times per day"
          type="number"
          value={String(times.length)}
          onChange={setCount}
        />
        <MultiChipRow
          label="When"
          options={WHEN}
          values={times.map((t) => t.trim().toUpperCase())}
          onToggle={toggleWhen}
        />
        {times.map((t, i) => (
          <div key={i} className="flex flex-col gap-1.5">
            <span className="text-sm type-item-title text-text-primary">
              {times.length === 1 ? "Scheduled time" : `Dose ${i + 1} time`}
            </span>
            <button
              type="button"
              onClick={() => setTimeSheetAt(i)}
              aria-invalid={i === 0 && errors.time ? true : undefined}
              className={cn(
                "panel flex h-12 w-full items-center justify-between px-4 text-left text-sm text-text-primary outline-none hover:border-text-neutral-400 focus-visible:border-focus focus-visible:ring-[3px] focus-visible:ring-focus/15",
                i === 0 && errors.time && "border-error-red",
              )}
            >
              <span className={t.trim() ? undefined : "text-text-secondary"}>
                {t.trim() || "Set reminder time"}
              </span>
              <Icon name="clock" size={18} color="var(--color-text-secondary)" />
            </button>
            {i === 0 && errors.time && (
              <p role="alert" className="text-xs type-meta text-error-red">
                {errors.time}
              </p>
            )}
          </div>
        ))}
        {timeSheetAt != null && (
          <TimeEntrySheet
            initial={times[timeSheetAt] ?? ""}
            onClose={() => setTimeSheetAt(null)}
            onUse={(time) => setTimeAt(timeSheetAt, time)}
          />
        )}
        <PrimaryButton type="submit" label={mode === "add" ? "Add medication" : "Save changes"} />
      </form>
    </TrackLogLayout>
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
      <div className="mt-6 flex flex-col gap-3">
        {!m.taken && (
          <PrimaryButton
            label="Log medication"
            onPress={() => {
              if (!requireAccount("Tracking")) return;
              void take(m.id);
              navigate("/track/medication");
            }}
          />
        )}
        <SecondaryButton
          label="Manage reminders"
          onPress={() => navigate("/track/medication/reminders")}
        />
        <SecondaryButton
          label="Edit medication"
          onPress={() => navigate(`/track/medication/edit/${m.id}`)}
        />
        <SecondaryButton label="Delete medication" onPress={() => setConfirming(true)} />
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

const DAY_CHIPS = [
  { d: 1, label: "Mon" },
  { d: 2, label: "Tue" },
  { d: 3, label: "Wed" },
  { d: 4, label: "Thu" },
  { d: 5, label: "Fri" },
  { d: 6, label: "Sat" },
  { d: 0, label: "Sun" },
] as const;

const doseName = (t: string, i: number, n: number) => {
  if (n === 1) return "Dose";
  const h = timeToMinutes(t) / 60;
  const part = h < 11 ? "Morning" : h < 16 ? "Midday" : h < 21 ? "Evening" : "Night";
  return n <= 3 ? `${part} dose` : `Dose ${i + 1}`;
};

type ReminderDraft = { days: number[]; doses: boolean[] };
const DOSE_PREFS = "forkthis.medReminderDoses";

/** Which dose times the person switched off, per medication. The API has one switch per schedule. */
function readOff(id: string): string[] {
  try {
    const all = JSON.parse(window.localStorage.getItem(DOSE_PREFS) ?? "{}") as Record<
      string,
      string[]
    >;
    return Array.isArray(all[id]) ? all[id] : [];
  } catch {
    return [];
  }
}
function writeOff(id: string, off: string[]) {
  try {
    const all = JSON.parse(window.localStorage.getItem(DOSE_PREFS) ?? "{}") as Record<
      string,
      string[]
    >;
    if (off.length) all[id] = off;
    else delete all[id];
    window.localStorage.setItem(DOSE_PREFS, JSON.stringify(all));
  } catch {
    // ignore
  }
}

export function MedicationRemindersScreen() {
  const navigate = useNavigate();
  const requireAccount = useRequireAccount();
  const { reminders, setReminderSchedule, isLoading } = useMedications();
  const [drafts, setDrafts] = useState<Record<string, ReminderDraft>>({});
  const [saving, setSaving] = useState(false);

  const draftOf = (r: (typeof reminders)[number]): ReminderDraft =>
    drafts[r.id] ?? {
      days: r.days,
      doses: r.times.map((t) => r.enabled && !readOff(r.id).includes(t)),
    };
  const patch = (r: (typeof reminders)[number], next: Partial<ReminderDraft>) =>
    setDrafts((d) => ({ ...d, [r.id]: { ...draftOf(r), ...next } }));

  const save = async () => {
    if (!requireAccount("Tracking")) return;
    setSaving(true);
    const results = await Promise.all(
      reminders.map(async (r) => {
        const d = draftOf(r);
        const ok = await setReminderSchedule(r.id, {
          enabled: d.doses.some(Boolean),
          days: d.days,
        });
        if (ok) writeOff(r.id, d.doses.some(Boolean) ? r.times.filter((_, i) => !d.doses[i]) : []);
        return ok;
      }),
    );
    setSaving(false);
    if (results.every(Boolean)) {
      toast.success("Reminders saved");
      navigate("/track/medication");
    }
  };

  return (
    <PageContainer variant="focused">
      <PageHeading
        title="Set Reminders"
        subtitle="Choose when ForkThis reminds you about each medication."
      />
      {reminders.length === 0 ? (
        <div className="panel mt-[18px] p-6 text-center">
          <p className="text-sm type-section-title text-text-primary">
            {isLoading ? "Loading your medications" : "No medications yet"}
          </p>
          {!isLoading && (
            <p className="mt-1 text-[13px] type-meta text-text-secondary">
              Add a medication to turn on reminders for it.
            </p>
          )}
        </div>
      ) : (
        <div className="mt-[18px] flex flex-col gap-4">
          {reminders.map((r) => {
            const d = draftOf(r);
            const every = d.days.length === 0 || d.days.length === 7;
            const enabledCount = d.doses.filter(Boolean).length;
            return (
              <section
                key={r.id}
                aria-label={`${r.name} reminders`}
                className="panel flex flex-col gap-4 p-4"
              >
                <div>
                  <h2 className="text-sm type-item-title text-text-primary">{r.name}</h2>
                  {r.dose && <p className="text-xs type-meta text-text-secondary">{r.dose}</p>}
                </div>
                <div>
                  <p className="text-sm type-item-title text-text-primary">Repeat schedule</p>
                  <div className="mt-2">
                    <Segmented
                      label={`${r.name} repeat schedule`}
                      value={every ? "Every day" : "Specific days"}
                      options={["Every day", "Specific days"]}
                      onChange={(v) =>
                        patch(r, {
                          days: v === "Every day" ? [] : d.days.length ? d.days : [1, 3, 5],
                        })
                      }
                    />
                  </div>
                  {!every && (
                    <>
                      <div className="mt-3 grid grid-cols-7 gap-1.5">
                        {DAY_CHIPS.map(({ d: day, label }) => {
                          const on = d.days.includes(day);
                          return (
                            <button
                              key={day}
                              type="button"
                              aria-pressed={on}
                              onClick={() => {
                                const next = on
                                  ? d.days.filter((x) => x !== day)
                                  : [...d.days, day];
                                if (next.length === 0) return;
                                patch(r, { days: next });
                              }}
                              className={cn(
                                "tap-44 h-9 rounded-full border text-[12px] transition-colors",
                                on
                                  ? "border-brand-navy bg-brand-navy type-button text-white"
                                  : "border-border-default bg-white type-button-secondary text-text-secondary",
                              )}
                            >
                              {label}
                            </button>
                          );
                        })}
                      </div>
                      <p className="mt-2 text-xs type-meta text-text-secondary">
                        {DAY_CHIPS.filter((x) => d.days.includes(x.d))
                          .map((x) => x.label)
                          .join(", ")}{" "}
                        · all enabled doses
                      </p>
                    </>
                  )}
                </div>
                <div>
                  <div className="flex items-baseline justify-between">
                    <p className="text-sm type-item-title text-text-primary">Dose times</p>
                    <p className="text-xs type-meta tabular-nums text-text-secondary">
                      {enabledCount} enabled
                    </p>
                  </div>
                  <ul className="mt-1 divide-y divide-border-divider">
                    {r.times.map((t, i) => (
                      <li key={t} className="flex items-center gap-3 py-3">
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm type-item-title text-text-primary">
                            {doseName(t, i, r.times.length)}
                          </span>
                          <span className="block text-xs type-meta text-text-secondary">{t}</span>
                        </span>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={d.doses[i]}
                          aria-label={`${r.name} ${doseName(t, i, r.times.length).toLowerCase()} reminder at ${t}`}
                          onClick={() =>
                            patch(r, { doses: d.doses.map((x, j) => (j === i ? !x : x)) })
                          }
                          className={cn(
                            "flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition-colors",
                            d.doses[i] ? "bg-primary" : "bg-border-default",
                          )}
                        >
                          <span
                            className={cn(
                              "size-5 rounded-full bg-white transition-transform",
                              d.doses[i] && "translate-x-5",
                            )}
                          />
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              </section>
            );
          })}
        </div>
      )}
      <div className="mt-[18px]">
        <PrimaryButton
          label={saving ? "Saving..." : "Save reminders"}
          disabled={saving || reminders.length === 0}
          onPress={() => void save()}
        />
      </div>
    </PageContainer>
  );
}

/* ------------------------------------------------------------ History */

const longDay = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-US", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
};

export function MedicationHistoryScreen() {
  const hydrated = useHydrated();
  const navigate = useNavigate();
  const { history } = useMedications({ history: true });
  const session = useAppSession();
  const signedOut = session.ready && !session.isSignedIn;
  const f = useFilterParams({}, ["adv"]);
  const adv = f.get("adv") === "1";
  const day = f.get("day");
  const of = f.get("of");
  const todayKey = history[0]?.date;
  const now = useNow(60_000);
  const all: { id: string; title: string; meta: string; date: string; bucket: string }[] = hydrated
    ? history.flatMap((d) =>
        d.meds.map((m) => {
          const bucket = m.taken ? "Logged" : d.date === todayKey ? doseStatus(m, now) : "Missed";
          return {
            id: `${d.date}-${m.id}`,
            title: m.name,
            meta: `${m.dose} · ${bucket}`,
            date: d.date,
            bucket,
          };
        }),
      )
    : [];
  const shown = all.filter((e) => (!day || e.date === day) && (!of || e.bucket === of));
  const dayOpts = history.map((d) => ({
    value: d.date,
    label: longDay(d.date),
    count: all.filter((e) => e.date === d.date && (!of || e.bucket === of)).length,
  }));
  const bucketOpts = [...new Set(all.map((e) => e.bucket))].sort().map((b) => ({
    value: b,
    label: b,
    count: all.filter((e) => e.bucket === b && (!day || e.date === day)).length,
  }));
  const groups: HistoryDayGroup[] = history
    .filter((d) => shown.some((e) => e.date === d.date))
    .map((d) => {
      const rows = shown
        .filter((e) => e.date === d.date)
        .map((e) => ({
          id: e.id,
          icon: "medication" as const,
          iconColor: "var(--color-brand-navy)",
          title: e.title,
          meta: e.meta,
        }));
      const takenCount = d.meds.filter((m) => m.taken).length;
      return {
        date: d.date,
        heading: dayGroupHeading(d.date, todayKey ?? d.date),
        total: d.meds.length > 0 ? `${takenCount} OF ${d.meds.length} LOGGED` : "",
        rows,
      };
    });
  return (
    <PageContainer variant="focused" pathname="/track/medication/history">
      <HistoryHeader kind="medication" />
      {signedOut ? (
        <HistoryPrivate kind="medication" />
      ) : (
      <>
      <div className="mt-4">
        <AdvancedFilters
          open={adv}
          onOpenChange={(o) => f.set("adv", o ? "1" : null)}
          activeCount={[!!day, !!of].filter(Boolean).length}
        >
          <FacetGroup
            label="Day"
            options={dayOpts}
            selected={day ? [day] : []}
            onToggle={(v) => f.set("day", day === v ? null : v)}
            onClear={() => f.set("day", null)}
          />
          <FacetGroup
            label="Kind"
            options={bucketOpts}
            selected={of ? [of] : []}
            onToggle={(v) => f.set("of", of === v ? null : v)}
            onClear={() => f.set("of", null)}
          />
        </AdvancedFilters>
      </div>
      <p className="mt-4 text-[13px] type-meta text-text-secondary">
        <span className="type-row-figure text-text-primary">{shown.length}</span>
        {shown.length === 1 ? " entry" : " entries"}
        {shown.length !== all.length && ` of ${all.length}`}
      </p>
      {shown.length === 0 ? (
        <div className="panel mt-6 p-6 text-center">
          <Icon name="database" size={24} color="var(--color-text-secondary)" />
          <p className="mt-2 text-sm type-section-title text-text-primary">
            {all.length === 0 ? "Nothing logged yet" : "Nothing matches those filters"}
          </p>
          <div className="mt-4">
            <PrimaryButton label="Log something" onPress={() => navigate("/track/medication")} />
          </div>
        </div>
      ) : (
        <DayGroupedList groups={groups} />
      )}
      </>
      )}
    </PageContainer>
  );
}
