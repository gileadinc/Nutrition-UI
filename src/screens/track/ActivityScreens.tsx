"use client";

import { useState, useSyncExternalStore } from "react";
import { Icon, type IconName } from "@/components/Icon";
import { PageContainer } from "@/components/Layout";
import { PrimaryButton } from "@/components/Button";
import { ICON_WELL } from "@/components/styles";
import { cn } from "@/lib/utils";
import { AppTextField } from "@/components/TextField";
import { AdvancedFilters, FacetGroup } from "@/components/Filters";
import {
  DayGroupedList,
  HistoryHeader,
  ChipRow,
  HistoryPrivate,
  LogSectionTitle,
  ProgressCard,
  TodayPanel,
  TrackLogLayout,
  dayGroupHeading,
  type HistoryDayGroup,
} from "@/components/Track/LogParts";
import { Link, useBack, useNavigate } from "@/lib/nav";
import { useFilterParams } from "@/lib/hooks";
import { isoDate } from "@/lib/nutrition";
import { toast, useActivity, useAppSession, useRequireAccount } from "@/lib/store";

const noopSub = () => () => {};
const useHydrated = () =>
  useSyncExternalStore(
    noopSub,
    () => true,
    () => false,
  );

const PRESETS = [
  { name: "Walking", minutes: 25, calories: 140 },
  { name: "Strength training", minutes: 35, calories: 210 },
  { name: "Running", minutes: 20, calories: 190 },
  { name: "Cycling", minutes: 30, calories: 240 },
  { name: "Swimming", minutes: 30, calories: 230 },
];

const iconFor = (name: string): IconName => {
  const t = name.toLowerCase();
  return t.includes("walk")
    ? "walking"
    : t.includes("run")
      ? "runningShoes"
      : t.includes("cycl") || t.includes("bike")
        ? "bicycle"
        : t.includes("swim")
          ? "swimming"
          : t.includes("strength") || t.includes("weight") || t.includes("gym")
            ? "dumbbell"
          : "activity";
};

const whole = (s: string, max: number) => {
  const n = Number(s.trim());
  return !Number.isFinite(n) || !Number.isInteger(n) || n <= 0 || n > max ? null : n;
};

function useLogActivity() {
  const requireAccount = useRequireAccount();
  const navigate = useNavigate();
  const { add, remove } = useActivity();
  return (input: { name: string; minutes: number; calories: number }) => {
    if (!requireAccount("Tracking")) return false;
    const entry = add(input);
    toast.success(`${input.name} logged`, {
      body: `${input.minutes} min · ${input.calories} kcal`,
      action: { label: "Undo", run: () => remove(entry.id) },
      link: { label: "View in Track", href: "/track", run: () => navigate("/track") },
    });
    return true;
  };
}

function TodayActivityPanel() {
  const hydrated = useHydrated();
  const { todayEntries, todayMinutes, remove, add } = useActivity();
  const requireAccount = useRequireAccount();
  const list = hydrated ? todayEntries : [];
  return (
    <TodayPanel
      title="Today's Activity"
      total={list.length ? `${todayMinutes} min` : undefined}
      empty="Nothing logged yet today."
      rows={list.map((e) => ({
        id: e.id,
        title: e.name,
        at: e.loggedAt,
        meta: `${e.minutes} min · ${e.calories} kcal`,
        onRemove: () => {
          if (!requireAccount("Tracking")) return;
          remove(e.id);
          toast.success(`${e.name} removed`, {
            action: {
              label: "Undo",
              run: () =>
                add(
                  { name: e.name, minutes: e.minutes, calories: e.calories },
                  new Date(e.loggedAt),
                ),
            },
          });
        },
      }))}
      footer={
        <Link to="/track/activity/history" className="tap-24 text-[13px] type-button text-primary">
          Activity history
        </Link>
      }
    />
  );
}

/* ------------------------------------------------------------ Picker */

