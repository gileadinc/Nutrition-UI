"use client";

/** The order of the LogThis! overview cards: drag a card's handle, or move it from the handle's menu. */
import { createContext, useContext, useMemo, useState, useSyncExternalStore, type DragEvent, type ReactNode } from "react";
import { Icon } from "@/components/Icon";
import { useNavigate } from "@/lib/nav";

const KEY = "forkthis.track.order";
const listeners = new Set<() => void>();
const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => void listeners.delete(cb);
};
const read = () => {
  try {
    return localStorage.getItem(KEY) ?? "";
  } catch {
    return "";
  }
};

interface Order {
  /** The card's place in the grid, for CSS `order`. */
  indexOf: (title: string) => number;
  move: (title: string, to: string) => void;
  step: (title: string, by: -1 | 1) => void;
}

const Context = createContext<Order | null>(null);
export const useCardOrder = () => useContext(Context);

/** `titles` are all the cards in their default order; `shown` says which are on screen. */
export function CardOrder({ titles, shown, children }: { titles: string[]; shown: (title: string) => boolean; children: ReactNode }) {
  const raw = useSyncExternalStore(subscribe, read, () => "");
  const order = useMemo<Order>(() => {
    const saved = raw.split("|").filter((t) => titles.includes(t));
    const list = [...saved, ...titles.filter((t) => !saved.includes(t))];
    const move = (title: string, to: string) => {
      const next = list.filter((t) => t !== title);
      const at = list.indexOf(to);
      if (title === to || at < 0) return;
      next.splice(at, 0, title);
      try {
        localStorage.setItem(KEY, next.join("|"));
      } catch {
        /* storage unavailable: the order just won't persist */
      }
      listeners.forEach((l) => l());
    };
    return {
      indexOf: (title) => list.indexOf(title),
      move,
      step: (title, by) => {
        // Step over cards that aren't on screen.
        const visible = list.filter((t) => t === title || shown(t));
        const to = visible[visible.indexOf(title) + by];
        if (to) move(title, to);
      },
    };
  }, [raw, titles, shown]);
  return <Context.Provider value={order}>{children}</Context.Provider>;
}

const DRAG_TYPE = "text/x-track-card";

/** Props that let a card receive another card. */
export const dropProps = (order: Order | null, title: string) =>
  order
    ? {
        style: { order: order.indexOf(title) },
        onDragOver: (e: DragEvent) => {
          if (e.dataTransfer.types.includes(DRAG_TYPE)) e.preventDefault();
        },
        onDrop: (e: DragEvent) => {
          const from = e.dataTransfer.getData(DRAG_TYPE);
          if (!from) return;
          e.preventDefault();
          order.move(from, title);
        },
      }
    : {};

export function CardHandle({ title, to, onHide }: { title: string; to: string | null; onHide?: () => void }) {
  const order = useCardOrder()!;
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const item = (label: string, run: () => void) => (
    <button
      type="button"
      role="menuitem"
      onClick={() => {
        setOpen(false);
        run();
      }}
      className="block w-full rounded-lg px-3 py-2 text-left text-[13px] text-text-primary hover:bg-navy-soft"
    >
      {label}
    </button>
  );
  return (
    <div
      className="relative shrink-0"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
    >
      <button
        type="button"
        draggable
        onDragStart={(e) => {
          e.dataTransfer.setData(DRAG_TYPE, title);
          e.dataTransfer.effectAllowed = "move";
        }}
        onClick={() => setOpen(!open)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Move or hide ${title}`}
        className="tap-44 relative flex size-8 cursor-grab items-center justify-center rounded-full text-brand-navy hover:bg-navy-soft"
      >
        <Icon name="gripVertical" size={16} color="currentColor" />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 top-9 z-20 w-44 rounded-xl border border-border-default bg-white p-1 shadow-card">
          {to && item("View details", () => navigate(to))}
          {item("Move earlier", () => order.step(title, -1))}
          {item("Move later", () => order.step(title, 1))}
          {onHide && item(`Hide ${title}`, onHide)}
        </div>
      )}
    </div>
  );
}
