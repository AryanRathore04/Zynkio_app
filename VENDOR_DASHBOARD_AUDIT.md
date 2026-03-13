# VENDOR DASHBOARD AUDIT REPORT

**Date:** January 20, 2026  
**Scope:** Vendor Dashboard Visibility, Actions, Revenue, and UX

---

## EXECUTIVE SUMMARY

The vendor dashboard has solid foundation infrastructure but suffers from **visibility gaps**, **missing action feedback**, **unclear revenue calculations**, and **no real-time notifications**. Vendors cannot confidently manage their bookings or trust their revenue numbers.

---

## CRITICAL FINDINGS

### A. BOOKINGS VISIBILITY ⚠️ ISSUES FOUND

#### ✅ WORKING CORRECTLY:

1. **Vendor isolation**: Bookings query correctly filters by `vendorId` (line 116 in `/api/vendor/bookings/route.ts`)
2. **Status tracking**: Backend supports 5 statuses: `pending`, `confirmed`, `completed`, `cancelled`, `no_show`
3. **Payment tracking**: Separate `paymentStatus` field tracks payment state

#### ❌ PROBLEMS IDENTIFIED:

1. **No real-time refresh after booking creation**
   - Bookings load only on page mount or manual action
   - New bookings from customers don't appear until vendor refreshes page
   - **Impact**: Vendors miss urgent booking requests

2. **Missing status badges in overview**
   - Overview shows recent bookings but uses simple color-coded badges
   - No clear "New" indicator for pending bookings
   - No visual priority for urgent actions

3. **Incomplete booking data display**
   - BookingsSection shows: customer name, service, date/time, amount, payment status
   - **MISSING**: Customer location, special notes, staff assignment
   - **MISSING**: Time elapsed since booking (urgency indicator)

4. **No "no-show" status in UI**
   - Backend supports `no_show` status
   - Frontend BookingsSection doesn't show option to mark no-show
   - **Impact**: Vendors can't properly document customer absences

5. **Timezone handling unclear**
   - Booking datetime stored as UTC Date
   - Frontend displays with `toLocaleDateString()` but no timezone info shown
   - **Risk**: Confusion in multi-timezone scenarios

---

### B. BOOKING ACTIONS ⚠️ PARTIALLY WORKING

#### ✅ WORKING CORRECTLY:

1. **Backend status transitions enforced** (lines 219-225 in `/api/vendor/bookings/route.ts`):
   - `pending` → `confirmed` or `cancelled`
   - `confirmed` → `completed`, `cancelled`, or `no_show`
   - Final states: `completed`, `cancelled`, `no_show`

2. **Security**: Vendors can only update their own bookings (line 218 verification)

3. **Notifications sent** on status change (lines 276-290)

#### ❌ PROBLEMS IDENTIFIED:

1. **Missing "No-show" button**
   - Backend supports it, frontend doesn't expose it
   - Vendors have no way to mark customer no-shows
   - **Impact**: Revenue disputes, unclear cancellation reasons

2. **No "Accept" or "Reschedule" actions**
   - Only "Confirm" and "Cancel" available
   - No dedicated "Accept" for new bookings (just "Confirm")
   - **No reschedule functionality at all**
   - **Impact**: Vendors must cancel and ask customer to rebook manually

3. **Silent failures possible**
   - Status update errors caught but only shown via toast
   - No persistent error state or retry mechanism
   - Network failures leave UI in inconsistent state

4. **No loading/progress indicators**
   - `updating` state tracks single booking ID
   - No visual feedback during API call
   - Buttons disable but no spinner shown

5. **Customer not notified reliably**
   - Notification sent via `NotificationService.sendBookingStatusUpdate()`
   - But no confirmation that customer received it
   - No fallback if notification fails

---

### C. NOTIFICATIONS & ALERTS 🔴 **CRITICAL MISSING**

#### ❌ MAJOR GAPS:

1. **No real-time notification system**
   - No WebSocket or Server-Sent Events
   - No polling for new bookings
   - Vendors must manually refresh to see new requests

2. **No in-dashboard notification center**
   - No badge count showing pending actions
   - No notification panel or dropdown
   - Overview shows "X pending" but not as actionable alerts

3. **No sound/visual alerts**
   - Silent when new bookings arrive
   - No browser notifications
   - No urgency indicators

4. **Notification infrastructure exists but not exposed**
   - `NotificationService` sends backend notifications
   - But no frontend component to display them
   - Notifications likely go to email only

5. **No admin visibility into vendor actions**
   - Vendor marks booking complete/no-show
   - Admin has no dashboard alert showing this
   - Must manually check database or wait for customer complaint

---

### D. REVENUE & PAYOUT CLARITY ⚠️ **MISLEADING**

#### ✅ WORKING CORRECTLY:

1. **Revenue calculation logic sound** (`vendor-analytics-service.ts` lines 128-138):

   ```typescript
   totalRevenue: {
     $sum: {
       $cond: [
         { $in: ["$status", ["completed", "confirmed"]] },
         "$totalPrice",
         0,
       ];
     }
   }
   ```

   - Counts `completed` AND `confirmed` bookings
   - This is **WRONG** - should only count `completed` + `paymentStatus === "paid"`

