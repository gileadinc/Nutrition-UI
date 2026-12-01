"use client";

import { useState } from "react";
import { PrimaryButton } from "@/components/Button";
import { FormSection, ProfileLayout } from "@/components/Track/ProfileParts";
import { AppTextField } from "@/components/TextField";
import { fitnessApi, getErrorMessage } from "@/lib/api";
import type { ActivityLevel, BodyInput, CalorieGoal } from "@/lib/api/endpoints/fitness";
import {
  ACTIVITY_KEYS,
  ACTIVITY_LABEL,
  GOAL_KEYS,
  GOAL_LABEL,
  bmiBand,
  calorieTarget,
  cmToInches,
  inchesToCm,
  kgToLb,
  lbToKg,
  tdee,
  type ActivityKey,
  type GoalKey,
} from "@/lib/nutrition";
import { useAppSession, useProfile } from "@/lib/store";
import { cn } from "@/lib/utils";

export type CalculatorKind = "bmi" | "tdee" | "calories";

const COPY: Record<CalculatorKind, { title: string; subtitle: string; cta: string }> = {
  bmi: { title: "BMI", subtitle: "Body mass index from your height and weight.", cta: "Calculate BMI" },
  tdee: {
    title: "TDEE",
    subtitle: "The calories your body uses in a day, including activity (Mifflin-St Jeor).",
    cta: "Calculate TDEE",
  },
  calories: {
    title: "Daily calorie target",
    subtitle: "An estimate for losing, keeping or gaining weight. Adults only.",
    cta: "Calculate my target",
  },
};

const ACTIVITY_WIRE: Record<ActivityKey, ActivityLevel> = {
  mostlyInactive: "sedentary",
  lightlyActive: "lightly_active",
  moderatelyActive: "moderately_active",
  veryActive: "very_active",
  extremelyActive: "extra_active",
};

/** The API knows three goals; recomposition is treated as a gentle loss locally only. */
const GOAL_WIRE: Record<GoalKey, CalorieGoal> = {
  lose: "weight_loss",
  recomp: "weight_loss",
  maintain: "maintenance",
  gain: "weight_gain",
};

interface Result {
  headline: string;
  unit: string;
  lines: [string, string][];
  note?: string;
}

const SELECT =
  "h-14 w-full rounded-2xl border border-border-default bg-white px-4 text-onb-body text-text-primary focus:border-focus focus:outline-none focus:ring-[3px] focus:ring-focus/15";

