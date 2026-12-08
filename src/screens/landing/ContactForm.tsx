"use client";

import { useState, type FormEvent } from "react";

const MAX = 600;
const FIELD =
  "w-full rounded-xl border border-border-divider bg-[#f4f6fb] px-4 py-3 text-sm type-meta text-text-primary placeholder:text-text-neutral-400 focus:border-brand-navy focus:outline-none";
const LABEL =
  "mb-1.5 flex justify-between text-[11px] uppercase tracking-wider text-text-secondary";

export function ContactForm() {
  const [sent, setSent] = useState(false);
  const [message, setMessage] = useState("");

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSent(true);
  }

  return (
    <form
      onSubmit={onSubmit}
      className="rounded-[1.75rem] border border-border-divider bg-white p-6 shadow-raised md:p-10"
    >
      <h3 className="text-xl type-display text-text-primary md:text-[22px]">Become a beta tester</h3>
      <p className="mb-5 text-sm type-meta text-text-secondary">Tell us what you’d like to test. Form preview only.</p>
      {sent ? (
        <p
          role="status"
          className="rounded-2xl bg-positive p-4 text-sm type-item-title text-positive-ink"
        >
          Thanks — your application was received in this preview. Nothing was sent or stored.
        </p>
      ) : (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="c-name" className={LABEL}>
                Name
              </label>
              <input
                id="c-name"
                name="name"
                required
                autoComplete="name"
                placeholder="Alex Rivera"
                className={FIELD}
              />
            </div>
            <div>
              <label htmlFor="c-email" className={LABEL}>
                Email
              </label>
              <input
                id="c-email"
                name="email"
                type="email"
                required
                autoComplete="email"
                placeholder="alex@email.com"
                className={FIELD}
              />
            </div>
          </div>
          <div>
            <label htmlFor="c-message" className={LABEL}>
              Why would you like to test ForkThis?
              <span>
                {message.length}/{MAX}
              </span>
            </label>
            <textarea
              id="c-message"
              name="message"
              required
              rows={4}
              maxLength={MAX}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="What would you like to try or help us improve?"
              className={`${FIELD} min-h-28 max-h-52 resize-y`}
            />
          </div>
          <button
            type="submit"
            className="flex h-13 w-full items-center justify-between rounded-full bg-text-primary py-1.5 pl-6 pr-1.5 text-sm type-button text-white transition-opacity hover:opacity-90"
          >
            Apply for the beta
            <span
              aria-hidden
              className="flex size-10 items-center justify-center rounded-full bg-accent"
            >
              ↗
            </span>
          </button>
          <p className="text-xs type-meta text-text-secondary">
            Form preview: nothing is sent or stored. Do not include medical, financial, or other
            sensitive information.
          </p>
        </div>
      )}
    </form>
  );
}
