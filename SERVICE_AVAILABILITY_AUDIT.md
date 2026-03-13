# SERVICE AVAILABILITY SYSTEM - AUDIT REPORT

**Date**: January 21, 2026

## CURRENT STATE ANALYSIS

### 1. SERVICE ON/OFF TOGGLE

**Location**: Vendor Dashboard → Services Section
**Current Behavior**:

- ✅ Toggle exists in `ServicesSection.tsx`
- ✅ Updates `isActive` field in database via `/api/vendor/services` PUT endpoint
- ❌ **CRITICAL GAP**: Frontend (salon page) does NOT respect this flag
- ❌ Services are shown/hidden, not shown as disabled

**Field Mapping Issue**:

- Frontend uses: `active` (boolean)
- Database uses: `isActive` (boolean)
- Recently fixed with field mapping in API

---

### 2. STAFF ASSIGNMENT TO SERVICES

**Location**: Staff Model (`models/Staff.ts`)
**Current State**:

- ✅ Staff model has `services: string[]` field (array of service IDs)
- ✅ Booking creation checks if staff can perform service
- ❌ **CRITICAL GAP**: No enforcement that service MUST have assigned staff
- ❌ No validation during service display - service shown even with 0 staff

**Current Logic**:

```typescript
// In booking creation:
if (staff.services && staff.services.length > 0) {
  canPerformService = staff.services.includes(serviceId);
}
// Empty array = can do all services (fallback logic)
```

---

### 3. SLOT AVAILABILITY CALCULATION

**Current Endpoints**:

1. `/api/staff/[id]/availability` - Individual staff availability
2. `/api/vendor/[id]/availability` - Aggregated vendor availability

**Current Logic** (`app/api/vendor/[id]/availability/route.ts`):

- ✅ Fetches all active staff for vendor
- ✅ Checks staff schedules for day of week
- ✅ Generates time slots based on earliest/latest working hours
- ✅ Filters out booked slots from existing bookings
- ❌ **DOES NOT** check service-specific staff assignment
- ❌ **DOES NOT** check if service is active (`isActive`)
- ❌ Returns general availability, not service-aware

**Problem**: Time slot calculation is staff-centric, NOT service-centric.

---

### 4. FRONTEND SLOT DISPLAY

**Location**: `components/booking/BookingCalendar.tsx`

**Current Behavior**:

- Fetches staff who can perform service (filters by `staff.services` array)
- For "any" preference: aggregates slots from all eligible staff
- For "specific" staff: fetches slots for that staff only

**Issues**:

- ❌ No check if service is active before showing slots
- ❌ Frontend filtering happens AFTER slots are fetched
- ❌ No clear "service disabled" state in UI

---

### 5. SALON PAGE SERVICE DISPLAY

**Location**: `app/salon/[id]/page.tsx`

**Current Behavior**:

- Fetches services from `/api/vendor/services?vendorId=X`
- Displays all services with `active: true`
- No disabled state visualization

**Critical Gap**:

- Services with `active: false` are filtered out entirely
- No greyed-out "unavailable" state
- User never sees that service exists but is disabled

---

## GAPS SUMMARY

| Component              | Current State             | Required State                           |
| ---------------------- | ------------------------- | ---------------------------------------- |
| **Service Toggle**     | Updates DB                | ✅ Working                               |
| **Salon Page Display** | Hides inactive services   | ❌ Must show greyed out                  |
| **Staff Assignment**   | Optional field            | ❌ Must enforce "no staff = unavailable" |
| **Slot Calculation**   | Staff-based only          | ❌ Must be service-aware                 |
| **Booking Validation** | Checks staff availability | ⚠️ Must also check service.isActive      |
| **UI Consistency**     | Mixed sources of truth    | ❌ Must use backend only                 |

---

## LOGIC LOCATION MAPPING

### Backend (Source of Truth) ✅

- Service `isActive` flag: ✅ Database field exists
- Staff assignment: ✅ `services: string[]` in Staff model
- Slot calculation: ✅ `/api/vendor/[id]/availability`
- Booking validation: ✅ `/api/bookings` POST handler

### Frontend (Display Only) ⚠️

- Service cards: ❌ Currently hides inactive services
- Slot display: ⚠️ Fetches from backend but doesn't check service status
- Staff filter: ✅ Filters by service assignment
- Availability state: ❌ Calculated client-side from API data

---

## RACE CONDITIONS & EDGE CASES

### Identified Issues:

1. **Vendor toggles service OFF while user is booking**
   - Current: No real-time check
   - Risk: Booking succeeds, then vendor complains

2. **All staff assigned to service go offline**
   - Current: Slots still shown
   - Risk: Booking fails with "no staff available"

3. **Staff schedule changed during booking flow**
   - Current: No revalidation
   - Risk: Stale slot data

4. **Service deleted while user has booking page open**
   - Current: No handling
   - Risk: Booking fails with generic error

---

## RECOMMENDED ARCHITECTURE

### Phase 1: Backend Availability Engine ⭐ PRIORITY

Create `/api/services/[id]/availability` endpoint that returns:

```json
{
  "serviceId": "xxx",
  "isAvailable": false,
  "reason": "SERVICE_DISABLED" | "NO_STAFF_ASSIGNED" | "AVAILABLE",
  "assignedStaff": ["staff1", "staff2"],
  "availableSlots": [
    {
      "time": "10:00",
      "available": true,
      "availableStaffIds": ["staff1"]
    }
  ]
}
```

### Phase 2: Frontend Enforcement

- Salon page: Show ALL services, grey out unavailable ones
- Booking calendar: Disable slots from backend data
- Real-time validation: Check availability before booking submission

### Phase 3: Edge Case Handling

- Add booking pre-validation endpoint
- Implement optimistic UI with rollback
- Add service status webhooks/polling

---

## DETERMINISTIC RULES

1. **Service Availability** = `isActive === true` AND `assignedStaff.length > 0`
2. **Slot Availability** = `serviceAvailable` AND `atLeastOneStaffFree` AND `withinWorkingHours`
3. **Booking Allowed** = `slotAvailable` AND `serviceActive` AND `staffAvailable` (checked at creation time)

---

## NEXT STEPS

1. ✅ Create service availability calculation endpoint
2. ✅ Update salon page to show disabled services
3. ✅ Modify slot calculation to be service-aware
4. ✅ Add staff assignment requirement validation
5. ✅ Implement UI consistency (backend-driven states)
6. ✅ Add edge case handling in booking flow
7. ✅ Test race condition scenarios
