"use client";

import { useEffect, useId, useState, useSyncExternalStore } from "react";
import { Icon, type IconName } from "@/components/Icon";
import { Logo } from "@/components/Shell/Logo";
import { authApi, getErrorMessage } from "@/lib/api";
import { isAdmin } from "@/lib/auth";
import { getSession, subscribe } from "@/lib/auth/session";
import { ROUTES } from "@/lib/constants/routes";
import { Link, useNavigate, useSearchParam } from "@/lib/nav";
import { isValidEmail } from "@/lib/nutrition";
import { completeSignIn, signOut } from "@/lib/store";
import { cn } from "@/lib/utils";

/** Only follow same-origin `/admin` targets after sign-in. */
const safeAdminNext = (v: string | null) =>
  v && v.startsWith("/admin") && !v.startsWith(ROUTES.adminLogin) ? v : ROUTES.admin;

const readIsAdmin = () => isAdmin(getSession());

interface FieldProps {
  label: string;
  icon: IconName;
  type: "email" | "password";
  value: string;
  onChange: (v: string) => void;
  autoComplete: string;
  placeholder?: string;
  error?: string;
  aside?: React.ReactNode;
}

function Field({ label, icon, type, value, onChange, autoComplete, placeholder, error, aside }: FieldProps) {
  const id = useId();
  const [revealed, setRevealed] = useState(false);
  const isPassword = type === "password";
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between">
        <label htmlFor={id} className="text-xs type-button text-text-primary">
          {label}
        </label>
        {aside}
      </div>
      <div
        className={cn(
          "flex h-11 items-center gap-2 rounded-xl border bg-brand-cream px-3 text-text-secondary",
          "focus-within:ring-[3px]",
          error
            ? "border-error-red focus-within:ring-error-red/15"
            : "border-border-default focus-within:border-focus focus-within:ring-focus/15",
        )}
      >
        <Icon name={icon} size={16} />
        <input
          id={id}
          type={isPassword && revealed ? "text" : type}
          value={value}
          placeholder={placeholder}
          autoComplete={autoComplete}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          onChange={(e) => onChange(e.target.value)}
          className="h-full min-w-0 flex-1 bg-transparent text-sm text-text-primary outline-none placeholder:text-text-secondary"
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setRevealed((r) => !r)}
            aria-label={revealed ? "Hide password" : "Show password"}
            className="text-text-secondary hover:text-text-primary"
          >
            <Icon name={revealed ? "eyeOff" : "eye"} size={16} />
          </button>
        )}
      </div>
      {error && (
        <p id={`${id}-error`} className="text-xs text-error-red">
          {error}
        </p>
      )}
    </div>
  );
}

/** Sign-in screen for the admin console (/admin/login). */
export function AdminLoginScreen() {
  const navigate = useNavigate();
  const next = safeAdminNext(useSearchParam("next"));
  const denied = useSearchParam("denied") === "1";
  const alreadyAdmin = useSyncExternalStore(subscribe, readIsAdmin, () => false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [emailError, setEmailError] = useState<string>();
  const [passwordError, setPasswordError] = useState<string>();
  const [formError, setFormError] = useState<string>();
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (alreadyAdmin && !busy) navigate(next, { replace: true });
  }, [alreadyAdmin, busy, navigate, next]);

  const submit = async () => {
    if (busy) return;
    const e1 = isValidEmail(email) ? undefined : "Enter a valid email address.";
    const e2 = password.length > 0 ? undefined : "Enter your password.";
    setEmailError(e1);
    setPasswordError(e2);
    setFormError(undefined);
    if (e1 || e2) return;
    setBusy(true);
    try {
      const res = await authApi.signIn({ email: email.trim(), password });
      if (!(await completeSignIn(res))) {
        setFormError("This account needs extra verification, which the console doesn’t support yet.");
      } else if (!isAdmin(getSession())) {
        await signOut();
        setFormError("This account isn’t in the admin group. Ask for access, then try again.");
      } else {
        navigate(next, { replace: true });
        return;
      }
    } catch (err) {
      setFormError(getErrorMessage(err));
    }
    setBusy(false);
  };

  return (
    <div className="flex min-h-dvh items-center bg-brand-cream px-4 py-10 md:px-8">
      <div className="mx-auto grid w-full max-w-4xl items-center gap-10 md:grid-cols-[1fr_minmax(0,400px)] md:gap-16">
        <section>
          <div className="flex items-center gap-2">
            <Logo />
            <span className="rounded-full bg-navy-soft px-2 py-0.5 text-[11px] type-button text-brand-navy">
              Admin
            </span>
          </div>
          <h1
            className="mt-6 text-3xl type-display text-brand-navy md:text-[34px]"
            style={{ letterSpacing: "-1px", lineHeight: 1.15 }}
          >
            The console behind the recipes and fast hacks.
          </h1>
          <p className="mt-3 max-w-md text-sm leading-relaxed text-text-secondary">
            See how the product is doing, keep the catalogue growing, and approve everything before
            it reaches anyone.
          </p>
        </section>

        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
          className="rounded-2xl bg-white p-6 shadow-[0_1px_3px_rgba(16,24,40,0.06),0_8px_24px_rgba(16,24,40,0.06)]"
        >
          <span className="grid size-9 place-items-center rounded-xl bg-accent-soft text-accent-graphic">
            <Icon name="lock" size={18} />
          </span>
          <h2 className="mt-4 text-lg type-display text-brand-navy">Welcome back</h2>
          <p className="mt-1 text-xs text-text-secondary">Sign in to open the console.</p>

          <div className="mt-5 flex flex-col gap-4">
            <Field
              label="Email"
              icon="shareEmail"
              type="email"
              autoComplete="email"
              placeholder="you@forkthis.app"
              value={email}
              error={emailError}
              onChange={(v) => {
                setEmail(v);
                setEmailError(undefined);
              }}
            />
            <Field
              label="Password"
              icon="lock"
              type="password"
              autoComplete="current-password"
              value={password}
              error={passwordError}
              onChange={(v) => {
                setPassword(v);
                setPasswordError(undefined);
              }}
              aside={
                <Link to={ROUTES.forgotPassword} className="text-xs type-button text-brand-navy">
                  Forgot password?
                </Link>
              }
            />
          </div>

          {denied && !formError && (
            <p role="status" className="mt-4 rounded-lg bg-accent-soft px-3 py-2 text-xs text-accent-ink">
              The account you’re signed in with isn’t in the admin group. Sign in with an admin account to continue.
            </p>
          )}

          {formError && (
            <p role="alert" className="mt-4 text-xs text-error-red">
              {formError}
            </p>
          )}

          <button
            type="submit"
            disabled={busy}
            className="mt-5 h-10 w-full rounded-xl bg-primary text-sm type-button text-white transition-colors enabled:hover:bg-primary-hover disabled:opacity-60"
          >
            {busy ? "Signing in…" : "Sign in"}
          </button>
        </form>
      </div>
    </div>
  );
}
