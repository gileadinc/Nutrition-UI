"use client";

import { useMemo, useState } from "react";
import { Icon } from "@/components/Icon";
import { Link } from "@/lib/nav";
import { cn } from "@/lib/utils";
import { Button, EmptyState } from "../primitives";
import { SideSheet } from "../SideSheet";
import { Segmented } from "../ui";
import { markRead, markUnread, useNotificationReads } from "./notificationReads";
import type { Notification } from "./reviewBacklog";

const isToday = (iso: string) => new Date(iso).toDateString() === new Date().toDateString();

function when(iso: string): string {
  const d = new Date(iso);
  if (d.getTime() === 0) return "";
  return isToday(iso)
    ? d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })
    : d.toLocaleDateString([], { day: "numeric", month: "short" });
}

/**
 * The bell and its side sheet. What is listed is real: the items waiting in the review queue.
 * A notification exists only while its work does, so approving or sending back an item removes it.
 * Read marks are kept in this browser.
 */
export function NotificationCentre({
  items,
  onOpen,
}: {
  /** Null while unknown (loading or unreachable). */
  items: Notification[] | null;
  /** Called when the sheet opens, so the list can be refreshed. */
  onOpen?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState<"unread" | "all">("unread");
  const reads = useNotificationReads();

  const all = useMemo(() => items ?? [], [items]);
  const unread = all.filter((n) => !reads.includes(n.id));
  const shown = filter === "unread" ? unread : all;
  const groups = [
    { label: "Today", rows: shown.filter((n) => isToday(n.at)) },
    { label: "Earlier", rows: shown.filter((n) => !isToday(n.at)) },
  ].filter((g) => g.rows.length > 0);

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-label={unread.length > 0 ? `Notifications, ${unread.length} unread` : "Notifications"}
        onClick={() => {
          onOpen?.();
          setOpen(true);
        }}
        className="relative grid size-10 shrink-0 place-items-center rounded-full border border-border-default bg-white text-text-primary hover:bg-navy-soft"
      >
        <Icon name="bell" size={18} />
        {unread.length > 0 && (
          <span
            aria-hidden
            className="absolute -right-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-primary px-1 text-[10px] font-bold tabular-nums text-white"
          >
            {unread.length > 99 ? "99+" : unread.length}
          </span>
        )}
      </button>
      {open && (
        <SideSheet title="Notifications" onClose={() => setOpen(false)}>
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Segmented
                label="Show"
                value={filter}
                onChange={setFilter}
                options={[
                  { value: "unread", label: `Unread (${unread.length})` },
                  { value: "all", label: `All (${all.length})` },
                ]}
              />
            </div>

            {items === null ? (
              <p role="status" className="py-8 text-center text-sm text-text-secondary">
                Couldn’t check the review queue just now.
              </p>
            ) : shown.length === 0 ? (
              <EmptyState
                kind="success"
                icon="tick"
                title="You’re up to date"
                description={
                  all.length > 0
                    ? "Everything here has been read. Choose All to see what is still open."
                    : "Items waiting for review will show up here."
                }
              />
            ) : (
              groups.map((g) => (
                <section key={g.label} aria-label={g.label}>
                  <h3 className="pb-1 text-[11px] font-semibold uppercase tracking-wide text-accent-ink">{g.label}</h3>
                  <ul className="divide-y divide-border-divider">
                    {g.rows.map((n) => {
                      const isRead = reads.includes(n.id);
                      return (
                        <li key={n.id} className="flex gap-3 py-3">
                          {/* Dot for sighted users; the "Unread." text below carries it for everyone else. */}
                          <span aria-hidden className={cn("mt-1.5 size-2 shrink-0 rounded-full", isRead ? "bg-border-strong" : "bg-accent")} />
                          <div className="min-w-0 flex-1">
                            <p className={cn("break-words text-[13px] text-text-primary", !isRead && "font-semibold")}>
                              {!isRead && <span className="sr-only">Unread. </span>}
                              {n.title}
                            </p>
                            <p className="break-words text-xs text-text-secondary">{n.detail}</p>
                            {when(n.at) && <p className="text-[11px] text-text-secondary">{when(n.at)}</p>}
                            <div className="mt-2 flex flex-wrap items-center gap-2">
                              <Link
                                to={n.to}
                                onClick={() => {
                                  markRead([n.id]);
                                  setOpen(false);
                                }}
                                className="inline-flex min-h-8 items-center rounded-full border border-border-default bg-white px-3 text-xs font-semibold text-brand-navy hover:bg-navy-soft"
                              >
                                {n.cta}
                              </Link>
                              <Button variant="ghost" size="sm" onClick={() => (isRead ? markUnread(n.id) : markRead([n.id]))}>
                                {isRead ? "Mark unread" : "Mark read"}
                              </Button>
                            </div>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              ))
            )}

            <div className="border-t border-border-divider pt-3">
              <Button variant="secondary" size="sm" disabled={unread.length === 0} onClick={() => markRead(unread.map((n) => n.id))}>
                Mark all as read
              </Button>
            </div>
          </div>
        </SideSheet>
      )}
    </>
  );
}
