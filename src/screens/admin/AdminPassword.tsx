"use client";

import { useState } from "react";
import { Icon } from "@/components/Icon";
import { authApi, getErrorMessage, isApiError } from "@/lib/api";
import { ROUTES } from "@/lib/constants/routes";
import { Link, useNavigate, useSearchParam } from "@/lib/nav";
import { isValidEmail, PASSWORD_HINT, validatePassword } from "@/lib/nutrition";
import { AccessCard, AccessFrame, Field, SubmitButton } from "./access";
import { useRecaptchaPreload } from "@/lib/recaptcha";

const Back = () => (
  <Link to={ROUTES.adminLogin} className="mt-4 inline-flex items-center gap-1 text-xs type-button text-text-secondary">
    <Icon name="chevronLeft" size={13} /> Back to sign in
  </Link>
);

/** /admin/forgot-password: emails the code the next screen asks for. */
export function AdminForgotPasswordScreen() {
  useRecaptchaPreload();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (busy) return;
    if (!isValidEmail(email)) return setError("Enter a valid email address.");
    setBusy(true);
    try {
      await authApi.forgotPassword({ email: email.trim() });
      navigate(`${ROUTES.adminResetPassword}?email=${encodeURIComponent(email.trim())}`);
    } catch (e) {
      setError(isApiError(e) && e.status === 404 ? "No account uses this email." : getErrorMessage(e));
      setBusy(false);
    }
  };

  return (
    <AccessFrame title="Forgot your password?" body="Tell us the email on the account and we’ll send a code to set a new one.">
      <AccessCard icon="shareEmail" title="Reset your password" intro="We’ll send a reset code to this address." onSubmit={() => void submit()}>
        <div className="mt-5">
          <Field
            label="Email"
            icon="shareEmail"
            type="email"
            autoComplete="email"
            placeholder="you@forkthis.app"
            value={email}
            error={error}
            onChange={(v) => {
              setEmail(v);
              setError(undefined);
            }}
          />
        </div>
        <SubmitButton busy={busy} busyLabel="Sending…">
          Send reset code
        </SubmitButton>
        <Back />
      </AccessCard>
    </AccessFrame>
  );
}

/** /admin/reset-password: the emailed code and the new password. */
export function AdminResetPasswordScreen() {
  useRecaptchaPreload();
  const navigate = useNavigate();
  const fromLink = useSearchParam("email") ?? "";
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState<{ email?: string; code?: string; password?: string; confirm?: string }>({});
  const [busy, setBusy] = useState(false);
  const address = fromLink || email.trim();

  const submit = async () => {
    if (busy) return;
    const next = {
      email: isValidEmail(address) ? undefined : "Enter a valid email address.",
      code: code.trim() ? undefined : "Enter the code from your email.",
      password: validatePassword(password) ?? undefined,
      confirm: confirm === password ? undefined : "The passwords don’t match.",
    };
    setErrors(next);
    if (Object.values(next).some(Boolean)) return;
    setBusy(true);
    try {
      await authApi.resetPassword({ email: address, confirmationCode: code.trim(), newPassword: password });
      navigate(`${ROUTES.adminLogin}?reset=1`);
    } catch (e) {
      setErrors({ code: getErrorMessage(e) });
      setBusy(false);
    }
  };

  return (
    <AccessFrame title="Set a new password." body="Choose a new password for your account.">
      <AccessCard icon="lock" title="New password" intro={PASSWORD_HINT} onSubmit={() => void submit()}>
        <div className="mt-5 flex flex-col gap-4">
          {!fromLink && <Field label="Email" icon="shareEmail" type="email" autoComplete="email" value={email} error={errors.email} onChange={setEmail} />}
          <Field label="Code from your email" icon="shareEmail" type="text" autoComplete="one-time-code" value={code} error={errors.code} onChange={setCode} />
          <Field label="New password" icon="lock" type="password" autoComplete="new-password" value={password} error={errors.password} onChange={setPassword} />
          <Field label="Confirm password" icon="lock" type="password" autoComplete="new-password" value={confirm} error={errors.confirm} onChange={setConfirm} />
        </div>
        <SubmitButton busy={busy} busyLabel="Updating…">
          Update password
        </SubmitButton>
        <Back />
      </AccessCard>
    </AccessFrame>
  );
}
