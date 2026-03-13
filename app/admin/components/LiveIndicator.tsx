/**
 * Live Status Indicator Component
 *
 * Shows polling status with last update timestamp.
 * ✅ UPDATED: Works with polling instead of SSE
 */

"use client";

import React from "react";

interface LiveIndicatorProps {
  isPolling?: boolean;
  lastUpdate?: string | null;
  className?: string;
}

export function LiveIndicator({
  isPolling = false,
  lastUpdate,
  className = "",
}: LiveIndicatorProps) {
  // Safely determine if data is fresh (updated within last minute)
  const isFresh = lastUpdate && typeof lastUpdate === 'string'
    ? new Date().getTime() - new Date(lastUpdate).getTime() < 60000
    : false;

  const status = isPolling ? "updating" : isFresh ? "live" : "idle";

  // Status colors
  const statusColors = {
    live: "bg-green-500",
    updating: "bg-blue-500",
    idle: "bg-gray-400",
  };

  const statusLabels = {
    live: "Live",
    updating: "Updating...",
    idle: "Idle",
  };

  return (
    <div className={`flex items-center gap-2 ${className}`}>
      {/* Pulsing dot */}
      <div className="relative flex h-3 w-3">
        {(status === "live" || status === "updating") && (
          <>
            <span
              className={`absolute inline-flex h-full w-full animate-ping rounded-full ${statusColors[status]} opacity-75`}
            ></span>
            <span
              className={`relative inline-flex h-3 w-3 rounded-full ${statusColors[status]}`}
            ></span>
          </>
        )}
        {status === "idle" && (
          <span
            className={`relative inline-flex h-3 w-3 rounded-full ${statusColors[status]}`}
          ></span>
        )}
      </div>

      {/* Status text */}
      <div className="flex flex-col">
        <span className="text-sm font-medium text-foreground">
          {statusLabels[status]}
        </span>
        {lastUpdate && (
          <span className="text-xs text-muted-foreground">
            Updated {formatTimeSince(lastUpdate)}
          </span>
        )}
      </div>
    </div>
  );
}

// ============================================================
// MINI LIVE INDICATOR (for header/nav)
// ============================================================

export function MiniLiveIndicator({
  isPolling = false,
  lastUpdate,
}: {
  isPolling?: boolean;
  lastUpdate?: string | null;
}) {
  // Safely check if data is fresh
  const isFresh = lastUpdate && typeof lastUpdate === 'string'
    ? new Date().getTime() - new Date(lastUpdate).getTime() < 60000
    : false;

  const status = isPolling ? "updating" : isFresh ? "live" : "idle";

  const statusColors = {
    live: "bg-green-500",
    updating: "bg-blue-500",
    idle: "bg-gray-400",
  };

  const statusLabels = {
    live: "Live",
    updating: "Updating",
    idle: "Idle",
  };

  return (
    <div
      className="flex items-center gap-1.5 rounded-full bg-muted px-2 py-1"
      title={`Dashboard polling: ${statusLabels[status]}`}
    >
      <div className="relative flex h-2 w-2">
        {(status === "live" || status === "updating") && (
          <>
            <span
              className={`absolute inline-flex h-full w-full animate-ping rounded-full ${statusColors[status]} opacity-75`}
            ></span>
            <span
              className={`relative inline-flex h-2 w-2 rounded-full ${statusColors[status]}`}
            ></span>
          </>
        )}
        {status === "idle" && (
          <span
            className={`relative inline-flex h-2 w-2 rounded-full ${statusColors[status]}`}
          ></span>
        )}
      </div>
      <span className="text-xs font-medium text-foreground">
        {statusLabels[status]}
      </span>
    </div>
  );
}

// ============================================================
// HELPER FUNCTIONS
// ============================================================

function formatTimeSince(timestamp: string): string {
  if (!timestamp || typeof timestamp !== 'string') {
    return 'unknown';
  }

  try {
    const now = new Date();
    const then = new Date(timestamp);
    
    // Check if date is valid
    if (isNaN(then.getTime())) {
      return 'unknown';
    }
    
    const seconds = Math.floor((now.getTime() - then.getTime()) / 1000);

    if (seconds < 5) return "just now";
    if (seconds < 60) return `${seconds}s ago`;

    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `${minutes}m ago`;

    const hours = Math.floor(minutes / 60);
    return `${hours}h ago`;
  } catch (error) {
    console.error('Error formatting time:', error);
    return 'unknown';
  }
}
