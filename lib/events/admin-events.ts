/**
 * Admin Real-Time Event Emitter
 *
 * Centralized event bus for all admin dashboard real-time updates.
 * This service emits events that can be consumed by SSE endpoints,
 * WebSocket servers, or stored for polling endpoints.
 *
 * Usage:
 *   import { adminEvents } from '@/lib/events/admin-events';
 *   adminEvents.emitBookingCreated(booking);
 */

import { EventEmitter } from "events";
import { AdminEventType, EventUrgency } from "@/types/admin-events";
import type {
  AdminEvent,
  BookingEventData,
  PaymentEventData,
  PayoutEventData,
  VendorEventData,
  ServiceEventData,
  ReviewEventData,
} from "@/types/admin-events";
import { serverLogger as logger } from "@/lib/logger";

// ============================================================
// EVENT EMITTER CLASS
// ============================================================

class AdminEventEmitter extends EventEmitter {
  private eventHistory: AdminEvent[] = [];
  private readonly MAX_HISTORY_SIZE = 100; // Keep last 100 events

  constructor() {
    super();
    this.setMaxListeners(50); // Allow multiple SSE connections
    logger.info("[AdminEvents] Event emitter initialized");
  }

  /**
   * Emit a generic admin event
   */
  private emitAdminEvent(event: AdminEvent): void {
    // Add to history (for polling endpoint)
    this.eventHistory.push(event);
    if (this.eventHistory.length > this.MAX_HISTORY_SIZE) {
      this.eventHistory.shift(); // Remove oldest
    }

    // Emit to all listeners (SSE connections)
    this.emit("admin:event", event);
    this.emit(event.type, event); // Also emit specific event type

    logger.info("[AdminEvents] Event emitted", {
      type: event.type,
      urgency: event.urgency,
      id: event.id,
    });
  }

