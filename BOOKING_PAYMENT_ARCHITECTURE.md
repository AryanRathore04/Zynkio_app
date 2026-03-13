# Booking & Payment Architecture — Complete Audit & Documentation

> **Version**: 2.0 (Post-Audit)  
> **Last Updated**: June 2025  
> **Platform**: Zynkio — Multi-Vendor Salon/Spa/Parlour Marketplace  
> **Stack**: Next.js 15 (App Router) · TypeScript · MongoDB/Mongoose · Razorpay · Leaflet/OSM

---

## Table of Contents

1. [Part 1 — Ideal Booking Flow (End-to-End)](#part-1--ideal-booking-flow)
2. [Part 2 — Payment Flow (Razorpay Integration)](#part-2--payment-flow)
3. [Part 3 — Booking States & Transitions](#part-3--booking-states--transitions)
4. [Part 4 — Cancellation & Refund Policy](#part-4--cancellation--refund-policy)
5. [Part 5 — Map & Location Integration](#part-5--map--location-integration)
6. [Part 6 — Razorpay Checkout UX](#part-6--razorpay-checkout-ux)
7. [Part 7 — Commission, Payout & GST Model](#part-7--commission-payout--gst-model)
8. [Part 8 — Security Audit](#part-8--security-audit)
9. [Part 9 — UX Improvements](#part-9--ux-improvements)
10. [Part 10 — Gap Analysis (Before vs After)](#part-10--gap-analysis)

---

## Part 1 — Ideal Booking Flow

### User Journey (Happy Path)

```
Customer opens app
  → Browses salons/spas (Home page, category filters)
    → Taps a salon (Salon detail page)
      → Views services list with prices (GST-inclusive display)
        → Taps "Book Now" on a service
          → Step 1: CALENDAR — Picks date & time slot
          → Step 2: DETAILS — Adds notes, selects gender preference, applies coupon
          → Step 3: PAYMENT — Reviews GST breakdown, taps "Pay Now"
            → Razorpay checkout opens (branded, prefilled)
              → Customer completes payment (UPI/Card/Netbanking/Wallet)
                → Razorpay callback fires
                  → Server verifies signature (HMAC-SHA256, constant-time)
                  → Server verifies amount via Razorpay API
                  → Booking status: pending → confirmed
                  → Payment status: pending → paid
                  → Razorpay Route transfer to vendor (commission deducted)
                  → PDF receipt generated
                  → Notifications sent (customer + vendor + admin)
                  → Redirect to Booking Success page
                    → Full GST breakdown
                    → Leaflet map with vendor location
                    → "Get Directions" button (Google Maps / Apple Maps)
                    → Cancellation policy displayed
                    → Download receipt, share booking
```

### File Map

| Step | File | Purpose |
|------|------|---------|
| Browse | `app/(main)/page.tsx` | Home page with salon cards |
| Salon Detail | `app/(main)/salon/[id]/page.tsx` | Services list, map, reviews |
| Booking Form | `components/booking/BookingForm.tsx` | 4-step wizard (Calendar → Details → Payment → Confirm) |
| Calendar | `components/booking/BookingCalendar.tsx` | Date/time picker with availability checks |
| Coupon | `components/booking/CouponInput.tsx` | Coupon validation UI |
| Validate | `app/api/bookings/validate/route.ts` | Pre-booking slot availability check |
| Create Booking | `app/api/bookings/route.ts` (POST) | Atomic booking creation with MongoDB transaction |
| Create Order | `app/api/payments/create-order/route.ts` | Razorpay order creation |
| Verify Payment | `app/api/payments/verify-signature/route.ts` | Signature + amount verification, Route transfer |
| Webhook | `app/api/payments/webhook/route.ts` | Server-to-server payment confirmations |
| Success Page | `app/booking-success/page.tsx` | Post-payment confirmation with map + GST |
| My Bookings | `app/bookings/page.tsx` | Customer's booking history |
| Booking Detail | `app/api/bookings/[id]/route.ts` | GET detail + PATCH cancel |

### Booking Creation (Server-Side)

The booking is created inside a **MongoDB transaction** to ensure atomicity. Key steps:

1. **Service verification** — Fetches service from DB, verifies it exists and is active
2. **Vendor verification** — Extracts vendor from populated service (never trusts client-sent vendorId)
3. **Slot validation** — Checks for overlapping bookings in the same time window
4. **Coupon validation** — Re-validates coupon server-side (never trusts client discount)
5. **Pricing calculation** — Uses `CommissionService.calculateFullPricingWithFixedDiscount()` for GST + commission
6. **Staff lookup** — Finds available staff for the time slot (auto-assigns or vendor assigns later)
7. **Booking record** — Creates `Booking` document with all GST/commission fields
8. **Coupon apply** — Marks coupon as used (within same transaction)
9. **Notifications** — Emits admin event for real-time dashboard

```typescript
// Pricing truth lives server-side only
const pricing = commissionService.calculateFullPricingWithFixedDiscount(
  displayPrice,
  validatedDiscountAmount,
  vendorCommissionRate,
  basePrice,
);
// → { customerPayable, gstAmount, commissionAmount, vendorPayout, ... }
```

---

## Part 2 — Payment Flow

### Razorpay Integration Architecture

```
┌──────────────┐     ┌──────────────┐     ┌──────────────┐
│   Client      │     │   Server      │     │   Razorpay    │
│ (BookingForm) │     │ (API Routes)  │     │   (Gateway)   │
└──────┬───────┘     └──────┬───────┘     └──────┬───────┘
       │                     │                     │
       │ 1. POST /api/bookings                     │
       │─────────────────────>│                     │
       │     { serviceId, datetime, coupon }        │
       │                     │ 2. MongoDB Txn       │
       │                     │ (create booking)     │
       │     { bookingId }   │                     │
       │<─────────────────────│                     │
       │                     │                     │
       │ 3. POST /api/payments/create-order        │
       │─────────────────────>│                     │
       │                     │ 4. razorpay.orders.create()
       │                     │─────────────────────>│
       │                     │     { order_id }     │
       │                     │<─────────────────────│
       │     { orderId }     │                     │
       │<─────────────────────│                     │
       │                     │                     │
       │ 5. Open Razorpay    │                     │
       │    Checkout (JS SDK)│                     │
       │─────────────────────────────────────────>│
       │                     │                     │
       │ 6. Payment complete │                     │
       │<─────────────────────────────────────────│
       │ { razorpay_payment_id, razorpay_order_id,│
       │   razorpay_signature }                    │
       │                     │                     │
       │ 7. POST /api/payments/verify-signature    │
       │─────────────────────>│                     │
       │                     │ 8. HMAC-SHA256 verify│
       │                     │ 9. Amount verify via API
       │                     │─────────────────────>│
       │                     │    { amount }        │
       │                     │<─────────────────────│
       │                     │ 10. Update booking   │
       │                     │     status→confirmed │
       │                     │ 11. Razorpay Route   │
       │                     │     transfer→vendor  │
       │                     │─────────────────────>│
       │                     │ 12. Create Transaction│
       │                     │ 13. Generate Receipt │
       │                     │ 14. Send Notifications│
       │     { success }     │                     │
       │<─────────────────────│                     │
       │                     │                     │
       │ 15. Redirect to     │     ═══════════════ │
       │     /booking-success│     WEBHOOK (async) │
       │                     │     ═══════════════ │
       │                     │<─────────────────────│
       │                     │ payment.captured     │
       │                     │ transfer.processed   │
       │                     │ refund.processed     │
```

### Key Security Measures

1. **Signature verification** — HMAC-SHA256 with constant-time comparison (`crypto.timingSafeEqual`)
2. **Amount verification** — Fetches payment from Razorpay API, compares with booking's `customerPayable`
3. **Rate limiting** — 30-second cooldown per booking for order creation
4. **Idempotent transactions** — `findOneAndUpdate` with `$setOnInsert` prevents duplicate records
5. **Webhook signature** — Separate HMAC verification for webhook callbacks
6. **Order ownership** — Verifies booking belongs to authenticated user before creating order
7. **Select: false** — `razorpaySignature` field hidden from default queries in Order model

### Webhook Events Handled

| Event | Action |
|-------|--------|
| `payment.authorized` | Log authorization; booking stays pending until captured |
| `payment.captured` | Verify amount, update booking to confirmed/paid |
| `payment.failed` | Update booking payment status to failed; log reason |
| `transfer.processed` | Update transaction transfer status |
| `transfer.failed` | Log failure; flag for manual review |
| `refund.processed` | Update booking to refunded; update transaction |

All webhook handlers are **idempotent** — duplicate events are safely handled.

---

## Part 3 — Booking States & Transitions

### Status Enum (Enhanced)

```
pending → confirmed → completed
                  ↘ cancelled
                  ↘ no_show
pending → cancelled (before payment)
confirmed → disputed → (manual resolution)
confirmed → refund_initiated → cancelled (with refund)
```

| Status | Meaning | Trigger |
|--------|---------|---------|
| `pending` | Booking created, awaiting payment | POST /api/bookings |
| `confirmed` | Payment verified, appointment active | verify-signature route |
| `completed` | Service delivered | Vendor marks complete |
| `cancelled` | Booking cancelled (with/without refund) | Customer or vendor cancels |
| `no_show` | Customer didn't arrive | Vendor marks no-show |
| `disputed` | **NEW** — Customer disputes charge/service | Customer raises dispute |
| `refund_initiated` | **NEW** — Refund in progress | System processing refund |

### Payment Status Enum

| Status | Meaning |
|--------|---------|
| `pending` | Awaiting payment |
| `paid` | Payment captured and verified |
| `refunded` | Full refund processed |
| `refund_pending` | Refund initiated, awaiting processing |
| `refund_failed` | Refund attempt failed |

### Valid Transitions

```
pending       → confirmed (payment success)
pending       → cancelled (user cancels before paying)
confirmed     → completed (vendor completes service)
confirmed     → cancelled (cancellation with tiered refund)
confirmed     → no_show (vendor marks absent)
confirmed     → disputed (customer disputes)
confirmed     → refund_initiated (refund being processed)
refund_initiated → cancelled (refund completed)
disputed      → cancelled | confirmed (manual admin resolution)
```

---

## Part 4 — Cancellation & Refund Policy

### Tiered Refund System (Implemented)

The cancellation/refund policy is **time-based relative to the booking datetime**:

| Time Before Booking | Refund % | Description |
|---------------------|----------|-------------|
| 24+ hours | **100%** | Full refund |
| 12–24 hours | **75%** | 25% penalty |
| 4–12 hours | **50%** | 50% penalty |
| 2–4 hours | **25%** | 75% penalty |
| Under 2 hours | **0%** | Non-cancellable |

### Implementation (PATCH /api/bookings/[id])

```typescript
// Time-based refund calculation
const hoursUntilBooking = (bookingTime - now) / (1000 * 60 * 60);

let refundPercentage: number;
if (hoursUntilBooking >= 24) refundPercentage = 100;
else if (hoursUntilBooking >= 12) refundPercentage = 75;
else if (hoursUntilBooking >= 4) refundPercentage = 50;
else if (hoursUntilBooking >= 2) refundPercentage = 25;
else {
  // Non-cancellable
  return Response.json({ error: "Cannot cancel within 2 hours" }, { status: 400 });
}

const refundAmount = Math.round((booking.totalPrice * refundPercentage) / 100);
// → Razorpay partial/full refund API call
```

### Cancellation Response

The API now returns:

```json
{
  "message": "Booking cancelled successfully",
  "booking": { ... },
  "refundPercentage": 75,
  "refundAmount": 375,
  "cancellationPolicy": {
    "hoursBeforeBooking": 18.5,
    "appliedTier": "75% refund (12-24 hours before booking)",
    "fullRefundCutoff": "24 hours",
    "nonCancellableCutoff": "2 hours"
  }
}
```

### Cancellation Reason

Customers can now provide a cancellation reason (stored in `booking.cancellationReason`, max 500 chars):

```json
PATCH /api/bookings/{id}
{ "action": "cancel", "reason": "Schedule conflict" }
```

---

## Part 5 — Map & Location Integration

### Technology Stack

| Component | Technology |
|-----------|-----------|
| Map Rendering | **Leaflet** + **OpenStreetMap** tiles |
| SSR Safety | Dynamic import with `next/dynamic` (SSR disabled) |
| Geocoding | Google Geocoding API (server-side, fallback) |
| Directions | Google Maps deep link + Apple Maps deep link |

### Map Components

- **`components/map/LeafletMap.tsx`** — Base Leaflet wrapper with marker, popup, zoom controls
- **`components/map/SalonMap.tsx`** — Salon-specific map with auto-geocode fallback from address

### Where Maps Appear

1. **Salon Detail Page** — Shows vendor location on map
2. **Booking Success Page** — Shows vendor location with "Get Directions" button (NEW)
3. **Home Service Toggle** — Services marked `homeServiceAvailable` show option

### Booking Success Page Map (New)

```tsx
// Dynamic import (no SSR) — Leaflet needs window/document
const SalonMap = dynamicImport(
  () => import("@/components/map/SalonMap").then((mod) => mod.SalonMap),
  { ssr: false }
);

// Navigation buttons
const openInGoogleMaps = () => {
  const { latitude, longitude } = bookingDetails.vendorLocation;
  window.open(
    `https://www.google.com/maps/dir/?api=1&destination=${latitude},${longitude}`,
    "_blank"
  );
};
```

### Location Data Flow

```
Vendor registers → enters businessAddress → { formatted, city, state, pincode, latitude, longitude }
                                                          ↓
Booking creation → service.vendor populated → vendorLocation extracted
                                                          ↓
GET /api/bookings/:id → returns vendorLocation: { latitude, longitude }
                                                          ↓
Booking success page → SalonMap component renders Leaflet map
                    → "Get Directions" opens Google Maps / Apple Maps
```

---

## Part 6 — Razorpay Checkout UX

### Enhanced Configuration (Implemented)

```typescript
const options: RazorpayOptions = {
  key: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID,
  amount: order.amount,         // in paise
  currency: "INR",
  name: "Zynkio",
  description: `${serviceName} at ${vendorName}`,  // NEW: shows service + vendor
  image: "/icons/icon-192x192.png",                // NEW: brand logo
  order_id: order.id,
  
  prefill: {                                        // NEW: auto-fill from auth
    name: userInfo?.name,
    email: userInfo?.email,
    contact: userInfo?.phone,
  },
  
  notes: {                                          // NEW: metadata
    bookingId,
    serviceName,
    vendorName,
  },
  
  retry: {
    enabled: true,
    max_count: 3,                                   // NEW: allow retries
  },
  
  remember_customer: true,                          // NEW: remember for future
  send_sms_hash: true,                              // NEW: auto-read OTP
  
  modal: {
    confirm_close: true,                            // NEW: "Are you sure?" on close
    escape: false,                                  // NEW: prevent Esc dismiss
    animation: true,
    backdropclose: false,                           // NEW: prevent backdrop click
  },
  
  theme: {
    color: "#6366f1",                               // Platform brand color
    backdrop_color: "rgba(0,0,0,0.6)",
  },
};
```

### Before vs After

| Feature | Before | After |
|---------|--------|-------|
| Description | "Booking Payment" | "{Service} at {Vendor}" |
| Brand Logo | None | `/icons/icon-192x192.png` |
| Prefill | Empty | Name, email, phone from auth |
| Retry | Default (1) | 3 attempts |
| Close Warning | None | "Are you sure?" confirmation |
| Backdrop Click | Closes checkout | Blocked |
| Remember Customer | No | Yes |
| OTP Auto-read | No | Yes (`send_sms_hash`) |

---

## Part 7 — Commission, Payout & GST Model

### Pricing Formula

```
Display Price (MRP)
  - Discount Amount (coupon/offer)
  = Discounted Price
  + GST (18% of Discounted Price)
  = Customer Payable (what customer pays)

Commission = Commission Rate × Customer Payable
Commission GST = 18% × Commission
Total Platform Deduction = Commission + Commission GST
Vendor Payout = Customer Payable - Total Platform Deduction
```

### Example Calculation

```
Display Price:     ₹1,000
Discount (20%):    - ₹200
Discounted Price:  ₹800
GST (18%):         + ₹144
Customer Payable:  ₹944

Commission (20%):     ₹188.80
Commission GST (18%): ₹33.98
Platform Deduction:   ₹222.78
Vendor Payout:        ₹721.22
```

### Commission Service (`lib/commission-service.ts`)

- **Singleton** instance: `commissionService`
- **Default rate**: 20% (configurable)
- **Vendor-specific rates**: Stored in `CommissionConfig` collection
- **Methods**:
  - `calculateFullPricing(displayPrice, discountPercent, commissionRate)` — percentage discount
  - `calculateFullPricingWithFixedDiscount(displayPrice, fixedDiscount, commissionRate, basePrice)` — fixed amount discount
  - `getVendorCommissionRate(vendorId)` — looks up vendor-specific rate or returns default

### Payout Mechanism (Razorpay Route)

Vendor payouts happen **immediately** after payment verification via **Razorpay Route transfers**:

```typescript
// In verify-signature route
const transfer = await razorpay.payments.transfer(paymentId, {
  transfers: [{
    account: vendorLinkedAccountId,
    amount: vendorPayoutInPaise,
    currency: "INR",
    notes: { bookingId, type: "vendor_payout" },
  }],
});
```

### Data Models

| Model | Collection | Purpose |
|-------|-----------|---------|
| `Booking` | bookings | Core booking + GST/commission fields |
| `Order` | orders | Razorpay order tracking (1:1 with booking) |
| `Transaction` | transactions | Financial records with transfer details |
| `CommissionConfig` | commissionconfigs | Vendor-specific commission rates |
| `Payout` | payouts | Payout records (in Transaction model) |

---

## Part 8 — Security Audit

### ✅ Strengths Found

| Area | Implementation | Rating |
|------|---------------|--------|
| Signature Verification | HMAC-SHA256 with `crypto.timingSafeEqual` | ✅ Excellent |
| Amount Verification | Double-check via Razorpay API after signature | ✅ Excellent |
| Server-Side Pricing | All prices calculated server-side; client values ignored | ✅ Excellent |
| Coupon Re-validation | Server re-validates coupon even if client already validated | ✅ Excellent |
| MongoDB Transaction | Atomic booking creation (all-or-nothing) | ✅ Excellent |
| Webhook Idempotency | Duplicate webhook events handled safely | ✅ Excellent |
| Select: false | `razorpaySignature` hidden from default queries | ✅ Good |
| Rate Limiting | 30s cooldown per booking for order creation | ✅ Good |
| Ownership Verification | Booking ownership checked before operations | ✅ Good |
| Input Validation | Zod schemas for all API inputs | ✅ Good |
| Auth Middleware | JWT verification via `requireAuth` wrapper | ✅ Good |
| Webhook Return Codes | Returns 500 for retryable errors, 200 for app errors | ✅ Correct |

### ⚠️ Areas for Improvement

| Area | Issue | Severity | Recommendation |
|------|-------|----------|----------------|
| Webhook Secret | Single secret for all event types | Low | Consider per-event secrets |
| Rate Limiting | In-memory (resets on deploy) | Medium | Move to Redis/distributed store |
| CSRF | No explicit CSRF tokens on API routes | Low | Next.js middleware + SameSite cookies mitigate |
| Pending Bookings | No TTL/cleanup for unpaid bookings | Medium | Add cron to cancel stale pending bookings (>30 min) |
| Error Messages | Some errors leak internal details | Low | Sanitize error responses in production |
| Receipt URL | Stored as plain URL | Low | Consider signed URLs with expiry |
| Refund Race | No distributed lock on cancel endpoint | Medium | Add booking-level mutex or optimistic versioning |

### Recommended: Stale Booking Cleanup Cron

```
Every 15 minutes:
  Find bookings WHERE status = "pending"
    AND createdAt < NOW - 30 minutes
    AND paymentStatus = "pending"
  → Set status = "cancelled", add note "Auto-cancelled: payment timeout"
```

---

## Part 9 — UX Improvements

### Implemented in This Audit

| Improvement | File(s) Modified | Description |
|-------------|------------------|-------------|
| GST Breakdown on Success | `booking-success/page.tsx` | Full pricing transparency: service price → discount → subtotal → GST → total |
| Vendor Map on Success | `booking-success/page.tsx` | Leaflet map showing vendor location |
| Get Directions | `booking-success/page.tsx` | Google Maps + Apple Maps deep links |
| Cancellation Policy Display | `booking-success/page.tsx` | Tiered policy shown immediately after booking |
| "What's Next" Section | `booking-success/page.tsx` | Customer guidance with reminders, receipt info |
| Copy Feedback | `booking-success/page.tsx` | "Copied!" state on share button |
| Razorpay Branded Checkout | `hooks/useRazorpay.ts` | Logo, service name, vendor name, prefilled info |
| Close Confirmation | `hooks/useRazorpay.ts` | "Are you sure?" before closing payment |
| Retry Support | `hooks/useRazorpay.ts` | Up to 3 retry attempts |
| OTP Auto-read | `hooks/useRazorpay.ts` | `send_sms_hash: true` |
| Mobile-Responsive Buttons | `booking-success/page.tsx` | `w-full sm:w-auto` on all action buttons |
| Home Service Badge | `booking-success/page.tsx` | Shows "Home Service" vs "Venue location" |
| BottomNav Clearance | `booking-success/page.tsx` | `pb-20` to prevent content hiding behind bottom nav |

### Suggested Future UX Improvements

| Feature | Priority | Description |
|---------|----------|-------------|
| Booking Calendar Sync | Medium | "Add to Google Calendar / Apple Calendar" button |
| Live Price Updates | High | Show GST breakdown in BookingForm before payment |
| Cancellation from Success | Medium | Cancel button directly on success page (with confirmation) |
| Rating Prompt | Medium | After appointment time, prompt for rating |
| Rebooking | Low | "Book Again" button on completed bookings |
| WhatsApp Share | Medium | WhatsApp deep link for sharing booking |
| Animated Confetti | Low | Success animation on booking confirmation |

---

## Part 10 — Gap Analysis (Before vs After)

### Booking Model

| Field/Feature | Before | After |
|---------------|--------|-------|
| Status: `disputed` | ❌ Missing | ✅ Added |
| Status: `refund_initiated` | ❌ Missing | ✅ Added |
| `isHomeService` field | ❌ Missing | ✅ Added (Boolean, set from Service) |
| `cancellationReason` field | ❌ Missing | ✅ Added (String, max 500) |

### Booking Detail API (GET /api/bookings/:id)

| Field | Before | After |
|-------|--------|-------|
| `vendorLocation` (lat/lng) | ❌ Not returned | ✅ Extracted from populated vendor |
| `gstRate` | ❌ Not returned | ✅ Returned |
| `gstAmount` | ❌ Not returned | ✅ Returned |
| `discountedPrice` | ❌ Not returned | ✅ Returned |
| `customerPayable` | ❌ Not returned | ✅ Returned |
| `discountPercent` | ❌ Not returned | ✅ Returned |
| `receiptUrl` | ❌ Not returned | ✅ Returned |
| `isHomeService` | ❌ Not returned | ✅ Returned |
| `cancellationReason` | ❌ Not returned | ✅ Returned |

### Cancellation/Refund

| Feature | Before | After |
|---------|--------|-------|
| Refund Policy | Full refund only | ✅ 5-tier (100/75/50/25/0%) based on time |
| Minimum Window | None | ✅ 2-hour non-cancellable window |
| Cancellation Reason | ❌ Not supported | ✅ Optional reason in request body |
| Policy in Response | ❌ Not included | ✅ Full policy object returned |

### Razorpay Checkout

| Feature | Before | After |
|---------|--------|-------|
| Brand Image | ❌ None | ✅ `/icons/icon-192x192.png` |
| Description | Generic "Booking Payment" | ✅ "{Service} at {Vendor}" |
| Prefill (name/email/phone) | ❌ Empty | ✅ From `useAuth()` profile |
| Retry Attempts | 1 (default) | ✅ 3 |
| Close Confirmation | ❌ None | ✅ `confirm_close: true` |
| Backdrop Close | Open | ✅ Blocked |
| Remember Customer | ❌ No | ✅ Yes |
| OTP Auto-read | ❌ No | ✅ `send_sms_hash: true` |
| Notes/Metadata | ❌ None | ✅ bookingId, serviceName, vendorName |

### Booking Success Page

| Feature | Before | After |
|---------|--------|-------|
| GST Breakdown | ❌ Basic "Service Price - Discount = Total" | ✅ Full: Price → Discount (with coupon code) → Subtotal → GST (%) → Total |
| Vendor Map | ❌ None | ✅ Leaflet/OSM map with marker |
| Navigation | ❌ None | ✅ Google Maps + Apple Maps deep links |
| Cancellation Policy | ❌ None | ✅ Full 5-tier policy display |
| "What's Next" | Basic 4-item list | ✅ Enhanced with Shield icon, receipt link, reschedule info |
| Home Service Badge | ❌ None | ✅ "Home Service" / "Venue location" label |
| Share Feedback | ❌ No visual feedback | ✅ "Copied!" state with 2s timeout |
| Mobile Buttons | Fixed width | ✅ `w-full sm:w-auto` responsive |
| BottomNav Clearance | ❌ Content hidden | ✅ `pb-20` padding |
| Currency Formatting | `₹{amount}` | ✅ `Intl.NumberFormat("en-IN")` |

### Booking Creation

| Feature | Before | After |
|---------|--------|-------|
| `isHomeService` set | ❌ Not set | ✅ Set from `service.homeServiceAvailable` |

### BookingForm Component

| Feature | Before | After |
|---------|--------|-------|
| User info to Razorpay | ❌ `processPayment(bookingId)` | ✅ `processPayment(bookingId, { name, email, phone })` from `useAuth()` |

---

## Files Modified in This Audit

| File | Changes |
|------|---------|
| `models/Booking.ts` | Added `disputed`, `refund_initiated` statuses; added `isHomeService`, `cancellationReason` fields |
| `app/api/bookings/[id]/route.ts` | Enhanced GET response (vendorLocation, GST fields, receiptUrl, isHomeService); tiered refund policy; cancellation reason support |
| `hooks/useRazorpay.ts` | Enhanced `RazorpayOptions` interface; image, retry, modal, prefill, notes, remember_customer, send_sms_hash |
| `app/booking-success/page.tsx` | Complete rewrite: GST breakdown, Leaflet map, directions, cancellation policy, What's Next, mobile-responsive |
| `components/booking/BookingForm.tsx` | Import `useAuth`; pass userInfo to `processPayment` |
| `app/api/bookings/route.ts` | Set `isHomeService` from `service.homeServiceAvailable` |

---

## Quick Reference: Environment Variables

```env
# Razorpay
RAZORPAY_KEY_ID=rzp_...
RAZORPAY_KEY_SECRET=...
RAZORPAY_WEBHOOK_SECRET=...
NEXT_PUBLIC_RAZORPAY_KEY_ID=rzp_...  # Client-side key (public)

# MongoDB
MONGODB_URI=mongodb+srv://...

# Google (geocoding only)
NEXT_PUBLIC_GOOGLE_MAPS_API_KEY=...

# App
NEXT_PUBLIC_APP_URL=https://...
```

---

## Conclusion

This audit covered all 10 areas of the booking and payment system. The codebase had a **strong foundation** with proper server-side pricing, Razorpay signature verification, MongoDB transactions, and idempotent webhook handling. The main gaps were in **UX polish** (missing GST transparency, no map on success page, basic Razorpay checkout) and **missing business logic** (no tiered refund, no cancellation reasons, missing booking states for disputes). All identified gaps have been implemented.
