/**
 * Admin Real-Time Events - Type Definitions
 *
 * Centralized type definitions for all real-time events
 * sent to the admin dashboard.
 */

// ============================================================
// EVENT TYPES
// ============================================================

export enum AdminEventType {
  // Booking events
  BOOKING_CREATED = "booking:created",
  BOOKING_CONFIRMED = "booking:confirmed",
  BOOKING_COMPLETED = "booking:completed",
  BOOKING_CANCELLED = "booking:cancelled",
  BOOKING_NO_SHOW = "booking:no_show",

  // Payment events
  PAYMENT_SUCCESS = "payment:success",
  PAYMENT_FAILED = "payment:failed",
  PAYMENT_REFUNDED = "payment:refunded",

  // Payout events
  PAYOUT_INITIATED = "payout:initiated",
  PAYOUT_COMPLETED = "payout:completed",
  PAYOUT_FAILED = "payout:failed",
  PAYOUT_MANUAL_REQUIRED = "payout:manual_required",

  // Vendor events
  VENDOR_REGISTERED = "vendor:registered",
  VENDOR_APPROVED = "vendor:approved",
  VENDOR_REJECTED = "vendor:rejected",
  VENDOR_STATUS_CHANGED = "vendor:status_changed",
  VENDOR_ONLINE = "vendor:online",
  VENDOR_OFFLINE = "vendor:offline",

  // Service events
  SERVICE_CREATED = "service:created",
  SERVICE_UPDATED = "service:updated",
  SERVICE_PRICE_CHANGED = "service:price_changed",
  SERVICE_DELETED = "service:deleted",

  // Review events
  REVIEW_POSTED = "review:posted",
  REVIEW_REPORTED = "review:reported",
  REVIEW_VENDOR_RESPONSE = "review:vendor_response",

  // System events
  STATS_UPDATED = "stats:updated",
  ALERT_CRITICAL = "alert:critical",
}

// ============================================================
// URGENCY LEVELS
// ============================================================

export enum EventUrgency {
  LOW = "low",
  MEDIUM = "medium",
  HIGH = "high",
  CRITICAL = "critical",
}

// ============================================================
// BASE EVENT STRUCTURE
// ============================================================

export interface AdminEvent {
  id: string; // Unique event ID
  type: AdminEventType;
  timestamp: string; // ISO timestamp
  urgency: EventUrgency;
  data: any; // Event-specific data
  metadata?: {
    source?: string;
    userId?: string;
    ip?: string;
    [key: string]: any;
  };
}

// ============================================================
// BOOKING EVENTS
// ============================================================

export interface BookingEventData {
  bookingId: string;
  customerId: string;
  customerName: string;
  vendorId: string;
  vendorName: string;
  serviceId: string;
  serviceName: string;
  amount: number;
  status: "pending" | "confirmed" | "completed" | "cancelled" | "no_show";
  datetime: string;
  paymentStatus: "pending" | "paid" | "refunded" | "refund_pending";
}

export interface BookingCreatedEvent extends AdminEvent {
  type: AdminEventType.BOOKING_CREATED;
  data: BookingEventData;
}

export interface BookingCancelledEvent extends AdminEvent {
  type: AdminEventType.BOOKING_CANCELLED;
  data: BookingEventData & {
    cancelledBy: string;
    cancelledByType: "customer" | "vendor" | "admin";
    reason?: string;
  };
}

// ============================================================
// PAYMENT EVENTS
// ============================================================

export interface PaymentEventData {
  transactionId: string;
  bookingId: string;
  amount: number;
  platformCommission: number;
  vendorAmount: number;
  paymentMethod: string;
  gatewayTransactionId?: string;
}

export interface PaymentSuccessEvent extends AdminEvent {
  type: AdminEventType.PAYMENT_SUCCESS;
  data: PaymentEventData;
}

export interface PaymentFailedEvent extends AdminEvent {
  type: AdminEventType.PAYMENT_FAILED;
  urgency: EventUrgency.HIGH;
  data: PaymentEventData & {
    failureReason: string;
  };
}

// ============================================================
// PAYOUT EVENTS
// ============================================================

export interface PayoutEventData {
  payoutId: string;
  transactionId: string;
  vendorId: string;
  vendorName: string;
  amount: number;
  method: string;
  status: "pending" | "processing" | "completed" | "failed";
}

export interface PayoutFailedEvent extends AdminEvent {
  type: AdminEventType.PAYOUT_FAILED;
  urgency: EventUrgency.CRITICAL;
  data: PayoutEventData & {
    failureReason: string;
    requiresManualIntervention: boolean;
  };
}

export interface PayoutManualRequiredEvent extends AdminEvent {
  type: AdminEventType.PAYOUT_MANUAL_REQUIRED;
  urgency: EventUrgency.CRITICAL;
  data: PayoutEventData & {
    reason: string;
  };
}