export function CalculatorScreen({ kind }: { kind: CalculatorKind }) {
  const session = useAppSession();
  const { profile } = useProfile();
  const imperial = profile?.isImperial ?? true;
  const fmt = (n: number | null | undefined, f: (x: number) => number) => (n ? String(Math.round(f(n) * 10) / 10) : "");

  // null = untouched: follow the saved profile.
  const [height, setHeight] = useState<string | null>(null);
  const [weight, setWeight] = useState<string | null>(null);
  const [age, setAge] = useState<string | null>(null);
  const [sex, setSex] = useState<string | null>(null);
  const [activity, setActivity] = useState<ActivityKey | null>(null);
  const [goal, setGoal] = useState<GoalKey | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const h = height ?? fmt(profile?.heightCm, imperial ? cmToInches : (x) => x);
  const w = weight ?? fmt(profile?.weightKg, imperial ? kgToLb : (x) => x);
  const a = age ?? (profile?.age ? String(profile.age) : "");
  const sx = sex ?? (profile?.sex === "male" || profile?.sex === "female" ? profile.sex : "");
  const act = activity ?? profile?.activityLevel ?? "lightlyActive";
  const gl = goal ?? profile?.goal ?? "maintain";

  const heightCm = Number(h) > 0 ? (imperial ? inchesToCm(Number(h)) : Number(h)) : null;
  const weightKg = Number(w) > 0 ? (imperial ? lbToKg(Number(w)) : Number(w)) : null;
  const ageN = Number(a) > 0 ? Number(a) : null;
  const needsBody = kind !== "bmi";
  const ready = !!heightCm && !!weightKg && (!needsBody || (!!ageN && ageN >= 18));

  async function calculate() {
    if (!ready || !heightCm || !weightKg) return;
    setBusy(true);
    setError(null);
    const body: BodyInput = {
      heightCm: Math.round(heightCm * 10) / 10,
      weightKg: Math.round(weightKg * 10) / 10,
      ...(needsBody ? { age: ageN!, activityLevel: ACTIVITY_WIRE[act] } : {}),
      ...(needsBody && (sx === "male" || sx === "female") ? { sex: sx as "male" | "female" } : {}),
    };
    try {
      if (kind === "bmi") {
        const r = session.isSignedIn
          ? await fitnessApi.calculateBmi(body)
          : (() => {
              const bmi = weightKg / (heightCm / 100) ** 2;
              return { bmi, category: bmiBand(bmi).label, interpretation: "" };
            })();
        setResult({
          headline: r.bmi.toFixed(1),
          unit: "kg/m²",
          lines: [["Category", String(r.category ?? bmiBand(r.bmi).label)]],
          note: r.interpretation || undefined,
        });
      } else if (kind === "tdee") {
        if (session.isSignedIn) {
          const r = await fitnessApi.calculateTdee(body);
          setResult({
            headline: Math.round(r.tdeeCalories).toLocaleString(),
            unit: "kcal a day",
            lines: [
              ["Resting (BMR)", `${Math.round(r.bmrCalories).toLocaleString()} kcal`],
              ["Method", r.method],
            ],
          });
        } else {
          const t = tdee({ weightKg, heightCm, age: ageN, activityLevel: act, sex: sx === "male" || sx === "female" ? sx : "other" });
          if (t === null) throw new Error("Check your details and try again.");
          setResult({ headline: t.toLocaleString(), unit: "kcal a day", lines: [["Activity", ACTIVITY_LABEL[act]]] });
        }
      } else {
        if (session.isSignedIn) {
          const r = await fitnessApi.calculateCalories({ ...body, goal: GOAL_WIRE[gl] });
          setResult({
            headline: Math.round(r.targetCalories).toLocaleString(),
            unit: "kcal a day",
            lines: [
              ["TDEE", `${Math.round(r.tdeeCalories).toLocaleString()} kcal`],
              ["Adjustment for your goal", `${r.calorieAdjustment > 0 ? "+" : ""}${Math.round(r.calorieAdjustment)} kcal`],
            ],
            note: r.interpretation || undefined,
          });
        } else {
          const t = calorieTarget({ weightKg, heightCm, age: ageN, activityLevel: act, goal: gl, sex: sx === "male" || sx === "female" ? sx : "other" });
          if (t === null) throw new Error("That target would be below 1,000 kcal, which isn’t recommended. Talk to your care team.");
          setResult({ headline: t.toLocaleString(), unit: "kcal a day", lines: [["Goal", GOAL_LABEL[gl]]] });
        }
      }
    } catch (err) {
      setResult(null);
      setError(err instanceof Error && !("kind" in err) ? err.message : getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  const copy = COPY[kind];
  const touch = <T,>(set: (v: T) => void) => (v: T) => {
    set(v);
    setResult(null);
  };

  return (
    <ProfileLayout title={copy.title} subtitle={copy.subtitle}>
      <FormSection title="Your details" description="Filled in from your profile. Changes here aren’t saved to it.">
        <div className="grid gap-3 sm:grid-cols-2">
          <AppTextField label={`Height (${imperial ? "in" : "cm"})`} type="number" value={h} onChange={touch(setHeight)} />
          <AppTextField label={`Weight (${imperial ? "lb" : "kg"})`} type="number" value={w} onChange={touch(setWeight)} />
          {needsBody && (
            <>
              <AppTextField
                label="Age"
                type="number"
                value={a}
                onChange={touch(setAge)}
                error={a && Number(a) < 18 ? "These estimates are for adults (18+)." : undefined}
              />
              <label className="flex flex-col gap-1">
                <span className="sr-only">Sex</span>
                <select aria-label="Sex" value={sx} onChange={(e) => touch(setSex)(e.target.value)} className={SELECT}>
                  <option value="">Sex (optional)</option>
                  <option value="female">Female</option>
                  <option value="male">Male</option>
                </select>
              </label>
              <label className={cn("flex flex-col gap-1", kind === "tdee" && "sm:col-span-2")}>
                <span className="sr-only">Activity level</span>
                <select aria-label="Activity level" value={act} onChange={(e) => touch(setActivity)(e.target.value as ActivityKey)} className={SELECT}>
                  {ACTIVITY_KEYS.map((k) => (
                    <option key={k} value={k}>
                      {ACTIVITY_LABEL[k]}
                    </option>
                  ))}
                </select>
              </label>
              {kind === "calories" && (
                <label className="flex flex-col gap-1">
                  <span className="sr-only">Goal</span>
                  <select aria-label="Goal" value={gl} onChange={(e) => touch(setGoal)(e.target.value as GoalKey)} className={SELECT}>
                    {GOAL_KEYS.map((k) => (
                      <option key={k} value={k}>
                        {GOAL_LABEL[k]}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </>
          )}
        </div>
        <PrimaryButton
          className="mt-4"
          label={busy ? "Calculating…" : copy.cta}
          disabled={!ready || busy}
          onPress={() => void calculate()}
        />
      </FormSection>

      {error && (
        <p role="alert" className="mt-4 type-meta text-[13px] text-error-ink">
          {error}
        </p>
      )}

      {result && (
        <FormSection title="Result">
          <div className="panel p-5" role="status">
            <p className="flex items-baseline gap-2">
              <span className="text-4xl type-numeral text-brand-navy">{result.headline}</span>
              <span className="type-meta text-[13px] text-text-secondary">{result.unit}</span>
            </p>
            <dl className="mt-4 divide-y divide-border-divider border-t border-border-divider">
              {result.lines.map(([k, v]) => (
                <div key={k} className="flex justify-between gap-4 py-2.5 text-[14px]">
                  <dt className="text-text-secondary">{k}</dt>
                  <dd className="text-right text-text-primary">{v}</dd>
                </div>
              ))}
            </dl>
            {result.note && <p className="mt-3 type-meta text-[13px] leading-5 text-text-secondary">{result.note}</p>}
          </div>
          <p className="mt-3 type-meta text-[12px] text-text-secondary">
            An estimate, not medical advice. Follow your care team’s guidance.
          </p>
        </FormSection>
      )}
    </ProfileLayout>
  );
}
