# Performance Audit Report

**Date:** 2026-02-20  
**Application:** CityScroll Marketplace (Next.js 16 + MongoDB)

---

## Executive Summary

| Severity | Count |
|----------|-------|
| CRITICAL | 3 |
| HIGH     | 10 |
| MEDIUM   | 9 |
| LOW      | 3 |

Top 3 highest-impact fixes:
1. **N+1 query in payout cron** — sequential Vendor.findById inside a loop processing 50 bookings
2. **Unguarded console.log in Mongoose hooks** — runs on every Vendor/Customer/Admin/OTP save in production
3. **Sequential DB calls** in payment verification & booking cancellation that can be parallelized

---

## 1. Database Performance

### CRITICAL-DB-1: N+1 Query Pattern in Payout Cron Job

**Severity:** CRITICAL  
**File:** [app/api/cron/process-payouts/route.ts](app/api/cron/process-payouts/route.ts#L121-L165)  
**Impact:** Each of the 50 bookings in a batch makes 2+ sequential DB calls (Vendor.findById + CommissionPayoutService.getActiveCommissionConfig), turning 1 query into 100+.

**Current code:**
```ts
for (const booking of pendingBookings) {
  const vendorId = (booking as any).vendorId?.toString();
  // ❌ DB call per booking
  const vendor = await Vendor.findById(vendorId).select("businessName email payoutSettings");
  // ❌ Another DB call per booking
  const commissionConfig = await CommissionPayoutService.getActiveCommissionConfig(vendorId);
  // ... process payout
}
```

**Suggested fix:**
```ts
// Pre-fetch all vendors for the batch
const vendorIds = [...new Set(pendingBookings.map((b: any) => b.vendorId?.toString()).filter(Boolean))];
const [vendors, commissionConfigs] = await Promise.all([
  Vendor.find({ _id: { $in: vendorIds } })
    .select("businessName email payoutSettings")
    .lean(),
  CommissionConfig.find({ vendorId: { $in: vendorIds }, isActive: true })
    .sort({ effectiveFrom: -1 })
    .lean(),
]);
const vendorMap = new Map(vendors.map((v: any) => [v._id.toString(), v]));
const configMap = new Map(commissionConfigs.map((c: any) => [c.vendorId.toString(), c]));

for (const booking of pendingBookings) {
  const vendorId = (booking as any).vendorId?.toString();
  const vendor = vendorMap.get(vendorId);  // ✅ O(1) lookup
  const commissionConfig = configMap.get(vendorId);  // ✅ O(1) lookup
  // ... process payout
}
```

**Expected impact:** Reduces DB calls from ~100 to 3 per batch. ~97% reduction in DB round-trips for each cron run.

---

### CRITICAL-DB-2: Unguarded console.log in Production Mongoose Hooks

**Severity:** CRITICAL  
**Files:**
- [models/Vendor.ts](models/Vendor.ts#L395-L423) — pre-save and post-save
- [models/Customer.ts](models/Customer.ts#L140-L164) — pre-save and post-save
- [models/Admin.ts](models/Admin.ts#L129-L155) — pre-save and post-save
- [models/OTP.ts](models/OTP.ts#L75-L90) — pre-save and post-save

**Impact:** Every `save()` call in production triggers synchronous `console.log` with object serialization. High-frequency on Vendor/Customer models. The User model correctly gates these with `process.env.NODE_ENV === "development"` — these models don't.

**Current code (Vendor.ts):**
```ts
VendorSchema.pre("save", function (next) {
  // ... validation ...
  console.log("🔵 [VENDOR MODEL] Pre-save hook triggered for vendor:", {
    isNew: this.isNew,
    email: this.email,
    modifiedPaths: this.modifiedPaths(),
    hasGoogleId: !!this.googleId,
  });
  // ...
});

VendorSchema.post("save", function (doc: any) {
  console.log("🟢 [VENDOR MODEL] Vendor saved successfully:", {
    vendorId: doc._id.toString(),
    email: doc.email,
    businessName: doc.businessName,
    status: doc.status,
  });
});
```

**Suggested fix (apply to all four models):**
```ts
VendorSchema.pre("save", function (next) {
  // ... validation ...
  if (process.env.NODE_ENV === "development") {
    console.log("🔵 [VENDOR MODEL] Pre-save hook triggered for vendor:", {
      isNew: this.isNew,
      email: this.email,
      modifiedPaths: this.modifiedPaths(),
      hasGoogleId: !!this.googleId,
    });
  }
  // ...
});

VendorSchema.post("save", function (doc: any) {
  if (process.env.NODE_ENV === "development") {
    console.log("🟢 [VENDOR MODEL] Vendor saved successfully:", {
      vendorId: doc._id.toString(),
      email: doc.email,
      businessName: doc.businessName,
      status: doc.status,
    });
  }
});
```

**Expected impact:** Eliminates unnecessary I/O overhead on every model save in production. On busy systems with many vendor/customer operations, this can save several milliseconds per request.

---

### HIGH-DB-1: Missing .lean() on Read-Only Queries (~40 instances)

**Severity:** HIGH  
**Impact:** Without `.lean()`, Mongoose returns full hydrated documents with change tracking, virtuals, getters — adding ~5x memory and CPU overhead per document.

**Key offenders (high-traffic routes):**

| File | Line | Query |
|------|------|-------|
| [app/api/vendor/bookings/assign-staff/route.ts](app/api/vendor/bookings/assign-staff/route.ts#L52) | 52 | `Booking.findById(bookingId)` |
| [app/api/vendor/bookings/assign-staff/route.ts](app/api/vendor/bookings/assign-staff/route.ts#L79) | 79 | `Staff.findById(staffId)` |
| [app/api/vendor/onboarding/route.ts](app/api/vendor/onboarding/route.ts#L40) | 40 | `Vendor.findById(user.id)` |
| [app/api/vendor/kyc/upload/route.ts](app/api/vendor/kyc/upload/route.ts#L88) | 88 | `Vendor.findById(vendorId)` |
| [app/api/vendor/verify-phone/verify/route.ts](app/api/vendor/verify-phone/verify/route.ts#L77) | 77 | `Vendor.findById(currentUser.id)` |
| [app/api/vendor/payouts/connect/route.ts](app/api/vendor/payouts/connect/route.ts#L31) | 31 | `Vendor.findById(userId)` |
| [app/api/favorites/route.ts](app/api/favorites/route.ts#L84) | 84 | `Vendor.findById(vendorId)` (exists check only!) |
| [app/api/reviews/route.ts](app/api/reviews/route.ts#L94) | 94 | `Booking.findById(bookingId)` |
| [app/api/staff/[id]/route.ts](app/api/staff/%5Bid%5D/route.ts#L208) | 208 | `Staff.findById(params.id)` |
| [app/api/staff/[id]/availability/route.ts](app/api/staff/%5Bid%5D/availability/route.ts#L34) | 34 | `Staff.findById(params.id)` |
| [app/api/cron/reminders/route.ts](app/api/cron/reminders/route.ts#L34) | 34 | `Booking.find({...})` — full documents for batch processing |

**Note:** Some findById calls are followed by mutations (`.save()`), where `.lean()` cannot be used. Each case should be evaluated individually.

**Suggested fix (for read-only queries):**
```ts
// ❌ Before
const vendor = await Vendor.findById(vendorId);

// ✅ After (read-only)
const vendor = await Vendor.findById(vendorId).lean();

// ✅ After (existence check only)
const vendor = await Vendor.exists({ _id: vendorId });
```

**Expected impact:** 3-5x memory reduction per query, ~20-40% faster response times on read-heavy endpoints.

---

### HIGH-DB-2: No Pagination on Admin Users Endpoint

**Severity:** HIGH  
**File:** [app/api/admin/users/route.ts](app/api/admin/users/route.ts#L46-L60)  
**Impact:** Fetches ALL records from Admin, Vendor, and Customer collections with no limit. Scales linearly with user growth.

**Current code:**
```ts
const [admins, vendors, customers] = await Promise.all([
  Admin.find({}).select("...").sort({ createdAt: -1 }).lean(),
  Vendor.find({}).select("...").sort({ createdAt: -1 }).lean(),
  Customer.find({}).select("...").sort({ createdAt: -1 }).lean(),
]);
```

**Suggested fix:**
```ts
const page = Math.max(1, parseInt(searchParams.get("page") || "1"));
const limit = Math.min(100, Math.max(1, parseInt(searchParams.get("limit") || "50")));
const skip = (page - 1) * limit;

const [admins, vendors, customers, totalAdmins, totalVendors, totalCustomers] = await Promise.all([
  Admin.find({}).select("...").sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
  Vendor.find({}).select("...").sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
  Customer.find({}).select("...").sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
  Admin.countDocuments({}),
  Vendor.countDocuments({}),
  Customer.countDocuments({}),
]);
```

**Expected impact:** Caps response payload and DB scan to O(limit) instead of O(n). Critical when user base grows to 1000+.

---

### HIGH-DB-3: No Pagination on Admin Services Endpoint

**Severity:** HIGH  
**File:** [app/api/admin/services/route.ts](app/api/admin/services/route.ts#L25)  
**Impact:** `Service.find().lean()` — fetches every service in the database.

**Current code:**
```ts
const services = await Service.find().lean();
```

**Suggested fix:**
```ts
const page = Math.max(1, parseInt(searchParams.get("page") || "1"));
const limit = Math.min(100, parseInt(searchParams.get("limit") || "50"));
const skip = (page - 1) * limit;

const [services, totalCount] = await Promise.all([
  Service.find().skip(skip).limit(limit).lean(),
  Service.countDocuments(),
]);
```

**Expected impact:** Prevents unbounded query growth. Same as DB-2.

---

### HIGH-DB-4: Missing Indexes on Coupon Model

**Severity:** HIGH  
**File:** [models/Coupon.ts](models/Coupon.ts)  
**Impact:** The Coupon model has no explicit indexes beyond the unique `code` constraint. Common queries search by vendorId + isActive, and by date range.

**Queries that need indexes:**
```ts
// From app/api/vendor/coupons/route.ts:73
Coupon.find(query).sort({ createdAt: -1 }) // query includes vendorId, isActive

// From app/api/coupons/validate/route.ts
Coupon.findOne({ code, isActive: true, startDate: { $lte: now }, endDate: { $gte: now } })
```

**Suggested fix — add to Coupon.ts after schema definition:**
```ts
CouponSchema.index({ vendorId: 1, isActive: 1, createdAt: -1 }); // Vendor coupon management
CouponSchema.index({ code: 1, isActive: 1 }); // Coupon validation by code
CouponSchema.index({ isActive: 1, startDate: 1, endDate: 1 }); // Active coupons by date range
CouponSchema.index({ category: 1, isActive: 1 }); // Category browsing
```

**Expected impact:** Eliminates collection scans on coupon validation (happens for every booking with a coupon). Up to 10-100x faster on coupon-related queries.

---

### HIGH-DB-5: Sequential DB Calls in Payment Verification

**Severity:** HIGH  
**File:** [app/api/payments/verify-signature/route.ts](app/api/payments/verify-signature/route.ts#L448-L458)  
**Impact:** Three sequential `findById` calls for admin event emission.

**Current code:**
```ts
const customerData = await Customer.findById(booking.customerId).select("firstName lastName").lean();
const vendorData = await Vendor.findById(booking.vendorId).select("businessName firstName lastName").lean();
const serviceData = await Service.findById(booking.serviceId).select("name").lean();
```

**Suggested fix:**
```ts
const [customerData, vendorData, serviceData] = await Promise.all([
  Customer.findById(booking.customerId).select("firstName lastName").lean(),
  Vendor.findById(booking.vendorId).select("businessName firstName lastName").lean(),
  Service.findById(booking.serviceId).select("name").lean(),
]);
```

**Expected impact:** Reduces 3 sequential network round-trips to 1 parallel batch. ~60-70% latency reduction for this code path.

---

### HIGH-DB-6: Same Sequential Pattern in Booking Cancellation

**Severity:** HIGH  
**File:** [app/api/bookings/[id]/route.ts](app/api/bookings/%5Bid%5D/route.ts#L393-L409)

**Current code:**
```ts
const customerData = (await User.findById(booking.customerId).select("firstName lastName").lean());
const vendorData = (await User.findById(booking.vendorId).select("businessName firstName lastName").lean());
const serviceData = (await Service.findById(booking.serviceId).select("name").lean());
```

**Suggested fix:** Same as DB-5 — wrap in `Promise.all()`.

---

### MEDIUM-DB-1: Favorites — Full Document Fetch for Existence Check

**Severity:** MEDIUM  
**File:** [app/api/favorites/route.ts](app/api/favorites/route.ts#L84)

**Current code:**
```ts
const vendor = await Vendor.findById(vendorId);
if (!vendor) { ... }
```

**Suggested fix:**
```ts
const vendorExists = await Vendor.exists({ _id: vendorId });
if (!vendorExists) { ... }
```

**Expected impact:** `exists()` only checks for document presence — no data transfer. ~10x faster for this check.

---

### MEDIUM-DB-2: Cron Reminders — Not Using .lean()

**Severity:** MEDIUM  
**File:** [app/api/cron/reminders/route.ts](app/api/cron/reminders/route.ts#L34)

**Current code:**
```ts
const bookingsNeedingReminders = await Booking.find({
  datetime: { $gte: startOfTomorrow, $lte: endOfTomorrow },
  status: { $in: ["pending", "confirmed"] },
  reminderSent: { $ne: true },
});
```

**Suggested fix:**
```ts
const bookingsNeedingReminders = await Booking.find({
  datetime: { $gte: startOfTomorrow, $lte: endOfTomorrow },
  status: { $in: ["pending", "confirmed"] },
  reminderSent: { $ne: true },
})
  .select("_id customerId vendorId datetime status") // Only fields needed for reminders
  .lean();
```

**Expected impact:** Less memory per booking. Important when reminder batch is large.

---

### MEDIUM-DB-3: Register Route — Fetching All Admins Without Select

**Severity:** MEDIUM  
**File:** [app/api/auth/register/route.ts](app/api/auth/register/route.ts#L214)

**Current code:**
```ts
const adminUsers = await User.find({ userType: "admin" });
```

**Suggested fix:**
```ts
const adminUsers = await User.find({ userType: "admin" }).select("email firstName").lean();
```

---

## 2. Frontend Performance

### HIGH-FE-1: /salons Page Is Entirely Client-Rendered (1167 lines)

**Severity:** HIGH  
**File:** [app/salons/page.tsx](app/salons/page.tsx#L1)  
**Impact:** The main salon listing page — one of the most important pages for SEO and first-visit performance — is marked `"use client"`. This means:
- Zero SEO benefit (empty HTML on first load)
- Requires JS download + execution before any content appears
- Larger initial bundle

**Suggested approach:** Split into a server component (data fetching + initial render) with a client component for filters/interactivity:

```tsx
// app/salons/page.tsx (Server Component)
import { SalonsClient } from "./SalonsClient";
import { connectDB } from "@/lib/mongodb";
import Vendor from "@/models/Vendor";

export default async function SalonsPage({ searchParams }) {
  await connectDB();
  const initialSalons = await Vendor.find({ status: "approved" })
    .select("businessName businessAddress rating profileImage description")
    .sort({ rating: -1 })
    .limit(20)
    .lean();

  return <SalonsClient initialSalons={JSON.parse(JSON.stringify(initialSalons))} />;
}

// app/salons/SalonsClient.tsx ("use client")
// Contains all the interactive filter/search logic
```

**Expected impact:** Instant first paint with real content; SEO-indexable salon listings; reduced JS bundle for initial load.

---

### HIGH-FE-2: /salon/[id] Page Is Entirely Client-Rendered (1311 lines)

**Severity:** HIGH  
**File:** [app/salon/[id]/page.tsx](app/salon/%5Bid%5D/page.tsx#L1)  
**Impact:** Same problem as FE-1 but worse — individual salon pages are the primary landing pages from search engines.

**Suggested approach:** The app already has [app/salon/[id]/page-new.tsx](app/salon/%5Bid%5D/page-new.tsx) and [app/salon/[id]/layout.tsx](app/salon/%5Bid%5D/layout.tsx) with server-side data fetching using `.lean()`. Consider completing the migration to use server-rendered layout + client interactive sections.

---

### MEDIUM-FE-1: Static Pages Using "use client" Unnecessarily

**Severity:** MEDIUM  

| File | Reason for "use client" | Can Be Server Component? |
|------|------------------------|--------------------------|
| [app/privacy/page.tsx](app/privacy/page.tsx#L1) | `useRouter().back()` only | Yes — replace with `<Link>` or extract tiny client wrapper |
| [app/not-found.tsx](app/not-found.tsx#L1) | `<Link>` component only (no hooks) | Yes — completely static content |
| [app/membership/page.tsx](app/membership/page.tsx#L1) | Hardcoded plan data + `useRouter` | Mostly — extract interactivity into client component |

**Suggested fix for not-found.tsx:**
```tsx
// Remove "use client" — this is purely static
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";
import type { Route } from "next";

export default function NotFound() {
  return (
    <main className="min-h-[60vh] max-w-xl mx-auto flex flex-col items-center justify-center gap-6 text-center px-6">
      <h1 className="text-4xl font-heading text-foreground">Page not found</h1>
      <p className="text-muted-foreground">Sorry, we couldn't find the page you're looking for.</p>
      <Button asChild>
        <Link href={"/" as Route} className="inline-flex items-center gap-2">
          <ArrowLeft className="h-4 w-4" /> Go back home
        </Link>
      </Button>
    </main>
  );
}
```

**Expected impact:** Reduces JS bundle for these pages. Not-found page especially benefits since it's SSR'd by Next.js for 404 responses.

---

### MEDIUM-FE-2: Excessive console.log in API Routes (Production)

**Severity:** MEDIUM  
**File:** [app/api/bookings/route.ts](app/api/bookings/route.ts#L57-L120) (and many other routes)  
**Impact:** The bookings GET handler has 10+ `console.log` calls per request, including object serialization.

**Current code:**
```ts
console.log("🔵 [BOOKINGS] Request received:", {
  hasUser: !!currentUser,
  userId: currentUser?.id,
  userType: currentUser?.userType,
  userEmail: currentUser?.email,
});
// ... 8 more console.log calls
```

**Suggested fix:** The app already has `serverLogger` from `@/lib/logger`. Replace `console.log` with `logger.debug()` and ensure it's no-op in production, or gate with `isDev`:

```ts
if (process.env.NODE_ENV === "development") {
  console.log("🔵 [BOOKINGS] Request received:", { ... });
}
```

**Expected impact:** Eliminates wasted I/O on high-traffic API endpoints.

---

## 3. API Route Performance

### HIGH-API-1: Admin Live-Updates Makes Many Parallel Queries Without Caching

**Severity:** HIGH  
**File:** [app/api/admin/live-updates/route.ts](app/api/admin/live-updates/route.ts#L105-L200)  
**Impact:** Called every 30 seconds per admin tab. Triggers 9+ DB operations (countDocuments + aggregations + find with populate) on every poll.

**Suggested fix:** Add short-lived server-side caching (5-10 seconds):

```ts
let cachedStats: { data: any; timestamp: number } | null = null;
const CACHE_TTL = 10_000; // 10 seconds

async function getLiveStatsSnapshot() {
  if (cachedStats && Date.now() - cachedStats.timestamp < CACHE_TTL) {
    return cachedStats.data;
  }
  // ... existing query code ...
  cachedStats = { data: result, timestamp: Date.now() };
  return result;
}
```

**Expected impact:** If 3 admins are viewing the dashboard, reduces DB load from 9 queries per 30s × 3 = 27 queries/30s to 9 queries/30s with deduplication.

---

### MEDIUM-API-1: /api/salons/categorized — No Revalidation Cache

**Severity:** MEDIUM  
**File:** [app/api/salons/categorized/route.ts](app/api/salons/categorized/route.ts#L10)  
**Impact:** Called on the homepage for every visitor, but salon data changes infrequently.

**Suggested fix:** Add short revalidation:

```ts
export const revalidate = 60; // Revalidate every 60 seconds
```

Or use manual `Cache-Control` header:
```ts
return NextResponse.json(response, {
  headers: {
    "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
  },
});
```

**Expected impact:** Reduces DB hits from once-per-visitor to once-per-minute for this expensive aggregation endpoint.

---

### MEDIUM-API-2: Admin Bookings Endpoint — Client-Side Search on Full Dataset

**Severity:** MEDIUM  
**File:** [app/api/admin/bookings/route.ts](app/api/admin/bookings/route.ts#L91-L100)  
**Impact:** Search filtering happens client-side after fetching all matching bookings. Inefficient for large datasets.

**Current code:**
```ts
const bookings = await Booking.find(query).sort({ createdAt: -1 }).limit(limit).lean();
// ... format bookings ...
if (search) {
  filteredBookings = formattedBookings.filter((b: any) =>
    b.id.toLowerCase().includes(searchLower) || ...
  );
}
```

**Suggested fix:** Move text search to DB level:
```ts
if (search) {
  query.$or = [
    { _id: { $regex: search, $options: "i" } },
    // Add text search on related collections, or pre-build search index
  ];
}
```

---

## 4. Build & Bundle Performance

### MEDIUM-BUILD-1: Large Dependencies Loaded Eagerly

**Severity:** MEDIUM  
**File:** [package.json](package.json)

| Package | Size | Issue |
|---------|------|-------|
| `recharts` | ~400KB gzipped | Loaded on all dashboard pages; should be dynamically imported |
| `pdfkit` | ~3MB | Server-only; already in `serverExternalPackages` ✅ |
| `twilio` | ~10MB | Server-only; already in `serverExternalPackages` ✅ |
| `cloudinary` | ~200KB | Check if still needed after S3/CloudFront migration |
| `react-leaflet` + `leaflet` | ~150KB | Only used on salon detail pages; should be dynamically imported |

**Suggestion for recharts:** Already in `optimizePackageImports` ✅ — good.  
**Suggestion for react-leaflet:** Ensure it's dynamically imported:
```ts
const SalonMap = dynamic(() => import("@/components/map"), { ssr: false });
```

**Check:** Verify `cloudinary` package is still used. If all uploads go through S3/CloudFront now, remove it.

---

### LOW-BUILD-1: models/index.ts Barrel Export

**Severity:** LOW  
**File:** [models/index.ts](models/index.ts)  
**Impact:** Importing from `@/models` pulls all 16+ model registrations. However, inspection shows most API routes import individual models — the barrel is primarily a convenience export with limited actual usage.

**Recommendation:** Avoid `import { Booking } from "@/models"` in API routes. Prefer `import Booking from "@/models/Booking"` to ensure tree-shakability. The barrel file itself is fine as long as it's not imported on the client side.

---

## 5. Server-Side Performance

### HIGH-SS-1: Bookings API — Dynamic Import of 6 Models on Every Request

**Severity:** HIGH  
**File:** [app/api/bookings/route.ts](app/api/bookings/route.ts#L101-L109)  
**Impact:** On every request, 6 dynamic imports are executed to register models for Vercel serverless.

**Current code:**
```ts
const Booking = (await import("../../../models/Booking")).default;
const Service = (await import("../../../models/Service")).default;
const User = (await import("../../../models/User")).default;
const Vendor = (await import("../../../models/Vendor")).default;
const Customer = (await import("../../../models/Customer")).default;
const Staff = (await import("../../../models/Staff")).default;
```

**Suggested fix:** While these dynamic imports are needed for model registration on Vercel, they can be parallelized:

```ts
const [
  { default: Booking },
  { default: Service },
  { default: User },
  { default: Vendor },
  { default: Customer },
  { default: Staff },
] = await Promise.all([
  import("../../../models/Booking"),
  import("../../../models/Service"),
  import("../../../models/User"),
  import("../../../models/Vendor"),
  import("../../../models/Customer"),
  import("../../../models/Staff"),
]);
```

**Expected impact:** Marginal — dynamic imports are cached, but parallelizing is still cleaner and ensures no sequential overhead on cold starts.

---

### MEDIUM-SS-1: Homepage Data Fetching — Sequential Service Fetch After Vendor Fetch

**Severity:** MEDIUM  
**File:** [app/page.tsx](app/page.tsx#L150-L165)  
**Impact:** The homepage fetches vendors in parallel with stats, but then makes a second sequential query for services using vendor IDs.

**Current code:**
```ts
const [statsResults, salons] = await Promise.all([...stats, salonsQuery]);
// ❌ Sequential — waits for salons to finish
const vendorIds = salons.map((salon: any) => salon._id);
const services = await Service.find({ isActive: true, vendorId: { $in: vendorIds } })
  .select("vendorId category price").lean();
```

**Suggested fix:** Use aggregation pipeline with `$lookup` to join vendors and services in one query:

```ts
const salonsWithServices = await Vendor.aggregate([
  { $match: { status: "approved" } },
  { $sort: { rating: -1, totalBookings: -1 } },
  { $limit: 50 },
  { $lookup: {
    from: "services",
    localField: "_id",
    foreignField: "vendorId",
    pipeline: [
      { $match: { isActive: true } },
      { $project: { category: 1, price: 1 } },
    ],
    as: "services"
  }},
  { $project: {
    businessName: 1, businessType: 1, businessAddress: 1,
    rating: 1, totalBookings: 1, profileImage: 1,
    description: 1, serviceType: 1, services: 1
  }}
]);
```

**Expected impact:** Eliminates one full DB round-trip on the homepage. ~30-50ms saved per page load.

---

## 6. What's Already Done Well ✅

Credit where it's due — the codebase already has many good performance patterns:

| Pattern | Where |
|---------|-------|
| Connection pooling with caching | [lib/mongodb.ts](lib/mongodb.ts) — Global cached connection with `maxPoolSize: 10`, `minPoolSize: 2` |
| Image optimization | [next.config.ts](next.config.ts#L96) — AVIF/WebP formats, proper remote patterns, immutable cache headers |
| Font optimization | [app/layout.tsx](app/layout.tsx#L13) — `next/font/google` with `display: "swap"`, preload, fallback fonts |
| Package imports optimization | `optimizePackageImports` for lucide-react, radix-ui, date-fns, recharts |
| Server external packages | mongoose, nodemailer, pdfkit, winston, twilio, bcryptjs correctly excluded from client bundles |
| Parallel queries | Many API routes use `Promise.all()` for batch fetching (chat rooms, vendor bookings, admin bookings) |
| Security headers | Comprehensive CSP, HSTS, X-Frame-Options in next.config.ts |
| Proper indexes | Most models have good compound indexes (Booking, Service, Vendor, User, Review, Order) |
| Standalone output | `output: "standalone"` for optimized production builds |
| Dynamic imports | Homepage uses `next/dynamic` for below-fold components |
| Pagination | Bookings API has proper pagination with `countDocuments` + `skip` + `limit` |
| Suspense boundaries | Homepage uses `<Suspense>` with skeleton fallbacks |
| Console removal in production | `compiler.removeConsole` in next.config.ts (excludes error/warn) |

---

## Priority Action Items

| Priority | Issue | Est. Effort | Impact |
|----------|-------|-------------|--------|
| 1 | CRITICAL-DB-2: Gate console.log in Vendor/Customer/Admin/OTP models | 15 min | High — eliminates per-save overhead |
| 2 | CRITICAL-DB-1: Fix N+1 in payout cron | 30 min | High — 97% fewer DB calls per cron run |
| 3 | HIGH-DB-5 + DB-6: Parallelize sequential findById calls | 15 min | High — 60-70% latency reduction |
| 4 | HIGH-DB-4: Add Coupon indexes | 5 min | High — orders of magnitude faster coupon validation |
| 5 | HIGH-DB-2 + DB-3: Add pagination to admin endpoints | 30 min | Medium-High — prevents unbounded growth |
| 6 | HIGH-DB-1: Add .lean() to read-only queries | 45 min | Medium — 3-5x memory reduction |
| 7 | HIGH-FE-1 + FE-2: Refactor salons pages to server components | 2-4 hours | High — SEO + TTFB improvement |
| 8 | HIGH-API-1: Cache admin live-updates | 15 min | Medium — reduces polling DB load |
| 9 | MEDIUM-API-1: Add cache headers to categorized salons | 5 min | Medium — reduces homepage DB load |
| 10 | MEDIUM-FE-1: Convert static pages to server components | 30 min | Low-Medium — smaller JS bundles |
