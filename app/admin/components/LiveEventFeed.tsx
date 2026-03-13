/**
 * Live Event Feed Component
 *
 * Real-time feed of platform events for admin dashboard.
 */

"use client";

import React from "react";
import type { AdminEvent, EventUrgency } from "@/types/admin-events";
import { isCriticalEvent } from "@/types/admin-events";

interface LiveEventFeedProps {
  events: AdminEvent[];
  maxEvents?: number;
  showUrgentOnly?: boolean;
  className?: string;
}

export function LiveEventFeed({
  events,
  maxEvents = 10,
  showUrgentOnly = false,
  className = "",
}: LiveEventFeedProps) {
  // Filter events if needed
  const displayEvents = showUrgentOnly
    ? events.filter(isCriticalEvent)
    : events;

  // Limit number of displayed events
  const limitedEvents = displayEvents.slice(0, maxEvents);

  if (limitedEvents.length === 0) {
    return (
      <div className={`rounded-lg border bg-card p-4 ${className}`}>
        <h3 className="mb-2 text-sm font-semibold text-foreground">
          {showUrgentOnly ? "Urgent Events" : "Live Activity"}
        </h3>
        <p className="text-sm text-muted-foreground">
          {showUrgentOnly
            ? "No urgent events at this time"
            : "No recent activity"}
        </p>
      </div>
    );
  }

  return (
    <div className={`rounded-lg border bg-card ${className}`}>
      <div className="border-b p-4">
        <h3 className="text-sm font-semibold text-foreground">
          {showUrgentOnly ? "Urgent Events" : "Live Activity"}
        </h3>
      </div>
      <div className="max-h-96 overflow-y-auto">
        {limitedEvents.map((event, index) => (
          <EventItem key={event.id} event={event} isFirst={index === 0} />
        ))}
      </div>
    </div>
  );
}

// ============================================================
// EVENT ITEM
// ============================================================

function EventItem({
  event,
  isFirst,
}: {
  event: AdminEvent;
  isFirst: boolean;
}) {
  const urgencyColors: Record<string, string> = {
    low: "bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400",
    medium: "bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400",
    high: "bg-orange-100 dark:bg-orange-900/30 text-orange-600 dark:text-orange-400",
    critical: "bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400",
  };

  const urgencyIcons: Record<string, string> = {
    low: "ℹ️",
    medium: "📊",
    high: "⚠️",
    critical: "🚨",
  };

  return (
    <div
      className={`border-b p-4 transition-colors hover:bg-muted/50 ${
        isFirst ? "animate-fade-in bg-muted/30" : ""
      }`}
    >
      <div className="flex items-start gap-3">
        {/* Urgency Icon */}
        <div
          className={`flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full ${urgencyColors[event.urgency]}`}
        >
          <span className="text-sm">{urgencyIcons[event.urgency]}</span>
        </div>

        {/* Event Details */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-sm font-medium text-foreground truncate">
              {getEventTitle(event)}
            </h4>
            <span className="text-xs text-muted-foreground whitespace-nowrap">
              {formatTimestamp(event.timestamp)}
            </span>
          </div>
          <p className="mt-1 text-sm text-muted-foreground line-clamp-2">
            {getEventDescription(event)}
          </p>
        </div>
      </div>
    </div>
  );
}

// ============================================================
// HELPER FUNCTIONS
// ============================================================

function getEventTitle(event: AdminEvent): string {
  const titles: Record<string, string> = {
    "booking:created": "New Booking",
    "booking:confirmed": "Booking Confirmed",
    "booking:completed": "Booking Completed",
    "booking:cancelled": "Booking Cancelled",
    "payment:success": "Payment Received",
    "payment:failed": "Payment Failed",
    "payout:failed": "Payout Failed",
    "payout:manual_required": "Manual Payout Required",
    "vendor:registered": "New Vendor Registered",
    "vendor:approved": "Vendor Approved",
    "review:posted": "New Review",
    "review:reported": "Review Reported",
    "service:price_changed": "Service Price Changed",
    "alert:critical": "Critical Alert",
  };

  return titles[event.type] || event.type;
}

function getEventDescription(event: AdminEvent): string {
  switch (event.type) {
    case "booking:created":
      return `${event.data.customerName} booked ${event.data.serviceName} with ${event.data.vendorName} for ₹${event.data.amount}`;

    case "booking:cancelled":
      return `Cancelled by ${event.data.cancelledByType}: ${event.data.customerName}'s booking with ${event.data.vendorName}`;

    case "payment:success":
      return `Payment of ₹${event.data.amount} received (Commission: ₹${event.data.platformCommission})`;

    case "payment:failed":
      return `Payment of ₹${event.data.amount} failed: ${event.data.failureReason}`;

    case "payout:failed":
      return `Payout to ${event.data.vendorName} failed: ${event.data.failureReason}`;

    case "payout:manual_required":
      return `Manual payout required for ${event.data.vendorName}: ₹${event.data.amount}`;

    case "vendor:registered":
      return `${event.data.businessName || event.data.vendorName} registered in ${event.data.location?.city || "Unknown"}`;

    case "review:posted":
      return `${event.data.customerName} rated ${event.data.vendorName} ${event.data.rating}⭐`;

    case "review:reported":
      return `Review reported: ${event.data.reportReason}`;

    case "service:price_changed":
      return `${event.data.serviceName} price changed: ₹${event.data.oldPrice} → ₹${event.data.newPrice}`;

    case "alert:critical":
      return event.data.message;

    default:
      return JSON.stringify(event.data).slice(0, 100);
  }
}

function formatTimestamp(timestamp: string): string {
  const now = new Date();
  const then = new Date(timestamp);
  const seconds = Math.floor((now.getTime() - then.getTime()) / 1000);

  if (seconds < 5) return "Just now";
  if (seconds < 60) return `${seconds}s ago`;

  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;

  return then.toLocaleDateString();
}
