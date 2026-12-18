import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "@/components/Shell/Logo";

export const SUPPORT_EMAIL = "support@forkthis.app";

/** Header and footer shared by the public pages (legal documents, support). */
export function PublicPageFrame({ children }: { children: ReactNode }) {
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

      {children}
      <footer className="border-t border-border-divider">
        <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-3 px-5 py-6 text-sm text-text-secondary">
          <p>© {new Date().getFullYear()} ForkThis! — All rights reserved.</p>
          <a href={`mailto:${SUPPORT_EMAIL}`} className="underline underline-offset-2 hover:text-text-primary">
            {SUPPORT_EMAIL}
          </a>
        </div>
      </footer>
    </div>
  );
}
