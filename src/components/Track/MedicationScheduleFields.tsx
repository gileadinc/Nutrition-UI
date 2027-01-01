"use client";

/**
 * The schedule half of a medication, shared by add, edit and reminders (forkthis-web
 * `MedicationScheduleFields`). The API repeats daily or on chosen weekdays, so the design's
 * "every other day", "every two weeks" and "monthly" are not offered.
 */

import { useId, useState, type ReactNode } from "react";
import { PrimaryButton, SecondaryButton } from "@/components/Button";
import { Icon } from "@/components/Icon";
import type { IconName } from "@/components/Icon/icons";
import { Sheet } from "@/components/Sheet/Sheet";
import { addMinutes, timeToMinutes } from "@/lib/store";
import { cn } from "@/lib/utils";

export const FREQUENCIES = {
  daily: "Every day",
  multipleDaily: "Multiple times per day",
  weekly: "Weekly",
  specificDays: "Specific days",
} as const;
export type Frequency = keyof typeof FREQUENCIES;

export interface ScheduleValue {
  frequency: Frequency;
  /** Minutes since midnight. */
  times: number[];
  /** Weekdays it repeats on (0 = Sunday). Used by weekly and specific days. */
  weekdays: number[];
}

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
/** Monday first, as the picker lists them. */
const WEEK = [1, 2, 3, 4, 5, 6, 0];

export const clockLabel = (minutes: number) => addMinutes("12:00 AM", minutes);

export const newSchedule = (): ScheduleValue => ({
  frequency: "daily",
  times: [480],
  weekdays: [],
});

/** The schedule behind stored times ("9:00 PM") and repeat days (empty = every day). */
export function scheduleOf(times: string[], days: number[]): ScheduleValue {
  const minutes = times.length ? times.map(timeToMinutes) : [480];
  const weekdays = days.length === 7 ? [] : days;
  const frequency: Frequency = weekdays.length
    ? weekdays.length === 1 && minutes.length === 1
      ? "weekly"
      : "specificDays"
    : minutes.length > 1
      ? "multipleDaily"
      : "daily";
  return { frequency, times: minutes, weekdays };
}

/** What the store saves. */
export const scheduleInput = (v: ScheduleValue) => ({
  times: [...v.times].sort((a, b) => a - b).map(clockLabel),
  days: v.frequency === "weekly" || v.frequency === "specificDays" ? v.weekdays : [],
});

export const isScheduleValid = (v: ScheduleValue): boolean =>
  new Set(v.times).size === v.times.length &&
  (v.frequency !== "multipleDaily" || (v.times.length >= 2 && v.times.length <= 8)) &&
  (v.frequency !== "specificDays" || v.weekdays.length > 0);

/** The outlined row that opens a picker: its label, its value, a chevron. */
export function PickerField({
  label,
  value,
  icon,
  onPress,
}: {
  label: string;
  value: string;
  icon: IconName;
  onPress: () => void;
}) {
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      onClick={onPress}
      className="flex min-h-[60px] w-full min-w-0 items-center gap-3 rounded-2xl border border-border-default bg-white px-3.5 py-3 text-left text-brand-navy focus-visible:outline-2 focus-visible:outline-focus"
    >
      <Icon name={icon} size={19} color="currentColor" />
      <span className="min-w-0 flex-1">
        <span className="block text-xs type-meta leading-4 text-text-secondary">{label}</span>{" "}
        <span className="mt-0.5 block text-sm type-item-title leading-[18px]">{value}</span>
      </span>
      <Icon name="chevronDown" size={20} color="currentColor" />
    </button>
  );
}

function PickerSheet({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <Sheet labelledBy={id} closeLabel={`Close ${title.toLowerCase()}`} onClose={onClose}>
      <h2 id={id} className="pb-3 pt-5 text-lg type-section-title leading-6 text-brand-navy">
        {title}
      </h2>
      {children}
    </Sheet>
  );
}

