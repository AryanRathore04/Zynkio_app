"use client";

import { useCallback, useRef, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";

// ─── Behavior Tracking Hook ────────────────────────────────────────────────────
// Tracks user interactions and sends them to the activity API.
// Batches events to reduce API calls. Auto-flushes every 10 seconds or on
// page unload.
// ────────────────────────────────────────────────────────────────────────────────

interface TrackingEvent {
  activityType: string;
  targetType?: "vendor" | "service" | "coupon" | "notification" | "page";
  targetId?: string;
  targetName?: string;
  serviceData?: {
    category?: string;
    price?: number;
    duration?: number;
    serviceType?: string;
  };
  searchData?: {
    query?: string;
    filters?: Record<string, any>;
    resultsCount?: number;
    resultClicked?: boolean;
    clickedPosition?: number;
  };
  bookingData?: {
    bookingId?: string;
    vendorId?: string;
    serviceId?: string;
    totalPrice?: number;
    isHomeService?: boolean;
    couponCode?: string;
    cancellationReason?: string;
  };
  engagement?: {
    dwellTimeMs?: number;
    scrollDepth?: number;
    interactionCount?: number;
  };
  genderPreference?: "male" | "female" | "unisex";
}

// Generate a session ID that persists for the browser session
function getSessionId(): string {
  if (typeof window === "undefined") return "";
  let sessionId = sessionStorage.getItem("cs_session_id");
  if (!sessionId) {
    sessionId = `sess_${Date.now()}_${Math.random().toString(36).substring(2, 10)}`;
    sessionStorage.setItem("cs_session_id", sessionId);
  }
  return sessionId;
}

function getDevice(): "mobile" | "tablet" | "desktop" {
  if (typeof window === "undefined") return "desktop";
  const width = window.innerWidth;
  if (width < 768) return "mobile";
  if (width < 1024) return "tablet";
  return "desktop";
}

export function useBehaviorTracking() {
  const { user } = useAuth();
  const eventBuffer = useRef<TrackingEvent[]>([]);
  const flushTimer = useRef<NodeJS.Timeout | null>(null);
  const startTimeRef = useRef<number>(Date.now());

  // Flush buffered events to the API
  const flush = useCallback(async () => {
    if (eventBuffer.current.length === 0) return;

    const events = [...eventBuffer.current];
    eventBuffer.current = [];

    const userId = user?.id;
    if (!userId) return; // Only track authenticated users

    try {
      const token = typeof window !== "undefined" ? localStorage.getItem("accessToken") : null;
      await fetch("/api/activity/track", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          userId,
          sessionId: getSessionId(),
          device: getDevice(),
          events,
        }),
        // Use keepalive for page unload
        keepalive: true,
      });
    } catch {
      // Silently fail — tracking should never block UX
    }
  }, [user]);

  // Auto-flush every 10 seconds
  useEffect(() => {
    flushTimer.current = setInterval(flush, 10000);

    // Flush on page unload
    const handleUnload = () => flush();
    window.addEventListener("beforeunload", handleUnload);

    return () => {
      if (flushTimer.current) clearInterval(flushTimer.current);
      window.removeEventListener("beforeunload", handleUnload);
      flush();
    };
  }, [flush]);

  // Queue an event for batched sending
  const track = useCallback(
    (event: TrackingEvent) => {
      const userId = user?.id;
      if (!userId) return; // Skip anonymous

      eventBuffer.current.push(event);

      // Flush immediately for high-priority events or when buffer is full
      const immediate = ["booking_created", "booking_completed", "booking_cancelled"];
      if (immediate.includes(event.activityType) || eventBuffer.current.length >= 20) {
        flush();
      }
    },
    [user, flush],
  );

  // ── Convenience Methods ────────────────────────────────────────────────────

  const trackStoreView = useCallback(
    (vendorId: string, vendorName: string, category?: string) => {
      startTimeRef.current = Date.now();
      track({
        activityType: "store_view",
        targetType: "vendor",
        targetId: vendorId,
        targetName: vendorName,
        serviceData: category ? { category } : undefined,
      });
    },
    [track],
  );

  const trackStoreLeave = useCallback(
    (vendorId: string) => {
      const dwellTime = Date.now() - startTimeRef.current;
      track({
        activityType: "store_view",
        targetType: "vendor",
        targetId: vendorId,
        engagement: { dwellTimeMs: dwellTime },
      });
    },
    [track],
  );

  const trackServiceView = useCallback(
    (
      serviceId: string,
      serviceName: string,
      serviceData?: { category?: string; price?: number; duration?: number },
    ) => {
      track({
        activityType: "service_view",
        targetType: "service",
        targetId: serviceId,
        targetName: serviceName,
        serviceData,
      });
    },
    [track],
  );

  const trackSearch = useCallback(
    (query: string, filters?: Record<string, any>, resultsCount?: number) => {
      track({
        activityType: "search",
        searchData: { query, filters, resultsCount },
      });
    },
    [track],
  );

  const trackFilterApplied = useCallback(
    (filters: Record<string, any>) => {
      track({
        activityType: "filter_applied",
        searchData: { filters },
      });
    },
    [track],
  );

  const trackBooking = useCallback(
    (
      type: "booking_created" | "booking_completed" | "booking_cancelled",
      data: TrackingEvent["bookingData"],
    ) => {
      track({
        activityType: type,
        targetType: "vendor",
        targetId: data?.vendorId,
        bookingData: data,
      });
    },
    [track],
  );

  const trackCouponUsed = useCallback(
    (couponCode: string, vendorId?: string) => {
      track({
        activityType: "coupon_used",
        targetType: "coupon",
        targetId: couponCode,
        bookingData: { vendorId, couponCode },
      });
    },
    [track],
  );

  const trackFavorite = useCallback(
    (vendorId: string, vendorName: string, added: boolean) => {
      track({
        activityType: added ? "favorite_added" : "favorite_removed",
        targetType: "vendor",
        targetId: vendorId,
        targetName: vendorName,
      });
    },
    [track],
  );

  const trackRecommendationClick = useCallback(
    (vendorId: string, vendorName: string, section: string) => {
      track({
        activityType: "recommendation_clicked",
        targetType: "vendor",
        targetId: vendorId,
        targetName: vendorName,
        searchData: { filters: { section } },
      });
    },
    [track],
  );

  const trackPageView = useCallback(
    (page: string) => {
      track({
        activityType: "page_view",
        targetType: "page",
        targetId: page,
      });
    },
    [track],
  );

  return {
    track,
    trackStoreView,
    trackStoreLeave,
    trackServiceView,
    trackSearch,
    trackFilterApplied,
    trackBooking,
    trackCouponUsed,
    trackFavorite,
    trackRecommendationClick,
    trackPageView,
    flush,
  };
}
