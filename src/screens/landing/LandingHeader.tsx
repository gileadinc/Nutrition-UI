"use client";

import { useEffect, useRef, useState } from "react";
import { Link } from "@/lib/nav";
import { useMediaQuery } from "@/lib/hooks/useMediaQuery";
import { cn } from "@/lib/utils";
import { BetaSignupButton } from "./BetaSignup";
import { Brand } from "./Brand";

const NAV = [
  { label: "How it works", href: "#features" },
  { label: "What's inside", href: "#tracking" },
  { label: "About us", href: "#team" },
  { label: "Contact us", href: "#contact" },
];

function NavDialog({ onClose }: { onClose: () => void }) {
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 bg-black/45" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Main navigation"
        onClick={(e) => e.stopPropagation()}
        className="absolute inset-x-2 bottom-2 top-2 flex flex-col bg-white px-[3.25rem] pb-7 pt-[3.25rem] max-md:px-6 max-md:pt-12 md:inset-y-4 md:left-auto md:right-4 md:w-[30rem] md:rounded-2xl md:px-12"
      >
        <div className="flex items-center justify-between border-b border-border-divider pb-3">
          <span className="text-xs uppercase tracking-[0.18em] text-text-secondary">
            Navigation
          </span>
          <button
            ref={closeRef}
            type="button"
            aria-label="Close navigation"
            onClick={onClose}
            className="flex size-8 items-center justify-center text-text-primary"
          >
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden>
              <path d="M1 1l12 12M13 1L1 13" stroke="currentColor" strokeWidth="1.2" />
            </svg>
          </button>
        </div>
        <nav aria-label="Sections">
          <ol>
            {NAV.map((n, i) => (
              <li key={n.label} className="border-b border-border-divider">
                <a
                  href={n.href}
                  onClick={onClose}
                  className="flex items-baseline gap-2 py-4 text-[26px] font-light uppercase leading-tight tracking-wide text-brand-navy hover:text-teal-700"
                >
                  <span className="text-lg text-text-neutral-400">{i + 1}.</span>
                  {n.label}
                </a>
              </li>
            ))}
          </ol>
        </nav>
        <p className="mt-auto text-sm type-meta text-text-secondary">
          Less guessing. More enjoying your food.
        </p>
      </div>
    </div>
  );
}

/**
 * md and up: the header logo starts large in the hero's empty logo slot and, as the page scrolls, moves and
 * shrinks into its navbar position. Phones have no slot, so the logo simply stays in the header.
 * `solid` says the header needs its white background.
 */
function useDockingLogo() {
  const ref = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [solid, setSolid] = useState(false);

  useEffect(() => {
    const logo = ref.current;
    const slot = document.querySelector<HTMLElement>("[data-hero-logo]");
    if (!logo) return;

    const update = () => {
      setReady(true);
      const to = slot?.getBoundingClientRect();
      if (!to?.height || !logo.offsetHeight) {
        logo.style.transform = "";
        setSolid(window.scrollY > 0);
        return;
      }
      // offset* ignore transforms, so these are always the logo's navbar position.
      const dx = to.left - logo.offsetLeft;
      const dy = to.top + window.scrollY - logo.offsetTop;
      const left = 1 - Math.min(1, Math.max(0, window.scrollY / Math.max(1, dy)));
      const scale = 1 + (to.height / logo.offsetHeight - 1) * left;
      logo.style.transform = `translate(${dx * left}px, ${dy * left}px) scale(${scale})`;
      setSolid(left === 0);
    };

    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    // The slot gets its width only once the logo image has loaded.
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(update);
    if (slot) observer?.observe(slot);
    observer?.observe(logo);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
      observer?.disconnect();
    };
  }, []);

  return { ref, ready, solid };
}

export function LandingHeader() {
  const [open, setOpen] = useState(false);
  const { ref: logoRef, ready, solid } = useDockingLogo();
  // The opacity-0/pointer-events-none styling below is md:-and-up only; on phones these controls stay visible and
  // focusable regardless of `solid`, so only drop them from the tab order when that breakpoint is actually hiding them.
  const isDesktop = useMediaQuery("(min-width: 768px)");
  const hiddenHere = isDesktop && !solid;
  return (
    <header
      className={cn(
        "fixed inset-x-0 top-0 z-30 transition-[background-color,box-shadow]",
        solid && "bg-white shadow-card",
      )}
    >
      <div className="flex items-center justify-between gap-3 px-5 py-4 lg:justify-end lg:px-[clamp(20px,2.8vw,72px)] lg:py-[5px]">
        <div
          ref={logoRef}
          className={cn("mr-auto flex origin-top-left", !ready && "md:invisible")}
        >
          <Link to="/" aria-label="ForkThis! home" className="text-brand-navy [&_img]:h-11 lg:[&_img]:h-[clamp(40px,3.2vw,60px)]">
            <Brand />
          </Link>
        </div>
        <BetaSignupButton
          className={cn(
            "inline-flex items-center gap-4 rounded-full bg-primary px-5 py-2.5 text-xs font-normal text-white transition-opacity hover:opacity-90 lg:px-8 lg:py-3.5 lg:text-sm",
            !solid && "md:pointer-events-none md:opacity-0",
          )}
          tabIndex={hiddenHere ? -1 : undefined}
          aria-hidden={hiddenHere || undefined}
        >
          Join the beta <span aria-hidden>↗</span>
        </BetaSignupButton>
        <button
          type="button"
          aria-label="Open navigation"
          aria-haspopup="dialog"
          aria-expanded={open}
          onClick={() => setOpen(true)}
          className={cn(
            "flex size-10 flex-col items-center justify-center gap-[5px]",
            !solid && "md:pointer-events-none md:opacity-0",
          )}
          tabIndex={hiddenHere ? -1 : undefined}
          aria-hidden={hiddenHere || undefined}
        >
          <span className="h-0.5 w-6 rounded bg-brand-navy" />
          <span className="h-0.5 w-6 rounded bg-brand-navy" />
          <span className="h-0.5 w-6 rounded bg-brand-navy" />
        </button>
      </div>
      {open && <NavDialog onClose={() => setOpen(false)} />}
    </header>
  );
}
