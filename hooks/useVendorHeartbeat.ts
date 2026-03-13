import { useEffect, useRef, useCallback } from "react";

interface UseVendorHeartbeatOptions {
  enabled?: boolean; // Enable/disable heartbeat
  interval?: number; // Heartbeat interval in ms (default: 60 seconds)
  onError?: (error: Error) => void;
  onSuccess?: () => void;
}

/**
 * Hook to send periodic heartbeats to keep vendor online status updated
 * Automatically starts when vendor dashboard is active
 */
export function useVendorHeartbeat({
  enabled = true,
  interval = 60000, // 60 seconds default
  onError,
  onSuccess,
}: UseVendorHeartbeatOptions = {}) {
  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const isActiveRef = useRef(true);

  const sendHeartbeat = useCallback(async () => {
    if (!enabled || !isActiveRef.current) return;

    try {
      const token = localStorage.getItem("accessToken");
      if (!token) {
        console.warn("[VendorHeartbeat] No access token found");
        return;
      }

      const response = await fetch("/api/vendor/heartbeat", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || "Failed to send heartbeat");
      }

      const data = await response.json();
      console.warn("[VendorHeartbeat] Heartbeat sent successfully");
      onSuccess?.();
    } catch (error: any) {
      console.error("[VendorHeartbeat] Error sending heartbeat:", error);
      onError?.(error);
    }
  }, [enabled, onError, onSuccess]);

  // Detect when page becomes visible/hidden
  useEffect(() => {
    const handleVisibilityChange = () => {
      isActiveRef.current = !document.hidden;

      // Send heartbeat immediately when page becomes visible
      if (isActiveRef.current && enabled) {
        sendHeartbeat();
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [enabled, sendHeartbeat]);

  // Set up periodic heartbeat
  useEffect(() => {
    if (!enabled) {
      // Clear interval if disabled
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      return;
    }

    // Send initial heartbeat immediately
    sendHeartbeat();

    // Set up periodic heartbeat
    intervalRef.current = setInterval(sendHeartbeat, interval);

    // Cleanup on unmount
    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [enabled, interval, sendHeartbeat]);

  return {
    sendHeartbeat, // Manual trigger function
  };
}
