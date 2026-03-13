# Phone-Based OTP Authentication Implementation

## Overview

This implementation adds **secure phone-based OTP authentication** to the existing email/password authentication system. Users can now authenticate using either method, or link both to their account.

---

## 🎯 Features

### Dual Authentication Support

- ✅ **Email + Password** authentication (existing)
- ✅ **Phone + OTP** authentication (new)
- ✅ **Account Linking** - Users can link phone to email accounts
- ✅ **Backward Compatible** - Existing users unaffected

### Security Features

- ✅ Cryptographically secure OTP generation (`crypto.randomInt()`)
- ✅ OTP hashing with bcrypt (12 rounds) before storage
- ✅ Constant-time OTP comparison (timing-safe)
- ✅ Single-use OTPs (auto-deleted after verification)
- ✅ Auto-expiry (5 minutes with MongoDB TTL index)
- ✅ Rate limiting by IP address
- ✅ Cooldown enforcement (60 seconds between OTP requests)
- ✅ Max 5 verification attempts per OTP
- ✅ Generic error messages (prevents user enumeration)
- ✅ Separate OTP collection (never stored in User model)
- ✅ SMS abstraction layer (easily switch providers)

---

## 📁 Files Created/Modified

### New Files Created

#### Models

- `models/OTP.ts` - OTP storage with TTL index

#### Libraries

- `lib/otp-service.ts` - OTP generation, hashing, verification, cooldown
- `lib/sms-service.ts` - SMS provider abstraction (Twilio ready)

#### API Endpoints

- `app/api/auth/phone/request-otp/route.ts` - Request OTP endpoint
- `app/api/auth/phone/verify-otp/route.ts` - Verify OTP & sign in/up endpoint
- `app/api/auth/profile/link-phone/route.ts` - Link phone to existing account

### Modified Files

#### User Model

- `models/User.ts`
  - Made `email` optional with sparse unique index
  - Made `password` optional
  - Made `phone` unique with sparse index
  - Added validation: At least one of email/phone required
  - Added validation: Email users must have password

#### Authentication

- `lib/auth.ts`
  - Updated `JWTPayload` interface (email/phone optional)
  - Updated `AuthenticatedRequest` interface
  - Updated `requireAuth` middleware

#### Existing Auth Endpoints

- `app/api/auth/signin/route.ts` - Include phone in JWT payload
- `app/api/auth/register/route.ts` - Include phone in JWT payload

#### User Utilities

- `lib/user-model-utils.ts`
  - Added `findUserByPhone()` function
  - Added `phoneExists()` function

---

## 🔐 Security Architecture

### OTP Lifecycle

```
1. User requests OTP
   ↓
2. Generate 6-digit OTP (crypto.randomInt)
   ↓
3. Hash OTP (bcrypt, 12 rounds)
   ↓
4. Store in OTP collection with 5-min expiry
   ↓
5. Send OTP via SMS
   ↓
6. User submits OTP
   ↓
7. Verify using constant-time comparison
   ↓
8. Delete OTP immediately (single-use)
   ↓
9. Issue JWT tokens
```

### Rate Limiting Strategy

| Endpoint                | Limit  | Window | Purpose              |
| ----------------------- | ------ | ------ | -------------------- |
| /auth/phone/request-otp | 5 req  | 15 min | Prevent SMS spam     |
| /auth/phone/verify-otp  | 10 req | 15 min | Allow typo retries   |
| Per-phone cooldown      | 1 req  | 60 sec | Prevent OTP flooding |

### Protection Against

✅ **Brute Force Attacks**

- Max 5 verification attempts per OTP
- OTP auto-deleted on max attempts
- Rate limiting by IP and phone

✅ **User Enumeration**

- Request OTP doesn't check if user exists
- Generic error messages
- Same response for existing/non-existing users

✅ **Timing Attacks**

- Constant-time OTP comparison via bcrypt
- No early returns based on correctness

✅ **OTP Reuse**

- Single-use design
- Deleted immediately after successful verification

✅ **OTP Exposure**

- Never logged in production
- Hashed before storage
- Only in development mode for testing

---

## 🚀 API Usage

### 1. Phone Sign-In / Sign-Up

#### Step 1: Request OTP

```bash
POST /api/auth/phone/request-otp
Content-Type: application/json

{
  "phone": "+919876543210"
}
```

**Response:**

```json
{
  "success": true,
  "message": "OTP sent successfully. Valid for 5 minutes.",
  "otp": "123456" // Only in development mode
}
```

#### Step 2: Verify OTP

**For Existing Users (Sign In):**

