"use client";

import { useState, type ReactNode } from "react";
import { PrimaryButton } from "@/components/Button";
import { Icon } from "@/components/Icon";
import { OnboardingFrame } from "@/components/Onboarding";
import { Logo } from "@/components/Shell/Logo";
import { AppTextField } from "@/components/TextField";
import { authApi, getErrorMessage } from "@/lib/api";
import { useNavigate, useSearchParam } from "@/lib/nav";
import { validatePassword } from "@/lib/nutrition";
import { getAppSession, hasCompletedOnboarding, startGuestSession, toast } from "@/lib/store";
import { safeNext } from "./Login";
import { useRecaptchaPreload } from "@/lib/recaptcha";

function StatusFrame({
  showBrandMark = true,
  recovery = false,
  visual,
  heading,
  body,
  extra,
  footer,
}: {
  showBrandMark?: boolean;
  recovery?: boolean;
  visual: ReactNode;
  heading: string;
  body?: ReactNode;
  extra?: ReactNode;
  footer: ReactNode;
}) {
  return (
    <OnboardingFrame
      image={recovery ? "/img/figma-2026-11/auth/recovery" : "/img/figma-2026-11/auth/verification"}
      tone="ink"
      label={recovery ? "ACCOUNT RECOVERY" : "ACCOUNT SETUP"}
      title={recovery ? "We’re here to get you back on track!" : "You’re almost ready to ForkThis!"}
      titleClassName="text-[32px] type-display"
      body="You’re almost there! We just need to verify that you want to ForkThis!"
    >
      <div className="flex min-h-[32rem] w-full flex-col lg:min-h-[38rem]">
        {showBrandMark && (
          <div className="w-full pb-3">
            <Logo size="lg" />
          </div>
        )}
        <div className="flex flex-1 items-center justify-center py-8">
          <div className="flex w-full flex-col items-center text-center">
            {visual}
            <h1 className="mt-6 text-[32px] type-display leading-[36.8px] tracking-[-0.8px] text-text-primary">
              {heading}
            </h1>
            {body && (
              <p className="mt-3 text-[15px] type-body leading-[22.5px] text-text-secondary">
                {body}
              </p>
            )}
            {extra && <div className="mt-5 w-full">{extra}</div>}
          </div>
        </div>
        <div className="w-full">{footer}</div>
      </div>
    </OnboardingFrame>
  );
}

const TICK_TILE = (
  <span className="flex size-[111.207px] items-center justify-center rounded-[32px] bg-text-primary">
    <Icon name="tick" size={52} color="var(--color-on-primary)" />
  </span>
);

const VERIFY_STEPS = ["Open the email from ForkThis!", "Tap “Verify email” inside it"];

const backToSignIn = (returnTo: string | null) =>
  returnTo ? `/signin?next=${encodeURIComponent(returnTo)}` : "/signin";

export function VerificationSentScreen() {
  const navigate = useNavigate();
  const returnTo = safeNext(useSearchParam("returnTo"));
  const email = useSearchParam("email") || "your email";
  return (
    <OnboardingFrame
      image="/img/figma-2026-11/auth/verification"
      tone="ink"
      label="ACCOUNT SETUP"
      title="You’re almost ready to ForkThis!"
      titleClassName="text-[32px] type-display"
      body="One last step, then your plan is yours."
    >
      <div className="flex w-full flex-col">
        <Logo size="lg" />
        <span
          aria-hidden
          className="mt-8 flex size-14 items-center justify-center rounded-2xl bg-brand-teal-soft text-brand-navy"
        >
          <Icon name="shareEmail" size={26} color="currentColor" />
        </span>
        <p className="onb-eyebrow mt-6">One last step</p>
        <h1
          tabIndex={-1}
          className="mt-2 text-[32px] type-display leading-[36.8px] tracking-[-0.8px] text-brand-navy outline-none"
        >
          Check your inbox
        </h1>
        <p className="mt-3 text-[15px] type-body leading-[22.5px] text-text-secondary">
          Use the verification link in your email to finish setting up your account.
        </p>
        <div className="panel mt-5 flex items-center gap-3 px-4 py-3">
          <div className="min-w-0 flex-1">
            <p className="text-xs type-meta text-text-secondary">Verification address</p>
            <p className="mt-1 break-words text-sm type-item-title text-brand-navy">{email}</p>
          </div>
          <button
            type="button"
            onClick={() => navigate("/signup")}
            className="flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-3 text-[13px] type-button text-brand-navy hover:bg-navy-soft"
          >
            <Icon name="pencilEdit" size={15} color="currentColor" />
            Change
          </button>
        </div>
        <ol className="mt-5 flex flex-col gap-4">
          {VERIFY_STEPS.map((step, i) => (
            <li key={step} className="flex items-center gap-3">
              <span
                aria-hidden
                className="flex size-6 shrink-0 items-center justify-center rounded-full bg-navy-50 text-[12px] type-numeral text-brand-navy"
              >
                {i + 1}
              </span>
              <span className="text-[14px] leading-5 text-text-secondary">{step}</span>
            </li>
          ))}
        </ol>
        <PrimaryButton
          className="mt-10"
          label="Open email app"
          onPress={() => window.open("mailto:", "_self")}
        />
        <p className="mt-4 text-center type-meta text-[13px] text-text-secondary">
          Can’t find it? Check spam or promotions.
        </p>
        <div className="mt-3 flex items-center justify-center gap-6">
          <button
            type="button"
            disabled
            title="Resending is not available yet"
            className="tap-24 text-sm type-button text-primary disabled:text-text-secondary"
          >
            Resend email
          </button>
          <button
            type="button"
            onClick={() => navigate(backToSignIn(returnTo))}
            className="tap-24 text-sm type-button text-primary"
          >
            Back to sign in
          </button>
        </div>
        <p className="mt-2 text-center type-meta text-[12px] text-text-secondary">
          Resending is not available yet.
        </p>
      </div>
    </OnboardingFrame>
  );
}

