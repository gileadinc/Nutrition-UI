"use client";

import { useId, useState } from "react";
import { PrimaryButton } from "@/components/Button";
import { GoalCards, OptionRadioGroup, type GoalChoice } from "@/components/Onboarding/OptionGroup";
import { goalKeyFor, type GoalCardId } from "@/components/Quiz/quizData";
import type { IconName } from "@/components/Icon";
import { getErrorMessage } from "@/lib/api";
import { ProfileLayout } from "@/components/Track/ProfileParts";
import { useNavigate } from "@/lib/nav";
import { ACTIVITY_HINT, ACTIVITY_KEYS, ACTIVITY_LABEL, type ActivityKey } from "@/lib/nutrition";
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

/** `/you/goal` (kind="goal") and `/you/activity-level` (kind="activity"): one full-page question each. */
export function ProfilePreferenceScreen({ kind }: { kind: "goal" | "activity" }) {
  const uid = useId();
  const navigate = useNavigate();
  const { profile, update } = useProfile();
  const isGoal = kind === "goal";
  const [goals, setGoals] = useState<GoalChoice[] | null>(null);
  const [activity, setActivity] = useState<ActivityKey | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);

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
      else if (currentActivity) await update({ activityLevel: currentActivity });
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
      title={isGoal ? "Goals" : "Activity Level"}
      subtitle={isGoal ? "Select all goals that apply." : "Pick the level that best describes your typical week."}
      footer={
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="min-w-0 flex-1 text-sm type-meta text-text-secondary">
            {isGoal ? "Goals update your daily plan." : "Changes apply when you save."}
          </p>
          <PrimaryButton
            label={busy ? "Saving..." : "Save changes"}
            onPress={() => void save()}
            disabled={busy || (isGoal ? count === 0 : !currentActivity)}
            size="medium"
            className="w-auto px-5 md:min-w-44"
          />
        </div>
      }
    >
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 id={uid} className="text-base type-section-title text-brand-navy">
          {isGoal ? "What's your main goal?" : "How active are you right now?"}
        </h2>
        <span className="text-xs type-meta text-text-secondary">
          {isGoal ? `${count} selected` : "Choose one"}
        </span>
      </div>
      {isGoal ? (
        <GoalCards compact value={currentGoals} onChange={setGoals} labelledBy={uid} className="lg:grid-cols-4" />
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
      {!isGoal && (
        <p className="mt-4 rounded-xl border border-border-default bg-white p-3.5 text-sm type-meta leading-relaxed text-text-secondary">
          Activity contributes to your daily energy target. You can update it whenever your routine changes.
        </p>
      )}
    </ProfileLayout>
  );
}
