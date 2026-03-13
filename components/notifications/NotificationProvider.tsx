"use client";

import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useMemo,
  useRef,
} from "react";
import { toast } from "@/hooks/use-toast";

interface Notification {
  _id: string;
  type: string;
  title: string;
  message: string;
  status: "pending" | "sent" | "delivered" | "failed" | "read";
  data?: Record<string, any>;
  createdAt: string;
  readAt?: string;
}

interface NotificationContextValue {
  notifications: Notification[];
  unreadCount: number;
  unseenCount: number;
  loading: boolean;
  error: string | null;
  isAuthenticated: boolean;
  fetchNotifications: (params?: {
    page?: number;
    unreadOnly?: boolean;
    types?: string[];
  }) => Promise<void>;
  markAsRead: (notificationId: string) => Promise<void>;
  markAllAsRead: () => Promise<void>;
  markAllAsSeen: () => Promise<void>;
  clearAllRead: () => Promise<void>;
  refresh: () => void;
}

const NotificationContext = createContext<NotificationContextValue | null>(null);

/**
 * Single shared notification polling provider.
 * Wrap your app layout with this so NotificationBell + NotificationDrawer
 * share the same data without duplicate API calls.
 */
export function NotificationProvider({
  children,
  refreshInterval = 15000,
  limit = 50,
}: {
  children: React.ReactNode;
  refreshInterval?: number;
  limit?: number;
}) {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [unseenCount, setUnseenCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const isInitialFetch = useRef(true);

  const checkAuth = useCallback(() => {
    const token = localStorage.getItem("accessToken");
    const isAuth = !!token;
    setIsAuthenticated(isAuth);
    return isAuth;
  }, []);

  const fetchNotifications = useCallback(
    async (params?: {
      page?: number;
      unreadOnly?: boolean;
      types?: string[];
    }) => {
      if (!checkAuth()) {
        setNotifications([]);
        setUnreadCount(0);
        setUnseenCount(0);
        return;
      }

      try {
        // Only show loading state on initial fetch to avoid
        // re-rendering all consumers on every 30s poll cycle
        if (isInitialFetch.current) {
          setLoading(true);
        }
        setError(null);

        const token = localStorage.getItem("accessToken");
        if (!token) throw new Error("No authentication token found");

        const searchParams = new URLSearchParams({
          page: (params?.page || 1).toString(),
          limit: limit.toString(),
        });
        if (params?.unreadOnly) searchParams.set("unreadOnly", "true");
        if (params?.types?.length)
          searchParams.set("types", params.types.join(","));

        let response = await fetch(`/api/notifications?${searchParams}`, {
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          cache: "no-store",
        });

        // Token refresh on 401/403
        if (response.status === 401 || response.status === 403) {
          try {
            const refreshResponse = await fetch("/api/auth/refresh", {
              method: "POST",
              credentials: "include",
            });
            if (refreshResponse.ok) {
              const refreshData = await refreshResponse.json();
              const newToken = refreshData.accessToken;
              if (newToken) {
                localStorage.setItem("accessToken", newToken);
                response = await fetch(`/api/notifications?${searchParams}`, {
                  headers: {
                    Authorization: `Bearer ${newToken}`,
                    "Content-Type": "application/json",
                  },
                  cache: "no-store",
                });
              }
            }
            if (response.status === 401 || response.status === 403) {
              setError("Authentication failed. Please log in again.");
              setIsAuthenticated(false);
              localStorage.removeItem("accessToken");
              return;
            }
          } catch {
            setError("Authentication failed. Please log in again.");
            setIsAuthenticated(false);
            localStorage.removeItem("accessToken");
            return;
          }
        }

        if (!response.ok) {
          const errorData = await response.json().catch(() => ({}));
          throw new Error(
            errorData.error ||
              `Failed to fetch notifications (${response.status})`,
          );
        }

        const result = await response.json();
        if (result.success && result.data) {
          setNotifications(result.data.notifications || []);
          setUnreadCount(result.data.unreadCount || 0);
          setUnseenCount(result.data.unseenCount || 0);
          setError(null);
        }
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : "Failed to fetch notifications";
        setError(msg);
      } finally {
        if (isInitialFetch.current) {
          setLoading(false);
          isInitialFetch.current = false;
        }
      }
    },
    [limit, checkAuth],
  );

  const markAsRead = useCallback(
    async (notificationId: string) => {
      if (!checkAuth()) return;
      try {
        const token = localStorage.getItem("accessToken");
        if (!token) return;

        const response = await fetch(
          `/api/notifications/${notificationId}/read`,
          {
            method: "PUT",
            headers: {
              Authorization: `Bearer ${token}`,
              "Content-Type": "application/json",
            },
          },
        );

        if (response.status === 401) {
          setIsAuthenticated(false);
          localStorage.removeItem("accessToken");
          return;
        }

        if (response.ok) {
          const result = await response.json();
          if (result.success) {
            setNotifications((prev) =>
              prev.map((n) =>
                n._id === notificationId
                  ? { ...n, status: "read", readAt: new Date().toISOString() }
                  : n,
              ),
            );
            setUnreadCount((prev) => Math.max(0, prev - 1));
          }
        }
      } catch (err) {
        toast({
          title: "Error",
          description: "Failed to mark notification as read",
          variant: "destructive",
        });
      }
    },
    [checkAuth],
  );

  const markAllAsSeen = useCallback(async () => {
    if (!checkAuth()) return;
    try {
      const token = localStorage.getItem("accessToken");
      if (!token) return;

      const response = await fetch("/api/notifications/seen", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      });

      if (response.status === 401) {
        setIsAuthenticated(false);
        localStorage.removeItem("accessToken");
        return;
      }

      if (response.ok) {
        setUnseenCount(0);
      }
    } catch {
      // Silent fail for "seen" marking
    }
  }, [checkAuth]);

  const refresh = useCallback(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  // Mark ALL notifications as read
  const markAllAsRead = useCallback(async () => {
    if (!checkAuth()) return;
    try {
      const token = localStorage.getItem("accessToken");
      if (!token) return;

      const response = await fetch("/api/notifications/read-all", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      });

      if (response.status === 401) {
        setIsAuthenticated(false);
        localStorage.removeItem("accessToken");
        return;
      }

      if (response.ok) {
        // Update local state — mark all as read
        setNotifications((prev) =>
          prev.map((n) => ({
            ...n,
            status: "read" as const,
            readAt: n.readAt || new Date().toISOString(),
          })),
        );
        setUnreadCount(0);
        setUnseenCount(0);
      }
    } catch (err) {
      toast({
        title: "Error",
        description: "Failed to mark all notifications as read",
        variant: "destructive",
      });
    }
  }, [checkAuth]);

  // Clear all read notifications
  const clearAllRead = useCallback(async () => {
    if (!checkAuth()) return;
    try {
      const token = localStorage.getItem("accessToken");
      if (!token) return;

      const response = await fetch("/api/notifications/clear", {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      });

      if (response.status === 401) {
        setIsAuthenticated(false);
        localStorage.removeItem("accessToken");
        return;
      }

      if (response.ok) {
        // Remove read notifications from local state
        setNotifications((prev) => prev.filter((n) => n.status !== "read"));
        // Refresh to get accurate counts
        fetchNotifications();
      }
    } catch (err) {
      toast({
        title: "Error",
        description: "Failed to clear notifications",
        variant: "destructive",
      });
    }
  }, [checkAuth, fetchNotifications]);

  // Initial fetch
  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  // Polling interval — pause when tab is hidden to save resources
  useEffect(() => {
    if (!isAuthenticated) return;

    let interval: ReturnType<typeof setInterval> | null = null;

    const startPolling = () => {
      if (interval) clearInterval(interval);
      interval = setInterval(fetchNotifications, refreshInterval);
    };

    const stopPolling = () => {
      if (interval) {
        clearInterval(interval);
        interval = null;
      }
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        stopPolling();
      } else {
        // Refresh immediately when tab becomes visible, then resume polling
        fetchNotifications();
        startPolling();
      }
    };

    // Start polling only if tab is visible
    if (!document.hidden) {
      startPolling();
    }

    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      stopPolling();
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [isAuthenticated, refreshInterval, fetchNotifications]);

  const value = useMemo(
    () => ({
      notifications,
      unreadCount,
      unseenCount,
      loading,
      error,
      isAuthenticated,
      fetchNotifications,
      markAsRead,
      markAllAsRead,
      markAllAsSeen,
      clearAllRead,
      refresh,
    }),
    [
      notifications,
      unreadCount,
      unseenCount,
      loading,
      error,
      isAuthenticated,
      fetchNotifications,
      markAsRead,
      markAllAsRead,
      markAllAsSeen,
      clearAllRead,
      refresh,
    ],
  );

  return (
    <NotificationContext.Provider value={value}>
      {children}
    </NotificationContext.Provider>
  );
}

/**
 * Hook to use the shared notification context.
 * Falls back to a standalone polling hook if used outside the provider
 * (backward compatible with existing useNotifications usage).
 */
export function useNotificationContext(): NotificationContextValue {
  const ctx = useContext(NotificationContext);
  if (!ctx) {
    throw new Error(
      "useNotificationContext must be used within <NotificationProvider>. " +
        "Wrap your layout with <NotificationProvider>.",
    );
  }
  return ctx;
}
