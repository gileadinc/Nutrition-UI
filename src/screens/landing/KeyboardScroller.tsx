"use client";

import { useRef, type KeyboardEvent, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * A horizontally-scrolling, snap-scrolling row that's also reachable and operable by keyboard:
 * focusing the row and pressing the arrow keys scrolls by one card's width. Touch/drag scrolling
 * is unaffected. On md+ the caller typically switches the layout to a non-scrolling grid.
 */
export function KeyboardScroller({
  label,
  className,
  children,
}: {
  label: string;
  className?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    const node = ref.current;
    if (!node) return;
    const card = node.firstElementChild as HTMLElement | null;
    const step = (card?.getBoundingClientRect().width ?? node.clientWidth) + 8;
    if (e.key === "ArrowRight") {
      e.preventDefault();
      node.scrollBy({ left: step, behavior: "smooth" });
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      node.scrollBy({ left: -step, behavior: "smooth" });
    }
  }

  return (
    <div
      ref={ref}
      role="region"
      aria-label={label}
      tabIndex={0}
      onKeyDown={onKeyDown}
      className={cn("focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus", className)}
    >
      {children}
    </div>
  );
}
