# Review System Authentication Fix

## Problem Identified

The review system was completely broken due to **authentication issues**. The APIs were using `getServerSession()` from NextAuth, but the application actually uses **JWT token-based authentication** stored in `localStorage`.

### Root Cause

1. **API Side**: Review eligibility and submission endpoints used `getServerSession()` which returned `null` because:

   - The app doesn't use NextAuth sessions
   - The app uses JWT tokens in Authorization headers
   - No token was being sent from the frontend

2. **Frontend Side**: The fetch calls to review APIs didn't include the JWT token:
   - Missing `Authorization: Bearer <token>` header
   - Token exists in `localStorage.getItem("accessToken")` but wasn't being used

### Result

- **Eligibility Check**: Always returned `canReview: false` with reason `NOT_AUTHENTICATED`
- **Review Submission**: Always failed with 401 Unauthorized
- Users with completed bookings couldn't write reviews

## Solution Implemented

### 1. Backend: Use `requireAuth` Middleware

✅ **Changed**: `/app/api/reviews/eligibility/route.ts`

- Removed `getServerSession()` from NextAuth
- Imported `requireAuth` and `AuthenticatedRequest` from `@/lib/middleware/auth`
- Wrapped handler with `requireAuth` middleware
- Access user ID via `request.user.id` (verified by middleware)

```typescript
// Before
const session = await getServerSession();
const userId = (session?.user as any)?.id;

// After
async function handleEligibilityCheck(request: AuthenticatedRequest) {
  const customerId = request.user.id; // Already authenticated
}
export const GET = requireAuth(handleEligibilityCheck);
```

✅ **Changed**: `/app/api/reviews/route.ts`

- Removed `getServerSession()` from NextAuth
- Imported `requireAuth` and `AuthenticatedRequest` from `@/lib/middleware/auth`
- Wrapped POST handler with `requireAuth` middleware
- Access user ID via `request.user.id`

```typescript
// Before
export async function POST(request: NextRequest) {
  const session = await getServerSession();
  const userId = (session?.user as any)?.id;
  if (!userId) return 401;
}

// After
async function handleCreateReview(request: AuthenticatedRequest) {
  const userId = request.user.id; // Already authenticated
}
export const POST = requireAuth(handleCreateReview);
```

### 2. Frontend: Send JWT Token in Headers

✅ **Changed**: `/app/salon/[id]/page.tsx` (Eligibility Check)

```typescript
// Before
const eligibilityResponse = await fetch(
  `/api/reviews/eligibility?salonId=${resolvedParams.id}`,
);

// After
const token = localStorage.getItem("accessToken");
const eligibilityResponse = await fetch(
  `/api/reviews/eligibility?salonId=${resolvedParams.id}`,
  {
    headers: token
      ? {
          Authorization: `Bearer ${token}`,
        }
      : {},
  },
);
```

✅ **Changed**: `/components/reviews/ReviewFormClient.tsx` (Review Submission)

```typescript
// Before
const response = await fetch("/api/reviews", {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
  },
  body: JSON.stringify({ ... }),
});

// After
const token = localStorage.getItem("accessToken");
const headers: HeadersInit = {
  "Content-Type": "application/json",
};
if (token) {
  headers["Authorization"] = `Bearer ${token}`;
}

const response = await fetch("/api/reviews", {
  method: "POST",
  headers,
  body: JSON.stringify({ ... }),
});
```

## How JWT Auth Works in This App

### Token Storage

- Access token stored in: `localStorage.getItem("accessToken")`
- Generated in: `/lib/auth.ts` with `generateAccessToken()`
- Expires: 15 minutes
- Contains: `{ id, email, phone, userType }`

### Authentication Flow

1. User logs in → JWT token generated
2. Token stored in localStorage
3. Frontend sends token in `Authorization: Bearer <token>` header
4. Backend middleware (`requireAuth`) verifies token
5. Decoded user info added to `request.user`
6. Handler accesses authenticated user via `request.user.id`

### Middleware Pattern (`lib/middleware/auth.ts`)

```typescript
export const GET = requireAuth(async (request: AuthenticatedRequest) => {
  const userId = request.user.id;
  const userType = request.user.userType;
  // ... handle request
});
```

## Testing Instructions

### 1. Verify Token Exists

Open browser console and check:

```javascript
localStorage.getItem("accessToken");
// Should return a JWT token string
```

### 2. Test Eligibility Check

1. Log in as a customer
2. Complete a booking with a salon
3. Visit the salon page
4. Open browser console
5. Look for logs:
   ```
   🔍 Fetching review eligibility
   📡 Eligibility API response { ok: true, status: 200, hasToken: true }
   ✅ Eligibility data received { canReview: true, bookingId: "..." }
   ```

### 3. Test Review Submission

1. Click "Write a Review" button
2. Fill out rating and review text
3. Submit the form
4. Check console logs:
   ```
   📝 Submitting review
   📡 API response received { ok: true, status: 200, hasToken: true }
   ✅ Review submitted successfully
   ```

### 4. Check Server Logs

Server-side logs should show:

```
🔍 Review eligibility check started { customerId: "...", userType: "customer" }
📋 Found X eligible bookings
✅ User CAN review!
```

## Files Modified

### Backend

1. `/app/api/reviews/eligibility/route.ts` - Use requireAuth middleware
2. `/app/api/reviews/route.ts` - Use requireAuth middleware for POST

### Frontend

3. `/app/salon/[id]/page.tsx` - Add Authorization header to eligibility fetch
4. `/components/reviews/ReviewFormClient.tsx` - Add Authorization header to review submission

## Expected Behavior After Fix

✅ **Authenticated Users**:

- Eligibility API returns correct result based on bookings
- Can write reviews for completed bookings
- Proper error messages if already reviewed

✅ **Unauthenticated Users**:

- Eligibility API returns 401 with "Access token required"
- Review form doesn't appear
- Prompted to log in

✅ **Debug Panel Shows**:

- ✅ Can Review: YES
- 📝 Booking ID: [valid ID]
- ✅ Show Form: YES

## Related Documentation

- JWT Auth Implementation: `/lib/auth.ts`
- Auth Middleware: `/lib/middleware/auth.ts`
- Review System: `REVIEW_SYSTEM.md`
- Previous Fixes: `REVIEW_SYSTEM_FIX_FINAL.md`

## Prevention

To prevent similar issues in the future:

1. **Always use `requireAuth` middleware** for authenticated API routes
2. **Always send JWT token** in fetch calls from frontend
3. **Check token exists** before making authenticated requests
4. **Test with browser console** to verify token and API responses
5. **Follow existing patterns** - check other API routes for auth examples

## Next Steps

1. **Test the fix**: Log in and try writing a review
2. **Monitor logs**: Check both client and server console for auth issues
3. **Verify token**: Ensure accessToken exists in localStorage
4. **Check network tab**: Verify Authorization header is sent
5. **Review flow**: Complete booking → Check eligibility → Write review → Success!