export function LogActivityPickerScreen() {
  const hydrated = useHydrated();
  const { todayMinutes, todayCalories, goalMinutes, recents } = useActivity();
  const log = useLogActivity();
  const recent = hydrated ? recents : [];
  const seen = new Set(recent.map((r) => r.name.trim().toLowerCase()));
  const items = [
    ...recent.map((r) => ({
      name: r.name,
      minutes: r.minutes,
      calories: r.calories,
      recent: true,
    })),
    ...PRESETS.filter((p) => !seen.has(p.name.toLowerCase())).map((p) => ({ ...p, recent: false })),
  ];
  const minutes = hydrated ? todayMinutes : 0;
  const kcal = hydrated ? todayCalories : 0;
  const [picked, setPicked] = useState<string | null>(null);
  const [duration, setDuration] = useState<number | null>(null);
  const selected = items.find((i) => i.name === picked) ?? items[0];
  const length = duration ?? selected.minutes;
  const durations = [...new Set([10, 20, 30, 45, 60, selected.minutes])].sort((a, b) => a - b);
  const burn = Math.max(1, Math.round((selected.calories / selected.minutes) * length));
  const select = (activity: (typeof items)[number]) => {
    setPicked(activity.name);
    setDuration(activity.minutes);
  };
  return (
    <TrackLogLayout
      title="Log Activity"
      subtitle="Choose an activity, adjust the time, then review before logging."
      asideLabel="Today's Activity"
      aside={<TodayActivityPanel />}
    >
      <ProgressCard
        label="Active Minutes Today"
        value={minutes}
        goal={goalMinutes}
        unit="min"
        color="var(--color-brand-navy)"
        extra={kcal > 0 ? `${kcal} kcal burned` : undefined}
      />
      <section className="mt-5" aria-label="Choose an activity">
        <LogSectionTitle>1 · Choose an Activity</LogSectionTitle>
        <div role="radiogroup" aria-label="Activity type" className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {items.map((activity) => {
            const active = selected.name === activity.name;
            return (
              <button
                key={activity.name}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => select(activity)}
                className={cn(
                  "panel flex min-h-[88px] flex-col items-start p-3 text-left transition-colors",
                  active
                    ? "border-brand-navy bg-navy-soft text-brand-navy"
                    : "text-text-primary hover:border-brand-navy/30 hover:bg-navy-soft/40",
                )}
              >
                <span className="flex w-full items-center justify-between gap-2">
                  <span className={cn("flex size-9 items-center justify-center rounded-full", ICON_WELL)}>
                    <Icon name={iconFor(activity.name)} size={17} color="var(--color-icon-well-ink)" />
                  </span>
                  {active && <Icon name="checkCircle" size={18} color="var(--color-accent-graphic)" />}
                </span>
                <span className="mt-2 line-clamp-1 text-[13px] type-item-title">{activity.name}</span>
                <span className="line-clamp-1 text-[11px] type-meta text-text-secondary">
                  {activity.minutes} min · {activity.calories} kcal{activity.recent && " · Recent"}
                </span>
              </button>
            );
          })}
        </div>

        <div className="mt-3 rounded-[20px] border border-border-divider bg-white p-4 md:p-5">
          <LogSectionTitle>2 · Set the Duration</LogSectionTitle>
          <ChipRow
            label="Duration"
            options={durations}
            value={length}
            onChange={setDuration}
            format={(m) => `${m} min`}
          />
          <div className="mt-4 flex items-center gap-4 rounded-2xl bg-brand-warm-gray px-4 py-3">
            <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-full", ICON_WELL)}>
              <Icon name={iconFor(selected.name)} size={18} color="var(--color-icon-well-ink)" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[13px] type-item-title text-text-primary">
                {selected.name}
              </span>
              <span className="block text-[12px] type-meta text-text-secondary">
                {length} min · about {burn} kcal
              </span>
            </span>
          </div>
          <div className="mt-4">
            <PrimaryButton
              label={`Log ${length} min`}
              onPress={() => void log({ name: selected.name, minutes: length, calories: burn })}
            />
          </div>
        </div>
        <Link
          to="/track/activity/custom"
          className="panel mt-3 flex min-h-12 items-center justify-center gap-2 border-dashed px-4 text-[13px] type-button-secondary text-text-primary transition-colors hover:border-text-neutral-400"
        >
          <Icon name="pencilEdit" size={15} color="var(--color-text-primary)" />
          Something else? Enter it yourself
        </Link>
      </section>
    </TrackLogLayout>
  );
}

/* ------------------------------------------------------------ Custom */

const MIN = 5;
const MAX = 120;

