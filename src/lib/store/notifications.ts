"use client";

import { useCallback, useMemo } from "react";
import { profileApi, type AppNotification } from "@/lib/api";
import { invalidate, useCached } from "./resource";
import { useAppSession } from "./session";

/** Notification centre (`/api/profile/me/notifications`), signed in only. */
export function useNotifications() {
  const s = useAppSession();
  const res = useCached<AppNotification[]>(
    s.isSignedIn ? "profile:notifications" : null,
    async () => {
      const r = await profileApi.listNotifications();
      return Array.isArray(r) ? r : r.items;
    },
  );
  const items = useMemo(() => res.data ?? [], [res.data]);
  // The badge uses the server's count (`/notifications/unread-count`), which is right even when
  // the list is paged; the loaded list is the fallback while it loads or if it fails.
  const count = useCached<number>(s.isSignedIn ? "profile:notifications:unread" : null, async () => {
    const r = await profileApi.getUnreadNotificationCount();
    return typeof r === "number" ? r : (r.unreadCount ?? r.count ?? 0);
  });
  const unreadCount = count.data ?? items.filter((n) => !n.read).length;
  const wasUnread = (id: string) => items.some((n) => n.id === id && !n.read);

  const markRead = useCallback(
    async (id: string) => {
      if (wasUnread(id)) count.mutate((c) => Math.max(0, (c ?? 1) - 1));
      res.mutate((prev) => (prev ?? []).map((n) => (n.id === id ? { ...n, read: true } : n)));
      await profileApi.markNotificationRead(id);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- wasUnread reads the latest items
    [res, count, items],
  );
  const markAllRead = useCallback(async () => {
    count.mutate(() => 0);
    res.mutate((prev) => (prev ?? []).map((n) => ({ ...n, read: true })));
    await profileApi.markAllNotificationsRead();
  }, [res, count]);
  const dismiss = useCallback(
    async (id: string) => {
      if (wasUnread(id)) count.mutate((c) => Math.max(0, (c ?? 1) - 1));
      res.mutate((prev) => (prev ?? []).filter((n) => n.id !== id));
      await profileApi.deleteNotification(id);
      invalidate("profile:notifications");
      invalidate("profile:notifications:unread");
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- wasUnread reads the latest items
    [res, count, items],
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