export function ResetLinkSentScreen() {
  useRecaptchaPreload();
  const navigate = useNavigate();
  const email = useSearchParam("email");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<{ code?: string; password?: string }>({});
  const [busy, setBusy] = useState(false);

  // Extra (not in the deployed prototype, which simulated tapping the email link):
  // the backend resets with the emailed confirmation code + new password.
  const submit = async () => {
    if (busy) return;
    const e = {
      code: code.trim() ? undefined : "Enter the code from your email.",
      password: validatePassword(password) ?? undefined,
    };
    setErrors(e);
    if (e.code || e.password || !email) return;
    setBusy(true);
    try {
      await authApi.resetPassword({
        email,
        confirmationCode: code.trim(),
        newPassword: password,
      });
      navigate("/password-reset-success");
    } catch (err) {
      setErrors({ code: getErrorMessage(err) });
      setBusy(false);
    }
  };

  return (
    <StatusFrame
      recovery
      visual={TICK_TILE}
      heading="Reset link sent"
      body={
        email
          ? `Check ${email} for a password reset link. It expires in 30 minutes.`
          : "Check your email for a password reset link. It expires in 30 minutes."
      }
      extra={
        <div className="flex flex-col gap-4">
          <div className="flex items-start gap-2 rounded-xl bg-navy-50 p-3 text-left">
            <Icon name="info" size={18} color="var(--color-text-secondary)" />
            <p className="type-meta text-[13px] leading-5 text-text-secondary">
              Make sure to check your spam or promotions folder if you don&apos;t see it.
            </p>
          </div>
          <form
            className="flex flex-col gap-3 text-left"
            onSubmit={(ev) => {
              ev.preventDefault();
              void submit();
            }}
          >
            <AppTextField
              label="Verification code"
              autoComplete="one-time-code"
              value={code}
              error={errors.code}
              onChange={(v) => {
                setCode(v);
                setErrors({});
              }}
            />
            <AppTextField
              label="New password"
              type="password"
              autoComplete="new-password"
              value={password}
              error={errors.password}
              onChange={(v) => {
                setPassword(v);
                setErrors({});
              }}
            />
            <PrimaryButton
              label={busy ? "Updating..." : "Reset password"}
              type="submit"
              disabled={busy || !email}
            />
          </form>
        </div>
      }
      footer={
        <button
          type="button"
          onClick={() => navigate("/signin")}
          className="tap-24 w-full justify-center text-sm type-button text-primary underline decoration-1 underline-offset-2"
        >
          Back to sign in
        </button>
      }
    />
  );
}

export function PasswordResetSuccessScreen() {
  const navigate = useNavigate();
  const guest = async () => {
    try {
      await startGuestSession();
      navigate("/guest");
    } catch (e) {
      toast.error(getErrorMessage(e));
    }
  };
  return (
    <StatusFrame
      recovery
      visual={TICK_TILE}
      heading="Password updated."
      body="Your password has been successfully reset. You can now sign in with your new password."
      footer={
        <div className="flex flex-col items-center gap-4">
          <PrimaryButton label="Sign in" onPress={() => navigate("/signin")} />
          <button
            type="button"
            onClick={guest}
            className="tap-24 text-sm type-button text-primary underline decoration-1 underline-offset-2"
          >
            Or continue as Guest →
          </button>
        </div>
      }
    />
  );
}

export function EmailVerifiedScreen() {
  const navigate = useNavigate();
  const returnTo = safeNext(useSearchParam("returnTo"));
  const [busy, setBusy] = useState(false);

  const start = async () => {
    if (busy) return;
    if (!getAppSession().isSignedIn) {
      navigate(backToSignIn(returnTo));
      return;
    }
    setBusy(true);
    const done = await hasCompletedOnboarding();
    navigate(
      done
        ? (returnTo ?? "/home")
        : returnTo
          ? `/questionnaire?next=${encodeURIComponent(returnTo)}`
          : "/questionnaire",
    );
  };

  return (
    <StatusFrame
      visual={TICK_TILE}
      heading="You're all set!"
      body="Your email has been verified and your account is ready to go. Let's configure your dietary goals."
      footer={
        <div className="flex flex-col items-center gap-4">
          <PrimaryButton label="Get started" onPress={start} disabled={busy} />
          <button
            type="button"
            onClick={() => navigate("/signin")}
            className="tap-24 gap-1 text-sm type-button text-primary"
          >
            <Icon name="arrowBack" size={16} color="var(--color-primary)" />
            Back to sign in
          </button>
        </div>
      }
    />
  );
}
