"use client";

import { useMemo, useState } from "react";
import { AppTextField, NameFields, validateFirstName } from "@/components/TextField";
import { PrimaryButton } from "@/components/Button";
import { ProfileLayout } from "@/components/Track/ProfileParts";
import {
  ageFromDob,
  calorieTarget,
  cmToInches,
  dobToIso,
  inchesToCm,
  isoToDob,
  kgToLb,
  lbToKg,
  tdee,
} from "@/lib/nutrition";
import { useNavigate } from "@/lib/nav";
import { GuestFeatureGate } from "@/components/Shell/GuestGate";
import { toast, useAppSession, useProfile, type UserProfile } from "@/lib/store";
import { getErrorMessage } from "@/lib/api";

interface Form {
  firstName: string;
  middleName: string;
  lastName: string;
  dob: string;
  feet: string;
  inches: string;
  pounds: string;
  cm: string;
  kg: string;
}

const fmt = (n: number) => Math.round(n).toLocaleString("en-US");

function initial(p: UserProfile): Form {
  const total = p.heightCm ? Math.round(cmToInches(p.heightCm)) : null;
  return {
    firstName: p.firstName,
    middleName: "",
    lastName: p.lastName,
    dob: isoToDob(p.dateOfBirth),
    feet: total === null ? "" : String(Math.floor(total / 12)),
    inches: total === null ? "" : String(total % 12),
    pounds: p.weightKg ? String(Math.round(kgToLb(p.weightKg))) : "",
    cm: p.heightCm ? String(Math.round(p.heightCm)) : "",
    kg: p.weightKg ? String(Math.round(p.weightKg * 10) / 10) : "",
  };
}

const totalInches = (f: Form) =>
  !f.feet.trim() && !f.inches.trim() ? null : Number(f.feet || 0) * 12 + Number(f.inches || 0);
/** Height and weight in the units the form is showing (null when left blank). */
const heightCmOf = (f: Form, metric: boolean) => {
  if (metric) return f.cm.trim() ? Number(f.cm) : null;
  const inches = totalInches(f);
  return inches === null ? null : inchesToCm(inches);
};
const weightKgOf = (f: Form, metric: boolean) => {
  const v = (metric ? f.kg : f.pounds).trim();
  return v ? (metric ? Number(v) : lbToKg(Number(v))) : null;
};
const same = (a: Form, b: Form) =>
  (Object.keys(a) as (keyof Form)[]).every((k) => a[k].trim() === b[k].trim());

function validate(f: Form, metric: boolean) {
  const e: Partial<Record<"firstName" | "dob" | "height" | "weight", string>> = {};
  const name = validateFirstName(f);
  if (name) e.firstName = name;
  if (f.dob.trim()) {
    const age = ageFromDob(f.dob);
    if (age === null) e.dob = "Use MM/DD/YYYY, e.g. 03/15/1993.";
    else if (age < 13 || age > 120) e.dob = "Check the year — that age is outside 13–120.";
  }
  if (metric) {
    const cm = heightCmOf(f, true);
    if (cm !== null && !(cm >= 91 && cm <= 249)) e.height = "Height should be between 91 and 249 cm.";
    const kg = weightKgOf(f, true);
    if (kg !== null && !(kg >= 25 && kg <= 318)) e.weight = "Weight should be between 25 and 318 kg.";
    return e;
  }
  const h = totalInches(f);
  if (h !== null && (!Number.isFinite(h) || h < 36 || h > 98))
    e.height = "Height should be between 3'0\" and 8'2\".";
  if (f.pounds.trim()) {
    const n = Number(f.pounds);
    if (!Number.isFinite(n) || n < 55 || n > 700)
      e.weight = "Weight should be between 55 and 700 lb.";
  }
  return e;
}

function figures(p: UserProfile, f: Form) {
  const metric = !p.isImperial;
  const heightCm = heightCmOf(f, metric);
  const weightKg = weightKgOf(f, metric);
  const age = ageFromDob(f.dob) ?? p.age;
  if (!heightCm || !weightKg || !age) return { target: null, tdee: null, bmi: null };
  const input = {
    weightKg,
    heightCm,
    age,
    activityLevel: p.activityLevel ?? ("moderatelyActive" as const),
    sex: (p.sex as "male" | "female" | "other" | null) ?? "other",
  };
  return {
    target: p.goal ? calorieTarget({ ...input, goal: p.goal }) : null,
    tdee: tdee(input),
    bmi: weightKg / (heightCm / 100) ** 2,
  };
}

