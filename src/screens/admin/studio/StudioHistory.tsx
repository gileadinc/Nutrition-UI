"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "@/components/Icon";
import { cn } from "@/lib/utils";
import type { StudioTurn } from "./studioSession";

/** One saved Image Studio conversation (the admin handoff's chat history, 2026-12-22). */
export interface SavedConversation {
  id: string;
  updatedAt: number;
  title: string;
  turns: StudioTurn[];
  selectedId: string | null;
}

const KEY = "forkthis-image-conversations-v1";
const MAX = 40;

export const newConversationId = () =>
  `conversation-${Date.now()}-${Math.random().toString(36).slice(2)}`;

function read(): { items: SavedConversation[]; unreadable: boolean } {
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem(KEY) ?? "[]");
    if (
      !Array.isArray(value) ||
      value.some((item) => !item || typeof item.id !== "string" || !Array.isArray(item.turns))
    )
      return { items: [], unreadable: true };
    return { items: value as SavedConversation[], unreadable: false };
  } catch {
    return { items: [], unreadable: true };
  }
}

function groupOf(timestamp: number): string {
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return "Earlier";
  const today = new Date();
  if (date.toDateString() === today.toDateString()) return "Today";
  today.setDate(today.getDate() - 1);
  if (date.toDateString() === today.toDateString()) return "Yesterday";
  return date.toLocaleDateString(undefined, { month: "long", year: "numeric" });
}

/** Saved conversations in this browser, kept in step with the live one. */
export function useStudioHistory(
  conversationId: string,
  turns: StudioTurn[],
  selectedId: string | null,
) {
  const [loaded] = useState(() =>
    typeof window === "undefined" ? { items: [], unreadable: false } : read(),
  );
  const [conversations, setConversations] = useState<SavedConversation[]>(loaded.items);
  const [storageError, setStorageError] = useState(loaded.unreadable);

  useEffect(() => {
    if (!turns.length) return;
    const snapshot: SavedConversation = {
      id: conversationId,
      updatedAt: Date.now(),
      title: turns[0].title || "Untitled conversation",
      turns,
      selectedId,
    };
    // eslint-disable-next-line react-hooks/set-state-in-effect -- mirror the live conversation into history
    setConversations((previous) =>
      [snapshot, ...previous.filter((item) => item.id !== conversationId)].slice(0, MAX),
    );
  }, [turns, conversationId, selectedId]);

  useEffect(() => {
    if (loaded.unreadable) return;
    try {
      window.localStorage.setItem(KEY, JSON.stringify(conversations));
      // eslint-disable-next-line react-hooks/set-state-in-effect -- report whether storage accepted it
      setStorageError(false);
    } catch {
      setStorageError(true);
    }
  }, [conversations, loaded.unreadable]);

  return { conversations, storageError };
}

