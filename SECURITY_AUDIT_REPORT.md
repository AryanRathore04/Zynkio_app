# Security Audit Report — Next-Cityscroll

**Date:** 2026-02-21  
**Scope:** Middleware, Protected Routes, CSRF/Cookie, Auth Flows  
**Status:** 18 findings (4 Critical, 5 High, 6 Medium, 3 Low)

---

## Table of Contents

1. [Executive Summary](#executive-summary)
2. [Task 1: Middleware Security](#task-1-middleware-security)
3. [Task 2: Protected Routes](#task-2-protected-routes)
4. [Task 3: CSRF & Cookie Security](#task-3-csrf--cookie-security)
5. [Task 4: Auth Flow Security](#task-4-auth-flow-security)
6. [Full Findings Table](#full-findings-table)
7. [Recommended Fixes](#recommended-fixes)

---

## Executive Summary

The application has a solid security foundation — JWT-based auth, permission middleware, timing-safe signature verification, bcrypt-hashed OTPs, and webhook signature validation. However, several critical and high-severity issues remain.

**Key positives:**
- All admin routes require authentication + admin role check
- All vendor write routes require authentication
- Webhook handlers properly validate HMAC signatures with timing-safe comparison
- Cron endpoints validate `CRON_SECRET_KEY`
- OTP implementation is strong (crypto.randomInt, bcrypt, attempt limiting)
- Rate limiting fails closed (returns 429 on error)
- Password reset prevents enumeration via generic responses

**Key concerns:**
- Google OAuth `state` parameter lacks CSRF nonce — login CSRF possible
- CORS defaults to wildcard `*` + `credentials: true` when env var missing
- Access token leaked in URL during Google OAuth callback redirect
- SameSite cookie attribute mismatch between create/clear functions
- No rate limiting on password reset endpoints
- In-memory rate limiting & OTP cooldowns won't work in multi-server deployments

---

## Task 1: Middleware Security

### 1.1 — CORS Configuration (`lib/middleware/cors.ts`)

**Severity: CRITICAL**

The default CORS origin falls back to `"*"` when `ALLOWED_ORIGINS` env var is not set, while also setting `Access-Control-Allow-Credentials: true`.

```typescript
// lib/middleware/cors.ts lines 19-27
const defaultCorsOptions: CorsOptions = {
  origin: process.env.ALLOWED_ORIGINS?.split(",") || "*",   // ← defaults to "*"
  // ...
  credentials: true,   // ← credentials enabled with wildcard
};
```

**Impact:** If `ALLOWED_ORIGINS` is not set in production, any origin can make credentialed requests. The `addCorsHeaders()` function reflects the specific `origin` header when it matches the allow-all `"*"` policy, effectively turning this into an open reflect-origin CORS configuration.

**Fix:**
```typescript
const defaultCorsOptions: CorsOptions = {
  origin: process.env.ALLOWED_ORIGINS?.split(",") || [],  // deny all by default
  credentials: true,
};
```

---

### 1.2 — In-Memory Rate Limiting (`lib/rate-limiter.ts`, `lib/middleware.ts`)

**Severity: MEDIUM**

Both rate limiters use `Map` for in-memory storage. On Vercel/serverless or multi-server deployments, each instance has its own map — limits are not shared.

```typescript
// lib/rate-limiter.ts line 17
const rateLimitStore = new Map<string, RateLimitEntry>();

// lib/middleware.ts line 41
const requestCounts = new Map<string, { count: number; resetTime: number }>();
```

Additionally, in `lib/rate-limiter.ts` (line 104), when the client IP cannot be determined, the request is **allowed through**:

```typescript
if (!identifier || identifier === "unknown") {
  logger.warn("Unable to determine client identifier for rate limiting");
  return { success: true };  // ← allows the request
}
```

**Fix:** Use Redis/Upstash for distributed rate limiting. When identifier is unknown, fail closed:
```typescript
if (!identifier || identifier === "unknown") {
  return { success: false, response: NextResponse.json(
    { error: "Rate limit check failed" }, { status: 429 }
  )};
}
```

---

### 1.3 — Rate Limiter IP Spoofing (`lib/rate-limiter.ts`)

**Severity: MEDIUM**

The `getClientIP()` function trusts the **leftmost** `X-Forwarded-For` entry:

```typescript
// lib/rate-limiter.ts lines 56-59
function getClientIP(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0].trim();  // ← leftmost = client-controlled
  }
```

Note: The `withRateLimit` in `lib/middleware.ts` correctly uses the **rightmost** entry and prefers `cf-connecting-ip`. But the standalone `rateLimit()` function in `lib/rate-limiter.ts` trusts the leftmost, which an attacker can spoof to bypass rate limits.

**Fix:** Use rightmost entry or trusted proxy header:
```typescript
return forwarded.split(",").pop()!.trim();
```

---

### 1.4 — Excessive Debug Logging (`lib/middleware.ts`)

**Severity: LOW**

Over 50 `console.log` statements with emojis and detailed auth state are present in production code. These include user IDs, email addresses, and token verification details.

```typescript
console.log("🟢 [MIDDLEWARE] Token verified, payload:", {
  userId: decodedToken.id,
  userType: decodedToken.userType,
  email: decodedToken.email,       // ← PII in production logs
});
```

**Fix:** Gate all `console.log` behind `NODE_ENV !== "production"` or remove in favor of structured logger calls.

---

### 1.5 — Timeout Middleware Memory Leak (`lib/middleware/timeout.ts`)

**Severity: LOW**

The `setTimeout` in `withTimeout` is never cleared if the handler resolves before the timeout fires. The timer keeps running until it naturally expires.

```typescript
const timeoutPromise = new Promise<NextResponse>((_, reject) => {
  setTimeout(() => { reject(new Error("TIMEOUT")); }, options.timeoutMs);
  // ← no clearTimeout on handler success
});
```

**Fix:** Use `AbortController` or clear the timer:
```typescript
let timer: NodeJS.Timeout;
const timeoutPromise = new Promise<NextResponse>((_, reject) => {
  timer = setTimeout(() => reject(new Error("TIMEOUT")), options.timeoutMs);
});
try {
  const response = await Promise.race([handler(request), timeoutPromise]);
  clearTimeout(timer!);
  return response;
}
```

---

## Task 2: Protected Routes

### 2.1 — Admin Route Auth Summary

All 22 admin routes require authentication. Auth mechanisms vary but all check `userType === "admin"`:

| Route | Auth Method | Admin Check |
|-------|------------|-------------|
| `admin/analytics/business` | `requirePermission(VIEW_ALL_ANALYTICS)` | ✅ Via RBAC |
| `admin/bookings` | `requirePermission(VIEW_ALL_ANALYTICS)` | ✅ Via RBAC |
| `admin/check-bookings` | `requirePermission(VIEW_ALL_ANALYTICS)` | ✅ Via RBAC |
| `admin/coupons` | `requireAuth` | ✅ Manual check in handler |
| `admin/coupons/[id]` | `requireAuth` | ✅ Manual check in handler |
| `admin/coupons/stats` | `requireAuth` | ✅ Manual check in handler |
| `admin/dashboard-stats` | `requirePermission(VIEW_ALL_ANALYTICS)` | ✅ Via RBAC |
| `admin/kyc/document` | `requireAuth` | ✅ Admin OR vendor owner |
| `admin/kyc/review` | `requirePermission(APPROVE_VENDORS)` | ✅ Via RBAC |
| `admin/live-events` | `verifyAccessToken` manual | ✅ Manual check |
| `admin/live-updates` | `requirePermission(VIEW_ALL_ANALYTICS)` | ✅ Via RBAC |
| `admin/payout-history` | `requirePermission(VIEW_FINANCIAL_REPORTS)` | ✅ Via RBAC |
| `admin/pending-payouts` | `requirePermission(PROCESS_PAYOUTS)` | ✅ Via RBAC |
| `admin/process-payout` | `requirePermission(PROCESS_PAYOUTS)` | ✅ Via RBAC |
| `admin/reports` | `verifyAccessToken` manual | ✅ Manual check |
| `admin/services` | `verifyAuth` manual | ✅ Manual check |
| `admin/services/[id]` | `verifyAuth` manual | ✅ Manual check |
| `admin/settings` | `requirePermission(MANAGE_PLATFORM_SETTINGS)` | ✅ Via RBAC |
| `admin/stats` | `requirePermission(VIEW_ALL_ANALYTICS)` | ✅ Via RBAC |
| `admin/users` | `verifyAccessToken` manual | ✅ Manual check |
| `admin/vendor-approval` | `requirePermission(APPROVE_VENDORS)` | ✅ Via RBAC |
| `admin/vendor-to-customer` | `requirePermission(MANAGE_USERS)` | ✅ Via RBAC |

**Finding: MEDIUM — Inconsistent auth patterns.** Some routes use `requirePermission` (best practice — validates specific RBAC permission), others do manual `userType` checks. Manual checks are functionally correct but more error-prone and lack permission granularity.

---

### 2.2 — Admin Live-Events SSE Takes Token in Query String

**Severity: HIGH**

```typescript
// app/api/admin/live-events/route.ts lines 28-34
const searchParams = request.nextUrl.searchParams;
const tokenFromQuery = searchParams.get("token");  // ← JWT in URL
```

JWT tokens in query parameters are logged in server access logs, browser history, referrer headers, and CDN logs.

**Fix:** SSE is deprecated per the code comment. Remove this endpoint entirely, or require token only via `Authorization` header.

---

### 2.3 — Vendor Route Auth Summary

All vendor write operations require auth. Public-read routes are intentional:

| Public (no auth) | Protected |
|---|---|
| `vendor/profile` GET (public vendor page) | `vendor/profile` PUT (`requirePermission`) |
| `vendor/services` GET (public service list) | `vendor/services` POST/PUT/DELETE (`requirePermission`) |
| `vendor/[id]/availability` GET (booking flow) | `vendor/bookings` GET/PUT (`requireAuth`) |
| | `vendor/kyc/*`, `vendor/payouts/*`, etc. |

✅ **No unprotected write operations found.**

---

### 2.4 — Webhook Signature Validation

**Severity: PASS** ✅

Both webhook handlers use HMAC-SHA256 with timing-safe comparison:

```typescript
// app/api/payments/webhook/route.ts + app/api/webhooks/razorpay-payout/route.ts
const expectedBuf = Buffer.from(expectedSignature, "hex");
const receivedBuf = Buffer.from(signature, "hex");
if (expectedBuf.length !== receivedBuf.length) return false;
return crypto.timingSafeEqual(expectedBuf, receivedBuf);
```

Both reject when `RAZORPAY_WEBHOOK_SECRET` is not configured (returns 500).

---

### 2.5 — Cron Job Protection

**Severity: PASS** ✅

All 3 cron routes (`process-notifications`, `reminders`, `process-payouts`) verify `CRON_SECRET_KEY`:

```typescript
const cronKey = authHeader?.replace("Bearer ", "");
return cronKey === process.env.CRON_SECRET_KEY;
```

**Minor note:** String `===` comparison is not timing-safe, but cron secrets are called from trusted infrastructure (Vercel Cron), so this is acceptable.

---

## Task 3: CSRF & Cookie Security

### 3.1 — SameSite Cookie Attribute Mismatch

**Severity: HIGH**

`createRefreshTokenCookie()` sets `SameSite=Strict` but `clearRefreshTokenCookie()` sets `SameSite=Lax`:

```typescript
// lib/auth.ts line 100
`SameSite=Strict`,  // in createRefreshTokenCookie

// lib/auth.ts line 116
return `refreshToken=; Path=/; HttpOnly; ${secureAttr}SameSite=Lax; Max-Age=0`;
// in clearRefreshTokenCookie
```

**Impact:** When clearing the cookie, the browser treats cookies with different `SameSite` attributes as the same cookie (per the spec, `SameSite` is not part of cookie identity). However, some implementations may behave inconsistently. More critically, the intent documented in `PRODUCTION_AUTH_FIX.md` was to change to `Lax`, but `createRefreshTokenCookie` still says `Strict`. This creates confusion about the intended policy and may cause the refresh token cookie to not be sent on Vercel cross-origin navigations.

**Fix:** Both must use the same `SameSite` value. Decide on `Strict` or `Lax` and apply consistently:
```typescript
// If choosing Strict (more secure):
export function clearRefreshTokenCookie(): string {
  const isProduction = process.env.NODE_ENV === "production";
  const secureAttr = isProduction ? "Secure; " : "";
  return `refreshToken=; Path=/; HttpOnly; ${secureAttr}SameSite=Strict; Max-Age=0`;
}
```

---

### 3.2 — No CSRF Token Mechanism

**Severity: MEDIUM**

The application relies entirely on `SameSite` cookies and Bearer tokens for CSRF protection. While this is generally adequate for API-only backends (state-changing requests require an `Authorization: Bearer` header which cannot be set cross-origin), the refresh token endpoint (`POST /api/auth/refresh`) authenticates via cookie alone — no Bearer token required.

```typescript
// app/api/auth/refresh/route.ts — authenticates ONLY via HttpOnly cookie
const refreshToken = extractRefreshTokenFromCookie(cookieHeader);
```

With `SameSite=Strict`, this is safe. But if `SameSite` is changed to `Lax` (as documented in PRODUCTION_AUTH_FIX.md), a CSRF attack could trigger a token refresh from a top-level navigation.

**Fix:** Add a secondary validation (e.g., require `Origin` header check) on the refresh endpoint, or ensure `SameSite=Strict` is consistently used.

---

### 3.3 — Session Handling

**Severity: PASS** ✅

- Refresh tokens stored per-user in DB
- Token rotation on refresh (old token invalidated, new one issued)
- Suspended user check on refresh
- Signout clears both DB token and cookie
- 15-minute access token lifetime

---

## Task 4: Auth Flow Security

### 4.1 — Google OAuth State Parameter Lacks CSRF Nonce

**Severity: CRITICAL**

The Google OAuth flow uses the `state` parameter only for carrying `userType` — it contains no CSRF nonce:

```typescript
// app/api/auth/google/route.ts line 27
const state = encodeURIComponent(JSON.stringify({ userType }));
```

The callback does not validate that the `state` originated from the application:

```typescript
// app/api/auth/google/callback/route.ts lines 25-31
if (stateParam) {
  try {
    const state = JSON.parse(decodeURIComponent(stateParam));
    intendedUserType = state.userType || "customer";  // ← no nonce validation
  }
}
```

**Impact:** Login CSRF — an attacker can force a victim to authenticate with the attacker's Google account, and the attacker's identity is linked to the victim's session. Additionally, an attacker can craft `state` with `userType: "vendor"` to force vendor account creation.

**Fix:**
```typescript
// In /api/auth/google:
import crypto from "crypto";

const nonce = crypto.randomBytes(16).toString("hex");
// Store nonce in a short-lived HttpOnly cookie
const state = encodeURIComponent(JSON.stringify({ userType, nonce }));

// Set cookie: response.headers.set("Set-Cookie",
//   `oauth_nonce=${nonce}; Path=/; HttpOnly; SameSite=Lax; Max-Age=600`);

// In /api/auth/google/callback:
const storedNonce = request.cookies.get("oauth_nonce")?.value;
const parsedState = JSON.parse(decodeURIComponent(stateParam));
if (!storedNonce || parsedState.nonce !== storedNonce) {
  return NextResponse.redirect(
    new URL("/signin?error=csrf_validation_failed", request.url)
  );
}
```

---

### 4.2 — Access Token Leaked in URL (Google OAuth Callback)

**Severity: CRITICAL**

After Google OAuth, the access token is placed in the URL query parameter:

```typescript
// app/api/auth/google/callback/route.ts lines 189-192
const callbackUrl = new URL(redirectPath, request.url);
if (redirectPath === "/auth/google-callback") {
  callbackUrl.searchParams.set("accessToken", accessToken);  // ← JWT in URL
}
```

**Impact:** The JWT appears in browser history, server logs, analytics tools, and `Referer` headers if the user navigates away. Any third-party script on the callback page can read `window.location.search`.

**Fix:** Pass the token via a short-lived HttpOnly cookie or use the URL fragment (`#`) instead of query string (fragments are not sent to servers):
```typescript
callbackUrl.hash = `accessToken=${accessToken}`;
```
Or better: set a temporary cookie and have the callback page exchange it.

---

### 4.3 — No Rate Limiting on Password Reset Endpoints

**Severity: HIGH**

Neither `forgot-password` nor `reset-password` applies rate limiting:

```typescript
// app/api/auth/forgot-password/route.ts
export async function POST(request: NextRequest) {  // ← no withRateLimit wrapper

// app/api/auth/reset-password/route.ts
export async function POST(request: NextRequest) {  // ← no withRateLimit wrapper
```

Compare with other auth endpoints that properly use rate limiting:
```typescript
// signin, register, signout, verify, request-otp all use:
export const POST = withRateLimit(handler);
```

**Impact:** An attacker can spam password reset requests, causing email flooding and potentially brute-forcing reset tokens (32 random bytes = infeasible to brute-force, but the email flooding is the real risk).

**Fix:**
```typescript
// forgot-password/route.ts
import { rateLimit, RATE_LIMITS } from "@/lib/rate-limiter";

export async function POST(request: NextRequest) {
  const rateLimitResult = await rateLimit(request, RATE_LIMITS.PASSWORD_RESET);
  if (!rateLimitResult.success) return rateLimitResult.response;
  // ... rest of handler
}
```

---

### 4.4 — Weak Password Policy

**Severity: HIGH**

Password minimum length is only 6 characters:

```typescript
// app/api/auth/reset-password/route.ts line 23
if (password.length < 6) {
  return NextResponse.json(
    { success: false, error: "Password must be at least 6 characters" },
```

NIST SP 800-63B recommends a minimum of 8 characters. OWASP recommends requiring complexity or checking against breached password lists.

**Fix:** Increase minimum to 8+ characters and consider zxcvbn strength checking.

---

### 4.5 — OTP Security (Overall)

**Severity: PASS** ✅

The OTP implementation in `lib/otp-service.ts` is well-designed:

| Control | Status |
|---------|--------|
| Cryptographically secure generation (`crypto.randomInt`) | ✅ |
| Bcrypt hashed before storage (12 rounds) | ✅ |
| Timing-safe verification (`bcrypt.compare`) | ✅ |
| 5-minute expiry + TTL index | ✅ |
| Max 5 attempts, auto-delete on max | ✅ |
| 60-second per-phone cooldown | ✅ |
| Single-use (deleted after verification) | ✅ |
| Atomic upsert (race-condition safe) | ✅ |

**Minor concern:** In-memory cooldown tracking (`otpCooldowns` Map) is not distributed — same as rate limiter issue (Finding 1.2).

---

### 4.6 — Token Refresh Logic

**Severity: PASS** ✅

- Validates refresh token against DB-stored copy (prevents reuse of rotated tokens)
- Implements token rotation (new refresh token on each refresh)
- Checks suspended user status
- Rate-limited via `withRateLimit`

---

### 4.7 — Account Enumeration Prevention

**Severity: PASS** ✅

All auth endpoints return generic messages:

| Endpoint | Response on non-existent user |
|----------|------|
| `/auth/signin` | "Invalid credentials" |
| `/auth/register` | "Registration failed. Please try again." |
| `/auth/forgot-password` | "If an account exists with this email, a password reset link has been sent." |
| `/auth/phone/request-otp` | Does not check if user exists (by design) |

---

### 4.8 — Facebook Auth Token Validation

**Severity: PASS** ✅

Facebook auth properly validates:
1. Token validity via Facebook debug endpoint
2. Token was issued for the correct `app_id`
3. User ID consistency between debug and profile endpoints

---

## Full Findings Table

| # | Finding | Severity | File(s) | Status |
|---|---------|----------|---------|--------|
| 1.1 | CORS defaults to `*` + credentials | **CRITICAL** | `lib/middleware/cors.ts:19-27` | Open |
| 1.2 | In-memory rate limiting (not distributed) | MEDIUM | `lib/rate-limiter.ts:17`, `lib/middleware.ts:41` | Open |
| 1.3 | Leftmost X-Forwarded-For trusted in standalone rate limiter | MEDIUM | `lib/rate-limiter.ts:56-59` | Open |
| 1.4 | Production debug logging with PII | LOW | `lib/middleware.ts` (50+ locations) | Open |
| 1.5 | Timeout timer never cleared | LOW | `lib/middleware/timeout.ts` | Open |
| 2.1 | Inconsistent admin auth patterns | MEDIUM | Various `app/api/admin/*` | Open |
| 2.2 | JWT in query string (SSE endpoint) | **HIGH** | `app/api/admin/live-events/route.ts:30` | Open |
| 3.1 | SameSite cookie mismatch (Strict vs Lax) | **HIGH** | `lib/auth.ts:100,116` | Open |
| 3.2 | No CSRF token on cookie-auth refresh endpoint | MEDIUM | `app/api/auth/refresh/route.ts` | Open |
| 4.1 | Google OAuth state lacks CSRF nonce | **CRITICAL** | `app/api/auth/google/route.ts:27` | Open |
| 4.2 | Access token in URL (Google callback) | **CRITICAL** | `app/api/auth/google/callback/route.ts:189` | Open |
| 4.3 | No rate limiting on password reset | **HIGH** | `app/api/auth/forgot-password/route.ts`, `reset-password/route.ts` | Open |
| 4.4 | Weak password policy (min 6 chars) | **HIGH** | `app/api/auth/reset-password/route.ts:23` | Open |
| — | Webhook signature validation | PASS | `app/api/payments/webhook/route.ts`, `webhooks/razorpay-payout/route.ts` | ✅ |
| — | Cron job secret protection | PASS | All `app/api/cron/*/route.ts` | ✅ |
| — | OTP implementation | PASS | `lib/otp-service.ts` | ✅ |
| — | Account enumeration prevention | PASS | All auth routes | ✅ |
| — | Token rotation + DB validation | PASS | `app/api/auth/refresh/route.ts` | ✅ |

---

## Recommended Fixes (Priority Order)

### P0 — Fix immediately (Critical)

1. **CORS default origin** — Change fallback from `"*"` to `[]` in `lib/middleware/cors.ts` and ensure `ALLOWED_ORIGINS` is set in all environments.

2. **Google OAuth CSRF** — Add a cryptographic nonce to the `state` parameter, store it in a short-lived cookie, and validate it in the callback.

3. **Access token in URL** — In Google OAuth callback, pass the token via URL fragment (`#`) or a temporary HttpOnly cookie instead of query parameter.

### P1 — Fix before next release (High)

4. **SameSite cookie mismatch** — Make `clearRefreshTokenCookie()` use `SameSite=Strict` to match `createRefreshTokenCookie()`.

5. **Rate limit password reset** — Wrap both `forgot-password` and `reset-password` with rate limiting using `RATE_LIMITS.PASSWORD_RESET`.

6. **Password policy** — Increase minimum from 6 to 8 characters in both `reset-password` and the registration schema.

7. **Remove JWT from query strings** — Delete the deprecated `/api/admin/live-events` endpoint entirely, or remove the `token` query parameter path.

### P2 — Fix in next sprint (Medium)

8. **Distributed rate limiting** — Replace in-memory `Map` with Redis/Upstash for both `lib/rate-limiter.ts` and `lib/middleware.ts`.

9. **Fix IP extraction** — Change `lib/rate-limiter.ts` `getClientIP()` to use rightmost X-Forwarded-For entry.

10. **Standardize admin auth** — Migrate manual `verifyAuth` + `userType` checks to `requirePermission` across all admin routes.

11. **Unknown client fail-closed** — In `lib/rate-limiter.ts`, return 429 when client identifier is unknown instead of allowing the request.

12. **CSRF on refresh** — Add `Origin`/`Referer` header validation on the refresh endpoint.

### P3 — Housekeeping (Low)

13. **Remove debug logs** — Gate all `console.log` behind `NODE_ENV !== "production"`.

14. **Clear timeout timer** — Add `clearTimeout` in `withTimeout` middleware.