export function LogActivityScreen() {
  const back = useBack("/track");
  const log = useLogActivity();
  const [name, setName] = useState("");
  const [minutes, setMinutes] = useState("");
  const [calories, setCalories] = useState("");
  const [errors, setErrors] = useState<{ title?: string; minutes?: string; calories?: string }>({});
  const mins = whole(minutes, 600);
  const estimate = mins === null ? null : Math.round(mins * 6);

  const submit = () => {
    const kcal = whole(calories, 3000);
    const e = {
      title: name.trim() ? undefined : "Name the activity.",
      minutes: mins === null ? "Enter minutes between 1 and 600." : undefined,
      calories: kcal === null ? "Enter calories between 1 and 3000." : undefined,
    };
    setErrors(e);
    if (Object.values(e).some(Boolean) || mins === null || kcal === null) return;
    if (log({ name: name.trim(), minutes: mins, calories: kcal })) back();
  };

  return (
    <TrackLogLayout
      title="Custom Activity"
      subtitle="What you did and for how long."
      asideLabel="Today's Activity"
      aside={<TodayActivityPanel />}
    >
      <form
        className="panel flex flex-col gap-5 p-4 md:p-5"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <AppTextField
          label="What did you do?"
          value={name}
          error={errors.title}
          onChange={setName}
        />
        <div>
          <div className="flex items-baseline justify-between gap-3">
            <p className="text-[13px] type-item-title text-text-primary">Duration</p>
            <span className="flex items-baseline gap-1">
              <span className="text-[32px] leading-none type-numeral tabular-nums tracking-[-1px] text-brand-navy">
                {mins ?? 0}
              </span>
              <span className="text-xs type-meta text-text-secondary">min</span>
            </span>
          </div>
          <input
            type="range"
            aria-label="Duration in minutes"
            min={MIN}
            max={MAX}
            step={1}
            value={Math.min(MAX, Math.max(MIN, mins ?? MIN))}
            onChange={(e) => setMinutes(e.target.value)}
            className="mt-2 h-6 w-full cursor-pointer accent-primary"
          />
          <div
            aria-hidden="true"
            className="mt-1.5 flex justify-between text-[11px] type-meta tabular-nums text-text-secondary"
          >
            <span>{MIN} min</span>
            <span>{MAX} min</span>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <AppTextField
            label="Minutes"
            type="number"
            value={minutes}
            error={errors.minutes}
            onChange={setMinutes}
          />
          <AppTextField
            label="Calories"
            type="number"
            value={calories}
            error={errors.calories}
            onChange={setCalories}
          />
        </div>
        {estimate !== null && String(estimate) !== calories.trim() && (
          <button
            type="button"
            onClick={() => setCalories(String(estimate))}
            className="tap-24 -mt-2 self-start text-[13px] type-button text-primary"
          >
            Use an estimate: about {estimate} kcal
          </button>
        )}
        <PrimaryButton type="submit" label="Log activity" />
      </form>
    </TrackLogLayout>
  );
}

/* ----------------------------------------------------------- History */

const longDay = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-US", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
};

export function ActivityHistoryScreen() {
  const hydrated = useHydrated();
  const navigate = useNavigate();
  const { entries } = useActivity();
  const session = useAppSession();
  const signedOut = session.ready && !session.isSignedIn;
  const f = useFilterParams({}, ["adv"]);
  const adv = f.get("adv") === "1";
  const day = f.get("day");
  const of = f.get("of");
  const todayKey = isoDate(new Date());
  const all = (hydrated ? entries : []).map((e) => ({
    id: e.id,
    title: e.name,
    meta: `${e.minutes} min · ${e.calories} kcal`,
    date: isoDate(new Date(e.loggedAt)),
    bucket: e.name,
  }));
  const shown = all.filter((e) => (!day || e.date === day) && (!of || e.bucket === of));
  const days = [...new Set(all.map((e) => e.date))].sort((a, b) => b.localeCompare(a));
  const dayOpts = days.map((d) => ({
    value: d,
    label: longDay(d),
    count: all.filter((e) => e.date === d && (!of || e.bucket === of)).length,
  }));
  const bucketOpts = [...new Set(all.map((e) => e.bucket))].sort().map((b) => ({
    value: b,
    label: b,
    count: all.filter((e) => e.bucket === b && (!day || e.date === day)).length,
  }));
  const groups: HistoryDayGroup[] = days
    .filter((d) => shown.some((e) => e.date === d))
    .map((d) => {
      const rows = shown
        .filter((e) => e.date === d)
        .map((e) => ({
          id: e.id,
          icon: iconFor(e.title),
          iconColor: "var(--color-brand-navy)",
          title: e.title,
          meta: e.meta,
        }));
      const dayMinutes = entries
        .filter((e) => isoDate(new Date(e.loggedAt)) === d)
        .reduce((s, e) => s + e.minutes, 0);
      return {
        date: d,
        heading: dayGroupHeading(d, todayKey),
        total: dayMinutes > 0 ? `${dayMinutes} min` : "",
        rows,
      };
    });
  return (
    <PageContainer variant="focused" pathname="/track/activity/history">
      <HistoryHeader kind="activity" />
      {signedOut ? (
        <HistoryPrivate kind="activity" />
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
            label="Activity"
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
            <PrimaryButton label="Log something" onPress={() => navigate("/track/activity")} />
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