```bash
POST /api/auth/phone/verify-otp
Content-Type: application/json

{
  "phone": "+919876543210",
  "otp": "123456"
}
```

**For New Users (Sign Up):**

```bash
POST /api/auth/phone/verify-otp
Content-Type: application/json

{
  "phone": "+919876543210",
  "otp": "123456",
  "firstName": "John",
  "lastName": "Doe"
}
```

**Response:**

```json
{
  "message": "Sign in successful",
  "accessToken": "eyJhbGc...",
  "user": {
    "id": "...",
    "phone": "+919876543210",
    "firstName": "John",
    "lastName": "Doe",
    "userType": "customer",
    "verified": true,
    "status": "active"
  },
  "isNewUser": false
}
```

### 2. Link Phone to Existing Account

**Requires Authentication** (Bearer token)

#### Step 1: Request OTP for Linking

```bash
POST /api/auth/profile/link-phone
Authorization: Bearer <access_token>
Content-Type: application/json

{
  "action": "request",
  "phone": "+919876543210"
}
```

#### Step 2: Verify OTP and Link

```bash
POST /api/auth/profile/link-phone
Authorization: Bearer <access_token>
Content-Type: application/json

{
  "action": "verify",
  "phone": "+919876543210",
  "otp": "123456"
}
```

**Response:**

```json
{
  "success": true,
  "message": "Phone number linked successfully",
  "user": {
    "id": "...",
    "email": "user@example.com",
    "phone": "+919876543210",
    "firstName": "John",
    "lastName": "Doe"
  }
}
```

---

## 🔧 Configuration

### Environment Variables

Add to `.env`:

```env
# SMS Provider Configuration
SMS_PROVIDER=mock  # 'twilio' or 'mock'

# Twilio Configuration (if using Twilio)
TWILIO_ACCOUNT_SID=your_account_sid
TWILIO_AUTH_TOKEN=your_auth_token
TWILIO_PHONE_NUMBER=+1234567890

# JWT Secrets (already configured)
JWT_SECRET=your-jwt-secret
JWT_REFRESH_SECRET=your-refresh-secret
```

### SMS Providers

#### Development (Mock Mode)

- No configuration needed
- OTPs logged to console
- OTP returned in API response (development only)

#### Production (Twilio)