/** The Image Studio's left column: New chat, search, and past conversations grouped by day. */
export function StudioHistorySidebar({
  open,
  onClose,
  conversations,
  storageError,
  activeId,
  busy,
  onNew,
  onOpen,
}: {
  open: boolean;
  onClose: () => void;
  conversations: SavedConversation[];
  storageError: boolean;
  activeId: string;
  busy: boolean;
  onNew: () => void;
  onOpen: (saved: SavedConversation) => void;
}) {
  const [search, setSearch] = useState("");
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (open) input.current?.focus();
  }, [open]);
  const groups = useMemo(() => {
    const q = search.trim().toLowerCase();
    return conversations
      .filter((item) =>
        `${item.title} ${item.turns.map((t) => t.prompt).join(" ")}`.toLowerCase().includes(q),
      )
      .reduce<{ label: string; items: SavedConversation[] }[]>((acc, item) => {
        const label = groupOf(item.updatedAt);
        const group = acc.find((g) => g.label === label);
        if (group) group.items.push(item);
        else acc.push({ label, items: [item] });
        return acc;
      }, []);
  }, [conversations, search]);

  return (
    <>
      {open && (
        <button
          type="button"
          aria-label="Close chat history"
          onClick={onClose}
          className="fixed inset-0 z-10 bg-slate-900/35 md:hidden"
        />
      )}
      <aside
        aria-label="Chat history"
        className={cn(
          open ? "flex" : "hidden",
          "absolute inset-y-0 left-0 z-20 w-[min(86vw,300px)] flex-col border-r border-slate-200 bg-[#f8f9fa] shadow-xl md:relative md:z-auto md:w-[280px] md:shrink-0 md:shadow-none",
        )}
      >
        <div className="flex items-center justify-between gap-2 px-5 pb-4 pt-5">
          <div className="flex items-center gap-2.5">
            <span className="grid size-9 place-items-center rounded-xl bg-white text-primary shadow-sm">
              <Icon name="history" size={19} />
            </span>
            <div>
              <p className="text-sm font-semibold text-brand-navy">Chat history</p>
              <p className="text-xs text-slate-500">Image Studio</p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close chat history"
            onClick={onClose}
            className="grid size-9 place-items-center rounded-full text-slate-500 hover:bg-slate-200"
          >
            <Icon name="close" size={17} />
          </button>
        </div>
        <div className="px-4">
          <button
            type="button"
            disabled={busy}
            onClick={onNew}
            className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-hover disabled:opacity-40"
          >
            <Icon name="plusSign" size={16} /> New Session
          </button>
          <label className="relative mt-4 block">
            <span className="sr-only">Search conversations</span>
            <Icon
              name="search"
              size={16}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              ref={input}
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search conversations"
              className="h-11 w-full rounded-xl border-2 border-brand-navy bg-white pl-9 pr-3 text-sm text-brand-navy placeholder:text-slate-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
            />
          </label>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-3 py-5">
          {storageError && (
            <p role="alert" className="mb-3 rounded-lg bg-amber-50 p-3 text-xs leading-relaxed text-amber-900">
              Browser history storage could not be read or is full. New conversations may not be saved.
            </p>
          )}
          {conversations.length === 0 ? (
            <div className="px-2 py-5 text-sm leading-relaxed text-slate-500">
              Your image conversations will appear here.
            </div>
          ) : groups.length === 0 ? (
            <div className="px-2 py-5 text-sm text-slate-500">
              No matching conversations.{" "}
              <button type="button" onClick={() => setSearch("")} className="font-semibold text-primary underline">
                Clear search
              </button>
            </div>
          ) : (
            groups.map((group) => (
              <section key={group.label} aria-label={group.label} className="mb-5">
                <h3 className="mb-2 px-2 text-xs font-semibold text-slate-500">{group.label}</h3>
                <div className="space-y-1">
                  {group.items.map((item) => {
                    const last = item.turns.at(-1);
                    const thumb =
                      item.turns.flatMap((t) => t.options).find((o) => o.id === item.selectedId)?.src ??
                      last?.options.find((o) => o.src)?.src;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        disabled={busy}
                        onClick={() => onOpen(item)}
                        aria-current={item.id === activeId ? "true" : undefined}
                        className={cn(
                          "group flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-40",
                          item.id === activeId ? "bg-white shadow-sm ring-1 ring-slate-200" : "hover:bg-white",
                        )}
                      >
                        {thumb ? (
                          // eslint-disable-next-line @next/next/no-img-element -- a generated image URL
                          <img src={thumb} alt="" className="size-11 shrink-0 rounded-lg bg-white object-cover" />
                        ) : (
                          <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-white text-slate-400">
                            <Icon name="camera" size={18} />
                          </span>
                        )}
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold text-brand-navy">{item.title}</span>
                          <span className="mt-0.5 block truncate text-xs text-slate-500">
                            {last?.prompt || "Image conversation"}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>
            ))
          )}
        </div>
        <p className="border-t border-slate-200 px-4 py-3 text-xs leading-relaxed text-slate-500">
          Saved in this browser only. Image links may expire. Unattached drafts can be resumed here without changing
          another card.
        </p>
      </aside>
    </>
  );
}