// ============================================================
// VENDOR EVENTS
// ============================================================

export interface VendorEventData {
  vendorId: string;
  vendorName: string;
  businessName?: string;
  email: string;
  phone?: string;
  status: "pending" | "approved" | "rejected" | "suspended";
}

export interface VendorRegisteredEvent extends AdminEvent {
  type: AdminEventType.VENDOR_REGISTERED;
  urgency: EventUrgency.MEDIUM;
  data: VendorEventData & {
    registeredAt: string;
    location?: {
      city: string;
      state: string;
    };
  };
}

export interface VendorStatusEvent extends AdminEvent {
  type: AdminEventType.VENDOR_ONLINE | AdminEventType.VENDOR_OFFLINE;
  data: VendorEventData & {
    lastSeen?: string;
  };
}

// ============================================================
// SERVICE EVENTS
// ============================================================

export interface ServiceEventData {
  serviceId: string;
  serviceName: string;
  vendorId: string;
  vendorName: string;
  price: number;
  duration: number;
}

export interface ServicePriceChangedEvent extends AdminEvent {
  type: AdminEventType.SERVICE_PRICE_CHANGED;
  data: ServiceEventData & {
    oldPrice: number;
    newPrice: number;
    changePercentage: number;
  };
}

// ============================================================
// REVIEW EVENTS
// ============================================================

export interface ReviewEventData {
  reviewId: string;
  bookingId: string;
  customerId: string;
  customerName: string;
  vendorId: string;
  vendorName: string;
  rating: number;
  reviewText: string;
  status: "active" | "hidden" | "reported";
}

export interface ReviewPostedEvent extends AdminEvent {
  type: AdminEventType.REVIEW_POSTED;
  data: ReviewEventData;
}

export interface ReviewReportedEvent extends AdminEvent {
  type: AdminEventType.REVIEW_REPORTED;
  urgency: EventUrgency.HIGH;
  data: ReviewEventData & {
    reportReason: string;
    reportedBy: string;
  };
}

// ============================================================
// STATS UPDATE EVENT
// ============================================================

export interface StatsUpdateEvent extends AdminEvent {
  type: AdminEventType.STATS_UPDATED;
  data: {
    totalUsers?: number;
    totalBookings?: number;
    totalRevenue?: number;
    activeVendors?: number;
    pendingApprovals?: number;
    failedPayouts?: number;
    updatedFields: string[]; // Which fields changed
  };
}

// ============================================================
// CRITICAL ALERT EVENT
// ============================================================

export interface CriticalAlertEvent extends AdminEvent {
  type: AdminEventType.ALERT_CRITICAL;
  urgency: EventUrgency.CRITICAL;
  data: {
    alertType:
      | "system_error"
      | "payment_gateway_down"
      | "high_failure_rate"
      | "security_breach";
    message: string;
    details?: any;
    actionRequired?: string;
  };
}

// ============================================================
// LIVE STATS SNAPSHOT (for polling)
// ============================================================

export interface LiveStatsSnapshot {
  timestamp: string;

  // Real-time counters
  liveBookingsNow: number; // Confirmed bookings happening right now
  bookingsToday: number;
  bookingsThisWeek: number;
  revenueToday: number;
  revenueYesterday: number;

  // Urgent items
  pendingVendorApprovals: number;
  failedPayouts: number;
  manualPayoutsRequired: number;

  // Activity indicators
  activeVendorsOnline: number;
  recentBookings: BookingEventData[]; // Last 10 bookings
  recentPayouts: PayoutEventData[]; // Last 5 payouts

  // Trends (simple indicators)
  bookingTrend: "up" | "down" | "stable";
  revenueTrend: "up" | "down" | "stable";
}

// ============================================================
// SSE CONNECTION STATE
// ============================================================

export interface SSEConnectionState {
  connected: boolean;
  connectionTime?: string;
  lastEventTime?: string;
  reconnectAttempts: number;
  error?: string;
}

// ============================================================
// TYPE GUARDS
// ============================================================

export function isBookingEvent(
  event: AdminEvent,
): event is BookingCreatedEvent | BookingCancelledEvent {
  return event.type.startsWith("booking:");
}

export function isPaymentEvent(
  event: AdminEvent,
): event is PaymentSuccessEvent | PaymentFailedEvent {
  return event.type.startsWith("payment:");
}

export function isPayoutEvent(
  event: AdminEvent,
): event is PayoutFailedEvent | PayoutManualRequiredEvent {
  return event.type.startsWith("payout:");
}

export function isVendorEvent(
  event: AdminEvent,
): event is VendorRegisteredEvent | VendorStatusEvent {
  return event.type.startsWith("vendor:");
}

export function isCriticalEvent(event: AdminEvent): boolean {
  return (
    event.urgency === EventUrgency.CRITICAL ||
    event.urgency === EventUrgency.HIGH
  );
}