2. **Pending revenue tracked separately**:
   ```typescript
   pendingRevenue: {
     $sum: {
       $cond: [
         { $in: ["$status", ["pending", "confirmed"]] },
         "$totalPrice",
         0,
       ];
     }
   }
   ```

#### ❌ PROBLEMS IDENTIFIED:

1. **Total revenue includes unconfirmed bookings**
   - Counts both `completed` AND `confirmed` in total revenue
   - Should ONLY count `completed` bookings with `paymentStatus === "paid"`
   - **Impact**: Inflated revenue numbers, vendor confusion

2. **No "Today's Revenue" breakdown**
   - Only shows all-time or date-range totals
   - No clear "money earned today" signal
   - **Impact**: Vendors can't track daily performance

3. **No payout timeline shown**
   - No "next payout date" displayed
   - No "pending payout amount" shown separately
   - **Impact**: Vendors don't know when they'll be paid

4. **No downloadable reports**
   - No PDF/Excel export functionality
   - Vendors can't generate tax documents
   - No transaction history with booking IDs

5. **Commission not transparent**
   - Revenue shows gross amounts
   - No indication of platform commission
   - Vendor doesn't see net payout calculation
   - **Impact**: Surprise when actual payout is lower

6. **No revenue breakdown by service**
   - Analytics has `servicePerformance` data
   - But not displayed in overview section
   - Vendors can't identify most profitable services easily

---

### E. SERVICE AVAILABILITY & CONTROL ⚠️ INCOMPLETE

#### Current State:

- Services can be enabled/disabled (active flag)
- Working hours not directly managed in vendor dashboard
- Home service toggle exists in service model

#### ❌ PROBLEMS IDENTIFIED:

1. **No working hours control**
   - Vendor model has `workingHours` field
   - But no UI to edit it in vendor dashboard
   - Must be set during onboarding only

2. **No off-days management**
   - No calendar to block specific dates
   - No "closed today" toggle
   - Bookings can be made on vendor's days off

3. **Home service toggle buried**
   - Service has `homeServiceEnabled` field
   - But no prominent dashboard toggle
   - Must edit each service individually

4. **No bulk service control**
   - Can't enable/disable all services at once
   - No "close shop" emergency button
   - Must update each service manually

5. **Availability changes not instant**
   - Service updates don't trigger real-time availability refresh
   - Customers may see stale availability data
   - No cache invalidation

---

### F. DASHBOARD OVERVIEW ⚠️ LACKS CLARITY

#### ✅ WORKING:

1. **Four metric cards**: Total Bookings, Total Revenue, Average Rating, Pending
2. **Recent bookings table** shows last 5
3. **Analytics section** (separate view) has detailed charts

#### ❌ PROBLEMS IDENTIFIED:

1. **No "Pending Customers" indicator mentioned in requirements**
   - Current "Pending" card shows count
   - But no white indicator or special highlighting
   - Doesn't stand out as urgent

2. **No separation of booking types**
   - All bookings mixed together
   - No clear distinction between:
     - New requests (just arrived)
     - Upcoming confirmed bookings (next 24 hours)
     - Completed (today)

3. **No time-based filtering in overview**
   - Can't quickly see "Today's bookings"
   - Must go to Bookings section and mentally filter
   - No quick stats for "today vs yesterday"

4. **No service health indicators**
   - Can't see which services are booking well
   - No alerts for services with zero bookings
   - No performance comparison

5. **Overview doesn't reflect vendor online status**
   - Heartbeat system exists (Phase 4)
   - But no indicator showing "You're visible to customers"
   - Vendors don't know if they're online

---

## DATA FLOW ANALYSIS

### Current Booking Visibility Flow:

```
1. Customer creates booking → POST /api/bookings
2. Booking saved with vendorId
3. Vendor dashboard loads → GET /api/vendor/bookings?vendorId=X
4. Frontend displays bookings
```

**GAP**: No push notification or webhook to update vendor dashboard in real-time

### Current Status Update Flow:

```
1. Vendor clicks "Confirm" → PUT /api/vendor/bookings with {id, status}
2. Backend validates transition & ownership
3. Status updated in DB
4. NotificationService.sendBookingStatusUpdate() called
5. Frontend refetches all vendor data
```

**ISSUES**:

- No confirmation that notification was delivered
- Full data reload is inefficient
- No optimistic UI update

---

## MISSING FEATURES (FROM REQUIREMENTS)

### From Section A (Bookings Visibility):

- ❌ Instant appearance of new bookings (no polling)
- ❌ Only bookable time slots shown (irrelevant to vendor dashboard)
- ✅ Bookings don't disappear due to filters (working)
- ⚠️ Timezone handling unclear

### From Section B (Booking Actions):

- ⚠️ Accept/Yes (exists as "Confirm")
- ❌ Reschedule (completely missing)
- ✅ Cancel (working)
- ❌ Mark as No-show (backend ready, UI missing)
- ⚠️ Status reflected instantly (works but feels slow)
- ⚠️ Notifications sent (backend yes, delivery confirmation no)

