"use client";

import { cn } from "@/lib/utils";
import { Link, useParams, useBack } from "@/lib/nav";
import { Icon } from "@/components/Icon";
import { PageContainer } from "@/components/Layout";
import { LEGAL_DOCS, LEGAL_LABEL, LEGAL_ORDER, LegalBlockView, type LegalDocKey } from "@/components/LegalDialog";

export function LegalScreen() {
  const { document: doc = "terms" } = useParams<{ document: string }>();
  // Older in-app links call the health disclaimer "health".
  const asked = doc === "health" ? "disclaimer" : doc;
  const key: LegalDocKey = asked in LEGAL_DOCS ? (asked as LegalDocKey) : "terms";
  const d = LEGAL_DOCS[key];
  const back = useBack("/you");
  return (
    <PageContainer className="max-w-[760px]">
      <header className="relative flex h-14 items-center justify-center">
        <button
          type="button"
          aria-label="Go back"
          onClick={back}
          className="absolute left-0 flex size-12 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-focus"
        >
          <Icon name="arrowBack" size={22} color="var(--color-text-primary)" />
        </button>
        <p className="text-sm type-button text-text-primary">{LEGAL_LABEL[key]}</p>
      </header>
      <h1 className="mt-5 text-[1.75rem] type-display leading-tight tracking-[-0.98px] text-brand-navy sm:text-[2rem]">
        {d.title}
      </h1>
      <p className="mt-2 text-[13px] type-meta text-text-secondary">Last updated {d.updated}</p>
      <nav aria-label="Legal documents" className="mt-6 flex flex-wrap gap-2 border-b border-border-divider pb-5">
        {LEGAL_ORDER.map((k) => (
          <Link
            key={k}
            to={`/you/legal/${k}`}
            replace
            aria-current={k === key ? "page" : undefined}
            className={cn(
              "flex h-10 items-center rounded-full border px-4 text-[13px] transition-colors",
              k === key
                ? "type-button border-transparent bg-brand-navy text-text-on-dark"
                : "type-button-secondary border-border-default bg-white text-text-secondary hover:border-text-neutral-400",
            )}
          >
            {LEGAL_LABEL[k]}
          </Link>
        ))}
      </nav>
      <article className="mt-7">
        {d.blocks.map((block, index) => (
          <LegalBlockView key={index} block={block} page />
        ))}
      </article>
    </PageContainer>
  );
}
