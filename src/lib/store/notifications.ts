"use client";

import { useCallback, useMemo } from "react";
import { useNow } from "@/lib/hooks";
import { profileApi, type AppNotification } from "@/lib/api";
import {
  LOCAL_PREFIX,
  dismissReminder,
  dueReminders,
  markRemindersRead,
  topicOf,
  useReminders,
} from "./reminders";
import { invalidate, useCached } from "./resource";
import { useAppSession } from "./session";

/**
 * Notification centre (`/api/profile/me/notifications`), signed in only, with
 * this browser's own due reminders (`./reminders`) listed alongside.
 */
export function useNotifications() {
  const s = useAppSession();
  const res = useCached<AppNotification[]>(
    s.isSignedIn ? "profile:notifications" : null,
    async () => {
      const r = await profileApi.listNotifications();
      return Array.isArray(r) ? r : r.items;
    },
  );
  const allServerItems = useMemo(() => res.data ?? [], [res.data]);
  const { owner, reminders, read, dismissed, muted } = useReminders();
  const [serverItems, hidden] = useMemo(() => {
    const off = (n: AppNotification) => muted.includes(topicOf(n) ?? "");
    return [allServerItems.filter((n) => !off(n)), allServerItems.filter(off)];
  }, [allServerItems, muted]);
  const now = useNow(30_000);
  const localItems = useMemo(
    () =>
      // `now` only ticks every 30s; a reminder added since then is never due yet.
      dueReminders(reminders, now)
        .filter((n) => !dismissed.includes(n.id) && !muted.includes(topicOf(n) ?? ""))
        .map((n) => ({ ...n, read: read.includes(n.id) })),
    [reminders, read, dismissed, muted, now],
  );
  const items = useMemo(
    () =>
      localItems.length
        ? [...localItems, ...serverItems].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        : serverItems,
    [localItems, serverItems],
  );
  // The badge uses the server's count (`/notifications/unread-count`), which is right even when
  // the list is paged; the loaded list is the fallback while it loads or if it fails.
  const count = useCached<number>(s.isSignedIn ? "profile:notifications:unread" : null, async () => {
    const r = await profileApi.getUnreadNotificationCount();
    return typeof r === "number" ? r : (r.unreadCount ?? r.count ?? 0);
  });
  const unreadCount =
    Math.max(
      0,
      (count.data ?? allServerItems.filter((n) => !n.read).length) -
        hidden.filter((n) => !n.read).length,
    ) +
    localItems.filter((n) => !n.read).length;
  const wasUnread = (id: string) => serverItems.some((n) => n.id === id && !n.read);

  const markRead = useCallback(
    async (id: string) => {
      if (id.startsWith(LOCAL_PREFIX)) {
        if (owner) markRemindersRead(owner, [id]);
        return;
      }
      if (wasUnread(id)) count.mutate((c) => Math.max(0, (c ?? 1) - 1));
      res.mutate((prev) => (prev ?? []).map((n) => (n.id === id ? { ...n, read: true } : n)));
      await profileApi.markNotificationRead(id);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- wasUnread reads the latest items
    [res, count, serverItems, owner],
  );
  const markAllRead = useCallback(async () => {
    if (owner && localItems.length) markRemindersRead(owner, localItems.map((n) => n.id));
    count.mutate(() => 0);
    res.mutate((prev) => (prev ?? []).map((n) => ({ ...n, read: true })));
    await profileApi.markAllNotificationsRead();
  }, [res, count, owner, localItems]);
  const dismiss = useCallback(
    async (id: string) => {
      if (id.startsWith(LOCAL_PREFIX)) {
        if (owner) dismissReminder(owner, id);
        return;
      }
      if (wasUnread(id)) count.mutate((c) => Math.max(0, (c ?? 1) - 1));
      res.mutate((prev) => (prev ?? []).filter((n) => n.id !== id));
      await profileApi.deleteNotification(id);
      invalidate("profile:notifications");
      invalidate("profile:notifications:unread");
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- wasUnread reads the latest items
    [res, count, serverItems, owner],
  );

  return {
    items,
    unreadCount,
    isLoading: res.isLoading,
    error: res.error,
    markRead,
    markAllRead,
    dismiss,
  };
}
