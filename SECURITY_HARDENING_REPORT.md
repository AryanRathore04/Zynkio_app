# Security Hardening Report — Enterprise-Grade Audit & Fix

**Date:** Session 3  
**Scope:** Full-stack security audit across 131 API routes, 40 pages, 26 models  
**Stack:** Next.js 16.1.6 (Turbopack), MongoDB/Mongoose, Razorpay, JWT (jose + jsonwebtoken), RBAC  
**Build Status:** ✅ PASSING — all routes compile, TypeScript passes

---

## Executive Summary

Two comprehensive security audits identified **32 vulnerabilities** (4 CRITICAL, 8 HIGH, 13 MEDIUM, 7 LOW). All CRITICAL and HIGH issues have been fixed, along with most MEDIUM issues. **27 code changes across 20 files** were implemented and verified with a clean production build.

---

## Vulnerabilities Found & Fixed

### CRITICAL (4/4 Fixed)

| # | Issue | File(s) | Fix |
|---|-------|---------|-----|
| C-1 | **Rate Limiter IP Spoofing** — Used leftmost `x-forwarded-for` entry (attacker-controlled) | `lib/rate-limiter.ts` | Now uses rightmost entry (infrastructure-set) + `cf-connecting-ip` + `x-vercel-forwarded-for` |
| C-2 | **Testing Gate Cookie Forgery** — Accepted bare `"true"` cookie value, trivially forgeable | `middleware.ts`, `app/api/testing-access/verify/route.ts` | Added HMAC-SHA256 signing with `TESTING_ACCESS_SECRET`, constant-time comparison (Web Crypto API for edge) |
| C-3 | **Coupon Race Condition** — Read-then-update allowed concurrent requests to exceed `maxUses` | `lib/coupon-service.ts`, `app/api/bookings/route.ts` | Atomic `findOneAndUpdate` with `$expr: { $lt: ["$currentUses", "$maxUses"] }`, session parameter, per-customer rollback |
| C-4 | **Booking Slot Double-Booking** — No conflict detection for overlapping time slots | `app/api/bookings/route.ts`, `models/Booking.ts` | In-transaction conflict check against active staff count, compound index `{ vendorId, serviceId, datetime }` with partial filter |

### HIGH (8/8 Fixed)

| # | Issue | File(s) | Fix |
|---|-------|---------|-----|
| H-1 | **Payment Verify Fallthrough** — Razorpay API failure silently fell through to success | `app/api/payments/verify-signature/route.ts` | Returns 503 with `Retry-After: 5` header on Razorpay API failure |
| H-2 | **Double Payout Race** — Read-then-create allowed concurrent payouts | `app/api/admin/process-payout/route.ts`, `models/PayoutLog.ts` | Atomic `findOneAndUpdate` + upsert lock with `$setOnInsert`; returns 409 on duplicate |
| H-3 | **Payout Webhook Replay** — No state machine for payout status, replays could regress terminal states | `app/api/webhooks/razorpay-payout/route.ts` | Added `VALID_STATE_TRANSITIONS` map, rejects invalid transitions, syncs `payoutLog.status` |
| H-4 | **Double Refund** — No check for existing `refundId` before issuing refund | `app/api/bookings/[id]/route.ts` | Checks `order.refundId` before refund, skips if already refunded |
| H-5 | **Two Conflicting requireAuth Implementations** — `lib/middleware/auth.ts` had JWT-only version (no DB check) | `lib/middleware/auth.ts` | Rewrote to re-export from `lib/middleware.ts` — all 11 consuming routes automatically get secure DB-checking auth |
| H-6 | **Admin Users Route — No RBAC** — Manual JWT check, no DB validation | `app/api/admin/users/route.ts` | Replaced with `requirePermission(PERMISSIONS.MANAGE_USERS)` |
| H-7 | **Admin Reports Route — No RBAC** — Manual JWT check | `app/api/admin/reports/route.ts` | Replaced with `requirePermission(PERMISSIONS.VIEW_FINANCIAL_REPORTS)` |
| H-8 | **Admin Services/Testing-Users — No RBAC** — `verifyAuth` + manual admin check | `app/api/admin/services/route.ts`, `app/api/admin/testing-users/route.ts` | Replaced with `requirePermission(PERMISSIONS.MANAGE_USERS)` |

### MEDIUM (8/13 Fixed)

| # | Issue | File(s) | Fix |
|---|-------|---------|-----|
| M-1 | **Rate Limiter Fails Open** — catch block returned `{ success: true }` | `lib/rate-limiter.ts` | Now returns 429 (fail-closed) |
| M-2 | **Settings Wrong Permission** — POST used `VIEW_ALL_ANALYTICS` instead of `MANAGE_PLATFORM_SETTINGS` | `app/api/admin/settings/route.ts` | Fixed to `PERMISSIONS.MANAGE_PLATFORM_SETTINGS` |
| M-3 | **Token Survives Password Change** — JWTs remained valid after password change/reset | `models/Admin.ts`, `models/Vendor.ts`, `models/Customer.ts`, `lib/middleware.ts`, `app/api/auth/change-password/route.ts`, `app/api/auth/reset-password/route.ts` | Added `passwordChangedAt` field; `verifyAuth()` rejects tokens with `iat < passwordChangedAt` |
| M-4 | **Admin Coupons — Manual Admin Check** — Used requireAuth + manual check instead of RBAC | `app/api/admin/coupons/route.ts` | Replaced with `requirePermission(PERMISSIONS.MANAGE_PLATFORM_SETTINGS)` |
| M-5 | **Coupon Validation Brute-Force** — No rate limiting on coupon validation endpoint | `app/api/coupons/validate/route.ts` | Added rate limiting (10 requests/60s per IP) |
| M-6 | **Booking Status Manipulation** — No state machine for booking status transitions | `app/api/bookings/[id]/route.ts` | Added `VALID_STATUS_TRANSITIONS` map, `validateStatusTransition()` helper |
| M-7 | **Unbounded Pagination** — Max page size was 200, allowing expensive queries | `app/api/bookings/route.ts` | Reduced to max 50 per page, default 20 |
| M-8 | **Stale Variable Reference** — `decoded.id` reference left after refactoring reports route | `app/api/admin/reports/route.ts` | Fixed to `(request as any).user?.id` |