### From Section C (Notifications):

- ❌ "2 new booking requests" alert
- ❌ "Booking accepted" notification
- ❌ Real-time or near real-time
- ❌ No page refresh needed
- ⚠️ Admin notified (for critical actions only)

### From Section D (Revenue):

- ❌ Today's revenue (accurate)
- ❌ Pending earnings clearly shown
- ❌ Expected payout date
- ❌ Download reports (PDF/Excel)
- ❌ Transaction details with booking IDs
- ❌ Commission transparency

### From Section E (Service Availability):

- ⚠️ Working hours (model exists, UI incomplete)
- ❌ Off days management
- ⚠️ Service on/off toggle (exists but not prominent)
- ⚠️ Home service toggle (buried in service edit)

### From Section F (Dashboard Signals):

- ❌ White "Pending customers" indicator
- ❌ Clear separation: New requests / Upcoming / Completed
- ⚠️ Clarity (acceptable but can improve)

---

## RECOMMENDATIONS (PRIORITY ORDER)

### 🔴 CRITICAL (Fix First):

1. **Fix revenue calculation**
   - Only count `completed` bookings with `paymentStatus === "paid"`
   - Clearly separate: Today's Revenue | Pending | Total Earned

2. **Add real-time booking notifications**
   - Implement polling (every 30-60 seconds) for new bookings
   - Show toast + badge count when new booking arrives
   - Play sound alert (optional, user-controllable)

3. **Add "No-show" button**
   - Expose no-show status in BookingsSection UI
   - Add confirmation dialog
   - Log to admin dashboard for review

4. **Add "Today's Work" section**
   - Separate card showing: Today's bookings | Today's revenue | Next booking time

### 🟡 HIGH PRIORITY:

5. **Notification center component**
   - Badge count on header
   - Dropdown showing recent actions
   - Clear "Mark all as read" option

6. **Add reschedule functionality**
   - Vendor proposes new date/time
   - Customer gets notification to accept
   - If accepted, booking datetime updates

7. **Add payout clarity section**
   - Show next payout date
   - Show pending payout amount (minus commission)
   - Link to "Connect Payout Account" if not connected

8. **Improve overview indicators**
   - White/yellow badge for pending bookings count
   - Separate: New Requests (0) | Upcoming (0) | Today Completed (0)
   - Add urgency colors

### 🟢 MEDIUM PRIORITY:

9. **Add booking details modal**
   - Show customer notes, location, special requests
   - Show full booking history/timeline
   - Show staff assignment

10. **Add working hours editor**
    - Simple weekly schedule grid
    - Mark days as closed
    - Set different hours per day

11. **Add off-days calendar**
    - Block specific dates
    - Show blocked dates to customers
    - Auto-reject bookings on blocked dates

12. **Download reports feature**
    - PDF receipt for individual booking
    - Excel export for date range
    - Include: Booking ID, Customer, Service, Amount, Commission, Net

### 🔵 LOW PRIORITY (Polish):

13. **Add service performance dashboard**
    - Most booked services
    - Revenue per service
    - Services with zero bookings (prompt to improve)

14. **Add customer insights**
    - New vs returning customers
    - Peak booking hours
    - Average booking value

15. **Add online status indicator**
    - Show "You're online" in header
    - Show last heartbeat time
    - Alert if going offline

---

## TECHNICAL DEBT

1. **No optimistic UI updates**
   - Every action requires full page reload
   - Should update local state immediately, rollback on error

2. **No error boundary**
   - Component crashes propagate up
   - Should have graceful error handling

3. **No retry mechanism**
   - Failed API calls show toast only
   - Should auto-retry with exponential backoff

4. **No caching strategy**
   - Fetches all data on every reload
   - Should cache bookings and invalidate on actions

5. **No WebSocket infrastructure**
   - Polling is inefficient
   - Should migrate to WebSocket for real-time updates

---

## SUMMARY OF GAPS

| Feature Area             | Status        | Critical Issues                                    |
| ------------------------ | ------------- | -------------------------------------------------- |
| **Booking Visibility**   | ⚠️ Partial    | No real-time refresh, missing no-show UI           |
| **Booking Actions**      | ⚠️ Partial    | No reschedule, no no-show button                   |
| **Notifications**        | 🔴 Missing    | No real-time alerts, no notification center        |
| **Revenue Display**      | 🔴 Incorrect  | Counts unconfirmed bookings, no commission clarity |
| **Service Availability** | ⚠️ Incomplete | No working hours UI, no off-days                   |
| **Dashboard Clarity**    | ⚠️ Acceptable | Needs urgency indicators, today's work section     |

---

## NEXT STEPS

1. Review this audit with stakeholders
2. Prioritize fixes based on business impact
3. Implement critical fixes (revenue calc, notifications, no-show)
4. Test with real vendors for UX validation
5. Roll out high-priority features incrementally
6. Monitor vendor satisfaction metrics post-deployment
