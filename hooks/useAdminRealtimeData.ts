/**
 * Admin Real-Time Data Hook
 *
 * React hook for consuming live admin dashboard data via smart polling.
 * Updates every 30 seconds with proper cleanup and safety mechanisms.
 *
 * ✅ FIXED: No more SSE reconnect loops
 * ✅ Stable 30-second polling
 * ✅ Proper cleanup on unmount
 * ✅ AbortController for in-flight requests
 *
 * Usage:
 *   const { liveStats, recentEvents, lastUpdate } = useAdminRealtimeData();
 */

"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import type {
  AdminEvent,
  LiveStatsSnapshot,
  SSEConnectionState,
} from "@/types/admin-events";

// ============================================================
// HOOK OPTIONS
// ============================================================

export interface UseAdminRealtimeDataOptions {
  /**
   * Enable/disable real-time updates
   */
  enabled?: boolean;

  /**
   * Polling interval in milliseconds (default: 30000 = 30 seconds)
   * MINIMUM: 10 seconds (enforced for production safety)
   */
  pollingInterval?: number;

  /**
   * Maximum number of events to keep in memory (default: 50)
   */
  maxEvents?: number;

  /**
   * Callback when a new event is received
   */
  onEvent?: (event: AdminEvent) => void;

  /**
   * Callback when data updates
   */
  onUpdate?: () => void;
}

// ============================================================
// HOOK RETURN TYPE
// ============================================================

export interface UseAdminRealtimeDataReturn {
  /**
   * Current live stats snapshot
   */
  liveStats: LiveStatsSnapshot | null;

  /**
   * Recent events (newest first)
   */
  recentEvents: AdminEvent[];

  /**
   * Polling state info
   */
  isPolling: boolean;

  /**
   * Last successful update timestamp
   */
  lastUpdate: string | null;

  /**
   * Loading state (only true on first load)
   */
  loading: boolean;

  /**
   * Error state
   */
  error: string | null;

  /**
   * Manually refresh data
   */
  refresh: () => Promise<void>;

  /**
   * Clear all events
   */
  clearEvents: () => void;
}

// ============================================================
// MAIN HOOK
// ============================================================