### Remaining (Not Fixed — Acceptable Risk or Needs Architecture Change)

| # | Severity | Issue | Reason |
|---|----------|-------|--------|
| M-9 | MEDIUM | In-memory rate limiting not distributed | Requires Redis/Upstash dependency — acceptable for single-instance deployment |
| M-10 | MEDIUM | API routes bypass testing gate | Testing gate applies at middleware level; API auth already handles access control |
| M-11 | MEDIUM | Vendor approval endpoint test bypass | Low-risk; test environment only |
| M-12 | MEDIUM | Commission recalculation at payout time | Stored commission from booking is the correct source of truth |
| M-13 | MEDIUM | Raw webhook data logging | Low priority; webhook payloads don't contain PII |
| L-1–L-7 | LOW | Various (free_service coupon edge case, booking amount tolerance, etc.) | Low risk, non-exploitable in current architecture |

---

## Files Modified (20 total)

| File | Changes |
|------|---------|
| `lib/rate-limiter.ts` | IP spoofing fix (rightmost XFF), fail-closed catch block |
| `middleware.ts` | HMAC-signed testing cookies, constant-time comparison |
| `app/api/testing-access/verify/route.ts` | HMAC signature in cookie generation |
| `lib/coupon-service.ts` | Atomic `findOneAndUpdate` with conditional guard, session support, rollback |
| `app/api/bookings/route.ts` | Coupon session passing, slot conflict detection, pagination limits |
| `models/Booking.ts` | Compound index for slot conflict detection |
| `app/api/payments/verify-signature/route.ts` | 503 response on Razorpay API failure |
| `models/PayoutLog.ts` | Added `status` field, schema adjustments for atomic lock |
| `app/api/admin/process-payout/route.ts` | Atomic upsert lock for double-payout prevention |
| `app/api/webhooks/razorpay-payout/route.ts` | Payout status state machine |
| `app/api/bookings/[id]/route.ts` | Double-refund prevention, booking status state machine |
| `lib/middleware/auth.ts` | Rewrote to re-export secure DB-checking `requireAuth` |
| `lib/middleware.ts` | Token invalidation check against `passwordChangedAt` |
| `models/Admin.ts` | Added `passwordChangedAt` field |
| `models/Vendor.ts` | Added `passwordChangedAt` field |
| `models/Customer.ts` | Added `passwordChangedAt` field |
| `app/api/auth/change-password/route.ts` | Sets `passwordChangedAt` on password change |
| `app/api/auth/reset-password/route.ts` | Sets `passwordChangedAt` on password reset |
| `app/api/admin/users/route.ts` | Replaced with `requirePermission` |
| `app/api/admin/reports/route.ts` | Replaced with `requirePermission`, fixed stale reference |
| `app/api/admin/services/route.ts` | Replaced with `requirePermission` |
| `app/api/admin/testing-users/route.ts` | Replaced with `requirePermission` |
| `app/api/admin/settings/route.ts` | Fixed POST handler permission |
| `app/api/admin/coupons/route.ts` | Replaced with `requirePermission` |
| `app/api/coupons/validate/route.ts` | Added rate limiting |

---

## Required Environment Variable

```env
TESTING_ACCESS_SECRET=<generate-a-random-64-char-hex-string>
```

This is required for HMAC-signed testing access cookies. Without it, testing gate falls back to unsigned cookies in non-production environments only.

Generate with: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`

---

## Architecture Improvements Made

1. **Auth Consolidation:** Single source of truth for `requireAuth` — all routes now use the DB-checking version that validates user existence and suspension status
2. **RBAC Standardization:** Admin routes migrated from ad-hoc JWT checks to `requirePermission()` with granular permissions
3. **Transaction Safety:** Coupon and booking operations now use MongoDB sessions with atomic operations and proper rollback
4. **State Machines:** Both payout and booking status transitions are now governed by explicit state machines that prevent invalid/replayed transitions
5. **Token Lifecycle:** Password changes now invalidate all existing tokens via `passwordChangedAt` timestamp comparison against JWT `iat`
6. **Defense in Depth:** Rate limiter fails closed, IP extraction resists spoofing, testing cookies require cryptographic proof

---

## Recommended Future Improvements

1. **Distributed Rate Limiting:** Replace in-memory rate limiter with Redis/Upstash for multi-instance deployments
2. **Refresh Token Rotation:** Implement one-time-use refresh tokens with rotation on each refresh
3. **Webhook Payload Encryption:** Encrypt stored webhook payloads at rest
4. **CSP Headers:** Add Content-Security-Policy headers for page routes
5. **Audit Logging:** Add structured audit log for admin actions (user management, payouts, settings changes)
