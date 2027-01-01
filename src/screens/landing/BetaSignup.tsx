"use client";

import { useId, useState, type FormEvent, type ReactNode } from "react";
import { Dialog } from "@/components/Collections/Dialog";
import { Icon } from "@/components/Icon";
import { LegalDialog } from "@/components/LegalDialog";
import { RecaptchaCheckbox, type RecaptchaStatus } from "@/components/Recaptcha";
import { BetaSignupError, submitBetaSignup } from "@/lib/beta/submit";

const FIELD =
  "w-full rounded-xl border border-border-divider bg-[#f4f6fb] px-4 py-3 text-sm type-meta text-text-primary placeholder:text-text-neutral-400 focus:border-brand-navy focus:outline-none";
const LABEL = "mb-1.5 block text-left text-[11px] uppercase tracking-wider text-text-secondary";

/** Requires a real-looking domain with a dot (e.g. "alex@email.com"), not just "alex@email". */
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
/** At least 7 digits, allowing spaces, dashes, dots, parens and a leading +. */
const PHONE_PATTERN = /^\+?[\d\s().-]{7,}$/;
const PHONE_DIGITS = /\d/g;
/** The API's length limits; anything longer is rejected, so the inputs stop there. */
const MAX = { name: 120, email: 254, phone: 40 };

