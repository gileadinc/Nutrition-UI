"use client";

import { Link } from "@/lib/nav";
import { Icon } from "@/components/Icon";
import { AppImage } from "@/components/AppImage";
import { meloActions } from "@/lib/melo";
import { MemberAvatar } from "@/components/Avatar/MemberAvatar";
import { SectionWordmark } from "@/components/Discover/Discover";
import type { LogTab } from "./LogSheet";
import { CustomizeButton } from "./TrackOverview";

/**
 * LogThis!'s header (forkthis-web `TrackOverview`): the wordmark, "Your day at a glance · date",
 * Insights and Customize for an account, the avatar, then the goal link.
 */
export function LogThisHeader({
  goal,
  dateLabel,
  guest,
  avatarSeed,
  recorded,
}: {
  goal: string;
  dateLabel: string;
  guest: boolean;
  avatarSeed: string;
  recorded: boolean;
}) {
  return (
    <header className="flex flex-col gap-2 md:gap-4 md:border-b md:border-border-divider md:pb-5">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h1 className="type-display text-brand-navy md:text-[1.75rem]">
            <SectionWordmark title="LogThis!" />
          </h1>
          <p className="text-xs text-text-secondary">
            Your day at a glance
            <span className="hidden md:inline"> · {dateLabel}</span>
          </p>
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
            className="flex size-11 items-center justify-center rounded-full text-primary focus-visible:outline-2 focus-visible:outline-focus"
          >
            <MemberAvatar seed={avatarSeed} sizeClass="size-8" />
          </Link>
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          to="/you/goal?returnTo=/track"
          aria-label={`Goal: ${goal}. Edit goal`}
          className="tap-44 relative inline-flex min-h-10 w-fit items-center gap-1.5 text-[0.8125rem] font-semibold text-brand-navy"
        >
          <Icon name="target" size={14} className="shrink-0 text-accent-ink" />
          <span className="truncate">{goal}</span>
          <Icon name="chevronRight" size={12} className="shrink-0 text-text-neutral-400" />
        </Link>
        {/* This stands in for the floating button, which would cover the day's cards. */}
        <button
          type="button"
          onClick={() => meloActions.toggle()}
          className="inline-flex min-h-11 items-center gap-2 rounded-full border border-border-default bg-white px-3 text-[12px] type-button text-brand-navy focus-visible:outline-2 focus-visible:outline-focus"
        >
          <AppImage alt="" src="/brand/brand-orange-fork.svg" className="h-5 w-2 object-contain" />
          Ask ForkThis!
        </button>
      </div>
    </header>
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
