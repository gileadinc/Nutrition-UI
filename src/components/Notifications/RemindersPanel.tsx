"use client";

import { useState } from "react";
import { getErrorMessage, profileApi, type NotificationPrefs } from "@/lib/api";
import { toast, useAppSession, useProfile } from "@/lib/store";
import { toggleTopic, useReminders, type MutableTopic } from "@/lib/store/reminders";
import { cn } from "@/lib/utils";
import { Icon, type IconName } from "@/components/Icon";

/** Account switches are saved to preferences; topic switches filter this browser's inbox. */
type Row =
  | { label: string; icon: IconName; hint: string; pref: keyof NotificationPrefs }
  | { label: string; icon: IconName; hint: string; topic: MutableTopic }
  | { label: string; icon: IconName; hint: string; unavailable: true };

const ROWS: Row[] = [
  { label: "Meal reminders", icon: "forkSpoon", hint: "Reminders to log meals at the times you choose.", pref: "mealReminders" },
  { label: "Hydration nudges", icon: "droplet", hint: "Water reminders and updates on your recorded goal.", topic: "hydration" },
  { label: "Medication reminders", icon: "medication", hint: "Review scheduled doses when they are due.", topic: "medication" },
  { label: "Weekly summary", icon: "calendar", hint: "Weekly summaries are not available yet.", unavailable: true },
  { label: "Goal updates", icon: "target", hint: "Progress against your daily goals.", pref: "goalUpdates" },
  { label: "Product updates", icon: "sparkles", hint: "What’s new in ForkThis.", pref: "productUpdates" },
];

/** The in-app reminder switches (forkthis-web `RemindersPanel`). */
export function RemindersPanel() {
  const { profile, refresh } = useProfile();
  const { isSignedIn } = useAppSession();
  const { owner, muted } = useReminders();
  const [busy, setBusy] = useState(false);
  const current = profile?.notifications;

  const savePref = async (key: keyof NotificationPrefs) => {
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
      <div className="flex items-start gap-3">
        <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent-ink">
          <Icon name="bell" size={20} color="currentColor" />
        </span>
        <div className="min-w-0">
          <h2 className="text-base type-section-title leading-5 text-brand-navy">In-app preferences</h2>
          <p className="mt-1 type-meta text-xs leading-5 text-text-secondary">
            Choose what appears in your inbox. Changes save automatically.
          </p>
          <p aria-live="polite" className="mt-1 text-xs type-item-title text-primary">
            {[
              isSignedIn && !!current?.mealReminders,
              !!owner && !muted.includes("hydration"),
              !!owner && !muted.includes("medication"),
            ].filter(Boolean).length}{" "}
            of 3 available reminders enabled
          </p>
        </div>
      </div>
      <div className="mt-2 divide-y divide-border-divider">
        {ROWS.map((row) => {
          const unavailable = "unavailable" in row;
          const available =
            "pref" in row ? isSignedIn && !!current : "topic" in row ? !!owner : false;
          const on =
            available &&
            ("pref" in row
              ? Boolean(current?.[row.pref])
              : "topic" in row && !muted.includes(row.topic));
          return (
            <button
              key={row.label}
              type="button"
              role="switch"
              aria-checked={on}
              aria-label={row.label}
              disabled={!available || busy}
              onClick={() => {
                if ("pref" in row) void savePref(row.pref);
                else if ("topic" in row && owner) toggleTopic(owner, row.topic);
              }}
              className="flex min-h-[52px] w-full items-center gap-3 py-2 text-left text-sm type-item-title text-text-primary focus-visible:outline-2 focus-visible:outline-focus disabled:cursor-default"
            >
              <span aria-hidden className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-navy-soft text-brand-navy">
                <Icon name={row.icon} size={18} color="currentColor" />
              </span>
              <span className="min-w-0 flex-1">
                {row.label}
                <span className="mt-0.5 block text-xs type-meta text-text-secondary">
                  {!unavailable && !isSignedIn ? "Create an account to turn this on" : row.hint}
                </span>
              </span>
              <span
                aria-hidden
                className={cn(
                  "flex h-8 w-[52px] shrink-0 items-center rounded-full px-1 transition-colors motion-reduce:transition-none",
                  on ? "justify-end bg-accent" : "bg-border-default",
                  !available && "opacity-60",
                )}
              >
                <span className={cn("rounded-full bg-white", on ? "size-6" : "ml-1 size-4")} />
              </span>
              <span aria-hidden className="w-8 shrink-0 text-[10px] type-meta text-text-secondary">
                {unavailable ? "N/A" : on ? "On" : "Off"}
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
