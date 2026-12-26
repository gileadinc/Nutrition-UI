"use client";

import { useId, useRef, useState, type FormEvent } from "react";
import { cn } from "@/lib/utils";
import { Icon } from "@/components/Icon";
import { PrimaryButton } from "@/components/Button";
import { ProfileLayout } from "@/components/Track/ProfileParts";
import { SUPPORT_EMAIL } from "@/screens/public/PublicPageFrame";
import { ApiError, feedbackApi, getErrorMessage, type FeedbackCategory } from "@/lib/api";
import { useSession } from "@/lib/auth/useSession";
import { useApiResource } from "@/lib/hooks";

const CATEGORIES = [
  { value: "idea", label: "An idea" },
  { value: "bug", label: "A problem" },
  { value: "content", label: "Recipes & hacks" },
  { value: "praise", label: "Praise" },
  { value: "other", label: "General" },
] as const satisfies readonly { value: FeedbackCategory; label: string }[];
type Category = (typeof CATEGORIES)[number]["value"];
const LIMIT = 2000;

/** The person's feedback that the team may still contact them about, with a way to take that back. */
function ContactPermissions() {
  const res = useApiResource(() => feedbackApi.listMine(), []);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const allowed = (res.data ?? []).filter((f) => f.followUp.consent);
  if (!allowed.length) return null;

  async function withdraw(id: string) {
    setBusy(id);
    setError("");
    try {
      await feedbackApi.withdrawConsent(id);
      res.refetch();
    } catch (err) {
      setError(getErrorMessage(err));
    }
    setBusy("");
  }

  return (
    <section aria-labelledby="contact-permissions" className="panel mt-5 p-4 md:p-6">
      <h2 id="contact-permissions" className="text-sm type-section-title text-brand-navy">
        Feedback we may contact you about
      </h2>
      <ul className="mt-2 divide-y divide-border-divider">
        {allowed.map((f) => (
          <li key={f.feedbackId} className="flex items-center justify-between gap-3 py-2">
            <span className="min-w-0 truncate text-sm type-meta text-text-primary">{f.message}</span>
            <button
              type="button"
              disabled={!!busy}
              onClick={() => void withdraw(f.feedbackId)}
              className="min-h-11 shrink-0 text-sm type-button-secondary text-brand-navy underline disabled:opacity-50"
            >
              Don’t contact me
            </button>
          </li>
        ))}
      </ul>
      {error && (
        <p role="alert" className="mt-1 text-sm type-meta text-accent-ink">
          {error}
        </p>
      )}
    </section>
  );
}

/**
 * `/you/feedback` (forkthis-web `FeedbackScreen`). Signed in, the note goes to the feedback API.
 * The API needs a sign-in, so a guest's note opens their email app addressed to support instead.
 */
