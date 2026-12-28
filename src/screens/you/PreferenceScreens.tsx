"use client";

import { useId, useState } from "react";
import { PrimaryButton } from "@/components/Button";
import { GoalCards, OptionRadioGroup, type GoalChoice } from "@/components/Onboarding/OptionGroup";
import { goalKeyFor, type GoalCardId } from "@/components/Quiz/quizData";
import type { IconName } from "@/components/Icon";
import { getErrorMessage } from "@/lib/api";
import { ProfileLayout } from "@/components/Track/ProfileParts";
import { useNavigate } from "@/lib/nav";
import {
  ACTIVITY_HINT,
  ACTIVITY_KEYS,
  ACTIVITY_LABEL,
  normalizeSurgicalContext,
  type ActivityKey,
  type SurgicalContext,
} from "@/lib/nutrition";
import { toast, useProfile } from "@/lib/store";

const CARD_FOR: Record<GoalChoice, GoalCardId> = {
  eatHealthier: "eatOut",
  freshIdeas: "recomp",
  lose: "lose",
  trackProgress: "track",
};

const ACTIVITY_ICON: Record<ActivityKey, IconName> = {
  mostlyInactive: "person",
  lightlyActive: "walking",
  moderatelyActive: "bicycle",
  veryActive: "runningShoes",
  extremelyActive: "dumbbell",
};

/* The answers the API stores, under the design's labels. */
const HEALTH_OPTIONS: { value: SurgicalContext; title: string; icon: IconName }[] = [
  { value: "Preparing for surgery", title: "Preparing for or recovering from plastic surgery", icon: "surgeryPrep" },
  { value: "Recovering from surgery", title: "History of bariatric surgery", icon: "surgeryRecovery" },
  { value: "No surgery", title: "None of the above", icon: "leaf" },
  { value: "Prefer not to say", title: "Prefer not to say", icon: "shield" },
];

const COPY = {
  goal: { title: "Goals", subtitle: "Select all goals that apply.", question: "What's your main goal?", note: "Goals update your daily plan." },
  activity: { title: "Activity Level", subtitle: "Pick the level that best describes your typical week.", question: "How active are you right now?", note: "Changes apply when you save." },
  health: { title: "Health Context", subtitle: "Select what applies to you.", question: "Do any of these apply to you?", note: "Changes apply when you save." },
};

/** `/you/health-context`, `/you/goal` (kind="goal") and `/you/activity-level` (kind="activity"): one full-page question each. */
export function ProfilePreferenceScreen({ kind }: { kind: "goal" | "activity" | "health" }) {
  const uid = useId();
  const navigate = useNavigate();
  const { profile, update } = useProfile();
  const isGoal = kind === "goal";
  const [goals, setGoals] = useState<GoalChoice[] | null>(null);
  const [activity, setActivity] = useState<ActivityKey | null | undefined>(undefined);
  const [health, setHealth] = useState<SurgicalContext | null>(null);
  const [busy, setBusy] = useState(false);
  const currentHealth = health ?? normalizeSurgicalContext(profile?.surgicalContext);
  const copy = COPY[kind];

  const currentGoals: GoalChoice[] =
    goals ??
    (profile?.goal === "lose"
      ? ["lose"]
      : profile?.goal === "recomp"
        ? ["freshIdeas"]
        : ["trackProgress"]);
  const currentActivity = activity === undefined ? (profile?.activityLevel ?? null) : activity;

  const save = async () => {
    if (busy) return;
    setBusy(true);
    try {
      if (isGoal) await update({ goal: goalKeyFor(currentGoals.map((g) => CARD_FOR[g])) });
      else if (kind === "health") {
        if (currentHealth) await update({ surgicalContext: currentHealth });
      } else if (currentActivity) await update({ activityLevel: currentActivity });
      navigate("/you");
    } catch (e) {
      toast.error(getErrorMessage(e));
      setBusy(false);
    }
  };

  const options = ACTIVITY_KEYS.filter(
    (k) => k !== "extremelyActive" || profile?.activityLevel === k,
  ).map((k) => ({
    value: k,
    title: ACTIVITY_LABEL[k],
    subtitle: ACTIVITY_HINT[k],
    icon: ACTIVITY_ICON[k],
  }));

  const count = isGoal ? currentGoals.length : 0;
  return (
    <ProfileLayout
      wide
      title={copy.title}
      subtitle={copy.subtitle}
      footer={
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="min-w-0 flex-1 text-sm type-meta text-text-secondary">
            {copy.note}
          </p>
          <PrimaryButton
            label={busy ? "Saving..." : "Save changes"}
            onPress={() => void save()}
            disabled={busy || (isGoal ? count === 0 : kind === "health" ? !currentHealth : !currentActivity)}
            size="medium"
            className="w-auto px-5 md:min-w-44"
          />
        </div>
      }
    >
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 id={uid} className="text-base type-section-title text-brand-navy">
          {copy.question}
        </h2>
        <span className="text-xs type-meta text-text-secondary">
          {isGoal ? `${count} selected` : "Choose one"}
        </span>
      </div>
      {isGoal ? (
        <GoalCards compact value={currentGoals} onChange={setGoals} labelledBy={uid} className="lg:grid-cols-4" />
      ) : kind === "health" ? (
        <OptionRadioGroup
          settings
          options={HEALTH_OPTIONS}
          value={currentHealth}
          onChange={setHealth}
          labelledBy={uid}
          className="gap-2 md:grid md:grid-cols-2 md:gap-3"
        />
      ) : (
        <OptionRadioGroup
          settings
          options={options}
          value={currentActivity}
          onChange={setActivity}
          labelledBy={uid}
          className="gap-2 md:grid md:grid-cols-2 md:gap-3"
        />
      )}
      {kind === "health" && (
        <p className="mt-4 rounded-xl border border-border-default bg-white p-3.5 text-sm type-meta leading-relaxed text-text-secondary">
          Private and editable. Prefer not to say keeps guidance general and hides surgery resources.
        </p>
      )}
      {kind === "activity" && (
        <p className="mt-4 rounded-xl border border-border-default bg-white p-3.5 text-sm type-meta leading-relaxed text-text-secondary">
          Activity contributes to your daily energy target. You can update it whenever your routine changes.
        </p>
      )}
    </ProfileLayout>
  );
}
