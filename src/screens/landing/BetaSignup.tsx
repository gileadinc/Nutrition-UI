"use client";

import { useId, useState, type FormEvent, type ReactNode } from "react";
import { Dialog } from "@/components/Collections/Dialog";
import { LegalDialog } from "@/components/LegalDialog";
import { BetaSignupError, submitBetaSignup } from "@/lib/beta/submit";
import { useRecaptchaPreload } from "@/lib/recaptcha";

const FIELD =
  "w-full rounded-xl border border-border-divider bg-[#f4f6fb] px-4 py-3 text-sm type-meta text-text-primary placeholder:text-text-neutral-400 focus:border-brand-navy focus:outline-none";
const LABEL = "mb-1.5 block text-left text-[11px] uppercase tracking-wider text-text-secondary";

/** Requires a real-looking domain with a dot (e.g. "alex@email.com"), not just "alex@email". */
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
/** At least 7 digits, allowing spaces, dashes, dots, parens and a leading +. */
const PHONE_PATTERN = /^\+?[\d\s().-]{7,}$/;
const PHONE_DIGITS = /\d/g;

/** The beta sign-up form, used in the pop-up (with `onClose`) and at the bottom of the landing page. */
export function BetaForm({ onClose }: { onClose?: () => void }) {
  useRecaptchaPreload();
  const id = useId();
  const [status, setStatus] = useState<"idle" | "sending" | "done">("idle");
  const [error, setError] = useState("");

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    // Honeypot: real people never tick the hidden box. Pretend success so bots learn nothing.
    if (form.get("botcheck")) return setStatus("done");
    const get = (key: string) => String(form.get(key) ?? "");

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

    setStatus("sending");
    setError("");
    try {
      await submitBetaSignup({
        firstName: get("firstName"),
        lastName: get("lastName"),
        email: get("email"),
        phone: get("phone"),
        source: get("source"),
      });
      setStatus("done");
    } catch (err) {
      setError(err instanceof BetaSignupError ? err.message : "Something went wrong. Try again.");
      setStatus("idle");
    }
  }

  return (
    <div className="relative">
      {status === "done" && (
        <div className="absolute inset-0 z-10 flex flex-col justify-center rounded-2xl bg-white/95 p-4 backdrop-blur-sm">
          <div role="status">
            <p className="rounded-2xl bg-positive p-4 text-sm type-item-title text-positive-ink">
              You’re on the list! We’ll email you as soon as the beta opens.
            </p>
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                className="mt-5 flex h-12 w-full items-center justify-center rounded-full bg-brand-navy text-base type-button text-white transition-colors hover:bg-primary-hover"
              >
                Close
              </button>
            )}
          </div>
        </div>
      )}
      <form onSubmit={onSubmit} aria-hidden={status === "done"} inert={status === "done"} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor={`${id}-first`} className={LABEL}>
              First name
            </label>
            <input
              id={`${id}-first`}
              name="firstName"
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
    </div>
  );
}

/** Landing CTA: opens the beta-tester sign-up form in a modal. */
export function BetaSignupButton({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" data-track="sign_up_beta" onClick={() => setOpen(true)} className={className}>
        {children}
      </button>
      {open && (
        <Dialog
          title="Sign up as a beta tester"
          description="Be among the first to try ForkThis!"
          onClose={() => setOpen(false)}
          lockBackdrop
        >
          <BetaForm onClose={() => setOpen(false)} />
        </Dialog>
      )}
    </>
  );
}
