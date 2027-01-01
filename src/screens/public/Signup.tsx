"use client";

import { LegalDialog } from "@/components/LegalDialog";
import { useState } from "react";
import { PrimaryButton, SocialButton } from "@/components/Button";
import { Icon } from "@/components/Icon";
import { OnboardingFrame } from "@/components/Onboarding";
import { CONTROL_ON } from "@/components/styles";
import { Logo } from "@/components/Shell/Logo";
import {
  AppTextField,
  AppleLogo,
  GoogleLogo,
  NameFields,
  validateFirstName,
  type NameValue,
} from "@/components/TextField";
import { authApi, getErrorMessage } from "@/lib/api";
import { APPLE_SIGN_IN_ENABLED } from "@/lib/auth";
import { Link, useNavigate, useSearchParam } from "@/lib/nav";
import { isValidEmail } from "@/lib/nutrition";
import { completeSignIn, endGuestSession, syncOnboardingToProfile } from "@/lib/store";
import { safeNext } from "./Login";
import { useSocialSignIn } from "./useSocialSignIn";

const mismatch = (password: string, confirm: string) =>
  confirm && confirm !== password ? "Passwords do not match yet." : undefined;

type Errors = Partial<
  Record<"firstName" | "email" | "password" | "confirmPassword" | "terms" | "form", string>
>;

export function SignupScreen() {
  const navigate = useNavigate();
  const next = safeNext(useSearchParam("next"));
  const social = useSocialSignIn(next);
  const [name, setName] = useState<NameValue>({ firstName: "", middleName: "", lastName: "" });
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);
  const [guidance, setGuidance] = useState(false);

  const submit = async () => {
    if (busy) return;
    const e: Errors = {
      firstName: validateFirstName(name) ?? undefined,
      email: isValidEmail(email) ? undefined : "Enter a valid email address.",
      password: password.length >= 8 ? undefined : "Use at least 8 characters.",
      confirmPassword: password === confirm ? undefined : "Passwords do not match.",
      terms: agreed ? undefined : "Agree to the Terms and Privacy Policy to continue.",
    };
    setErrors(e);
    if (Object.values(e).some(Boolean)) return;
    setBusy(true);
    const addr = email.trim();
    try {
      // The API has no middle-name field: first -> givenName, last -> familyName.
      const res = await authApi.signUp({
        email: addr,
        password,
        givenName: name.firstName.trim(),
        familyName: name.lastName.trim() || undefined,
      });
      if (res.userConfirmed) {
        const session = await authApi.signIn({ email: addr, password });
        if (await completeSignIn(session)) {
          endGuestSession();
          void syncOnboardingToProfile();
          navigate(
            next ? `/email-verified?returnTo=${encodeURIComponent(next)}` : "/email-verified",
          );
          return;
        }
      }
      const q = new URLSearchParams({ email: addr });
      if (next) q.set("returnTo", next);
      navigate(`/verification-sent?${q.toString()}`);
    } catch (err) {
      setErrors({ form: getErrorMessage(err) });
      setBusy(false);
    }
  };

  return (
    <OnboardingFrame
      image="/img/figma-2026-11/auth/signup"
      tone="ink"
      label="CREATED YOUR FREE FORKTHIS! ACCOUNT"
      title={
        <>
          Taking the <span className="type-display">first step</span> is the hardest.
          <br />
          <span className="type-display">ForkThis!</span> is here to help lighten that load.
        </>
      }
      body="ForkThis! combines food, fitness, habit-building, and progress tracking into one convenient platform."
      mobileClassName="bg-surface-white px-6 py-5"
      contentClassName="max-w-md"
    >
      <form
        className="w-full"
        onSubmit={(ev) => {
          ev.preventDefault();
          void submit();
        }}
      >
        <Logo size="lg" className="mb-4" />
        <h1
          className="text-[30px] type-display text-primary"
          style={{ letterSpacing: "-1.62px", lineHeight: "38px" }}
        >
          Create Your Account
        </h1>
        <p className="mt-1 type-meta text-[13px] leading-5 text-text-secondary">
          Your free account opens all that ForkThis! has to offer.
        </p>
        <div className="mt-4 flex flex-col gap-3">
          <NameFields value={name} onChange={setName} error={errors.firstName} lastBeside />
          <AppTextField
            label="Email"
            type="email"
            autoComplete="email"
            value={email}
            error={errors.email}
            onChange={setEmail}
          />
          <AppTextField
            label="New password"
            type="password"
            autoComplete="new-password"
            value={password}
            error={errors.password}
            onChange={(v) => {
              setPassword(v);
              setErrors((e) => ({
                ...e,
                password: undefined,
                confirmPassword: mismatch(v, confirm),
              }));
            }}
            // It folds away only when another field takes over: folding it under a
            // click on Register would move the button out from under the pointer.
            onFocusChange={(focused, next) => {
              if (focused) setGuidance(true);
              else if (next instanceof HTMLInputElement) setGuidance(false);
            }}
          />
          {(guidance || errors.password) && <PasswordGuidance password={password} />}
          <AppTextField
            label="Confirm password"
            type="password"
            autoComplete="new-password"
            value={confirm}
            error={errors.confirmPassword}
            hint={
              confirm && confirm === password ? "Passwords match" : "Enter the same password again."
            }
            onChange={(v) => {
              setConfirm(v);
              setErrors((e) => ({ ...e, confirmPassword: mismatch(password, v) }));
            }}
          />
        </div>
        {/* A bordered tile, so agreeing reads as a deliberate step. The tile takes the
            pointer; the document names open their own dialog instead. */}
        <div
          onClick={(e) => {
            const hit = e.target as HTMLElement;
            const button = hit.closest("button, a, dialog, [role=dialog]");
            if (button && button.getAttribute("role") !== "checkbox") return;
            setAgreed((v) => !v);
            setErrors((prev) => ({ ...prev, terms: undefined }));
          }}
          className={`mt-4 flex min-h-16 cursor-pointer items-center gap-3 rounded-2xl border bg-white px-4 py-2 ${
            errors.terms
              ? "border-[1.5px] border-error-red"
              : agreed
                ? "border-[1.5px] border-primary"
                : "border-border-default"
          }`}
        >
          <button
            type="button"
            role="checkbox"
            aria-checked={agreed}
            aria-label="Agree to the Terms and Privacy Policy"
            aria-invalid={errors.terms ? true : undefined}
            className="flex min-h-6 min-w-6 shrink-0 items-center justify-center rounded-md"
          >
            <span
              className={`flex size-5 items-center justify-center rounded-md border-[1.5px] ${agreed ? CONTROL_ON : "border-text-secondary bg-white"}`}
            >
              {agreed && <Icon name="tick" size={14} color="var(--color-text-on-dark)" />}
            </span>
          </button>
          <p className="type-meta text-[13px] leading-5 text-text-secondary">
            I agree to the <LegalDialog doc="terms">Terms</LegalDialog> and{" "}
            <LegalDialog doc="privacy">Privacy Policy</LegalDialog>. See also the{" "}
            <LegalDialog doc="disclaimer">Disclaimer</LegalDialog> and{" "}
            <LegalDialog doc="data">Data Collection Notice</LegalDialog>.
          </p>
        </div>
        {errors.terms && (
          <p role="alert" className="mt-2 type-meta text-[13px] text-error-red">
            {errors.terms}
          </p>
        )}
        {errors.form && (
          <p role="alert" className="mt-3 type-meta text-[13px] text-error-red">
            {errors.form}
          </p>
        )}
        <div className="mt-4">
          <PrimaryButton
            label={busy ? "Creating account..." : "Register"}
            type="submit"
            disabled={busy}
          />
        </div>
        <div className="my-4 flex items-center gap-3">
          <span className="h-px flex-1 bg-border-divider" />
          <span className="text-[12px] type-meta text-text-neutral-600">Or sign up with</span>
          <span className="h-px flex-1 bg-border-divider" />
        </div>
        <div className="flex gap-3">
          <SocialButton
            label="Apple"
            dark
            icon={<AppleLogo color="currentColor" />}
            onPress={() => void social.start("apple")}
            disabled={!APPLE_SIGN_IN_ENABLED || busy || social.busy !== null}
            title={APPLE_SIGN_IN_ENABLED ? undefined : "Apple sign-in is coming soon"}
          />
          <SocialButton
            label="Google"
            icon={<GoogleLogo />}
            onPress={() => void social.start("google")}
            disabled={busy || social.busy !== null}
          />
        </div>
        {social.error && (
          <p role="status" className="mt-3 text-center type-meta text-[13px] text-text-secondary">
            {social.error}
          </p>
        )}
        <p className="mt-4 text-center text-sm type-meta text-text-secondary">
          Already have an account?{" "}
          <Link
            to={next ? `/signin?next=${encodeURIComponent(next)}` : "/signin"}
            className="type-button text-primary underline decoration-1 underline-offset-2"
          >
            Sign in
          </Link>
        </p>
      </form>
    </OnboardingFrame>
  );
}

