"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { authApi, getErrorMessage } from "@/lib/api";
import { listFastHacks, listRestaurants } from "@/lib/api/endpoints/eatOut";
import { listRecipes } from "@/lib/api/endpoints/recipes";
import { isAdmin } from "@/lib/auth";
import { getSession, subscribe } from "@/lib/auth/session";
import { ROUTES } from "@/lib/constants/routes";
import { useApiResource } from "@/lib/hooks";
import { Link, useNavigate, useSearchParam } from "@/lib/nav";
import { isValidEmail } from "@/lib/nutrition";
import { completeSignIn, signOut } from "@/lib/store";
import { AccessCard, AccessFrame, Field, SubmitButton } from "./access";
import { useRecaptchaPreload } from "@/lib/recaptcha";

/** Only follow same-origin `/admin` targets after sign-in. */
const safeAdminNext = (v: string | null) =>
  v && v.startsWith("/admin") && !v.startsWith(ROUTES.adminLogin) ? v : ROUTES.admin;

const readIsAdmin = () => isAdmin(getSession());

/** Sign-in screen for the admin console (/admin/login). */
export function AdminLoginScreen() {
  useRecaptchaPreload();
  const navigate = useNavigate();
  const next = safeAdminNext(useSearchParam("next"));
  const denied = useSearchParam("denied") === "1";
  const reset = useSearchParam("reset") === "1";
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
    <AccessFrame
      title="The console behind the recipes and fast hacks."
      body="See how the product is doing, keep the catalogue growing, and approve everything before it reaches anyone."
      aside={<LiveCounts />}
    >
      <AccessCard icon="lock" title="Welcome back" intro="Sign in to open the console." onSubmit={() => void submit()}>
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
              <Link to={ROUTES.adminForgotPassword} className="text-xs type-button text-brand-navy">
                Forgot password?
              </Link>
            }
          />
        </div>

        {reset && !formError && (
          <p role="status" className="mt-4 rounded-lg bg-positive px-3 py-2 text-xs text-positive-ink">
            Password updated. Sign in with your new password.
          </p>
        )}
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

        <SubmitButton busy={busy} busyLabel="Signing in…">
          Sign in
        </SubmitButton>
      </AccessCard>
    </AccessFrame>
  );
}

/** What is publicly live. Catalogue and review totals need a signed-in admin, so they aren't shown here. */
function LiveCounts() {
  const res = useApiResource(async () => {
    const [recipes, hacks, restaurants] = await Promise.all([listRecipes({ limit: 1 }), listFastHacks({ limit: 1 }), listRestaurants({ limit: 1 })]);
    return [
      ["Live recipes", recipes.pagination.total],
      ["Live fast hacks", hacks.pagination.total],
      ["Restaurants", restaurants.pagination.total],
    ] as const;
  }, []);
  if (!res.data) return null;
  return (
    <dl className="mt-6 flex flex-wrap gap-6">
      {res.data.map(([label, total]) => (
        <div key={label}>
          <dt className="text-xs text-text-secondary">{label}</dt>
          <dd className="text-2xl type-numeral text-brand-navy">{total}</dd>
        </div>
      ))}
    </dl>
  );
}