/** The beta sign-up form, used in the pop-up (with `onClose`) and at the bottom of the landing page. */
export function BetaForm({ onClose }: { onClose?: () => void }) {
  const id = useId();
  const [status, setStatus] = useState<"idle" | "sending" | "done">("idle");
  const [error, setError] = useState("");
  const [captcha, setCaptcha] = useState<RecaptchaStatus>("off");
  const [token, setToken] = useState<string>();
  const [attempt, setAttempt] = useState(0);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formEl = e.currentTarget;
    const form = new FormData(formEl);
    // Honeypot: real people never tick the hidden box. Pretend success so bots learn nothing.
    if (form.get("botcheck")) return setStatus("done");
    const get = (key: string) => String(form.get(key) ?? "");

    // `required` accepts a name made only of spaces, which the API rejects.
    if (!get("firstName").trim() || !get("lastName").trim()) {
      setError("Enter your first and last name.");
      return;
    }

    const email = get("email").trim();
    if (!EMAIL_PATTERN.test(email)) {
      setError("Enter a valid email address, e.g. alex@email.com.");
      return;
    }

    const phone = get("phone").trim();
    const phoneDigits = phone.match(PHONE_DIGITS)?.length ?? 0;
    if (!PHONE_PATTERN.test(phone) || phoneDigits < 7) {
      setError("Enter a valid phone number, e.g. (555) 123-4567.");
      return;
    }

    if (captcha === "loading") {
      setError("The “I’m not a robot” box is still loading. Try again in a moment.");
      return;
    }
    if (captcha === "failed") {
      setError("We can’t send this until the “I’m not a robot” check loads. Try loading it again.");
      return;
    }
    if (captcha === "ready" && !token) {
      setError("Tick “I’m not a robot” to continue.");
      return;
    }

    setStatus("sending");
    setError("");
    try {
      await submitBetaSignup({
        firstName: get("firstName"),
        lastName: get("lastName"),
        email: get("email"),
        phone: get("phone"),
        source: get("source"),
        recaptchaToken: token,
      });
      formEl.reset();
      setStatus("done");
    } catch (err) {
      setError(err instanceof BetaSignupError ? err.message : "Something went wrong. Try again.");
      setStatus("idle");
      // The token is used up, so the box has to be ticked again.
      setToken(undefined);
      setAttempt((n) => n + 1);
    }
  }

  // The confirmation replaces the form (rather than covering it) so the pop-up and card shrink to fit.
  if (status === "done") {
    return (
      <div className="flex flex-col items-center text-center">
        <div role="status" className="flex flex-col items-center gap-2">
          <Icon name="checkCircle" size={40} className="text-positive-ink" />
          <p className="text-lg type-item-title text-text-primary">You’re on the list!</p>
          <p className="text-sm type-meta text-text-secondary">
            We’ll email you as soon as the beta opens.
          </p>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            autoFocus
            className="mt-5 flex h-12 w-full items-center justify-center rounded-full bg-brand-navy text-base type-button text-white transition-colors hover:bg-primary-hover"
          >
            Close
          </button>
        )}
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor={`${id}-first`} className={LABEL}>
            First name
          </label>
          <input
            id={`${id}-first`}
            name="firstName"
            maxLength={MAX.name}
            required
            autoComplete="given-name"
            className={FIELD}
          />
        </div>
        <div>
          <label htmlFor={`${id}-last`} className={LABEL}>
            Last name
          </label>
          <input
            id={`${id}-last`}
            name="lastName"
            maxLength={MAX.name}
            required
            autoComplete="family-name"
            className={FIELD}
          />
        </div>
      </div>
      <div>
        <label htmlFor={`${id}-email`} className={LABEL}>
          Email
        </label>
        <input
          id={`${id}-email`}
          name="email"
          maxLength={MAX.email}
          type="email"
          required
          autoComplete="email"
          placeholder="alex@email.com"
          className={FIELD}
        />
      </div>
      <div>
        <label htmlFor={`${id}-phone`} className={LABEL}>
          Phone
        </label>
        <input
          id={`${id}-phone`}
          name="phone"
          maxLength={MAX.phone}
          type="tel"
          required
          autoComplete="tel"
          placeholder="(555) 123-4567"
          className={FIELD}
        />
      </div>
      <div>
        <label htmlFor={`${id}-source`} className={LABEL}>
          How did you hear about us? <span className="normal-case tracking-normal">(optional)</span>
        </label>
        <input id={`${id}-source`} name="source" maxLength={200} className={FIELD} />
      </div>
      {/* Honeypot (bots fill it, people never see it). */}
      <input
        type="checkbox"
        name="botcheck"
        tabIndex={-1}
        autoComplete="off"
        aria-hidden
        className="hidden"
      />
      <RecaptchaCheckbox
        resetSignal={attempt}
        onStatus={setCaptcha}
        onToken={(next) => {
          setToken(next);
          if (next) setError("");
        }}
      />
      {error && (
        <p role="alert" className="text-sm type-meta text-error-ink">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={status === "sending"}
        className="flex h-13 w-full items-center justify-center rounded-full bg-primary text-base type-button text-white transition-colors enabled:hover:bg-primary-hover disabled:opacity-60"
      >
        {status === "sending" ? "Sending…" : "Join the beta"}
      </button>
      <p className="text-xs type-meta text-text-secondary">
        We’ll only use your details to invite you to the beta. See our{" "}
        <LegalDialog doc="privacy">Privacy Policy</LegalDialog>,{" "}
        <LegalDialog doc="terms">Terms of Use</LegalDialog>,{" "}
        <LegalDialog doc="disclaimer">Disclaimer</LegalDialog> and{" "}
        <LegalDialog doc="data">Data Collection Notice</LegalDialog>.
      </p>
    </form>
  );
}

/** Landing CTA: opens the beta-tester sign-up form in a modal. */
export function BetaSignupButton({
  className,
  children,
  tabIndex,
  "aria-hidden": ariaHidden,
}: {
  className?: string;
  children: ReactNode;
  tabIndex?: number;
  "aria-hidden"?: boolean;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        data-track="sign_up_beta"
        onClick={() => setOpen(true)}
        className={className}
        tabIndex={tabIndex}
        aria-hidden={ariaHidden}
      >
        {children}
      </button>
      {open && (
        <Dialog
          title="Sign up as a beta tester"
          description="Be among the first to try ForkThis!"
          onClose={() => setOpen(false)}
        >
          <BetaForm onClose={() => setOpen(false)} />
        </Dialog>
      )}
    </>
  );
}