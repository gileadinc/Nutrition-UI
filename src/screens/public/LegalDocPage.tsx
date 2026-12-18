import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/Shell/Logo";
import {
  LEGAL_DOCS,
  LEGAL_LABEL,
  LEGAL_ORDER,
  LEGAL_PATHS,
  LegalBlockView,
  type LegalDocKey,
} from "@/components/LegalDialog";
import { cn } from "@/lib/utils";

const DESCRIPTION: Record<LegalDocKey, string> = {
  privacy: "How ForkThis! collects, uses, shares and protects your information, and the choices you have.",
  terms: "The terms that apply when you use ForkThis!.",
  disclaimer: "ForkThis! provides general nutrition information, not medical advice. Read this before relying on it.",
  data: "What ForkThis! collects, why, and what is optional.",
};

export function legalMetadata(doc: LegalDocKey): Metadata {
  const title = LEGAL_DOCS[doc].title;
  const url = LEGAL_PATHS[doc];
  return {
    title,
    description: DESCRIPTION[doc],
    alternates: { canonical: url },
    openGraph: { title, description: DESCRIPTION[doc], url },
    twitter: { title, description: DESCRIPTION[doc] },
  };
}

/**
 * A legal document on its own public URL, readable without signing in (and without JavaScript, so
 * store reviewers and crawlers get the full text). The same text opens in a dialog from sign-up.
 */
export function LegalDocPage({ doc }: { doc: LegalDocKey }) {
  const content = LEGAL_DOCS[doc];
  return (
    <div className="min-h-dvh bg-white">
      <header className="border-b border-border-divider">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-4 px-5 py-4">
          <Link href="/" aria-label="ForkThis! home">
            <Logo />
          </Link>
          <Link href="/" className="text-sm type-button text-text-secondary hover:text-text-primary">
            Back to ForkThis!
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-5 pb-16 pt-8 md:pt-12">
        <nav aria-label="Legal documents" className="mb-8 flex flex-wrap gap-2">
          {LEGAL_ORDER.map((key) => (
            <Link
              key={key}
              href={LEGAL_PATHS[key]}
              aria-current={key === doc ? "page" : undefined}
              className={cn(
                "flex h-10 items-center rounded-full border px-4 text-[13px] transition-colors",
                key === doc
                  ? "type-button border-transparent bg-brand-navy text-text-on-dark"
                  : "type-button-secondary border-border-default bg-white text-text-secondary hover:border-text-neutral-400",
              )}
            >
              {LEGAL_LABEL[key]}
            </Link>
          ))}
        </nav>

        <article>
          <h1 className="text-3xl leading-tight type-display text-brand-navy md:text-4xl">{content.title}</h1>
          <p className="mt-2 text-sm text-text-secondary">Last updated {content.updated}</p>
          <div className="mt-4">
            {content.blocks.map((block, index) => (
              <LegalBlockView key={index} block={block} page />
            ))}
          </div>
        </article>
      </main>

      <footer className="border-t border-border-divider">
        <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-3 px-5 py-6 text-sm text-text-secondary">
          <p>© {new Date().getFullYear()} ForkThis! — All rights reserved.</p>
          <a href="mailto:hello@forkthis.app" className="underline underline-offset-2 hover:text-text-primary">
            hello@forkthis.app
          </a>
        </div>
      </footer>
    </div>
  );
}
