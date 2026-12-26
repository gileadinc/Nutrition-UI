"use client";

import { useId, useSyncExternalStore } from "react";
import { cn } from "@/lib/utils";
import { Link, useSearchParams } from "@/lib/nav";
import { Icon, type IconName } from "@/components/Icon";
import { isoDate } from "@/lib/nutrition";
import { useActivity, useAllFastHacks, useAllRecipes, useAppSession, useWeight } from "@/lib/store";
import { useAllEntries } from "@/lib/track";
import { toHackVM, toRecipeVM } from "@/screens/catalog/adapt";

/** The client's wording (forkthis-web `WELCOME_BACK_COPY`). Verbatim. */
const COPY =
  "Remember this is a lifestyle change. Some days will look different than others, but the goal is progress, not perfection.";
/** A gap of this many days since the last log is a lapse. Two is a weekend. */
const LAPSE_DAYS = 3;
const KEY = "forkthis.welcomeBackDismissed";

const listeners = new Set<() => void>();
const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
};
const readDismissed = () => {
  try {
    return window.localStorage.getItem(KEY);
  } catch {
    return null;
  }
};

const daysBetween = (from: string, to: string) =>
  Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);

/**
 * The last logged day before today, when that is three or more days ago; else null. Today's own logs
 * are left out on purpose, so logging on the return day doesn't whisk the welcome away mid-read.
 */
export function lapseSince(dates: string[], today: string): string | null {
  const last = dates.filter((d) => d < today).sort().at(-1);
  return last && daysBetween(last, today) >= LAPSE_DAYS ? last : null;
}

function Suggestion({ to, icon, kind, title }: { to: string; icon: IconName; kind: string; title: string }) {
  return (
    <Link
      to={to}
      aria-label={`${kind}: ${title}`}
      className="flex min-h-11 min-w-0 flex-1 flex-col rounded-2xl bg-white p-3 text-left transition-colors hover:bg-navy-soft focus-visible:outline-2 focus-visible:outline-focus"
    >
      <span aria-hidden className="flex items-center justify-between text-welcome-ink">
        <Icon name={icon} size={18} color="currentColor" />
        <Icon name="chevronRight" size={14} color="var(--color-text-neutral-400)" />
      </span>
      <span className="mt-2.5 text-[0.75rem] type-meta leading-4 text-text-secondary">{kind}</span>
      <span className="mt-0.5 line-clamp-3 text-[0.8125rem] type-section-title leading-[17px] text-text-primary">
        {title}
      </span>
    </Link>
  );
}

function Card({ className, onDismiss }: { className?: string; onDismiss: () => void }) {
  const headingId = useId();
  const recipesRes = useAllRecipes();
  const hacksRes = useAllFastHacks();
  const recipe = (recipesRes.data?.items ?? [])
    .map(toRecipeVM)
    .filter((r) => r.minutes > 0)
    .sort((a, b) => a.minutes - b.minutes)[0];
  const hack = (hacksRes.data?.items ?? []).map((h) => toHackVM(h)).find((h) => h.title);
  return (
    <section
      aria-labelledby={headingId}
      data-testid="welcome-back"
      className={cn("rounded-[22px] bg-welcome px-4 pb-4 pt-2", className)}
    >
      <div className="flex min-w-0 flex-col">
        <div className="flex items-center gap-2.5">
          <span
            aria-hidden
            className="onb-pop flex size-7 shrink-0 items-center justify-center rounded-full bg-welcome-ink text-white"
          >
            <Icon name="sparkles" size={15} color="currentColor" />
          </span>
          <h2 id={headingId} className="min-w-0 flex-1 text-[0.8125rem] type-section-title text-welcome-ink">
            Welcome back
          </h2>
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Thanks, hide this for now"
            className="flex h-11 shrink-0 items-center justify-center rounded-full px-3 text-welcome-ink transition-colors hover:bg-white/50"
          >
            <Icon name="close" size={16} color="currentColor" />
          </button>
        </div>
        <p className="mt-1.5 text-[1rem] leading-[1.4] text-text-primary">{COPY}</p>
        {(recipe || hack) && (
          <div className="mt-3.5 flex gap-2.5">
            {recipe && (
              <Suggestion to={`/recipes/${recipe.id}`} icon="chefHat" kind="Meal prep" title={recipe.title} />
            )}
            {hack && (
              <Suggestion to={`/hack/${hack.id}`} icon="restaurant" kind="Fast food hack" title={hack.title} />
            )}
          </div>
        )}
      </div>
    </section>
  );
}

/**
 * Welcome back after a lapse (forkthis-web `WelcomeBack`): under Home's cards and at the top of
 * LogThis!. Dismissing it hides it until the next lapse. `?state=welcome-back` shows it for review.
 */
export function WelcomeBack({ className }: { className?: string }) {
  const session = useAppSession();
  const entries = useAllEntries();
  const activity = useActivity();
  const { readings } = useWeight();
  const [params, setParams] = useSearchParams();
  const dismissed = useSyncExternalStore(subscribe, readDismissed, () => null);
  const review = params.get("state") === "welcome-back";

  const dates = session.isSignedIn
    ? [
        ...(entries.data ?? []).map((e) => isoDate(new Date(e.loggedAt))),
        ...activity.entries.map((a) => isoDate(new Date(a.loggedAt))),
        ...readings.map((r) => r.date),
      ]
    : [];
  const last = lapseSince(dates, isoDate(new Date()));
  if (!review && (!last || last === dismissed)) return null;

  const dismiss = () => {
    if (review) {
      const next = new URLSearchParams(params);
      next.delete("state");
      setParams(next, { replace: true });
      return;
    }
    try {
      window.localStorage.setItem(KEY, last!);
    } catch {
      /* no storage: it returns on the next visit */
    }
    listeners.forEach((l) => l());
  };

  return <Card className={className} onDismiss={dismiss} />;
}
