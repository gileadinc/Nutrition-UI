"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import { Icon, type IconName } from "@/components/Icon";
import { PrimaryButton } from "@/components/Button";
import { Segmented } from "@/components/Segmented";
import { isoDate } from "@/lib/nutrition";
import { useRequireAccount } from "@/lib/store";
import {
  REMINDER_KINDS,
  WEEKDAYS,
  addReminder,
  clockLabel,
  dateLabel,
  removeReminder,
  repeatLabel,
  useReminders,
  type ReminderKind,
} from "@/lib/store/reminders";

type Mode = "Every day" | "Weekdays" | "Dates";

/** Each kind's icon and the times people usually want for it. */
const KINDS: Record<ReminderKind, { icon: IconName; presets: [string, string][] }> = {
  meal: { icon: "forkSpoon", presets: [["Breakfast", "08:00"], ["Lunch", "12:30"], ["Dinner", "19:00"]] },
  water: { icon: "droplet", presets: [["Morning", "09:00"], ["Midday", "13:00"], ["Afternoon", "16:00"]] },
  activity: { icon: "walking", presets: [["Morning", "07:00"], ["Lunch", "12:00"], ["Evening", "18:00"]] },
  weight: { icon: "weightScale", presets: [["Waking", "07:00"], ["Morning", "08:30"], ["Evening", "21:00"]] },
};

const pad = (n: number) => String(n).padStart(2, "0");

const picked = (on: boolean) =>
  on ? "border-brand-navy bg-brand-navy text-white" : "border-border-default bg-white text-text-primary";

function Step({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onPress}
      className="flex size-11 items-center justify-center rounded-full bg-white text-brand-navy"
    >
      <Icon name={icon} size={18} color="currentColor" />
    </button>
  );
}

/** Hour and minute steppers with AM/PM, in place of the browser's time box. */
function TimePicker({ value, onChange }: { value: string; onChange: (time: string) => void }) {
  const [h, m] = value.split(":").map(Number);
  const shift = (minutes: number) => {
    const total = (h * 60 + m + minutes + 1440) % 1440;
    onChange(`${pad(Math.floor(total / 60))}:${pad(total % 60)}`);
  };
  const column = (name: string, shown: string, by: number) => (
    <div role="group" aria-label={name} className="flex flex-col items-center gap-1.5">
      <Step icon="plusSign" label={`Later ${name.toLowerCase()}`} onPress={() => shift(by)} />
      <span className="w-16 text-center text-[36px] type-row-figure leading-none tabular-nums text-brand-navy">
        {shown}
      </span>
      <Step icon="minusSign" label={`Earlier ${name.toLowerCase()}`} onPress={() => shift(-by)} />
    </div>
  );
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl bg-navy-soft p-4">
      <p className="sr-only" aria-live="polite">
        {clockLabel(value)}
      </p>
      <div className="flex items-center gap-2">
        {column("Hour", String(h % 12 || 12), 60)}
        <span aria-hidden className="text-[32px] text-brand-navy">
          :
        </span>
        {column("Minute", pad(m), 5)}
      </div>
      <div className="w-40">
        <Segmented
          label="AM or PM"
          options={["AM", "PM"]}
          value={h < 12 ? "AM" : "PM"}
          onChange={(v) => v !== (h < 12 ? "AM" : "PM") && shift(720)}
        />
      </div>
    </div>
  );
}

