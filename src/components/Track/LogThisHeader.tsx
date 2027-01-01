"use client";

import { useState } from "react";
import { Link } from "@/lib/nav";
import { cn } from "@/lib/utils";
import { Icon, type IconName } from "@/components/Icon";
import { AppImage } from "@/components/AppImage";
import { dayCalories, dayProtein, dayWaterOz, type TrackDay } from "@/lib/track";
import { MemberAvatar } from "@/components/Avatar/MemberAvatar";
import { SectionWordmark } from "@/components/Discover/Discover";
import type { LogTab } from "./LogSheet";
import { CustomizeButton } from "./TrackOverview";

/**
 * LogThis!'s header (forkthis-web `TrackOverview`): the wordmark over today's date, Insights and
 * Customize for an account, the avatar on a phone, then the goal card with today's three readings
 * and the Quick log button.
 */
export function LogThisHeader({
  goal,
  dateLabel,
  guest,
  avatarSeed,
  recorded,
  day,
  onQuickLog,
}: {
  goal: string;
  dateLabel: string;
  guest: boolean;
  avatarSeed: string;
  recorded: boolean;
  day: TrackDay;
  onQuickLog: () => void;
}) {
  return (
    <header className="ft-track-header flex flex-col gap-2">
      <div className="ft-track-header-row flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h1 className="type-display text-brand-navy md:text-[1.75rem]">
            <SectionWordmark title="LogThis!" />
          </h1>
          <p className="text-xs text-text-secondary">{dateLabel}</p>
        </div>
        <div className="-mr-1.5 flex shrink-0 items-center gap-1">
          {!guest && (
            <>
              <Link
                to="/track/insights"
                aria-label="Insights"
                className="flex size-11 items-center justify-center gap-2 rounded-full text-primary hover:bg-navy-soft focus-visible:outline-2 focus-visible:outline-focus md:w-auto md:border md:border-border-default md:bg-white md:px-4"
              >
                <span className="flex size-8 items-center justify-center rounded-full border border-border-default bg-white md:contents">
                  <Icon name="tabTrack" size={16} color="currentColor" />
                </span>
                <span className="hidden text-sm type-button md:inline">Insights</span>
              </Link>
              <CustomizeButton recorded={recorded} />
            </>
          )}
          <Link
            to="/you"
            aria-label="Profile"
            className="flex size-11 items-center justify-center rounded-full text-primary focus-visible:outline-2 focus-visible:outline-focus md:hidden"
          >
            <MemberAvatar seed={avatarSeed} sizeClass="size-8" />
          </Link>
        </div>
      </div>
      <GoalContext goal={goal} day={day} open={onQuickLog} />
    </header>
  );
}

/** The goal, today's recorded calories, protein and water against it, and the way to log. */
function GoalContext({ goal, day, open }: { goal: string; day: TrackDay; open: () => void }) {
  const readings = [
    { label: "Calories", unit: " kcal", value: dayCalories(day), target: day.calorieGoal, on: day.meals.length > 0 },
    { label: "Protein", unit: "g", value: dayProtein(day), target: day.proteinGoal, on: day.meals.length > 0 },
    { label: "Water", unit: "oz", value: dayWaterOz(day), target: day.waterGoalOz, on: day.hydration.length > 0 },
  ].filter((r) => r.on);
  const n = (v: number) => v.toLocaleString("en-US", { maximumFractionDigits: 1 });
  return (
    <section
      aria-label="Your daily goal"
      data-slot="goal-context"
      className="mt-3 flex min-w-0 flex-col gap-3 rounded-[18px] border border-border-default bg-white px-4 py-3.5 lg:flex-row lg:items-center lg:gap-4"
    >
      <div className="flex min-w-0 flex-1 items-center gap-2.5">
        <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-xl bg-navy-soft text-primary">
          <Icon name="target" size={23} color="currentColor" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[0.6875rem] type-meta text-text-secondary">Your goal</p>
          <p className="break-words text-base type-section-title text-brand-navy">{goal}</p>
        </div>
        <Link
          to="/you/goal?returnTo=/track"
          aria-label="Edit goal"
          className="flex min-h-11 shrink-0 items-center gap-1 px-2 text-xs type-item-title text-primary focus-visible:outline-2 focus-visible:outline-focus"
        >
          Edit <Icon name="chevronRight" size={12} />
        </Link>
      </div>
      {readings.length > 0 && (
        <dl
          className="grid min-w-0 flex-[1_1_auto] gap-3 border-t border-border-divider pt-2.5 lg:border-l lg:border-t-0 lg:pl-4 lg:pt-0"
          style={{ gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,5.5rem),1fr))" }}
        >
          {readings.map((r) => (
            <div key={r.label} className="min-w-0">
              <dt className="text-xs type-meta text-text-secondary">{r.label}</dt>
              <dd className="mt-1 break-words text-xs type-meta tabular-nums text-text-secondary">
                <strong className="text-lg type-display text-brand-navy">{n(r.value)}</strong>
                {r.target > 0 ? ` / ${n(r.target)}` : ""}
                {r.unit}
              </dd>
            </div>
          ))}
        </dl>
      )}
      <button
        type="button"
        onClick={open}
        data-variant="primary"
        className="ft-button flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-full bg-primary px-4 text-sm type-button text-white hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
      >
        <Icon name="plusSign" size={16} color="currentColor" />
        Quick log
      </button>
    </section>
  );
}

const EMPTY_LOG_CARDS = [
  { flow: "meal", title: "Food", art: "/brand/log-action-food.svg", label: "Log a meal" },
  { flow: "water", title: "Water", art: "/brand/log-action-water.svg", label: "Log water" },
  {
    flow: "activity",
    title: "Activity",
    art: "/brand/log-action-activity.svg",
    label: "Log an activity",
  },
  { flow: "sleep", title: "Sleep", art: "/brand/log-action-sleep.svg", label: "Log sleep" },
] as const;

