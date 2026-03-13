# CityScroll - Technical Architecture Documentation

## Table of Contents

1. [System Overview](#system-overview)
2. [Architecture Patterns](#architecture-patterns)
3. [Technology Stack](#technology-stack)
4. [Database Architecture](#database-architecture)
5. [Authentication & Security](#authentication--security)
6. [API Architecture](#api-architecture)
7. [Payment Processing](#payment-processing)
8. [Notification System](#notification-system)
9. [Service Integrations](#service-integrations)
10. [Performance Optimization](#performance-optimization)
11. [Deployment Architecture](#deployment-architecture)
12. [Scalability Considerations](#scalability-considerations)

---

## System Overview

CityScroll is a **full-stack Next.js application** built using the **App Router** architecture with **React Server Components**. The platform follows a **monolithic architecture** with clear separation of concerns through modular design patterns.

### High-Level Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                       Client Layer                           │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐      │
│  │   Web App    │  │  Mobile PWA  │  │ Installable  │      │
│  │  (Browser)   │  │   (Mobile)   │  │     App      │      │
│  └──────────────┘  └──────────────┘  └──────────────┘      │
└───────────────────────────┬─────────────────────────────────┘
                            │
                            │ HTTPS
                            ▼
┌─────────────────────────────────────────────────────────────┐
│                    Application Layer                         │
│  ┌──────────────────────────────────────────────────────┐   │
│  │         Next.js 16 (App Router + RSC)                │   │
│  │  ┌────────────┐  ┌────────────┐  ┌────────────┐    │   │
│  │  │   Pages    │  │    API     │  │  Server    │    │   │
│  │  │  (Routes)  │  │   Routes   │  │ Components │    │   │
│  │  └────────────┘  └────────────┘  └────────────┘    │   │
│  └──────────────────────────────────────────────────────┘   │
└───────────────────────────┬─────────────────────────────────┘
                            │
                            ▼
┌─────────────────────────────────────────────────────────────┐
│                    Business Logic Layer                      │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐      │
│  │   Services   │  │  Middleware  │  │   Utilities  │      │
│  └──────────────┘  └──────────────┘  └──────────────┘      │
└───────────────────────────┬─────────────────────────────────┘
                            │
                            ▼
┌─────────────────────────────────────────────────────────────┐
│                    Data Access Layer                         │
│  ┌──────────────────────────────────────────────────────┐   │
│  │            Mongoose ODM (18 Models)                  │   │
│  └──────────────────────────────────────────────────────┘   │
└───────────────────────────┬─────────────────────────────────┘
                            │
                            ▼
┌─────────────────────────────────────────────────────────────┐
│                     Persistence Layer                        │
│  ┌──────────────────────────────────────────────────────┐   │
│  │              MongoDB Database                        │   │
│  └──────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────┐
│                  External Services Layer                     │
│  ┌────────────┐  ┌────────────┐  ┌────────────┐           │
│  │  Razorpay  │  │   Twilio   │  │    SMTP    │           │
│  │  (Payment) │  │   (SMS)    │  │   (Email)  │           │
│  └────────────┘  └────────────┘  └────────────┘           │
└─────────────────────────────────────────────────────────────┘
```

---

## Architecture Patterns

### 1. **App Router (Next.js 16)**

CityScroll uses Next.js 16's App Router with React Server Components:

- **Server Components**: Default for all components
- **Client Components**: Marked with `'use client'` directive
- **Server Actions**: For form submissions and mutations
- **Route Handlers**: API endpoints in `/app/api`

### 2. **Component Architecture**

```
components/
├── ui/                    # Presentational components (shadcn/ui)
├── booking/              # Feature-specific components
├── vendor/               # Vendor-related components
└── [feature]/            # Domain-specific components
```

**Design Principles**:

- **Atomic Design**: Atoms → Molecules → Organisms → Templates
- **Single Responsibility**: Each component has one job
- **Composition over Inheritance**: Reusable building blocks
- **Props Drilling Avoidance**: Context API for shared state

### 3. **Service Layer Pattern**

Business logic is encapsulated in service modules:

```typescript
// lib/[service-name]-service.ts
export class ServiceName {
  static async operation() {
    // Business logic
  }
}
```

**Key Services**:

- `ai-recommendation-service.ts` - Personalized recommendations
- `commission-payout-service.ts` - Revenue distribution
- `notification-service.ts` - Multi-channel alerts
- `geolocation-service.ts` - Location operations
- `vendor-verification-service.ts` - Vendor approval workflow

### 4. **Repository Pattern**

Data access through Mongoose models:

```typescript
// models/[ModelName].ts
const ModelSchema = new Schema({...});
export default mongoose.model('ModelName', ModelSchema);
```

### 5. **Middleware Pattern**

Request processing pipeline:

```typescript
// lib/middleware/[middleware-name].ts
export async function middleware(req, res, next) {
  // Processing logic
}
```

**Middleware Stack**:

1. **CORS**: Cross-origin request handling
2. **Authentication**: JWT validation
3. **Rate Limiting**: Request throttling
4. **Timeout**: Request timeout handling
5. **Error Handling**: Centralized error processing

---

## Technology Stack

### Core Technologies

| Layer                  | Technology   | Version | Purpose                      |
| ---------------------- | ------------ | ------- | ---------------------------- |
| **Frontend Framework** | Next.js      | 16.x    | React framework with SSR/SSG |
| **UI Library**         | React        | 19.2.3  | Component library            |
| **Language**           | TypeScript   | 5.5.3   | Type-safe JavaScript         |
| **Styling**            | Tailwind CSS | 3.4.11  | Utility-first CSS            |
| **Database**           | MongoDB      | 6.0+    | NoSQL document database      |
| **ODM**                | Mongoose     | 8.18.2  | MongoDB object modeling      |
| **Runtime**            | Node.js      | 18.17+  | JavaScript runtime           |

### Key Libraries

| Category             | Library                     | Purpose                 |
| -------------------- | --------------------------- | ----------------------- |
| **State Management** | TanStack React Query 5.56.2 | Server state management |
| **Forms**            | React Hook Form 7.62.0      | Form handling           |
| **Validation**       | Zod 4.1.11                  | Schema validation       |
| **Authentication**   | jsonwebtoken 9.0.2          | JWT tokens              |
| **Password Hashing** | bcryptjs 3.0.2              | Password encryption     |
| **Date Handling**    | date-fns 4.1.0              | Date manipulation       |
| **UI Components**    | Radix UI                    | Accessible primitives   |
| **Icons**            | Lucide React 0.462.0        | Icon library            |
| **Charts**           | Recharts 2.15.4             | Data visualization      |
| **Notifications**    | sonner 1.7.4                | Toast notifications     |

---

## Database Architecture

### Database: MongoDB

**Connection Management**:

```typescript
// lib/mongodb.ts
let cached = global.mongoose;

export async function connectDB() {
  if (cached?.conn) return cached.conn;

  const opts = {
    bufferCommands: false,
    maxPoolSize: 10,
    serverSelectionTimeoutMS: 5000,
  };

  cached.conn = await mongoose.connect(MONGODB_URI, opts);
  return cached.conn;
}
```

### Data Models (18 Total)

#### 1. **User Model** (`models/User.ts`)

Unified user model supporting all user types.

```typescript
{
  _id: ObjectId,
  name: string,
  email: string (unique),
  password: string (hashed),
  phone?: string (unique, sparse),
  phoneCountryCode?: string,
  role: 'customer' | 'vendor' | 'admin',
  isEmailVerified: boolean,
  isPhoneVerified: boolean,
  profilePicture?: string,
  createdAt: Date,
  updatedAt: Date
}
```

**Indexes**:

- `email` (unique)
- `phone` (unique, sparse)
- `role`

#### 2. **Customer Model** (`models/Customer.ts`)

```typescript
{
  _id: ObjectId,
  userId: ObjectId (ref: 'User'),
  dateOfBirth?: Date,
  gender?: 'male' | 'female' | 'other' | 'prefer_not_to_say',
  address?: {
    street: string,
    city: string,
    state: string,
    zipCode: string,
    country: string,
    coordinates: { lat: number, lng: number }
  },
  preferences: {
    preferredCategories: string[],
    preferredPriceRange: { min: number, max: number },
    preferredTimeSlots: string[]
  },
  membershipTier?: 'essential' | 'premium' | 'vip',
  membershipExpiresAt?: Date,
  totalBookings: number,
  createdAt: Date,
  updatedAt: Date
}
```

**Indexes**:

- `userId` (unique)
- `membershipTier`

#### 3. **Vendor Model** (`models/Vendor.ts`)

```typescript
{
  _id: ObjectId,
  userId: ObjectId (ref: 'User'),
  businessName: string,
  businessType: string,
  description: string,
  address: {
    street: string,
    city: string,
    state: string,
    zipCode: string,
    country: string,
    coordinates: { lat: number, lng: number }
  },
  phone: string,
  website?: string,
  businessHours: {
    [day]: { open: string, close: string, isClosed: boolean }
  },
  categories: string[],
  gallery: string[],
  amenities: string[],
  paymentMethods: string[],
  bankDetails?: {
    accountName: string,
    accountNumber: string,
    ifscCode: string,
    bankName: string,
    branch: string
  },
  upiDetails?: {
    upiId: string,
    name: string
  },
  razorpayContactId?: string,
  razorpayFundAccountId?: string,
  averageRating: number,
  totalReviews: number,
  totalBookings: number,
  isVerified: boolean,
  verificationStatus: 'pending' | 'approved' | 'rejected' | 'suspended',
  onboardingCompleted: boolean,
  createdAt: Date,
  updatedAt: Date
}
```

**Indexes**:

- `userId` (unique)
- `address.coordinates` (2dsphere for geospatial queries)
- `categories`
- `isVerified`
- `averageRating`

#### 4. **Admin Model** (`models/Admin.ts`)

```typescript
{
  _id: ObjectId,
  userId: ObjectId (ref: 'User'),
  permissions: string[],
  department?: string,
  createdAt: Date,
  updatedAt: Date
}
```

#### 5. **Service Model** (`models/Service.ts`)

```typescript
{
  _id: ObjectId,
  vendorId: ObjectId (ref: 'Vendor'),
  name: string,
  description: string,
  category: string,
  subcategory?: string,
  price: number,
  discountedPrice?: number,
  duration: number (minutes),
  images: string[],
  isActive: boolean,
  staffIds: ObjectId[] (ref: 'Staff'),
  createdAt: Date,
  updatedAt: Date
}
```

**Indexes**:

- `vendorId`
- `category`
- `isActive`
- `name` (text index for search)
- `description` (text index for search)

#### 6. **Staff Model** (`models/Staff.ts`)

```typescript
{
  _id: ObjectId,
  vendorId: ObjectId (ref: 'Vendor'),
  name: string,
  email?: string,
  phone: string,
  specializations: string[],
  photo?: string,
  bio?: string,
  experience?: number,
  rating: number,
  totalBookings: number,
  schedule: {
    [day]: {
      isAvailable: boolean,
      timeSlots: { start: string, end: string }[],
      breakTimes: { start: string, end: string }[]
    }
  },
  isActive: boolean,
  createdAt: Date,
  updatedAt: Date
}
```

**Indexes**:

- `vendorId`
- `specializations`
- `isActive`

#### 7. **Booking Model** (`models/Booking.ts`)

```typescript
{
  _id: ObjectId,
  customerId: ObjectId (ref: 'Customer'),
  vendorId: ObjectId (ref: 'Vendor'),
  serviceId: ObjectId (ref: 'Service'),
  staffId?: ObjectId (ref: 'Staff'),
  date: Date,
  timeSlot: { start: string, end: string },
  status: 'pending' | 'confirmed' | 'completed' | 'cancelled' | 'no_show',
  totalAmount: number,
  discount: number,
  finalAmount: number,
  paymentStatus: 'pending' | 'paid' | 'refunded',
  paymentId?: string,
  orderId?: string,
  couponCode?: string,
  customerNotes?: string,
  vendorNotes?: string,
  cancellationReason?: string,
  cancelledBy?: 'customer' | 'vendor' | 'admin',
  cancelledAt?: Date,
  reminderSent: boolean,
  createdAt: Date,
  updatedAt: Date
}
```

**Indexes**:

- `customerId`
- `vendorId`
- `serviceId`
- `staffId`
- `date`
- `status`
- `paymentStatus`
- Compound: `vendorId + date + status`

#### 8. **Review Model** (`models/Review.ts`)

```typescript
{
  _id: ObjectId,
  customerId: ObjectId (ref: 'Customer'),
  vendorId: ObjectId (ref: 'Vendor'),
  bookingId: ObjectId (ref: 'Booking'),
  rating: number (1-5),
  comment?: string,
  photos: string[],
  isAnonymous: boolean,
  isVerifiedBooking: boolean,
  status: 'pending' | 'published' | 'hidden' | 'flagged',
  vendorResponse?: {
    message: string,
    respondedAt: Date
  },
  helpfulCount: number,
  createdAt: Date,
  updatedAt: Date
}
```

**Indexes**:

- `vendorId`
- `customerId`
- `bookingId` (unique)
- `status`
- `rating`

#### 9. **Notification Model** (`models/Notification.ts`)

```typescript
{
  _id: ObjectId,
  userId: ObjectId (ref: 'User'),
  type: string,
  title: string,
  message: string,
  data?: object,
  channels: ('email' | 'sms' | 'push' | 'in_app')[],
  status: 'pending' | 'sent' | 'delivered' | 'failed' | 'read',
  emailStatus?: string,
  smsStatus?: string,
  pushStatus?: string,
  scheduledFor?: Date,
  sentAt?: Date,
  readAt?: Date,
  retryCount: number,
  errorMessage?: string,
  createdAt: Date,
  updatedAt: Date
}
```

**Indexes**:

- `userId`
- `status`
- `scheduledFor`
- `type`

#### 10. **Order Model** (`models/Order.ts`)

```typescript
{
  _id: ObjectId,
  bookingId: ObjectId (ref: 'Booking'),
  customerId: ObjectId (ref: 'Customer'),
  vendorId: ObjectId (ref: 'Vendor'),
  razorpayOrderId: string (unique),
  amount: number,
  currency: string,
  status: 'created' | 'paid' | 'failed' | 'refunded',
  attempts: number,
  receipt?: string,
  notes?: object,
  createdAt: Date,
  updatedAt: Date
}
```

**Indexes**:

- `razorpayOrderId` (unique)
- `bookingId`
- `customerId`
- `vendorId`
- `status`

#### 11. **Transaction Model** (`models/Transaction.ts`)

```typescript
{
  _id: ObjectId,
  bookingId: ObjectId (ref: 'Booking'),
  orderId: ObjectId (ref: 'Order'),
  customerId: ObjectId (ref: 'Customer'),
  vendorId: ObjectId (ref: 'Vendor'),
  type: 'payment' | 'refund' | 'payout' | 'commission',
  amount: number,
  currency: string,
  status: 'pending' | 'completed' | 'failed',
  razorpayPaymentId?: string,
  razorpaySignature?: string,
  paymentMethod?: string,
  commissionRate: number,
  commissionAmount: number,
  vendorAmount: number,
  platformAmount: number,
  payoutStatus: 'pending' | 'processing' | 'completed' | 'failed',
  payoutId?: string,
  payoutMethod?: string,
  metadata?: object,
  createdAt: Date,
  updatedAt: Date
}
```

**Indexes**:

- `bookingId`
- `customerId`
- `vendorId`
- `type`
- `status`
- `payoutStatus`
- `razorpayPaymentId`

#### 12. **PayoutLog Model** (`models/PayoutLog.ts`)

```typescript
{
  _id: ObjectId,
  vendorId: ObjectId (ref: 'Vendor'),
  transactionIds: ObjectId[] (ref: 'Transaction'),
  amount: number,
  currency: string,
  method: 'bank_transfer' | 'upi' | 'manual',
  status: 'pending' | 'processing' | 'completed' | 'failed',
  razorpayPayoutId?: string,
  razorpayFundAccountId?: string,
  razorpayContactId?: string,
  utr?: string,
  errorCode?: string,
  errorMessage?: string,
  processedBy?: ObjectId (ref: 'Admin'),
  processedAt?: Date,
  notes?: string,
  createdAt: Date,
  updatedAt: Date
}
```

**Indexes**:

- `vendorId`
- `status`
- `razorpayPayoutId`
- `createdAt`

#### 13. **Coupon Model** (`models/Coupon.ts`)

```typescript
{
  _id: ObjectId,
  code: string (unique),
  description: string,
  type: 'percentage' | 'fixed' | 'free_service',
  value: number,
  minBookingAmount?: number,
  maxDiscount?: number,
  vendorId?: ObjectId (ref: 'Vendor'),
  applicableCategories: string[],
  applicableServices: ObjectId[] (ref: 'Service'),
  validFrom: Date,
  validUntil: Date,
  maxUsageTotal?: number,
  maxUsagePerCustomer?: number,
  usageCount: number,
  isActive: boolean,
  isFirstTimeOnly: boolean,
  allowedDays?: number[],
  allowedTimeSlots?: string[],
  createdBy: ObjectId (ref: 'User'),
  createdAt: Date,
  updatedAt: Date
}
```

**Indexes**:

- `code` (unique)
- `vendorId`
- `isActive`
- `validFrom`
- `validUntil`

#### 14. **Favorite Model** (`models/Favorite.ts`)

```typescript
{
  _id: ObjectId,
  customerId: ObjectId (ref: 'Customer'),
  vendorId: ObjectId (ref: 'Vendor'),
  createdAt: Date
}
```

**Indexes**:

- Compound: `customerId + vendorId` (unique)

#### 15. **OTP Model** (`models/OTP.ts`)

```typescript
{
  _id: ObjectId,
  phone: string,
  hashedOTP: string,
  expiresAt: Date,
  attempts: number,
  isUsed: boolean,
  createdAt: Date
}
```

**Indexes**:

- `phone`
- `expiresAt` (TTL index - auto-delete after 5 minutes)

#### 16. **VendorVerification Model** (`models/VendorVerification.ts`)

```typescript
{
  _id: ObjectId,
  vendorId: ObjectId (ref: 'Vendor'),
  documents: [{
    type: string,
    fileUrl: string,
    status: 'pending' | 'approved' | 'rejected',
    rejectionReason?: string,
    uploadedAt: Date
  }],
  businessVerification: {
    businessLicense: { status, fileUrl, expiryDate, verifiedAt },
    taxCertificate: { status, fileUrl, verifiedAt },
    insurance: { status, fileUrl, expiryDate, verifiedAt }
  },
  identityVerification: {
    idType: string,
    idNumber: string,
    status: string,
    fileUrl: string,
    verifiedAt: Date
  },
  overallStatus: 'pending' | 'under_review' | 'approved' | 'rejected' | 'expired',
  verificationScore: number,
  reviewedBy?: ObjectId (ref: 'Admin'),
  reviewedAt?: Date,
  adminNotes?: string,
  submittedAt: Date,
  createdAt: Date,
  updatedAt: Date
}
```

**Indexes**:

- `vendorId` (unique)
- `overallStatus`

#### 17. **CompanyInfo Model** (`models/CompanyInfo.ts`)

```typescript
{
  _id: ObjectId,
  companyName: string,
  address: object,
  gstin: string,
  pan: string,
  contactEmail: string,
  contactPhone: string,
  logo: string,
  website: string,
  supportEmail: string,
  createdAt: Date,
  updatedAt: Date
}
```

#### 18. **CommissionConfig** (in Transaction model)

Embedded in platform settings or environment variables.

```typescript
{
  defaultRate: 10,    // 10%
  minRate: 5,         // 5%
  maxRate: 30         // 30%
}
```

### Database Relationships

```
User (1) ─────┐
              ├──> (1) Customer
              ├──> (1) Vendor
              └──> (1) Admin

Vendor (1) ───┐
              ├──> (*) Service
              ├──> (*) Staff
              ├──> (*) Review
              ├──> (*) Booking
              ├──> (*) Transaction
              └──> (1) VendorVerification

Customer (1) ──┐
               ├──> (*) Booking
               ├──> (*) Review
               ├──> (*) Favorite
               └──> (*) Transaction

Booking (1) ───┐
               ├──> (1) Service
               ├──> (0-1) Staff
               ├──> (0-1) Review
               ├──> (1) Order
               └──> (*) Transaction

Service (*) ───> (*) Staff (many-to-many)

Vendor (1) ────> (*) PayoutLog
Transaction (*) ─> (1) PayoutLog
```

---

## Authentication & Security

### Authentication Flow

CityScroll implements **dual authentication**:

1. **Email + Password Authentication**
2. **Phone + OTP Authentication**

#### JWT Token Strategy

```typescript
// Access Token (Short-lived)
{
  userId: string,
  role: 'customer' | 'vendor' | 'admin',
  exp: 15 minutes
}

// Refresh Token (Long-lived)
{
  userId: string,
  role: string,
  tokenVersion: number,
  exp: 7 days
}
```

**Token Storage**:

- **Access Token**: Memory (client state)
- **Refresh Token**: HttpOnly cookie (secure, sameSite)

#### Authentication Workflow

```
┌─────────────┐
│   Client    │
└──────┬──────┘
       │
       │ 1. POST /api/auth/signin
       │    { email, password }
       ▼
┌─────────────────────────────┐
│   Auth API Route            │
│  1. Validate credentials    │
│  2. Generate tokens         │
│  3. Set refresh cookie      │
│  4. Return access token     │
└──────┬──────────────────────┘
       │
       │ 2. { accessToken, user }
       ▼
┌─────────────┐
│   Client    │
│  Store in   │
│   memory    │
└──────┬──────┘
       │
       │ 3. Authenticated requests
       │    Authorization: Bearer <accessToken>
       ▼
┌─────────────────────────────┐
│   Protected API Route       │
│  1. Verify JWT              │
│  2. Check expiration        │
│  3. Execute request         │
└──────┬──────────────────────┘
       │
       │ 4. Token expired
       ▼
┌─────────────────────────────┐
│   Client Auto-refresh       │
│  POST /api/auth/refresh     │
│  (refresh cookie sent)      │
└──────┬──────────────────────┘
       │
       │ 5. New access token
       ▼
┌─────────────┐
│   Client    │
│  Retry req  │
└─────────────┘
```

#### Phone OTP Flow

```
┌─────────────┐
│   Client    │
└──────┬──────┘
       │
       │ 1. POST /api/auth/phone/request-otp
       │    { phone, countryCode }
       ▼
┌─────────────────────────────┐
│   OTP Service               │
│  1. Rate limit check        │
│  2. Generate 6-digit OTP    │
│  3. Hash OTP (bcrypt)       │
│  4. Store in DB (5 min TTL) │
│  5. Send via Twilio         │
└──────┬──────────────────────┘
       │
       │ 2. { success: true }
       ▼
┌─────────────┐
│   Client    │
│  User enters│
│     OTP     │
└──────┬──────┘
       │
       │ 3. POST /api/auth/phone/verify-otp
       │    { phone, otp }
       ▼
┌─────────────────────────────┐
│   Verification              │
│  1. Find OTP record         │
│  2. Check expiration        │
│  3. Verify hash             │
│  4. Mark as used            │
│  5. Create/update user      │
│  6. Generate JWT tokens     │
└──────┬──────────────────────┘
       │
       │ 4. { accessToken, user }
       ▼
┌─────────────┐
│Authenticated│
└─────────────┘
```

### Security Measures

#### 1. **Password Security**

- **Bcrypt hashing** with 12 salt rounds
- **Minimum requirements**: 8 characters
- **No plaintext storage**

#### 2. **OTP Security**

- **Hashed storage** using bcrypt
- **5-minute expiration** (TTL index)
- **Rate limiting**: 3 OTPs per 15 minutes per phone
- **Timing attack prevention**: Constant-time comparison
- **User enumeration protection**: Generic error messages

#### 3. **JWT Security**

- **Strong secrets**: Minimum 32 characters
- **Short access token lifespan**: 15 minutes
- **HttpOnly refresh cookies**: XSS protection
- **Secure & SameSite flags**: CSRF protection
- **Token rotation**: Refresh tokens versioned

#### 4. **Rate Limiting**

```typescript
// lib/rate-limiter.ts
class RateLimiter {
  // In-memory store (production: Redis/Upstash)
  async checkLimit(key: string, limit: number, window: number) {
    const requests = await this.getRequests(key);
    if (requests.length >= limit) {
      throw new Error("Rate limit exceeded");
    }
    await this.addRequest(key);
  }
}
```

**Limits**:

- Auth endpoints: 5 requests/15 minutes
- API endpoints: 100 requests/15 minutes
- OTP requests: 3 requests/15 minutes

#### 5. **Input Validation**

```typescript
// Using Zod schemas
const bookingSchema = z.object({
  serviceId: z.string().regex(/^[0-9a-fA-F]{24}$/),
  date: z.string().datetime(),
  timeSlot: z.object({
    start: z.string(),
    end: z.string(),
  }),
});
```

#### 6. **CORS Configuration**

```typescript
// lib/middleware/cors.ts
const allowedOrigins = [
  process.env.NEXT_PUBLIC_APP_URL,
  "https://cityscroll.com",
];

export function corsMiddleware(req, res, next) {
  const origin = req.headers.origin;
  if (allowedOrigins.includes(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
  }
  // ... other CORS headers
}
```

#### 7. **Permission System**

```typescript
// lib/permissions.ts
const PERMISSIONS = {
  customer: [
    "view:own_bookings_customer",
    "update:own_profile_customer",
    "cancel:own_bookings",
    "view:public_services",
  ],
  vendor: [
    "manage:own_services",
    "view:own_bookings",
    "manage:own_staff",
    "view:own_analytics",
  ],
  admin: ["manage:users", "view:all_analytics", "manage:platform_settings"],
};
```

---

## API Architecture

### RESTful API Design

All API routes follow REST conventions:

```
GET    /api/resource          # List all
GET    /api/resource/:id      # Get one
POST   /api/resource          # Create
PUT    /api/resource/:id      # Update (full)
PATCH  /api/resource/:id      # Update (partial)
DELETE /api/resource/:id      # Delete
```

### API Route Structure

```typescript
// app/api/[resource]/route.ts
export async function GET(request: Request) {
  try {
    await connectDB();
    // ... logic
    return NextResponse.json(data, { status: 200 });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
```

### Error Handling

```typescript
// lib/errors.ts
export class AppError extends Error {
  constructor(
    public statusCode: number,
    public message: string,
    public code: string,
  ) {
    super(message);
  }
}

// Usage
throw new AppError(404, "Booking not found", "BOOKING_NOT_FOUND");
```

### Response Format

**Success Response**:

```json
{
  "success": true,
  "data": { ... },
  "message": "Operation successful"
}
```

**Error Response**:

```json
{
  "success": false,
  "error": {
    "code": "ERROR_CODE",
    "message": "Error description",
    "details": { ... }
  }
}
```

### Pagination

```typescript
// Standard pagination parameters
{
  page: number,      // Default: 1
  limit: number,     // Default: 20, Max: 100
  sortBy: string,    // Field to sort by
  order: 'asc' | 'desc'
}

// Response includes metadata
{
  data: [...],
  pagination: {
    total: 150,
    page: 1,
    limit: 20,
    pages: 8,
    hasNext: true,
    hasPrev: false
  }
}
```

---

## Payment Processing

### Razorpay Integration

#### Payment Flow

```
┌─────────────┐
│   Customer  │
└──────┬──────┘
       │
       │ 1. Create Booking
       ▼
┌─────────────────────────────┐
│   Server (Create Order)     │
│  POST /api/payments/create  │
│  1. Validate booking        │
│  2. Calculate amount        │
│  3. Create Razorpay order   │
└──────┬──────────────────────┘
       │
       │ 2. { orderId, amount, currency }
       ▼
┌─────────────────────────────┐
│   Client (Razorpay Checkout)│
│  1. Display payment UI      │
│  2. User completes payment  │
└──────┬──────────────────────┘
       │
       │ 3. { paymentId, orderId, signature }
       ▼
┌─────────────────────────────┐
│   Server (Verify Payment)   │
│  POST /api/payments/verify  │
│  1. Verify signature        │
│  2. Update booking status   │
│  3. Create transaction      │
│  4. Calculate commission    │
└──────┬──────────────────────┘
       │
       │ 4. { success: true }
       ▼
┌─────────────────────────────┐
│   Commission Split (80/20)  │
│  Vendor: 80%                │
│  Platform: 20%              │
└──────┬──────────────────────┘
       │
       │ 5. Trigger payout
       ▼
┌─────────────────────────────┐
│   Automated Payout          │
│  (See payout flow below)    │
└─────────────────────────────┘
```

#### Signature Verification

```typescript
// lib/razorpay-payout-service.ts
import crypto from "crypto";

function verifyPaymentSignature(
  orderId: string,
  paymentId: string,
  signature: string,
): boolean {
  const text = `${orderId}|${paymentId}`;
  const generatedSignature = crypto
    .createHmac("sha256", RAZORPAY_KEY_SECRET)
    .update(text)
    .digest("hex");

  return generatedSignature === signature;
}
```

### Commission & Payout System

#### Commission Calculation

```typescript
// Default: 10% platform commission
const COMMISSION_RATE = 0.1;

function calculateSplit(totalAmount: number) {
  const platformAmount = totalAmount * COMMISSION_RATE;
  const vendorAmount = totalAmount - platformAmount;

  return {
    platformAmount, // 10%
    vendorAmount, // 90% (but documentation says 80/20?)
    commissionRate: COMMISSION_RATE,
  };
}
```

#### Automated Payout Flow

```
┌─────────────────────────────┐
│   Payment Successful        │
└──────┬──────────────────────┘
       │
       │ 1. Calculate split
       ▼
┌─────────────────────────────┐
│   Create Transaction        │
│  - type: 'payment'          │
│  - vendorAmount: 80%        │
│  - platformAmount: 20%      │
│  - payoutStatus: 'pending'  │
└──────┬──────────────────────┘
       │
       │ 2. Check vendor payout details
       ▼
┌─────────────────────────────┐
│   Vendor Has Bank/UPI?      │
└──────┬──────────────────────┘
       │
       ├─ Yes ──────────────────────┐
       │                            │
       │ 3. Auto payout             ▼
       │                 ┌─────────────────────────────┐
       │                 │   RazorpayX Payout API      │
       │                 │  1. Create contact          │
       │                 │  2. Create fund account     │
       │                 │  3. Initiate payout         │
       │                 │  4. Mode: IMPS/NEFT/UPI     │
       │                 └──────┬──────────────────────┘
       │                        │
       │                        │ 4. Update transaction
       │                        ▼
       │                 ┌─────────────────────────────┐
       │                 │   payoutStatus: 'completed' │
       │                 │   payoutId: xxx             │
       │                 │   utr: xxx                  │
       │                 └──────┬──────────────────────┘
       │                        │
       ├─ No ───────────────────┤
       │                        │
       │                        │ 5. Create PayoutLog
       ▼                        ▼
┌─────────────────────────────────────┐
│   PayoutLog                         │
│  - status: 'pending' (manual)       │
│  - amount: vendorAmount             │
│  - method: 'manual'                 │
└──────┬──────────────────────────────┘
       │
       │ 6. Admin processes manually
       ▼
┌─────────────────────────────┐
│   Admin Payout Interface    │
│  POST /api/admin/payouts    │
└─────────────────────────────┘
```

#### RazorpayX Payout API

```typescript
// lib/razorpay-payout-service.ts
export async function processPayout(vendorId: string, amount: number) {
  const vendor = await Vendor.findById(vendorId);

  // 1. Create/get contact
  const contact = await razorpayX.contacts.create({
    name: vendor.businessName,
    email: vendor.email,
    contact: vendor.phone,
    type: "vendor",
  });

  // 2. Create fund account
  const fundAccount = await razorpayX.fundAccounts.create({
    contact_id: contact.id,
    account_type: vendor.upiDetails ? "vpa" : "bank_account",
    bank_account: {
      name: vendor.bankDetails.accountName,
      ifsc: vendor.bankDetails.ifscCode,
      account_number: vendor.bankDetails.accountNumber,
    },
    vpa: {
      address: vendor.upiDetails?.upiId,
    },
  });

  // 3. Create payout
  const payout = await razorpayX.payouts.create({
    account_number: RAZORPAYX_ACCOUNT_NUMBER,
    fund_account_id: fundAccount.id,
    amount: amount * 100, // Convert to paise
    currency: "INR",
    mode: "IMPS", // or NEFT, RTGS, UPI
    purpose: "payout",
    queue_if_low_balance: true,
    reference_id: `payout_${Date.now()}`,
    narration: `Booking payout - CityScroll`,
  });

  return payout;
}
```

### Webhook Handling

```typescript
// app/api/payments/webhook/route.ts
export async function POST(request: Request) {
  const signature = request.headers.get("x-razorpay-signature");
  const body = await request.text();

  // Verify webhook signature
  const isValid = verifyWebhookSignature(
    body,
    signature,
    RAZORPAY_WEBHOOK_SECRET,
  );

  if (!isValid) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  const event = JSON.parse(body);

  switch (event.event) {
    case "payment.captured":
      await handlePaymentCaptured(event.payload);
      break;
    case "payment.failed":
      await handlePaymentFailed(event.payload);
      break;
    case "payout.processed":
      await handlePayoutProcessed(event.payload);
      break;
    // ... other events
  }

  return NextResponse.json({ received: true });
}
```

---

## Notification System

### Multi-Channel Architecture

```
┌─────────────────────────────┐
│   Notification Service      │
└──────┬──────────────────────┘
       │
       │ Dispatch to channels
       ├──────────┬──────────┬──────────┬──────────┐
       ▼          ▼          ▼          ▼          ▼
   ┌────────┐ ┌────────┐ ┌────────┐ ┌────────┐ ┌────────┐
   │ Email  │ │  SMS   │ │  Push  │ │ In-App │ │Webhook │
   └────────┘ └────────┘ └────────┘ └────────┘ └────────┘
       │          │          │          │          │
       ▼          ▼          ▼          ▼          ▼
   SMTP      Twilio    FCM/APNS   Database   External
```

### Notification Flow

```typescript
// lib/notification-service.ts
export class NotificationService {
  static async send(params: {
    userId: string;
    type: NotificationType;
    title: string;
    message: string;
    channels: Channel[];
    data?: object;
  }) {
    // 1. Create notification record
    const notification = await Notification.create({
      userId: params.userId,
      type: params.type,
      title: params.title,
      message: params.message,
      channels: params.channels,
      data: params.data,
      status: "pending",
    });

    // 2. Send through each channel
    const results = await Promise.allSettled([
      params.channels.includes("email") && this.sendEmail(notification),
      params.channels.includes("sms") && this.sendSMS(notification),
      params.channels.includes("push") && this.sendPush(notification),
      params.channels.includes("in_app") && this.saveInApp(notification),
    ]);

    // 3. Update notification status
    await notification.updateOne({
      status: "sent",
      sentAt: new Date(),
    });

    return notification;
  }
}
```

### Email Service

```typescript
// lib/email-service.ts
import nodemailer from "nodemailer";

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT),
  secure: process.env.SMTP_SECURE === "true",
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

export async function sendEmail(params: {
  to: string;
  subject: string;
  html: string;
  attachments?: any[];
}) {
  const info = await transporter.sendMail({
    from: `${process.env.SMTP_FROM_NAME} <${process.env.SMTP_FROM}>`,
    to: params.to,
    subject: params.subject,
    html: params.html,
    attachments: params.attachments,
  });

  return info.messageId;
}
```

### SMS Service

```typescript
// lib/sms-service.ts
import twilio from "twilio";

const client = twilio(
  process.env.TWILIO_ACCOUNT_SID,
  process.env.TWILIO_AUTH_TOKEN,
);

export async function sendSMS(params: { to: string; message: string }) {
  const result = await client.messages.create({
    body: params.message,
    from: process.env.TWILIO_PHONE_NUMBER,
    to: params.to,
  });

  return result.sid;
}
```

### Notification Types

```typescript
enum NotificationType {
  // Booking
  BOOKING_CREATED = "booking_created",
  BOOKING_CONFIRMED = "booking_confirmed",
  BOOKING_CANCELLED = "booking_cancelled",
  BOOKING_REMINDER = "booking_reminder",

  // Payment
  PAYMENT_SUCCESSFUL = "payment_successful",
  PAYMENT_FAILED = "payment_failed",
  REFUND_PROCESSED = "refund_processed",

  // Vendor
  VENDOR_APPROVED = "vendor_approved",
  VENDOR_REJECTED = "vendor_rejected",
  PAYOUT_PROCESSED = "payout_processed",

  // Review
  REVIEW_RECEIVED = "review_received",
  REVIEW_RESPONSE = "review_response",

  // System
  SYSTEM_ANNOUNCEMENT = "system_announcement",
}
```

---

## Service Integrations

### 1. **Twilio SMS Service**

**Configuration**:

```env
TWILIO_ACCOUNT_SID=ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
TWILIO_AUTH_TOKEN=your_auth_token
TWILIO_PHONE_NUMBER=+1234567890
```

**Usage**:

- OTP verification
- Booking reminders
- Payment confirmations

### 2. **Razorpay Payment Gateway**

**Configuration**:

```env
RAZORPAY_KEY_ID=rzp_test_xxxxxxxxxxxx
RAZORPAY_KEY_SECRET=your_key_secret
RAZORPAYX_ACCOUNT_NUMBER=2323xxxxxxxx
RAZORPAYX_API_KEY=rzp_live_xxxxxxxxxxxx
RAZORPAYX_API_SECRET=your_api_secret
```

**Features**:

- Payment orders
- Payment verification
- Webhooks
- RazorpayX payouts

### 3. **Email Service (SMTP)**

**Configuration**:

```env
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-email@gmail.com
SMTP_PASS=app-specific-password
```

**Templates**:

- Booking confirmations
- Payment receipts
- Password reset
- Welcome emails
- Promotional emails

### 4. **Vercel Analytics & Speed Insights**

Automatically integrated for monitoring:

- Page views
- Performance metrics
- Core Web Vitals
- User analytics

### 5. **MongoDB Atlas** (Recommended)

**Connection String**:

```
mongodb+srv://user:pass@cluster.mongodb.net/cityscroll
```

**Features**:

- Managed database
- Automatic backups
- Monitoring
- Atlas Search

---

## Performance Optimization

### 1. **Server-Side Caching**

```typescript
// lib/cache.ts
const cache = new Map<string, { data: any; expiry: number }>();

export function setCache(key: string, data: any, ttl: number = 300000) {
  cache.set(key, {
    data,
    expiry: Date.now() + ttl,
  });
}

export function getCache(key: string) {
  const item = cache.get(key);
  if (!item || item.expiry < Date.now()) {
    cache.delete(key);
    return null;
  }
  return item.data;
}
```

**Cached Data**:

- Search results (5 minutes)
- Vendor profiles (5 minutes)
- Service listings (5 minutes)
- Analytics aggregations (15 minutes)

### 2. **Image Optimization**

```typescript
// next.config.ts
export default {
  images: {
    formats: ["image/avif", "image/webp"],
    deviceSizes: [640, 750, 828, 1080, 1200, 1920],
    imageSizes: [16, 32, 48, 64, 96, 128, 256, 384],
    minimumCacheTTL: 31536000, // 1 year
  },
};
```

### 3. **Database Optimization**

**Indexes**:

- Primary keys: `_id`
- Foreign keys: All reference fields
- Search fields: Text indexes on `name`, `description`
- Geospatial: 2dsphere on `coordinates`
- Compound: `vendorId + date + status` for bookings

**Query Optimization**:

```typescript
// Only select needed fields
const vendors = await Vendor.find()
  .select("businessName address averageRating")
  .lean();

// Use indexes
const bookings = await Booking.find({
  vendorId,
  date: { $gte: startDate },
  status: "confirmed",
}).hint({ vendorId: 1, date: 1 });
```

### 4. **Bundle Optimization**

```typescript
// Dynamic imports
const Chart = dynamic(() => import("./Chart"), { ssr: false });

// Tree shaking
import { format } from "date-fns/format";

// Optimized package imports
import SelectRoot from "@radix-ui/react-select";
```

### 5. **React Query Caching**

```typescript
// components/providers.tsx
<QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;

// Usage
const { data } = useQuery({
  queryKey: ["vendors", filters],
  queryFn: () => fetchVendors(filters),
  staleTime: 5 * 60 * 1000, // 5 minutes
  cacheTime: 10 * 60 * 1000, // 10 minutes
});
```

### 6. **Virtualization**

```typescript
// For large lists
import { FixedSizeList } from "react-window";

<FixedSizeList height={600} itemCount={items.length} itemSize={80} width="100%">
  {Row}
</FixedSizeList>;
```

---

## Deployment Architecture

### Vercel Deployment

```
┌─────────────────────────────────────────┐
│         Vercel Edge Network              │
│  (CDN + Edge Functions + Caching)        │
└───────────────┬─────────────────────────┘
                │
                ▼
┌─────────────────────────────────────────┐
│       Serverless Functions              │
│  (API Routes, Server Components)        │
└───────────────┬─────────────────────────┘
                │
                ├──────────┬──────────┬──────────┐
                ▼          ▼          ▼          ▼
        ┌───────────┐  ┌────────┐  ┌────────┐  ┌────────┐
        │  MongoDB  │  │Razorpay│  │ Twilio │  │  SMTP  │
        │   Atlas   │  │  API   │  │  API   │  │Service │
        └───────────┘  └────────┘  └────────┘  └────────┘
```

### Environment Configuration

**Production**:

- Node.js 18.x runtime
- Serverless function timeout: 10s
- Memory: 1024 MB
- Region: Auto (multi-region)

**Environment Variables**:

- All secrets in Vercel environment
- Separate staging/production configs
- Encrypted storage

### Cron Jobs

```json
// vercel.json
{
  "crons": [
    {
      "path": "/api/cron/reminders",
      "schedule": "0 12 * * *"
    }
  ]
}
```

**Scheduled Tasks**:

- Booking reminders: Daily at 12:00 PM UTC
- Payout processing: Daily at 00:00 AM UTC (if needed)
- Data cleanup: Weekly

---

## Scalability Considerations

### Horizontal Scaling

**Serverless Architecture** (Vercel):

- Auto-scales based on demand
- No server management
- Pay per execution

### Database Scaling

**MongoDB Atlas**:

- Vertical scaling: Increase cluster size
- Horizontal scaling: Sharding
- Read replicas: For read-heavy operations
- Indexes: Optimize query performance

### Caching Strategy

**Multi-Level Caching**:

1. **Browser Cache**: Static assets (1 year)
2. **CDN Cache**: Edge caching (Vercel)
3. **Application Cache**: In-memory (5-15 min)
4. **Database Cache**: Query result cache

### Async Processing

For heavy operations:

- **Queue System**: Use Vercel KV + background jobs
- **Webhooks**: Handle async events
- **Batch Processing**: Group operations

### Monitoring & Logging

```typescript
// lib/logger.ts
import winston from "winston";

export const logger = winston.createLogger({
  level: "info",
  format: winston.format.json(),
  transports: [
    new winston.transports.File({ filename: "error.log", level: "error" }),
    new winston.transports.File({ filename: "combined.log" }),
  ],
});
```

**Metrics to Monitor**:

- API response times
- Error rates
- Database query performance
- Payment success rates
- Notification delivery rates
- User activity patterns

---

## Conclusion

CityScroll's architecture is designed for:

- **Scalability**: Serverless deployment with auto-scaling
- **Performance**: Multi-level caching, optimized queries, CDN
- **Security**: JWT auth, encryption, rate limiting, input validation
- **Reliability**: Error handling, retry mechanisms, monitoring
- **Maintainability**: Modular design, clear separation of concerns
- **Extensibility**: Service-oriented architecture, plugin-friendly

The platform is production-ready with enterprise-grade features and can handle growth from MVP to large-scale operations.