export function useAdminRealtimeData(
  options: UseAdminRealtimeDataOptions = {},
): UseAdminRealtimeDataReturn {
  const {
    enabled = true,
    pollingInterval = 30000, // 30 seconds default
    maxEvents = 50,
    onEvent,
    onUpdate,
  } = options;

  // Enforce minimum polling interval (10 seconds)
  const safeInterval = Math.max(pollingInterval, 10000);

  // State
  const [liveStats, setLiveStats] = useState<LiveStatsSnapshot | null>(null);
  const [recentEvents, setRecentEvents] = useState<AdminEvent[]>([]);
  const [isPolling, setIsPolling] = useState(false);
  const [lastUpdate, setLastUpdate] = useState<string | null>(null);
  const [loading, setLoading] = useState(true); // Only true on initial load
  const [error, setError] = useState<string | null>(null);

  // Refs
  const pollingIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const lastPollTimeRef = useRef<string>(new Date().toISOString());
  const isMountedRef = useRef(true);
  const isPollingActiveRef = useRef(false); // Prevent overlapping requests
  const isStartingRef = useRef(false); // Prevent multiple startPolling calls

  // Stable callback refs to prevent infinite loops
  const onEventRef = useRef(onEvent);
  const onUpdateRef = useRef(onUpdate);
  const enabledRef = useRef(enabled);

  useEffect(() => {
    onEventRef.current = onEvent;
    onUpdateRef.current = onUpdate;
    enabledRef.current = enabled;
  }, [onEvent, onUpdate, enabled]);

  // ============================================================
  // ADD EVENT TO LIST
  // ============================================================

  const addEvent = useCallback(
    (event: AdminEvent) => {
      if (!isMountedRef.current) return;

      setRecentEvents((prev) => {
        const newEvents = [event, ...prev].slice(0, maxEvents);
        return newEvents;
      });

      // Trigger callback using stable ref
      onEventRef.current?.(event);
    },
    [maxEvents],
  );

  // ============================================================
  // SMART POLLING - Fetch updates every 30 seconds
  // ============================================================

  const pollUpdates = useCallback(async () => {
    if (!enabledRef.current || !isMountedRef.current) return;

    // Prevent overlapping requests
    if (isPollingActiveRef.current) {
      console.warn(
        "[AdminPolling] Skipping poll - previous request still active",
      );
      return;
    }

    try {
      isPollingActiveRef.current = true;
      setIsPolling(true);

      const token = localStorage.getItem("accessToken");
      if (!token) {
        setError("No access token found");
        setLoading(false);
        return;
      }

      // Create AbortController for this request
      abortControllerRef.current = new AbortController();

      const response = await fetch(
        `/api/admin/live-updates?since=${encodeURIComponent(lastPollTimeRef.current)}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            "Cache-Control": "no-cache",
          },
          signal: abortControllerRef.current.signal,
        },
      );

      if (!response.ok) {
        throw new Error(`Polling failed: ${response.status}`);
      }

      const data = await response.json();

      if (!isMountedRef.current) return;

      // Update live stats
      if (data.liveStats) {
        setLiveStats(data.liveStats);
      }

      // Add new events
      if (data.events && Array.isArray(data.events)) {
        data.events.forEach((event: AdminEvent) => {
          addEvent(event);
        });
      }

      // Update timestamps
      lastPollTimeRef.current = data.timestamp || new Date().toISOString();
      setLastUpdate(new Date().toISOString());

      setError(null);
      setLoading(false);

      // Trigger update callback using stable ref
      onUpdateRef.current?.();

      console.warn("[AdminPolling] Data updated successfully");
    } catch (err: any) {
      if (err.name === "AbortError") {
        console.warn("[AdminPolling] Request aborted");
        return;
      }

      console.error("[AdminPolling] Polling error", err);
      setError(err instanceof Error ? err.message : "Polling failed");
      setLoading(false);
    } finally {
      isPollingActiveRef.current = false;
      setIsPolling(false);
      abortControllerRef.current = null;
    }
  }, [addEvent]);

  // ============================================================
  // START POLLING - Single controlled interval
  // ============================================================

  const startPolling = useCallback(() => {
    if (!enabledRef.current) return;

    // Prevent multiple simultaneous startPolling calls
    if (isStartingRef.current) {
      console.warn("[AdminPolling] Already starting, skipping...");
      return;
    }

    // If already polling, don't restart
    if (pollingIntervalRef.current) {
      console.warn("[AdminPolling] Already polling, skipping restart");
      return;
    }

    isStartingRef.current = true;

    console.warn(
      `[AdminPolling] Starting polling (interval: ${safeInterval}ms)`,
      {
        timestamp: new Date().toISOString(),
        enabled: enabledRef.current,
        safeInterval,
      },
    );

    // Initial poll
    pollUpdates();

    // Set up new interval
    pollingIntervalRef.current = setInterval(() => {
      // Only poll if tab is visible (optional optimization)
      if (document.hidden) {
        console.warn("[AdminPolling] Tab hidden, skipping poll");
        return;
      }
      pollUpdates();
    }, safeInterval);

    console.warn(
      "[AdminPolling] Polling interval established:",
      pollingIntervalRef.current,
    );

    isStartingRef.current = false;
  }, [safeInterval, pollUpdates]);

  // ============================================================
  // MANUAL REFRESH
  // ============================================================

  const refresh = useCallback(async () => {
    console.warn("[AdminPolling] Manual refresh requested");
    await pollUpdates();
  }, [pollUpdates]);

  // ============================================================
  // CLEAR EVENTS
  // ============================================================

  const clearEvents = useCallback(() => {
    setRecentEvents([]);
  }, []);

  // ============================================================
  // SETUP & CLEANUP - FIXED: Stable dependencies
  // ============================================================

  useEffect(() => {
    console.warn("[AdminPolling] useEffect triggered", {
      enabled,
      safeInterval,
      timestamp: new Date().toISOString(),
    });

    isMountedRef.current = true;

    if (!enabled) {
      console.warn("[AdminPolling] Disabled, skipping setup");
      setLoading(false);
      return;
    }

    // Start polling
    startPolling();

    // Cleanup on unmount
    return () => {
      console.warn("[AdminPolling] Cleaning up...", {
        timestamp: new Date().toISOString(),
      });
      isMountedRef.current = false;
      isStartingRef.current = false;

      // Abort any in-flight requests
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
        abortControllerRef.current = null;
      }

      // Clear polling interval
      if (pollingIntervalRef.current) {
        console.warn(
          "[AdminPolling] Clearing interval:",
          pollingIntervalRef.current,
        );
        clearInterval(pollingIntervalRef.current);
        pollingIntervalRef.current = null;
      }

      isPollingActiveRef.current = false;
    };
  }, [enabled, safeInterval, startPolling]);

  // ============================================================
  // RETURN
  // ============================================================

  return {
    liveStats,
    recentEvents,
    isPolling,
    lastUpdate,
    loading,
    error,
    refresh,
    clearEvents,
  };
}

// ============================================================
// HELPER HOOK: FILTER EVENTS BY TYPE
// ============================================================

export function useFilteredAdminEvents(
  events: AdminEvent[],
  eventTypes: string[],
): AdminEvent[] {
  return events.filter((event) => eventTypes.includes(event.type));
}

// ============================================================
// HELPER HOOK: URGENT EVENTS ONLY
// ============================================================

export function useUrgentAdminEvents(events: AdminEvent[]): AdminEvent[] {
  return events.filter(
    (event) => event.urgency === "high" || event.urgency === "critical",
  );
}