/** A month of tappable days; past days are off. */
function DatePicker({ selected, onToggle }: { selected: string[]; onToggle: (date: string) => void }) {
  const now = new Date();
  const today = isoDate(now);
  const [offset, setOffset] = useState(0);
  const first = new Date(now.getFullYear(), now.getMonth() + offset, 1);
  const count = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const month = first.toLocaleDateString("en-US", { month: "long", year: "numeric" });
  const arrow = "flex size-9 items-center justify-center rounded-full text-brand-navy hover:bg-navy-soft disabled:opacity-30";

  return (
    <div className="rounded-2xl border border-border-divider p-3">
      <div className="flex items-center justify-between">
        <button type="button" aria-label="Previous month" disabled={offset === 0} onClick={() => setOffset(offset - 1)} className={arrow}>
          <Icon name="chevronLeft" size={16} color="currentColor" />
        </button>
        <p aria-live="polite" className="text-sm type-item-title text-brand-navy">
          {month}
        </p>
        <button type="button" aria-label="Next month" disabled={offset === 11} onClick={() => setOffset(offset + 1)} className={arrow}>
          <Icon name="chevronRight" size={16} color="currentColor" />
        </button>
      </div>
      <div className="mt-2 grid grid-cols-7 justify-items-center gap-y-1">
        {WEEKDAYS.map((d) => (
          <span key={d} aria-hidden className="text-[11px] type-meta text-text-secondary">
            {d[0]}
          </span>
        ))}
        {Array.from({ length: (first.getDay() + 6) % 7 }, (_, i) => (
          <span key={`blank-${i}`} />
        ))}
        {Array.from({ length: count }, (_, i) => {
          const key = isoDate(new Date(first.getFullYear(), first.getMonth(), i + 1));
          const on = selected.includes(key);
          return (
            <button
              key={key}
              type="button"
              aria-label={dateLabel(key)}
              aria-pressed={on}
              disabled={key < today}
              onClick={() => onToggle(key)}
              className={cn(
                "size-9 rounded-full text-[13px] tabular-nums disabled:opacity-30",
                on ? "bg-brand-navy text-white" : "text-text-primary enabled:hover:bg-navy-soft",
              )}
            >
              {i + 1}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Set a time to be reminded about a meal, water, activity or a weigh-in. */
export function CustomReminders() {
  const { owner, reminders } = useReminders();
  const requireAccount = useRequireAccount();
  const [kind, setKind] = useState<ReminderKind>("meal");
  const [time, setTime] = useState("12:30");
  const [mode, setMode] = useState<Mode>("Every day");
  const [days, setDays] = useState<number[]>([1, 2, 3, 4, 5]);
  const [dates, setDates] = useState<string[]>([]);
  const [adjusting, setAdjusting] = useState(false);
  const ready = mode === "Every day" || (mode === "Weekdays" ? days.length > 0 : dates.length > 0);
  const repeat = mode === "Weekdays" ? { days: [...days].sort() } : mode === "Dates" ? { dates } : {};
  const summary = ready
    ? `${REMINDER_KINDS[kind].label} at ${clockLabel(time)} · ${repeatLabel(repeat)}`
    : mode === "Weekdays"
      ? "Choose at least one day."
      : "Choose at least one date.";

  return (
    <div className="flex flex-col gap-4">
      <section aria-labelledby="custom-reminders-heading" className="panel p-4">
        <div className="flex items-start gap-3">
          <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent-ink">
            <Icon name="calendarAdd" size={20} color="currentColor" />
          </span>
          <div className="min-w-0">
            <h2 id="custom-reminders-heading" className="text-base type-section-title leading-5 text-brand-navy">
              Set a Reminder
            </h2>
            <p className="mt-1 text-xs type-meta leading-5 text-text-secondary">
              Choose what and when. Saved in this browser; medication times are set under medication.
            </p>
          </div>
        </div>

        <form
          className="mt-4 flex flex-col gap-5"
          onSubmit={(e) => {
            e.preventDefault();
            if (!ready || !requireAccount("Reminders") || !owner) return;
            addReminder(owner, kind, time, repeat);
            setDates([]);
          }}
        >
          <div role="radiogroup" aria-label="Remind me about" className="grid grid-cols-2 gap-2 min-[450px]:grid-cols-4">
            {(Object.keys(KINDS) as ReminderKind[]).map((k) => (
              <button
                key={k}
                type="button"
                role="radio"
                aria-checked={kind === k}
                onClick={() => {
                  setKind(k);
                  setTime(KINDS[k].presets[0][1]);
                }}
                className={cn(
                  "flex min-h-12 items-center gap-2 rounded-xl border p-2 text-left text-xs type-button text-brand-navy",
                  kind === k ? "border-selected bg-accent-soft" : "border-border-default bg-white",
                )}
              >
                <span
                  className={cn(
                    "flex size-9 shrink-0 items-center justify-center rounded-full",
                    kind === k ? "bg-selected text-white" : "bg-navy-soft text-brand-navy",
                  )}
                >
                  <Icon name={KINDS[k].icon} size={20} color="currentColor" />
                </span>
                {REMINDER_KINDS[k].label}
              </button>
            ))}
          </div>

          <fieldset>
            <legend className="mb-2.5 text-sm type-item-title text-text-primary">What Time?</legend>
            <div className="grid grid-cols-3 gap-2">
              {KINDS[kind].presets.map(([name, preset]) => (
                <button
                  key={name}
                  type="button"
                  aria-pressed={time === preset}
                  onClick={() => setTime(preset)}
                  className={cn("flex min-h-12 flex-col items-center justify-center rounded-xl border text-[12px]", picked(time === preset))}
                >
                  {name}
                  <span className="text-[11px] tabular-nums opacity-80">{clockLabel(preset)}</span>
                </button>
              ))}
            </div>
            <button
              type="button"
              aria-expanded={adjusting}
              onClick={() => setAdjusting((v) => !v)}
              className="mt-2.5 flex min-h-12 w-full items-center gap-2 rounded-xl border border-border-default bg-white px-3 text-sm type-item-title text-brand-navy"
            >
              <Icon name="history" size={16} color="currentColor" />
              <span className="min-w-0 flex-1 text-left tabular-nums">{clockLabel(time)}</span>
              <span className="text-xs type-meta text-text-secondary">Adjust time</span>
              <Icon name={adjusting ? "arrowUpSmall" : "arrowDownSmall"} size={16} color="currentColor" />
            </button>
            {adjusting && (
              <div className="mt-2.5">
                <TimePicker value={time} onChange={setTime} />
              </div>
            )}
          </fieldset>

          <fieldset>
            <legend className="mb-2.5 text-sm type-item-title text-text-primary">How Often?</legend>
            <Segmented label="Repeat" options={["Every day", "Weekdays", "Dates"]} value={mode} onChange={setMode} />
            {mode === "Weekdays" && (
              <div role="group" aria-label="Days of the week" className="mt-2.5 flex justify-between gap-1">
                {WEEKDAYS.map((name, i) => {
                  const on = days.includes(i + 1);
                  return (
                    <button
                      key={name}
                      type="button"
                      aria-label={name}
                      aria-pressed={on}
                      onClick={() => setDays(on ? days.filter((d) => d !== i + 1) : [...days, i + 1])}
                      className={cn("size-9 rounded-full border text-[13px]", picked(on))}
                    >
                      {name[0]}
                    </button>
                  );
                })}
              </div>
            )}
            {mode === "Dates" && (
              <div className="mt-2.5">
                <DatePicker
                  selected={dates}
                  onToggle={(d) => setDates(dates.includes(d) ? dates.filter((x) => x !== d) : [...dates, d].sort())}
                />
              </div>
            )}
          </fieldset>

          <div className="flex flex-col gap-2.5">
            <p aria-live="polite" className="rounded-xl bg-brand-warm-gray px-3 py-2.5 text-center text-[13px] type-item-title text-brand-navy">
              {summary}
            </p>
            <PrimaryButton type="submit" label="Add reminder" disabled={!ready} />
          </div>
        </form>
      </section>

      <section aria-labelledby="your-reminders-heading" className="panel p-4">
        <div className="flex items-center justify-between gap-2">
          <h2 id="your-reminders-heading" className="text-[15px] type-section-title leading-5 tracking-[-0.5px] text-brand-navy">
            Your Reminders
          </h2>
          <span className="shrink-0 rounded-lg bg-navy-soft px-2 py-1 text-xs text-primary">
            {reminders.length} scheduled
          </span>
        </div>
        {reminders.length === 0 ? (
          <p className="mt-2 text-xs type-meta text-text-secondary">
            Nothing set yet. Add one above and it will show here.
          </p>
        ) : (
          <ul className="mt-2 divide-y divide-border-divider">
            {reminders.map((r) => (
              <li key={r.id} className="flex items-center gap-3 py-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-navy-soft text-brand-navy">
                  <Icon name={KINDS[r.kind].icon} size={20} color="currentColor" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[17px] type-row-figure leading-5 tabular-nums text-brand-navy">
                    {clockLabel(r.time)}
                  </span>
                  <span className="mt-0.5 block text-xs type-meta text-text-secondary">
                    {REMINDER_KINDS[r.kind].label} · {repeatLabel(r)}
                  </span>
                </span>
                <button
                  type="button"
                  aria-label={`Remove ${REMINDER_KINDS[r.kind].label} reminder at ${clockLabel(r.time)}`}
                  onClick={() => owner && removeReminder(owner, r.id)}
                  className="flex size-10 items-center justify-center rounded-full text-brand-navy hover:bg-navy-soft"
                >
                  <Icon name="trash" size={16} color="currentColor" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