export function ChoiceSheet<T extends string | number>({
  title,
  options,
  selected,
  onPick,
  onClose,
}: {
  title: string;
  options: { value: T; label: string }[];
  selected?: T;
  onPick: (value: T) => void;
  onClose: () => void;
}) {
  return (
    <PickerSheet title={title} onClose={onClose}>
      <ul className="flex flex-col gap-1">
        {options.map((o) => (
          <li key={o.value}>
            <button
              type="button"
              aria-pressed={o.value === selected}
              onClick={() => {
                onPick(o.value);
                onClose();
              }}
              className={cn(
                "flex min-h-12 w-full items-center justify-between gap-3 rounded-xl px-3 text-left text-sm type-item-title text-text-primary focus-visible:outline-2 focus-visible:outline-focus",
                o.value === selected && "bg-primary-soft",
              )}
            >
              {o.label}
              {o.value === selected && (
                <Icon name="tick" size={20} color="var(--color-brand-navy)" />
              )}
            </button>
          </li>
        ))}
      </ul>
      <SecondaryButton label="Cancel" onPress={onClose} className="mt-2" />
    </PickerSheet>
  );
}

const TIME_INPUT =
  "type-numeral mt-1 block h-14 w-full rounded-[14px] border border-border-default bg-white text-center text-lg font-semibold text-text-primary focus:outline-2 focus:outline-focus";

function DayChip({
  label,
  selected,
  onSelect,
}: {
  label: string;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onSelect}
      className={cn(
        "tap-44 relative flex h-[38px] shrink-0 items-center rounded-lg border px-4 text-sm type-button-secondary leading-5 focus-visible:outline-2 focus-visible:outline-focus",
        selected
          ? "border-transparent bg-accent-soft text-accent-ink"
          : "border-border-default bg-white text-text-secondary",
      )}
    >
      {label}
    </button>
  );
}

const CANCEL =
  "inline-flex min-h-12 w-full items-center justify-center px-3 text-sm type-button-secondary text-primary focus-visible:outline-2 focus-visible:outline-focus";

/** "Set reminder time": separate hour and minute entry plus AM/PM. */
function TimeSheet({
  minutes,
  onPick,
  onClose,
}: {
  minutes: number;
  onPick: (minutes: number) => void;
  onClose: () => void;
}) {
  const [hour, setHour] = useState(String(Math.floor(minutes / 60) % 12 || 12));
  const [minute, setMinute] = useState(String(minutes % 60).padStart(2, "0"));
  const [pm, setPm] = useState(minutes >= 720);
  const h = Number(hour);
  const m = Number(minute);
  const valid = hour !== "" && minute !== "" && h >= 1 && h <= 12 && m >= 0 && m < 60;
  const digits = (s: string) => s.replace(/\D/g, "").slice(0, 2);
  return (
    <PickerSheet title="Set reminder time" onClose={onClose}>
      <p className="text-xs type-meta leading-4 text-text-secondary">
        Enter the hour (1–12) and minute (0–59), then choose AM or PM.
      </p>
      <div className="mt-3.5 grid grid-cols-2 gap-3">
        <label className="text-xs type-meta text-text-secondary">
          Hour
          <input
            inputMode="numeric"
            value={hour}
            onChange={(e) => setHour(digits(e.target.value))}
            className={TIME_INPUT}
          />
        </label>
        <label className="text-xs type-meta text-text-secondary">
          Minute
          <input
            inputMode="numeric"
            value={minute}
            onChange={(e) => setMinute(digits(e.target.value))}
            className={TIME_INPUT}
          />
        </label>
      </div>
      <div className="mt-3.5 flex gap-2">
        <DayChip label="AM" selected={!pm} onSelect={() => setPm(false)} />
        <DayChip label="PM" selected={pm} onSelect={() => setPm(true)} />
      </div>
      <PrimaryButton
        label="Use this time"
        disabled={!valid}
        className="mt-4"
        onPress={() => {
          onPick(((h % 12) + (pm ? 12 : 0)) * 60 + m);
          onClose();
        }}
      />
      <button type="button" onClick={onClose} className={CANCEL}>
        Cancel
      </button>
    </PickerSheet>
  );
}

type Open = "frequency" | "weekday" | number | null;