export function FeedbackScreen() {
  const id = useId();
  const [category, setCategory] = useState<Category | null>(null);
  const [message, setMessage] = useState("");
  const [errors, setErrors] = useState<{ category?: string; message?: string }>({});
  const [sent, setSent] = useState(false);
  const session = useSession();
  const signedIn = Boolean(session.accessToken);
  const [consent, setConsent] = useState(false);
  // Starts as the account's email until the person types another.
  const [typedEmail, setEmail] = useState<string | null>(null);
  const email = typedEmail ?? session.email ?? "";
  const [phone, setPhone] = useState("");
  const [rating, setRating] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");
  const firstCategory = useRef<HTMLInputElement>(null);
  const messageRef = useRef<HTMLTextAreaElement>(null);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const invalid = {
      category: category ? undefined : "Choose what your feedback is about.",
      message: message.trim() ? undefined : "Write a few words so we know what you mean.",
    };
    setErrors(invalid);
    if (invalid.category) return firstCategory.current?.focus();
    if (invalid.message) return messageRef.current?.focus();
    if (signedIn && category) {
      setBusy(true);
      setFailure("");
      try {
        await feedbackApi.send({
          message: message.trim(),
          category,
          screen: "feedback",
          ...(rating ? { rating } : {}),
          followUpConsent: consent,
          ...(consent && email.trim() ? { contactEmail: email.trim() } : {}),
          ...(consent && phone.trim() ? { contactPhone: phone.trim() } : {}),
        });
        setSent(true);
      } catch (err) {
        setFailure(
          err instanceof ApiError && err.code === "CONTACT_REQUIRED"
            ? "Add an email or phone so we can contact you."
            : getErrorMessage(err),
        );
      }
      setBusy(false);
      return;
    }
    const label = CATEGORIES.find((c) => c.value === category)?.label ?? "General";
    const href = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(
      `ForkThis feedback: ${label}`,
    )}&body=${encodeURIComponent(message.trim())}`;
    window.location.href = href;
    setSent(true);
  };

  return (
    <ProfileLayout title="Give Feedback" subtitle="Help us improve ForkThis!">
      <section aria-label="About Feedback" className="panel mb-5 flex items-start gap-3 p-4 md:p-5">
        <span
          aria-hidden
          className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-navy-soft text-brand-navy"
        >
          <Icon name="shareMessage" size={22} color="currentColor" />
        </span>
        <div className="min-w-0">
          <h2 className="text-base type-section-title text-brand-navy">Your Experience Matters</h2>
          <p className="mt-1 text-sm type-meta leading-5 text-text-secondary">
            Tell us what works, what could be better, or what went wrong.
            {!signedIn && (
              <>
                {" "}
                Sending opens your email app with your note addressed to{" "}
                <span className="type-item-title text-brand-navy">{SUPPORT_EMAIL}</span>.
              </>
            )}
          </p>
        </div>
      </section>

      {sent ? (
        <section aria-label={signedIn ? "Feedback sent" : "Feedback ready to send"} className="panel p-5 md:p-7">
          <span
            aria-hidden
            className="flex size-12 items-center justify-center rounded-full bg-navy-soft text-brand-navy"
          >
            <Icon name="checkCircle" size={26} color="currentColor" />
          </span>
          <h2 className="mt-4 text-xl type-section-title tracking-[-0.5px] text-brand-navy">
            Thank you
          </h2>
          <p className="mt-2 text-sm type-meta leading-5 text-text-secondary">
            {signedIn
              ? consent
                ? "Your feedback was sent. The team may contact you about it."
                : "Your feedback was sent to the team."
              : "Your email app should have opened with your note. Send it from there and it reaches the team."}
          </p>
          <PrimaryButton
            label="Write another"
            className="mt-5"
            onPress={() => {
              setSent(false);
              setCategory(null);
              setMessage("");
              setConsent(false);
              setEmail(null);
              setPhone("");
              setRating(null);
            }}
          />
        </section>
      ) : (
        <form noValidate onSubmit={submit} className="panel p-4 md:p-6">
          <fieldset aria-describedby={errors.category ? `${id}-category-error` : undefined}>
            <legend className="text-sm type-section-title text-brand-navy">
              What is your feedback about?
            </legend>
            <div className="mt-3 grid grid-cols-1 gap-2 min-[370px]:grid-cols-3">
              {CATEGORIES.map((c, index) => (
                <label
                  key={c.value}
                  className={cn(
                    "flex min-h-12 cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-sm type-button-secondary transition-colors focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-focus",
                    category === c.value
                      ? "border-brand-navy bg-navy-soft text-brand-navy"
                      : "border-border-default bg-white text-text-secondary hover:border-brand-navy/40",
                  )}
                >
                  <input
                    ref={index === 0 ? firstCategory : undefined}
                    name="feedback-category"
                    type="radio"
                    value={c.value}
                    checked={category === c.value}
                    onChange={() => {
                      setCategory(c.value);
                      setErrors((e) => ({ ...e, category: undefined }));
                    }}
                    className="size-4 shrink-0 accent-brand-navy"
                  />
                  {c.label}
                </label>
              ))}
            </div>
            {errors.category && (
              <p id={`${id}-category-error`} role="alert" className="mt-2 text-sm type-meta text-accent-ink">
                {errors.category}
              </p>
            )}
          </fieldset>
          <div className="mt-6">
            <label htmlFor={`${id}-message`} className="block text-sm type-section-title text-brand-navy">
              Your feedback
            </label>
            <div className="mt-2 flex items-start gap-2 text-xs type-meta leading-5 text-text-secondary">
              <span aria-hidden className="shrink-0 text-brand-navy">
                <Icon name="shield" size={18} color="currentColor" />
              </span>
              <p>Please don’t include medical details, account information, or other personal information.</p>
            </div>
            <textarea
              id={`${id}-message`}
              ref={messageRef}
              value={message}
              onChange={(e) => {
                setMessage(e.target.value);
                if (e.target.value.trim()) setErrors((er) => ({ ...er, message: undefined }));
              }}
              maxLength={LIMIT}
              rows={5}
              placeholder="Tell us a little more…"
              aria-invalid={Boolean(errors.message)}
              className={cn(
                "mt-3 min-h-[9rem] w-full resize-y rounded-xl border bg-white px-4 py-3 text-base leading-6 text-text-primary placeholder:text-text-secondary focus:outline-2 focus:outline-offset-2 focus:outline-focus",
                errors.message ? "border-accent-ink" : "border-border-default",
              )}
            />
            <p className="mt-1 text-right text-xs type-meta tabular-nums text-text-secondary">
              {message.length.toLocaleString("en-US")} / {LIMIT.toLocaleString("en-US")}
            </p>
            {errors.message && (
              <p role="alert" className="mt-1 text-sm type-meta text-accent-ink">
                {errors.message}
              </p>
            )}
          </div>
          {signedIn && (
            <div className="mt-4">
              <fieldset className="mb-3">
                <legend className="text-sm type-section-title text-brand-navy">
                  Rating (optional)
                </legend>
                <div className="mt-1 flex gap-1">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      aria-label={`${n} out of 5`}
                      aria-pressed={rating === n}
                      // Pressing the chosen number again clears it.
                      onClick={() => setRating(rating === n ? null : n)}
                      className={cn(
                        "flex size-11 items-center justify-center rounded-xl border text-sm type-button-secondary",
                        rating === n
                          ? "border-brand-navy bg-navy-soft text-brand-navy"
                          : "border-border-default bg-white text-text-secondary",
                      )}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </fieldset>
              <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm type-meta text-text-primary">
                <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="size-4 shrink-0 accent-brand-navy" />
                You can contact me about this feedback.
              </label>
              {consent && (
                <label className="mt-2 block text-xs type-meta text-text-secondary">
                  Contact email
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="mt-1 min-h-11 w-full rounded-xl border border-border-default bg-white px-4 text-base text-text-primary focus:outline-2 focus:outline-offset-2 focus:outline-focus"
                  />
                </label>
              )}
              {consent && (
                <label className="mt-2 block text-xs type-meta text-text-secondary">
                  Phone (optional)
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="mt-1 min-h-11 w-full rounded-xl border border-border-default bg-white px-4 text-base text-text-primary focus:outline-2 focus:outline-offset-2 focus:outline-focus"
                  />
                </label>
              )}
            </div>
          )}
          {failure && (
            <p role="alert" className="mt-3 text-sm type-meta text-accent-ink">
              {failure}
            </p>
          )}
          <PrimaryButton type="submit" label={busy ? "Sending…" : "Send feedback"} disabled={busy} className="mt-5" />
        </form>
      )}
      {signedIn && <ContactPermissions key={String(sent)} />}
    </ProfileLayout>
  );
}