1. Sign up at [twilio.com](https://www.twilio.com)
2. Get Account SID, Auth Token, and Phone Number
3. Set environment variables
4. Change `SMS_PROVIDER=twilio`

#### Other Providers

Edit `lib/sms-service.ts` and add provider logic in `sendOTPSMS()` function.

---

## 🧪 Testing

### Manual Testing (Development)

```bash
# 1. Request OTP
curl -X POST http://localhost:3000/api/auth/phone/request-otp \
  -H "Content-Type: application/json" \
  -d '{"phone": "+919876543210"}'

# Response will include OTP in development mode
# {"success": true, "otp": "123456"}

# 2. Verify OTP (New User)
curl -X POST http://localhost:3000/api/auth/phone/verify-otp \
  -H "Content-Type: application/json" \
  -d '{
    "phone": "+919876543210",
    "otp": "123456",
    "firstName": "Test",
    "lastName": "User"
  }'

# 3. Verify OTP (Existing User)
curl -X POST http://localhost:3000/api/auth/phone/verify-otp \
  -H "Content-Type: application/json" \
  -d '{
    "phone": "+919876543210",
    "otp": "123456"
  }'
```

### Test Scenarios

✅ **Happy Path**

- Request OTP → Receive SMS → Verify OTP → Get JWT

✅ **New User Signup**

- Request OTP → Verify with name → Create user → Get JWT

✅ **Existing User Signin**

- Request OTP → Verify → Find user → Get JWT

✅ **Account Linking**

- Login with email → Request phone OTP → Verify → Link phone

✅ **Security Tests**

- Invalid OTP → Error
- Expired OTP → Error
- Max attempts (6) → OTP deleted
- Cooldown violation → Error
- Rate limit exceeded → Error
- Phone already exists → Error (linking)

---

## 📊 Database Schema

### User Model Changes

```typescript
// BEFORE (Required fields)
email: { type: String, required: true, unique: true }
password: { type: String, required: true }
phone: { type: String }

// AFTER (Optional with validation)
email: { type: String, required: false, unique: true, sparse: true }
password: { type: String, required: false }
phone: { type: String, required: false, unique: true, sparse: true }

// Validation: At least one of email or phone must exist
// Validation: Email users must have password
```

### OTP Collection

```typescript
{
  phone: "+919876543210",           // Indexed, unique
  otpHash: "$2a$12$...",            // Bcrypt hash
  attempts: 0,                       // Max 5
  expiresAt: ISODate("..."),        // TTL index
  createdAt: ISODate("...")
}
```

**Indexes:**

- `phone`: Unique index (one OTP per phone)
- `expiresAt`: TTL index (auto-delete after 5 minutes)
- Compound: `{ phone: 1, expiresAt: 1 }`

---

## 🎭 User Types Supported

| Type           | Email | Password | Phone | Auth Method                 |
| -------------- | ----- | -------- | ----- | --------------------------- |
| **Email-only** | ✓     | ✓        | ✗     | POST /auth/signin           |
| **Phone-only** | ✗     | ✗        | ✓     | POST /auth/phone/verify-otp |
| **Dual**       | ✓     | ✓        | ✓     | Either method               |

---

## 🔄 Migration Guide

### Existing Users

- ✅ No migration needed
- ✅ All existing users continue to work
- ✅ Email + password remain required for them
- ✅ Can optionally link phone number

### New Users

- ✅ Can sign up with email + password (existing flow)
- ✅ Can sign up with phone + OTP (new flow)
- ✅ Can link missing authentication method later

### Database Migration

**No migration required!** Sparse indexes allow:

- Existing users: `email` and `password` populated
- Phone-only users: `email` and `password` null
- Schema validation runs only on new saves

---

## 🚨 Error Codes

| Code                    | HTTP | Meaning                          |
| ----------------------- | ---- | -------------------------------- |
| `INVALID_PHONE_FORMAT`  | 400  | Phone number format invalid      |
| `OTP_NOT_FOUND`         | 400  | OTP expired or not requested     |
| `INVALID_OTP`           | 401  | Wrong OTP entered                |
| `MAX_ATTEMPTS_EXCEEDED` | 429  | 5 failed attempts                |
| `PHONE_ALREADY_EXISTS`  | 409  | Phone registered to another user |
| `ACCOUNT_SUSPENDED`     | 403  | User account suspended           |
| `SMS_SEND_FAILED`       | 500  | SMS provider error               |

---

## 📝 Best Practices

### Security

1. ✅ Never log OTP values in production
2. ✅ Use environment variables for secrets
3. ✅ Enable rate limiting in production
4. ✅ Monitor OTP request patterns
5. ✅ Use HTTPS in production

### SMS Provider

1. ✅ Start with mock mode for testing
2. ✅ Use Twilio test credentials initially
3. ✅ Monitor SMS costs in production
4. ✅ Set up SMS alerts for high usage
5. ✅ Consider SMS quota limits

### User Experience

1. ✅ Show countdown timer (60s cooldown)
2. ✅ Display remaining attempts
3. ✅ Auto-focus OTP input field
4. ✅ Allow paste for OTP
5. ✅ Provide "Resend OTP" button after cooldown

---

## 🐛 Troubleshooting

### OTP Not Received

1. Check SMS provider configuration
2. Verify phone number format (+country code)
3. Check SMS provider logs/dashboard
4. In dev mode, check console logs

### "Phone Already Registered" Error

- Phone is linked to another account
- Cannot transfer phone between accounts
- Contact support to resolve

### Rate Limit Errors

- Wait 15 minutes for reset
- Or restart server (clears in-memory limits)
- Consider Redis for distributed rate limiting

### Database Connection Errors

- Verify MongoDB is running
- Check `MONGODB_URI` in `.env`
- Ensure network connectivity

---

## 🔮 Future Enhancements

### Planned

- [ ] SMS provider: Fast2SMS support
- [ ] SMS provider: AWS SNS support
- [ ] Redis for distributed OTP storage
- [ ] Redis for distributed rate limiting
- [ ] WhatsApp OTP support
- [ ] Backup email for phone-only users

### Optional

- [ ] 2FA for existing accounts
- [ ] Trusted device management
- [ ] OTP-less authentication (magic links)
- [ ] Biometric authentication

---

## 📚 Related Documentation

- [JWT Authentication](lib/auth.ts)
- [User Model](models/User.ts)
- [Rate Limiting](lib/middleware.ts)
- [Validation](lib/validation.ts)

---

## ✅ Checklist

Before deploying to production:

- [ ] Configure SMS provider (Twilio)
- [ ] Set all environment variables
- [ ] Test OTP flow end-to-end
- [ ] Test rate limiting
- [ ] Test cooldown enforcement
- [ ] Test account linking
- [ ] Verify error handling
- [ ] Check logs (no OTP leaks)
- [ ] Monitor SMS costs
- [ ] Set up alerts for failures

---

**Implementation Complete** ✨

All phases implemented with security, backward compatibility, and production-readiness as top priorities.
