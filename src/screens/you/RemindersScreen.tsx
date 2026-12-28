"use client";

import { Icon } from "@/components/Icon";
import { Link } from "@/lib/nav";
import { ProfileLayout } from "@/components/Track/ProfileParts";
import { CustomReminders } from "@/components/Track/CustomReminders";
import { RemindersPanel } from "@/components/Notifications/RemindersPanel";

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