export function MedicationScheduleFields({
  value,
  onChange,
}: {
  value: ScheduleValue;
  onChange: (value: ScheduleValue) => void;
}) {
  const [open, setOpen] = useState<Open>(null);
  const { frequency, times, weekdays } = value;
  const multiple = times.length > 1 || frequency === "multipleDaily";
  const close = () => setOpen(null);

  const setFrequency = (next: Frequency) => {
    if (next === frequency) return;
    onChange({
      frequency: next,
      times:
        next === "multipleDaily"
          ? times.length > 1
            ? times
            : [times[0], (times[0] + 720) % 1440]
          : [times[0]],
      weekdays: next === "weekly" ? [weekdays[0] ?? new Date().getDay()] : [],
    });
  };

  return (
    <div>
      <PickerField
        label="Frequency"
        value={FREQUENCIES[frequency]}
        icon="repeat"
        onPress={() => setOpen("frequency")}
      />
      {frequency === "weekly" && (
        <div className="mt-3">
          <PickerField
            label="Day of the week"
            value={WEEKDAYS[weekdays[0] ?? 0]}
            icon="calendar"
            onPress={() => setOpen("weekday")}
          />
        </div>
      )}
      {frequency === "specificDays" && (
        <div role="group" aria-label="Days" className="mt-3 flex flex-wrap gap-1.5">
          {WEEK.map((day) => (
            <DayChip
              key={day}
              label={WEEKDAYS[day].slice(0, 3)}
              selected={weekdays.includes(day)}
              onSelect={() =>
                onChange({
                  ...value,
                  weekdays: weekdays.includes(day)
                    ? weekdays.filter((d) => d !== day)
                    : [...weekdays, day],
                })
              }
            />
          ))}
        </div>
      )}

      <div className="mt-[18px] flex flex-col gap-2">
        {multiple && (
          <p className="text-sm type-item-title leading-[18px] text-text-primary">
            Reminder times
          </p>
        )}
        {times.map((time, i) => (
          <div key={i} className="flex items-center">
            <div className="min-w-0 flex-1">
              <PickerField
                label={multiple ? `Dose ${i + 1}` : "Reminder time"}
                value={clockLabel(time)}
                icon="clock"
                onPress={() => setOpen(i)}
              />
            </div>
            {frequency === "multipleDaily" && times.length > 2 && (
              <button
                type="button"
                aria-label={`Remove dose ${i + 1}`}
                onClick={() => onChange({ ...value, times: times.filter((_, n) => n !== i) })}
                className="flex size-12 shrink-0 items-center justify-center rounded-full text-text-secondary focus-visible:outline-2 focus-visible:outline-focus"
              >
                <Icon name="close" size={20} color="currentColor" />
              </button>
            )}
          </div>
        ))}
      </div>
      {frequency === "multipleDaily" && times.length < 8 && (
        <button
          type="button"
          className="inline-flex min-h-12 items-center gap-2 px-3 text-sm type-button-secondary text-primary focus-visible:outline-2 focus-visible:outline-focus"
          onClick={() => {
            let next = (times[times.length - 1] + 240) % 1440;
            while (times.includes(next)) next = (next + 60) % 1440;
            onChange({ ...value, times: [...times, next] });
          }}
        >
          <Icon name="plusSign" size={18} color="currentColor" />
          Add a time
        </button>
      )}
      {new Set(times).size !== times.length && (
        <p role="alert" className="text-xs type-meta leading-4 text-error-ink">
          Choose a different time for each dose.
        </p>
      )}
      <p className="mt-1.5 text-xs type-meta leading-4 text-text-secondary">
        Doses appear in your schedule. Browser alerts are optional in set reminders.
      </p>

      {open === "frequency" && (
        <ChoiceSheet
          title="Choose frequency"
          selected={frequency}
          options={(Object.keys(FREQUENCIES) as Frequency[]).map((k) => ({
            value: k,
            label: FREQUENCIES[k],
          }))}
          onPick={setFrequency}
          onClose={close}
        />
      )}
      {open === "weekday" && (
        <ChoiceSheet
          title="Choose a weekday"
          selected={weekdays[0]}
          options={WEEK.map((d) => ({ value: d, label: WEEKDAYS[d] }))}
          onPick={(day) => onChange({ ...value, weekdays: [day] })}
          onClose={close}
        />
      )}
      {typeof open === "number" && (
        <TimeSheet
          minutes={times[open]}
          onPick={(picked) =>
            onChange({ ...value, times: times.map((t, i) => (i === open ? picked : t)) })
          }
          onClose={close}
        />
      )}
    </div>
  );
}
