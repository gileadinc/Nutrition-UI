"use client";

import { cn } from "@/lib/utils";
import { Link, useParams, useBack } from "@/lib/nav";
import { Icon } from "@/components/Icon";
import { PageContainer } from "@/components/Layout";
import { LEGAL } from "@/content";

const { updated: UPDATED, docs: DOCS } = LEGAL;

export function LegalScreen() {
  const { document: doc = "terms" } = useParams<{ document: string }>();
  const key = (doc in DOCS ? doc : "terms") as keyof typeof DOCS;
  const d = DOCS[key];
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
        <p className="text-sm type-button text-text-primary">{d.short}</p>
      </header>
      <h1 className="mt-5 text-[1.75rem] type-display leading-tight tracking-[-0.98px] text-brand-navy sm:text-[2rem]">
        {d.title}
      </h1>
      <p className="mt-2 text-[13px] type-meta text-text-secondary">Last updated {UPDATED}</p>
      <nav aria-label="Legal documents" className="mt-6 flex flex-wrap gap-2 border-b border-border-divider pb-5">
        {(Object.keys(DOCS) as (keyof typeof DOCS)[]).map((k) => (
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
            {DOCS[k].short}
          </Link>
        ))}
      </nav>
      <article className="mt-7">
        <p className="rounded-2xl bg-navy-soft px-4 py-4 text-base font-medium leading-[1.65] text-brand-navy sm:px-5 sm:py-5">{d.intro}</p>
        {d.sections.map((s) => (
          <section key={s.heading} className="mt-6 border-b border-border-divider pb-6 last:border-b-0">
            <h2 className="text-[1.125rem] type-section-title leading-snug tracking-[-0.2px] text-brand-navy">
              {s.heading}
            </h2>
            {s.body.map((p) => (
              <p key={p} className="mt-3 text-base leading-[1.7] text-text-primary">
                {p}
              </p>
            ))}
          </section>
        ))}
      </article>
    </PageContainer>
  );
}