function Delta({
  label,
  unit,
  from,
  to,
  format = fmt,
}: {
  label: string;
  unit?: string;
  from: number | null;
  to: number | null;
  format?: (n: number) => string;
}) {
  const changed = from !== null && to !== null && format(from) !== format(to);
  return (
    <div className="flex min-w-0 items-baseline gap-2 min-[360px]:flex-col min-[360px]:items-start min-[360px]:gap-1">
      <dt className="min-w-0 flex-1 type-meta text-[13px] text-text-secondary">{label}</dt>
      <dd className="type-meta min-w-0 break-words text-[13px] tabular-nums text-text-primary">
        {to === null ? (
          <span className="text-text-secondary">—</span>
        ) : (
          <>
            {changed && from !== null && (
              <span className="text-text-secondary">
                <span className="sr-only">from </span>
                {format(from)}
                <span aria-hidden="true"> → </span>
                <span className="sr-only"> to </span>
              </span>
            )}
            <span className="type-row-figure">{format(to)}</span>
            {unit && <span className="text-text-secondary"> {unit}</span>}
          </>
        )}
      </dd>
    </div>
  );
}

function Editor({
  profile,
  update,
}: {
  profile: UserProfile;
  update: (p: Parameters<ReturnType<typeof useProfile>["update"]>[0]) => Promise<void>;
}) {
  const [saved, setSaved] = useState(() => initial(profile));
  const [form, setForm] = useState(saved);
  const [errors, setErrors] = useState<ReturnType<typeof validate>>({});
  const [busy, setBusy] = useState(false);
  const dirty = !same(form, saved);
  const set = (p: Partial<Form>) => setForm((f) => ({ ...f, ...p }));
  const before = useMemo(() => figures(profile, saved), [profile, saved]);
  const after = useMemo(() => figures(profile, form), [profile, form]);

  const save = async () => {
    const metric = !profile.isImperial;
    const e = validate(form, metric);
    setErrors(e);
    if (Object.keys(e).length > 0) return;
    const heightCm = heightCmOf(form, metric);
    const weightKg = weightKgOf(form, metric);
    const iso = dobToIso(form.dob);
    setBusy(true);
    try {
      await update({
        givenName: form.firstName.trim(),
        familyName: form.lastName.trim() || undefined,
        dateOfBirth: iso ?? undefined,
        age: ageFromDob(form.dob) ?? undefined,
        heightCm: heightCm === null ? undefined : Math.round(heightCm),
        weightKg: weightKg === null ? undefined : Math.round(weightKg * 10) / 10,
      });
      setSaved(form);
      toast.success("Details saved", {
        body:
          after.target === null
            ? "Add height, weight and date of birth for a personal calorie target."
            : before.target === after.target
              ? undefined
              : `Your daily target is now ${fmt(after.target)} kcal.`,
      });
    } catch (err) {
      toast.error("Couldn't save your details", { body: getErrorMessage(err) });
    } finally {
      setBusy(false);
    }
  };

  const aside = (
    <section className="rounded-2xl border border-border-default bg-white p-3 md:p-4">
      <h2 className="text-base type-section-title text-brand-navy">What This Changes</h2>
      <dl className="mt-2 grid grid-cols-1 gap-2 min-[360px]:grid-cols-3 min-[360px]:gap-3">
        <Delta label="Calorie Target" unit="kcal/day" from={before.target} to={after.target} />
        <Delta label="TDEE" unit="kcal/day" from={before.tdee} to={after.tdee} />
        <Delta label="BMI" from={before.bmi} to={after.bmi} format={(n) => n.toFixed(1)} />
      </dl>
      {after.target === null && (
        <p className="mt-3 rounded-xl bg-navy-soft p-3 type-meta text-[12px] leading-5 text-brand-navy">
          A calorie target needs height, weight and date of birth.
        </p>
      )}
    </section>
  );

  return (
    <ProfileLayout
      title="Personal Details"
      wide
      subtitle="Manage your profile details."
      footer={
        <div className="flex items-center gap-3">
          <p role="status" className="min-w-0 flex-1 type-meta text-[13px] text-text-secondary">
            {dirty ? "Unsaved changes" : "All changes saved"}
          </p>
          <PrimaryButton
            label={busy ? "Saving…" : "Save"}
            onPress={() => void save()}
            disabled={!dirty || busy}
            size="medium"
            className="w-36 md:w-44"
          />
        </div>
      }
    >
      <form
        noValidate
        className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:items-start lg:gap-6"
        onSubmit={(e) => {
          e.preventDefault();
          if (dirty && !busy) void save();
        }}
      >
        <section aria-label="Personal information">
          <h2 className="mb-3 text-base type-section-title text-brand-navy">Personal information</h2>
          <div className="flex flex-col gap-3 rounded-2xl border border-border-default bg-white p-3 md:p-4">
            <NameFields
              labelAbove
              lastBeside
              value={{ firstName: form.firstName, middleName: form.middleName, lastName: form.lastName }}
              onChange={(v) => set(v)}
              error={errors.firstName}
              contactField={
                <AppTextField
                  labelAbove
                  label="Email"
                  type="email"
                  autoComplete="email"
                  value={profile.email ?? ""}
                  hint="Your sign-in email can't be changed here."
                  onChange={() => {}}
                />
              }
            />
          </div>
        </section>
        <div className="flex min-w-0 flex-col gap-4">
          <section aria-label="Body">
            <h2 className="text-base type-section-title text-brand-navy">Body</h2>
            <p className="mb-3 type-meta text-[13px] text-text-secondary">
              Private details used for your target, TDEE and BMI.
            </p>
            <div className="flex flex-col gap-3 rounded-2xl border border-border-default bg-white p-3 md:p-4">
              <div className="grid grid-cols-1 items-start gap-3 min-[360px]:grid-cols-2">
                <AppTextField labelAbove label="Date of birth" placeholder="MM/DD/YYYY" autoComplete="bday" value={form.dob} error={errors.dob} onChange={(dob) => set({ dob })} />
                {profile.isImperial ? (
                  <AppTextField labelAbove label="Weight (lb)" type="number" value={form.pounds} error={errors.weight} onChange={(pounds) => set({ pounds })} />
                ) : (
                  <AppTextField labelAbove label="Weight (kg)" type="number" value={form.kg} error={errors.weight} onChange={(kg) => set({ kg })} />
                )}
              </div>
              {profile.isImperial ? (
                <div className="grid grid-cols-2 gap-3">
                  <AppTextField labelAbove label="Height (ft)" type="number" value={form.feet} onChange={(feet) => set({ feet })} />
                  <AppTextField labelAbove label="Height (in)" type="number" value={form.inches} onChange={(inches) => set({ inches })} />
                </div>
              ) : (
                <AppTextField labelAbove label="Height (cm)" type="number" value={form.cm} onChange={(cm) => set({ cm })} />
              )}
              {errors.height && (
                <p role="alert" className="-mt-1 text-xs type-meta text-error-red">
                  {errors.height}
                </p>
              )}
            </div>
          </section>
          {aside}
        </div>
      </form>
    </ProfileLayout>
  );
}

export function PersonalDetailsScreen() {
  const session = useAppSession();
  const navigate = useNavigate();
  const { profile, update, isLoading } = useProfile();
  // A guest has nothing to edit here: the account gate explains why, over the page.
  if (!session.isSignedIn)
    return (
      <GuestFeatureGate
        feature="Editing your profile"
        next="/you/personal-details"
        onDismiss={() => navigate("/you", { replace: true })}
      />
    );
  if (!profile)
    return (
      <ProfileLayout
        title="Personal Details"
        subtitle="Your name, contact and the body details your targets use."
      >
        <p className="panel p-4 text-[13px] type-meta text-text-secondary">
          {isLoading ? "Loading…" : "Couldn't load your profile."}
        </p>
      </ProfileLayout>
    );
  return <Editor key={profile.email ?? "guest"} profile={profile} update={update} />;
}
