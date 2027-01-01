"use client";

import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";

const FOCUSABLE =
  'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * A modal sheet (forkthis-web `Sheet`): a bottom sheet on a phone and a centred dialog from `md`,
 * portalled to <body>. It owns the scrim, the focus trap, Escape, the inert app root and the scroll
 * lock, and hands focus back to the trigger on the way out.
 */
export function Sheet(props: {
  /** id of the heading that names the dialog. */
  labelledBy: string;
  /** Accessible name of the scrim button. */
  closeLabel?: string;
  testId?: string;
  returnFocusSelector?: string;
  onClose: () => void;
  className?: string;
  children: ReactNode;
}) {
  if (typeof document === "undefined") return null;
  return createPortal(<SheetPanel {...props} />, document.body);
}

function SheetPanel({
  labelledBy,
  closeLabel = "Close",
  testId,
  returnFocusSelector,
  onClose,
  className,
  children,
}: {
  labelledBy: string;
  closeLabel?: string;
  testId?: string;
  returnFocusSelector?: string;
  onClose: () => void;
  className?: string;
  children: ReactNode;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const restoreSelectorRef = useRef(returnFocusSelector);
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });

  useLayoutEffect(() => {
    const returnTo = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const selector = restoreSelectorRef.current;
    const previousOverflow = document.body.style.overflow;
    const appRoot = document.getElementById("app-root");
    const rootWasInert = appRoot?.hasAttribute("inert") ?? false;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        closeRef.current();
        return;
      }
      if (event.key !== "Tab" || !panelRef.current) return;
      const focusable = [...panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)];
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;
      if (event.shiftKey && (active === first || active === panelRef.current)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.body.style.overflow = "hidden";
    appRoot?.setAttribute("inert", "");
    window.addEventListener("keydown", onKeyDown, true);
    panelRef.current?.focus();

    return () => {
      document.body.style.overflow = previousOverflow;
      if (!rootWasInert) appRoot?.removeAttribute("inert");
      window.removeEventListener("keydown", onKeyDown, true);
      const target =
        returnTo?.isConnected && returnTo !== document.body
          ? returnTo
          : selector
            ? document.querySelector<HTMLElement>(selector)
            : null;
      if (target?.isConnected) {
        target.focus();
        if (document.activeElement !== target)
          requestAnimationFrame(() => target.isConnected && target.focus());
      }
    };
  }, []);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center overflow-hidden overscroll-contain md:items-center md:p-8">
      <button
        type="button"
        aria-label={closeLabel}
        tabIndex={-1}
        onClick={onClose}
        className="absolute inset-0 size-full cursor-default bg-black/50 motion-safe:animate-[fade-in_200ms_ease-out]"
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        tabIndex={-1}
        data-testid={testId}
        className={cn(
          "drawer-panel relative z-10 max-h-[92dvh] w-full overflow-y-auto overscroll-contain rounded-t-[28px] bg-white px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] focus:outline-none md:max-w-md md:rounded-[24px] md:border md:border-border-default md:px-7 md:pb-7",
          className,
        )}
      >
        <span
          aria-hidden
          className="mx-auto mt-3 block h-1 w-9 rounded-full bg-border-default md:hidden"
        />
        {children}
      </div>
    </div>
  );
}