  /**
   * Generate unique event ID
   */
  private generateEventId(): string {
    return `evt_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  // ============================================================
  // BOOKING EVENTS
  // ============================================================

  emitBookingCreated(data: BookingEventData): void {
    this.emitAdminEvent({
      id: this.generateEventId(),
      type: AdminEventType.BOOKING_CREATED,
      timestamp: new Date().toISOString(),
      urgency: EventUrgency.MEDIUM,
      data,
    });
  }

  emitBookingConfirmed(data: BookingEventData): void {
    this.emitAdminEvent({
      id: this.generateEventId(),
      type: AdminEventType.BOOKING_CONFIRMED,
      timestamp: new Date().toISOString(),
      urgency: EventUrgency.LOW,
      data,
    });
  }

  emitBookingCompleted(data: BookingEventData): void {
    this.emitAdminEvent({
      id: this.generateEventId(),
      type: AdminEventType.BOOKING_COMPLETED,
      timestamp: new Date().toISOString(),
      urgency: EventUrgency.LOW,
      data,
    });
  }

  emitBookingCancelled(
    data: BookingEventData & {
      cancelledBy: string;
      cancelledByType: "customer" | "vendor" | "admin";
      reason?: string;
    },
  ): void {
    this.emitAdminEvent({
      id: this.generateEventId(),
      type: AdminEventType.BOOKING_CANCELLED,
      timestamp: new Date().toISOString(),
      urgency: EventUrgency.MEDIUM,
      data,
    });
  }

  // ============================================================
  // PAYMENT EVENTS
  // ============================================================

  emitPaymentSuccess(data: PaymentEventData): void {
    this.emitAdminEvent({
      id: this.generateEventId(),
      type: AdminEventType.PAYMENT_SUCCESS,
      timestamp: new Date().toISOString(),
      urgency: EventUrgency.LOW,
      data,
    });
  }

  emitPaymentFailed(data: PaymentEventData & { failureReason: string }): void {
    this.emitAdminEvent({
      id: this.generateEventId(),
      type: AdminEventType.PAYMENT_FAILED,
      timestamp: new Date().toISOString(),
      urgency: EventUrgency.HIGH,
      data,
    });
  }

  // ============================================================
  // PAYOUT EVENTS
  // ============================================================

  emitPayoutInitiated(data: PayoutEventData): void {
    this.emitAdminEvent({
      id: this.generateEventId(),
      type: AdminEventType.PAYOUT_INITIATED,
      timestamp: new Date().toISOString(),
      urgency: EventUrgency.LOW,
      data,
    });
  }

  emitPayoutCompleted(data: PayoutEventData): void {
    this.emitAdminEvent({
      id: this.generateEventId(),
      type: AdminEventType.PAYOUT_COMPLETED,
      timestamp: new Date().toISOString(),
      urgency: EventUrgency.LOW,
      data,
    });
  }

  emitPayoutFailed(
    data: PayoutEventData & {
      failureReason: string;
      requiresManualIntervention: boolean;
    },
  ): void {
    this.emitAdminEvent({
      id: this.generateEventId(),
      type: AdminEventType.PAYOUT_FAILED,
      timestamp: new Date().toISOString(),
      urgency: EventUrgency.CRITICAL,
      data,
    });
  }

  emitPayoutManualRequired(data: PayoutEventData & { reason: string }): void {
    this.emitAdminEvent({
      id: this.generateEventId(),
      type: AdminEventType.PAYOUT_MANUAL_REQUIRED,
      timestamp: new Date().toISOString(),
      urgency: EventUrgency.CRITICAL,
      data,
    });
  }

  // ============================================================
  // VENDOR EVENTS
  // ============================================================

  emitVendorRegistered(
    data: VendorEventData & {
      registeredAt: string;
      location?: { city: string; state: string };
    },
  ): void {
    this.emitAdminEvent({
      id: this.generateEventId(),
      type: AdminEventType.VENDOR_REGISTERED,
      timestamp: new Date().toISOString(),
      urgency: EventUrgency.MEDIUM,
      data,
    });
  }

  emitVendorApproved(data: VendorEventData): void {
    this.emitAdminEvent({
      id: this.generateEventId(),
      type: AdminEventType.VENDOR_APPROVED,
      timestamp: new Date().toISOString(),
      urgency: EventUrgency.LOW,
      data,
    });
  }

  emitVendorRejected(data: VendorEventData): void {
    this.emitAdminEvent({
      id: this.generateEventId(),
      type: AdminEventType.VENDOR_REJECTED,
      timestamp: new Date().toISOString(),
      urgency: EventUrgency.LOW,
      data,
    });
  }

  emitVendorOnline(data: VendorEventData): void {
    this.emitAdminEvent({
      id: this.generateEventId(),
      type: AdminEventType.VENDOR_ONLINE,
      timestamp: new Date().toISOString(),
      urgency: EventUrgency.LOW,
      data,
    });
  }

  emitVendorOffline(data: VendorEventData & { lastSeen?: string }): void {
    this.emitAdminEvent({
      id: this.generateEventId(),
      type: AdminEventType.VENDOR_OFFLINE,
      timestamp: new Date().toISOString(),
      urgency: EventUrgency.LOW,
      data,
    });
  }

  // ============================================================
  // SERVICE EVENTS
  // ============================================================

  emitServicePriceChanged(
    data: ServiceEventData & {
      oldPrice: number;
      newPrice: number;
      changePercentage: number;
    },
  ): void {
    this.emitAdminEvent({
      id: this.generateEventId(),
      type: AdminEventType.SERVICE_PRICE_CHANGED,
      timestamp: new Date().toISOString(),
      urgency: EventUrgency.LOW,
      data,
    });
  }

  // ============================================================
  // REVIEW EVENTS
  // ============================================================

  emitReviewPosted(data: ReviewEventData): void {
    this.emitAdminEvent({
      id: this.generateEventId(),
      type: AdminEventType.REVIEW_POSTED,
      timestamp: new Date().toISOString(),
      urgency: EventUrgency.LOW,
      data,
    });
  }

  emitReviewReported(
    data: ReviewEventData & { reportReason: string; reportedBy: string },
  ): void {
    this.emitAdminEvent({
      id: this.generateEventId(),
      type: AdminEventType.REVIEW_REPORTED,
      timestamp: new Date().toISOString(),
      urgency: EventUrgency.HIGH,
      data,
    });
  }

  // ============================================================
  // STATS UPDATE EVENT
  // ============================================================

  emitStatsUpdated(data: {
    totalUsers?: number;
    totalBookings?: number;
    totalRevenue?: number;
    activeVendors?: number;
    pendingApprovals?: number;
    failedPayouts?: number;
    updatedFields: string[];
  }): void {
    this.emitAdminEvent({
      id: this.generateEventId(),
      type: AdminEventType.STATS_UPDATED,
      timestamp: new Date().toISOString(),
      urgency: EventUrgency.LOW,
      data,
    });
  }

  // ============================================================
  // CRITICAL ALERT
  // ============================================================

  emitCriticalAlert(data: {
    alertType:
      | "system_error"
      | "payment_gateway_down"
      | "high_failure_rate"
      | "security_breach";
    message: string;
    details?: any;
    actionRequired?: string;
  }): void {
    this.emitAdminEvent({
      id: this.generateEventId(),
      type: AdminEventType.ALERT_CRITICAL,
      timestamp: new Date().toISOString(),
      urgency: EventUrgency.CRITICAL,
      data,
    });
  }

  // ============================================================
  // UTILITY METHODS
  // ============================================================

  /**
   * Get events since a specific timestamp (for polling)
   */
  getEventsSince(sinceTimestamp: string): AdminEvent[] {
    const sinceDate = new Date(sinceTimestamp);
    return this.eventHistory.filter(
      (event) => new Date(event.timestamp) > sinceDate,
    );
  }

  /**
   * Get last N events
   */
  getRecentEvents(limit: number = 20): AdminEvent[] {
    return this.eventHistory.slice(-limit);
  }

  /**
   * Clear old events (maintenance)
   */
  clearOldEvents(olderThanMinutes: number = 60): void {
    const cutoffTime = new Date(Date.now() - olderThanMinutes * 60 * 1000);
    this.eventHistory = this.eventHistory.filter(
      (event) => new Date(event.timestamp) > cutoffTime,
    );
    logger.info("[AdminEvents] Cleared old events", {
      cutoffTime: cutoffTime.toISOString(),
      remainingEvents: this.eventHistory.length,
    });
  }

  /**
   * Get connection count (for monitoring)
   */
  getActiveConnections(): number {
    return this.listenerCount("admin:event");
  }
}

// ============================================================
// SINGLETON INSTANCE
// ============================================================

export const adminEvents = new AdminEventEmitter();

// Clean up old events every 30 minutes
if (typeof setInterval !== "undefined") {
  setInterval(
    () => {
      adminEvents.clearOldEvents(60); // Clear events older than 1 hour
    },
    30 * 60 * 1000,
  ); // Every 30 minutes
}

// ============================================================
// HELPER FUNCTIONS FOR INTEGRATING WITH EXISTING CODE
// ============================================================

/**
 * Emit booking event from booking data
 */
export async function emitBookingEvent(
  eventType: "created" | "confirmed" | "completed" | "cancelled",
  bookingData: any,
  additionalData?: any,
): Promise<void> {
  try {
    const event: BookingEventData = {
      bookingId: bookingData._id?.toString() || bookingData.id,
      customerId: bookingData.customerId?.toString(),
      customerName: additionalData?.customerName || "Unknown",
      vendorId: bookingData.vendorId?.toString(),
      vendorName: additionalData?.vendorName || "Unknown",
      serviceId: bookingData.serviceId?.toString(),
      serviceName: additionalData?.serviceName || "Unknown",
      amount: bookingData.totalPrice || 0,
      status: bookingData.status,
      datetime: bookingData.datetime?.toISOString(),
      paymentStatus: bookingData.paymentStatus || "pending",
    };

    switch (eventType) {
      case "created":
        adminEvents.emitBookingCreated(event);
        break;
      case "confirmed":
        adminEvents.emitBookingConfirmed(event);
        break;
      case "completed":
        adminEvents.emitBookingCompleted(event);
        break;
      case "cancelled":
        adminEvents.emitBookingCancelled({
          ...event,
          ...additionalData,
        });
        break;
    }
  } catch (error) {
    logger.error("[AdminEvents] Failed to emit booking event", {
      eventType,
      error: error instanceof Error ? error.message : String(error),
    });
  }
}

/**
 * Emit payment event from transaction data
 */
export async function emitPaymentEvent(
  eventType: "success" | "failed",
  transactionData: any,
  additionalData?: any,
): Promise<void> {
  try {
    const event: PaymentEventData = {
      transactionId: transactionData._id?.toString() || transactionData.id,
      bookingId: transactionData.bookingId?.toString(),
      amount: transactionData.amount || 0,
      platformCommission: transactionData.platformCommission || 0,
      vendorAmount: transactionData.vendorAmount || 0,
      paymentMethod: transactionData.paymentMethod || "unknown",
      gatewayTransactionId: transactionData.gatewayTransactionId,
    };

    if (eventType === "success") {
      adminEvents.emitPaymentSuccess(event);
    } else {
      adminEvents.emitPaymentFailed({
        ...event,
        failureReason: additionalData?.failureReason || "Unknown error",
      });
    }
  } catch (error) {
    logger.error("[AdminEvents] Failed to emit payment event", {
      eventType,
      error: error instanceof Error ? error.message : String(error),
    });
  }
}
