"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import { Icon } from "@/components/Icon";
import { Link } from "@/lib/nav";
import { ProfileLayout } from "@/components/Track/ProfileParts";
import { CustomReminders } from "@/components/Track/CustomReminders";
import { getErrorMessage, profileApi, type NotificationPrefs } from "@/lib/api";
import { toast, useAppSession, useProfile } from "@/lib/store";

const PREFS: { key: keyof NotificationPrefs; label: string }[] = [
  { key: "mealReminders", label: "Meal reminders" },
  { key: "goalUpdates", label: "Goal updates" },
  { key: "productUpdates", label: "Product updates" },
];

/** The reminder switches (forkthis-web `RemindersPanel`), saved to the account's preferences. */
function RemindersPanel() {
  const { profile, refresh } = useProfile();
  const session = useAppSession();
  const [busy, setBusy] = useState(false);
  const current = profile?.notifications;
  const toggle = async (key: keyof NotificationPrefs) => {
    if (!current) return;
    setBusy(true);
    try {
      await profileApi.updatePreferences({ notifications: { ...current, [key]: !current[key] } });
      await refresh();
    } catch (err) {
      toast.error("Couldn't update reminders", { body: getErrorMessage(err) });
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="panel p-4" aria-label="In-app reminder preferences">
      <h2 className="text-[0.9375rem] type-section-title leading-5 tracking-[-0.5px] text-brand-navy">
        In-App Reminders
      </h2>
      <p className="mt-1 type-meta text-xs leading-5 text-text-secondary">
        Choose which reminders and tracking updates appear in ForkThis.
      </p>
      <div className="mt-2 divide-y divide-border-divider">
        {PREFS.map(({ key, label }) => {
          const available = session.isSignedIn && !!current;
          const on = available && Boolean(current?.[key]);
          return (
            <button
              key={key}
              type="button"
              role="switch"
              aria-checked={on}
              aria-label={label}
              disabled={!available || busy}
              onClick={() => void toggle(key)}
              className="flex min-h-[52px] w-full items-center gap-3 py-2 text-left text-sm type-item-title text-text-primary focus-visible:outline-2 focus-visible:outline-focus disabled:cursor-default"
            >
              <span className="min-w-0 flex-1">
                {label}
                {!session.isSignedIn && (
                  <span className="mt-0.5 block text-xs type-meta text-text-secondary">
                    Create an account to turn this on
                  </span>
                )}
              </span>
              <span
                aria-hidden
                className={cn(
                  "mr-1 flex h-8 w-[52px] shrink-0 items-center rounded-full px-1 transition-colors motion-reduce:transition-none",
                  on ? "justify-end bg-brand-navy" : "bg-border-default",
                  !available && "opacity-60",
                )}
              >
                <span className={cn("rounded-full bg-white", on ? "size-6" : "ml-1 size-4")} />
              </span>
            </button>
          );
        })}
      </div>
      <p className="mt-3 rounded-xl bg-navy-50 p-3 type-meta text-xs leading-5 text-text-secondary">
        In-app reminders do not turn on device alerts. Browser medication alerts are separate and
        require your permission.
      </p>
    </section>
  );
}

/** `/you/reminders` */
export function RemindersScreen() {
  return (
    <ProfileLayout title="Reminders" subtitle="Choose what ForkThis reminds you about.">
      <div className="flex flex-col gap-4">
        <CustomReminders />
        <RemindersPanel />
        <Link
          to="/track/medication/reminders"
          className="panel flex min-h-12 items-center justify-between gap-2 p-4 text-sm type-button text-brand-navy focus-visible:outline-2 focus-visible:outline-focus"
        >
          Medication reminders and browser alerts
          <Icon name="chevronRight" size={18} className="shrink-0" />
        </Link>
      </div>
    </ProfileLayout>
  );
}