const START_CARDS: { flow: LogTab; title: string; icon: IconName; label: string }[] = [
  { flow: "meal", title: "Meal", icon: "forkSpoon", label: "Log your meal" },
  { flow: "water", title: "Water", icon: "droplet", label: "Log your water" },
  { flow: "activity", title: "Activity", icon: "runner", label: "Log your activity" },
  { flow: "sleep", title: "Sleep", icon: "moon", label: "Log your sleep" },
  { flow: "weight", title: "Weight", icon: "weightScale", label: "Log your weight" },
];

/**
 * Nothing logged yet (forkthis-web `EmptyLogOverview`): pick what to log, then the one button
 * that does it.
 */
export function EmptyLogOverview({ open }: { open: (flow: LogTab) => void }) {
  const [selected, setSelected] = useState<LogTab>("meal");
  const card = START_CARDS.find((c) => c.flow === selected) ?? START_CARDS[0];
  return (
    <div
      data-slot="log-overview-empty"
      className="ft-log-start mx-auto flex min-h-[calc(100dvh-120px)] w-full max-w-[1060px] flex-col items-center justify-center px-1 py-7 text-center md:min-h-[calc(100dvh-180px)] md:py-12"
    >
      <h1 className="mb-3 type-display text-brand-navy md:mb-4">
        <SectionWordmark title="LogThis!" className="mx-auto h-[76px] w-auto object-contain md:h-[104px]" />
      </h1>
      <p className="mb-6 text-sm text-text-secondary md:mb-9 md:text-base">
        Choose what you’d like to log today.
      </p>
      <div
        data-slot="empty-log-choices"
        role="group"
        aria-label="Choose what to log"
        className="ft-log-start-grid w-full max-w-[1000px] px-1 py-1"
      >
        {START_CARDS.map((c) => (
          <button
            key={c.flow}
            type="button"
            aria-label={c.title}
            aria-pressed={selected === c.flow}
            onClick={() => setSelected(c.flow)}
            className={cn(
              "ft-log-start-tile flex min-w-0 flex-col items-center justify-center gap-2 rounded-[24px] border px-2 py-4 text-sm type-item-title text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus motion-safe:transition-transform motion-safe:hover:-translate-y-0.5",
              selected === c.flow
                ? "border-accent-button ring-1 ring-accent-button"
                : "border-border-default hover:border-accent-graphic",
            )}
          >
            <span aria-hidden className="ft-log-start-art grid place-items-center text-navy-900">
              <Icon name={c.icon} size={44} color="currentColor" className="size-[44px] md:size-[66px]" />
            </span>
            <span className="max-w-full break-words leading-tight">{c.title}</span>
            <span aria-hidden className="ft-log-start-indicator" />
          </button>
        ))}
      </div>
      <div data-slot="empty-log-action" className="mt-7 w-full max-w-[380px] md:mt-9">
        <button
          type="button"
          data-variant="primary"
          onClick={() => open(card.flow)}
          className="ft-button flex min-h-14 w-full items-center justify-center rounded-full bg-primary px-4 text-base type-button text-white transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
        >
          {card.label}
        </button>
      </div>
    </div>
  );
}

/** A day with nothing recorded: four log shortcuts and the first-meal button. */
export function EmptyOverview({
  recorded,
  open,
}: {
  recorded: boolean;
  open: (flow: LogTab | "home") => void;
}) {
  return (
    <div className="mt-4 flex min-h-[max(350px,calc(100dvh-318px))] flex-col items-center justify-center text-center">
      <h2 className="text-[1.375rem] type-display leading-7 tracking-[-0.99px] text-brand-navy">
        {recorded ? "Bring your day into view." : "Your day starts here."}
      </h2>
      <p className="mt-2 max-w-[290px] text-[0.8125rem] leading-5 text-text-secondary">
        {recorded
          ? "Choose which recorded metrics you’d like to see in Customize, or add an entry to your selected metrics."
          : "Choose what to log below. Your entries will appear here."}
      </p>
      <div className="@container mx-auto mt-6 w-full max-w-[32rem]">
        <div
          role="group"
          aria-label="Choose what to log"
          className="grid grid-cols-2 gap-3 @min-[26rem]:grid-cols-4"
        >
          {EMPTY_LOG_CARDS.map(({ flow, title, art, label }) => (
            <button
              type="button"
              key={flow}
              aria-label={label}
              onClick={() => open(flow)}
              className="flex min-h-28 min-w-0 flex-col items-center justify-center gap-2 rounded-2xl border border-border-default bg-white p-3 shadow-card transition-colors hover:border-brand-navy hover:bg-navy-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:bg-navy-soft"
            >
              <AppImage src={art} alt="" className="size-16 max-w-full object-contain" />
              <span className="break-words text-sm type-body text-primary">{title}</span>
            </button>
          ))}
        </div>
      </div>
      <button
        type="button"
        onClick={() => open("meal")}
        className="mt-5 flex h-14 w-full max-w-[32rem] items-center justify-center gap-2 rounded-full bg-primary text-base type-button text-white transition-colors hover:bg-primary-hover"
      >
        <Icon name="plusSign" size={20} color="currentColor" />
        {recorded ? "Add an entry" : "Log your first meal"}
      </button>
      <button
        type="button"
        onClick={() => open("home")}
        className="mt-1 min-h-12 text-[0.8125rem] type-button text-primary"
      >
        More ways to log
      </button>
    </div>
  );
}
