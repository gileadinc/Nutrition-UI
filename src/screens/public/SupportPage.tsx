import type { Metadata } from "next";
import Link from "next/link";
import { HELP } from "@/content";
import { LEGAL_LABEL, LEGAL_ORDER, LEGAL_PATHS } from "@/components/LegalDialog/legalRoutes";
import { PublicPageFrame, SUPPORT_EMAIL } from "./PublicPageFrame";

const DESCRIPTION = "Get help with ForkThis!: contact us, read common questions, and find out how to export or delete your data.";

export const supportMetadata: Metadata = {
  title: "Support",
  description: DESCRIPTION,
  alternates: { canonical: "/support" },
  openGraph: { title: "Support", description: DESCRIPTION, url: "/support" },
  twitter: { title: "Support", description: DESCRIPTION },
};

const H2 = "mt-10 text-xl type-display text-brand-navy";

/**
 * Public support page (store listings need a support URL that works without signing in). Contact is
 * by email: the ticket API needs a signed-in user, so there is no public form. The questions are the
 * same ones the in-app Help screen shows. Native <details>, so they open without JavaScript.
 */
export function SupportPage() {
  return (
    <PublicPageFrame>
      <main className="mx-auto max-w-3xl px-5 pb-16 pt-8 md:pt-12">
        <h1 className="text-3xl leading-tight type-display text-brand-navy md:text-4xl">Support</h1>
        <p className="mt-3 text-[15px] leading-6 text-text-secondary">
          ForkThis! is made by SamJoeProductions, LLC. Questions, problems or feedback? Email us and we&apos;ll get
          back to you.
        </p>

        <section aria-labelledby="contact" className="mt-6 rounded-2xl border border-border-default p-5">
          <h2 id="contact" className="text-base type-section-title text-text-primary">
            Contact us
          </h2>
          <a
            href={`mailto:${SUPPORT_EMAIL}`}
            className="mt-1 inline-block text-[15px] text-primary underline underline-offset-2"
          >
            {SUPPORT_EMAIL}
          </a>
          <p className="mt-2 text-sm leading-5 text-text-secondary">
            To help us find your account, write from the email address you signed up with, and tell us what you were
            doing and what you expected. Please don&apos;t send passwords.
          </p>
        </section>

        <section aria-labelledby="faq">
          <h2 id="faq" className={H2}>
            Common questions
          </h2>
          <ul className="mt-4 divide-y divide-border-divider overflow-hidden rounded-2xl border border-border-default">
            {HELP.faq.map((f) => (
              <li key={f.q}>
                <details className="group">
                  <summary className="flex min-h-[56px] cursor-pointer list-none items-center gap-3 px-4 py-3 text-sm type-item-title text-text-primary marker:hidden hover:bg-navy-soft [&::-webkit-details-marker]:hidden">
                    <span className="min-w-0 flex-1">{f.q}</span>
                    <span aria-hidden className="shrink-0 text-text-neutral-400 transition-transform group-open:rotate-90">
                      ›
                    </span>
                  </summary>
                  <p className="px-4 pb-4 text-[13px] leading-5 text-text-secondary">{f.a}</p>
                </details>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="your-data">
          <h2 id="your-data" className={H2}>
            Your account and data
          </h2>
          <p className="mt-3 text-[15px] leading-6 text-text-primary">
            Forgot your password? Use <strong>Forgot password</strong> on the sign-in screen to get a reset link by
            email.
          </p>
          <p className="mt-3 text-[15px] leading-6 text-text-primary">
            Signed in to the app, open <strong>You → Help &amp; support</strong> to download everything we hold about you
            or to delete your account and its data. If you can&apos;t sign in, email us from your account address and we
            can help.
          </p>
        </section>

        <section aria-labelledby="wellness">
          <h2 id="wellness" className={H2}>
            Wellness disclaimer
          </h2>
          <p className="mt-3 text-[15px] leading-6 text-text-primary">
            ForkThis! provides general nutrition and lifestyle guidance only — including calorie and macro estimates,
            Fast Hacks, recipes and suggestions from Melo. None of this is medical advice. Talk to a qualified
            clinician before changing your diet, especially around a medical condition.
          </p>
        </section>

        <section aria-labelledby="legal">
          <h2 id="legal" className={H2}>
            Legal
          </h2>
          <ul className="mt-3 flex flex-wrap gap-2">
            {LEGAL_ORDER.map((doc) => (
              <li key={doc}>
                <Link
                  href={LEGAL_PATHS[doc]}
                  className="flex h-10 items-center rounded-full border border-border-default px-4 text-[13px] type-button-secondary text-text-secondary hover:border-text-neutral-400"
                >
                  {LEGAL_LABEL[doc]}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </main>
    </PublicPageFrame>
  );
}
