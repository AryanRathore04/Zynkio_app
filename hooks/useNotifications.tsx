"use client";

/**
 * @deprecated Use `useNotificationContext()` from `@/components/notifications/NotificationProvider` instead.
 *
 * This hook is kept as a thin re-export for backward compatibility.
 * It delegates entirely to the NotificationProvider context so there is
 * only one polling loop and one source of truth for notification state.
 */

import { useNotificationContext } from "@/components/notifications/NotificationProvider";

export function useNotifications(_options?: {
  autoRefresh?: boolean;
  refreshInterval?: number;
  limit?: number;
}) {
  // Options are ignored — polling is controlled by NotificationProvider
  const ctx = useNotificationContext();

  return {
    notifications: ctx.notifications,
    unreadCount: ctx.unreadCount,
    unseenCount: ctx.unseenCount,
    loading: ctx.loading,
    error: ctx.error,
    isAuthenticated: ctx.isAuthenticated,
    fetchNotifications: ctx.refresh,
    markAsRead: ctx.markAsRead,
    markAllAsSeen: ctx.markAllAsSeen,
    refresh: ctx.refresh,
  };
}
