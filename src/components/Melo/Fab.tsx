"use client";

import { useEffect, useId, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { Icon } from "@/components/Icon";
import { useLocation, useNavigate } from "@/lib/nav";
import { meloActions, useMelo } from "@/lib/melo";
import { useLogSheet } from "@/components/Track/LogSheet";
import { MeloPanel } from "./Panel";
import { AssistantMark } from "./AssistantMark";

/**
 * Screens whose own fixed bottom bar occupies the band the button floats in: the cooking flow and
 * the recipe editor. Everywhere else has the button.
 */
const OWNS_BOTTOM_BAR =
  /^\/recipes\/[^/]+\/(ingredients|cook)$|^\/recipes\/(new|recover|mine(\/[^/]+(\/edit)?)?)$|^\/you\/personal-details$/;

/** Full pages on a phone: no tab bar and no assistant button there. */
export const PHONE_FULL_PAGE =
  /^\/recipes\/(new|recover|mine(\/[^/]+(\/edit)?)?)$|^\/recipes\/[^/]+\/(ingredients|cook|cook\/complete)$|^\/search$|^\/track\/check-in$|^\/you\/legal\/|^\/you\/saved\/collections\//;

/** Whether this route shows the button at all. */
export function assistantFabOnRoute(pathname: string): boolean {
  if (pathname.startsWith("/assistant") || pathname === "/ai") return false;
  return !OWNS_BOTTOM_BAR.test(pathname);
}

/** A food's page has its own action bar along the bottom; the button sits above it there. */
const DETAIL_PAGE = /^\/hack\/[^/]+$|^\/recipes\/(mine\/)?(?!new$)[^/]+$/;

const ACTION =
  "flex min-h-13 w-full shrink-0 items-center gap-3 rounded-2xl border border-border-divider bg-white px-3.5 py-2.5 text-left shadow-card transition-colors max-md:gap-3.5 max-md:rounded-3xl max-md:border-0 max-md:p-3 max-md:shadow-raised hover:bg-navy-soft/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus";

function QuickAction({
  label,
  hint,
  icon,
  tone,
  onClick,
}: {
  label: string;
  hint: string;
  icon: "assistant" | "forkSpoon" | "chefHat";
  tone: "navy" | "orange";
  onClick: () => void;
}) {
  return (
    <button type="button" aria-label={label} onClick={onClick} className={ACTION}>
      {icon === "assistant" ? (
        <AssistantMark size={40} className="rounded-xl" />
      ) : (
      <span
        aria-hidden
        className={cn(
          "flex size-9 shrink-0 items-center justify-center rounded-xl max-md:size-11 max-md:rounded-2xl max-md:text-white max-md:[&_svg]:size-[22px]",
          tone === "navy"
            ? "bg-navy-soft text-brand-navy max-md:bg-primary"
            : "bg-orange-100 text-accent-ink max-md:bg-accent-button max-md:text-on-accent-button",
        )}
      >
        <Icon name={icon} size={17} color="currentColor" />
      </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="block text-sm type-button text-brand-navy max-md:text-[0.9375rem]">
          {label}
        </span>
        <span
          aria-hidden
          className="block text-[0.75rem] type-meta text-text-secondary max-md:mt-0.5"
        >
          {hint}
        </span>
      </span>
    </button>
  );
}

/**
 * The floating "Ask ForkThis!" button (forkthis-web `AssistantFab`): a navy pill with the brand
 * fork that opens three quick actions — ask, log, add a recipe. Mounted once in the app shell.
 */
export function MeloLayer() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const logs = useLogSheet();
  const open = useMelo((s) => s.open);
  const openedOn = useRef<string | null>(null);
  const [menuAt, setMenuAt] = useState<string | null>(null);
  const menuOpen = menuAt === pathname && !open;
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const menuId = useId();

  if (menuAt !== null && menuAt !== pathname) setMenuAt(null);

  useEffect(() => {
    meloActions.hydrate();
  }, []);

  // The panel belongs to the page it was opened on: navigating away closes it.
  useEffect(() => {
    if (open && openedOn.current !== null && openedOn.current !== pathname) meloActions.close();
  }, [open, pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    root.current?.querySelector<HTMLButtonElement>('[role="group"] button')?.focus();
    const dismiss = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setMenuAt(null);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setMenuAt(null);
        trigger.current?.focus();
      }
    };
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("keydown", escape);
    };
  }, [menuOpen]);

  if (!assistantFabOnRoute(pathname)) return null;
  const raised = DETAIL_PAGE.test(pathname);

  const closeMenu = () => {
    setMenuAt(null);
    trigger.current?.focus();
  };

  return (
    <>
      <div
        ref={root}
        className="contents"
        onBlur={(event) => {
          if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget as Node))
            setMenuAt(null);
        }}
      >
        {menuOpen && (
          <>
            {/* The page frosts behind the actions; a tap on it closes them. */}
            <div
              aria-hidden
              className="fixed inset-0 z-20 bg-white/40 backdrop-blur-sm"
              onClick={() => setMenuAt(null)}
            />
            <div
              id={menuId}
              role="group"
              aria-label="Quick actions"
              className="fixed bottom-[calc(4rem+81px+env(safe-area-inset-bottom))] right-[calc(1rem-4px)] z-30 flex max-h-[calc(100dvh-4rem-89px-env(safe-area-inset-bottom))] w-[min(280px,calc(100vw-2rem+8px))] flex-col items-end gap-2.5 overflow-y-auto overscroll-contain p-[4px] md:bottom-[calc(6rem-4px)] md:right-[calc(1.5rem-4px)] md:max-h-[calc(100dvh-6rem-4px)]"
            >
              <QuickAction
                label="Ask ForkThis!"
                hint="Get a quick answer"
                icon="assistant"
                tone="navy"
                onClick={() => {
                  closeMenu();
                  openedOn.current = pathname;
                  meloActions.toggle();
                }}
              />
              <QuickAction
                label="Log"
                hint="Food, water, or activity"
                icon="forkSpoon"
                tone="orange"
                onClick={() => {
                  closeMenu();
                  logs.open("home");
                }}
              />
              <QuickAction
                label="Add a recipe"
                hint="Save a meal of your own"
                icon="chefHat"
                tone="navy"
                onClick={() => {
                  closeMenu();
                  navigate("/recipes/new");
                }}
              />
            </div>
          </>
        )}
        <button
          ref={trigger}
          data-tour="ask"
          data-slot="assistant-fab-trigger"
          type="button"
          onClick={() => (open ? meloActions.close() : setMenuAt(menuOpen ? null : pathname))}
          aria-expanded={open || menuOpen}
          aria-controls={menuOpen ? menuId : undefined}
          aria-label={
            open
              ? "Close ForkThis!"
              : menuOpen
                ? "Close quick actions"
                : "Ask ForkThis!, open quick actions"
          }
          className={cn(
            "flex",
            // The phone shopping list has its own assistant button in its header.
            pathname === "/shopping-list" && !open && "max-lg:hidden",
            PHONE_FULL_PAGE.test(pathname) && pathname !== "/search" && !open && "max-md:hidden",
            "fixed bottom-[calc(4rem+17px+env(safe-area-inset-bottom))] right-4 z-30 h-14 min-w-14 items-center justify-center rounded-full bg-primary text-sm type-button text-white transition-[colors,transform] hover:-translate-y-px hover:scale-[1.015] hover:bg-primary-hover active:scale-[0.98] motion-reduce:transform-none md:bottom-6 md:right-6",
            "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus motion-safe:animate-[melo-rise_300ms_ease-out_backwards]",
            open && "md:hidden",
            raised && "bottom-[calc(10rem+env(safe-area-inset-bottom))] md:bottom-36",
          )}
          style={{ boxShadow: "var(--shadow-fab)" }}
        >
          {open || menuOpen ? (
            <Icon name="close" size={24} color="currentColor" />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element -- a tiny static SVG mark
            <img alt="" src="/brand/brand-orange-fork.svg" className="h-[25px] w-2 object-contain" />
          )}
          {!menuOpen && <span data-slot="assistant-fab-label">Ask ForkThis!</span>}
        </button>
      </div>
      {open && <MeloPanel pathname={pathname} />}
    </>
  );
}