const STRENGTH = [
  { label: "Weak", fill: "#b91c1c", ink: "#b91c1c" },
  { label: "Fair", fill: "#e08a1e", ink: "#a1410c" },
  { label: "Good", fill: "var(--color-primary)", ink: "var(--color-primary)" },
  { label: "Strong", fill: "#22a45d", ink: "#166534" },
] as const;

/** 0 = nothing typed, 1..4 = Weak..Strong. */
function strengthLevel(password: string): number {
  if (!password) return 0;
  const kinds = [/[a-z]/, /[A-Z]/, /[0-9]/, /[^A-Za-z0-9]/].filter((r) => r.test(password)).length;
  if (password.length < 8 || kinds <= 1) return 1;
  if (kinds === 2) return 2;
  return kinds === 3 && password.length < 12 ? 3 : 4;
}

function PasswordGuidance({ password }: { password: string }) {
  const met = password.length >= 8;
  const level = strengthLevel(password);
  const step = level ? STRENGTH[level - 1] : undefined;
  return (
    <div className="-mt-1 rounded-[14px] border border-border-default bg-navy-soft p-3.5 text-left">
      <p className="text-sm type-button text-text-primary">Password guidance</p>
      <p
        className="mt-2.5 flex items-start gap-2 text-[13px] type-meta leading-5"
        style={{ color: met ? "#166534" : "var(--color-text-secondary)" }}
      >
        <Icon name={met ? "checkCircle" : "circle"} size={20} color="currentColor" />
        At least 8 characters
      </p>
      <p className="mt-1.5 text-xs leading-4 type-meta text-text-secondary">
        For a stronger password, mix uppercase and lowercase letters with numbers or symbols.
      </p>
      <div
        role="img"
        className="mt-3 flex items-center gap-3"
        aria-label={`Password strength: ${step?.label ?? "not started"}`}
      >
        <span aria-hidden className="flex flex-1 gap-1">
          {STRENGTH.map(({ label }, i) => (
            <span
              key={label}
              className="h-[5px] flex-1 rounded-full"
              style={{ backgroundColor: step && i < level ? step.fill : "#e6edf5" }}
            />
          ))}
        </span>
        <span
          aria-hidden
          className="shrink-0 text-[13px] leading-5 type-button"
          style={{ color: step?.ink ?? "var(--color-text-secondary)" }}
        >
          {step?.label ?? "Password strength"}
        </span>
      </div>
    </div>
  );
}
