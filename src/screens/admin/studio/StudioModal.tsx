"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { Icon, type IconName } from "@/components/Icon";
import { lockBodyScroll } from "@/lib/hooks/scrollLock";
import { cn } from "@/lib/utils";
import { Button } from "../primitives";

const FOCUSABLE =
  'a[href],button:not([disabled]),input:not([disabled]),textarea:not([disabled]),select:not([disabled]),[tabindex]:not([tabindex="-1"])';

/** Open modals, topmost last: only the top one answers Escape and Tab, so stacked dialogs don't close together. */
const stack: symbol[] = [];

/**
 * The Studio's large centred modal (Image Studio, Library, Bulk runner, and the small dialogs they open).
 * Native semantics: role=dialog + aria-modal, a focus trap, Escape to close, scroll lock and focus return to
 * whatever opened it. Render it only while open; it mounts and unmounts with its parent's state.
 */
export function StudioModal({
  title,
  icon,
  onClose,
  children,
  actions,
  closeLabel = "Close",
  size = "xl",
  /** Ignore Escape and scrim clicks (e.g. while a request is running or input would be lost). */
  locked = false,
  initialFocus,
  className,
}: {
  title: string;
  icon?: IconName;
  onClose: () => void;
  children: ReactNode;
  /** Extra buttons in the header, left of Close. */
  actions?: ReactNode;
  closeLabel?: string;
  size?: "sm" | "lg" | "xl";
  locked?: boolean;
  /** CSS selector inside the modal to focus on open; defaults to the Close button. */
  initialFocus?: string;
  className?: string;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const latest = useRef({ onClose, locked });
  useEffect(() => {
    latest.current = { onClose, locked };
  });

  useEffect(() => {
    const node = panel.current;
    const me = Symbol("studio-modal");
    stack.push(me);
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const unlock = lockBodyScroll();
    const target = (initialFocus && node?.querySelector<HTMLElement>(initialFocus)) || node?.querySelector<HTMLElement>("[data-modal-close]");
    (target ?? node)?.focus();
    if (node && !node.contains(document.activeElement)) node.focus();
    const onKey = (e: KeyboardEvent) => {
      if (stack[stack.length - 1] !== me || !node) return;
      if (e.key === "Escape" && !e.defaultPrevented) {
        e.preventDefault();
        e.stopPropagation();
        if (!latest.current.locked) latest.current.onClose();
        return;
      }
      if (e.key !== "Tab") return;
      const items = Array.from(node.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => el.getClientRects().length > 0);
      if (items.length === 0) {
        e.preventDefault();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (e.shiftKey && (active === first || active === node)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        first.focus();
      } else if (!node.contains(active)) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("keydown", onKey, true);
      const at = stack.indexOf(me);
      if (at >= 0) stack.splice(at, 1);
      unlock();
      if (opener?.isConnected) opener.focus();
    };
    // Focus handling runs once per mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-brand-navy/45 p-0 backdrop-blur-[2px] sm:p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !locked) onClose();
      }}
    >
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={cn(
          "flex h-dvh w-full flex-col overflow-hidden border border-border-default bg-white text-left shadow-2xl focus:outline-none sm:h-auto sm:max-h-[calc(100dvh-2rem)] sm:rounded-3xl",
          size === "sm" && "sm:max-w-lg",
          size === "lg" && "sm:max-w-4xl",
          size === "xl" && "sm:h-[calc(100dvh-2rem)] sm:max-w-[85rem]",
          className,
        )}
      >
        <header className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-border-default bg-white px-5 py-3">
          <h2 id={titleId} className="flex items-center gap-2 text-sm font-bold text-brand-navy">
            {icon && <Icon name={icon} size={16} className="text-accent-ink" />}
            {title}
          </h2>
          <div className="flex items-center gap-2">
            {actions}
            <Button variant="secondary" size="sm" icon="close" data-modal-close onClick={onClose}>
              {closeLabel}
            </Button>
          </div>
        </header>
        {children}
      </div>
    </div>
  );
}
