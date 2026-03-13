# CityScroll - Features Documentation

Complete guide to all platform features and capabilities.

## Table of Contents

1. [Authentication & User Management](#authentication--user-management)
2. [Booking System](#booking-system)
3. [Payment & Transaction System](#payment--transaction-system)
4. [Vendor Management](#vendor-management)
5. [Service Discovery & Search](#service-discovery--search)
6. [AI-Powered Recommendations](#ai-powered-recommendations)
7. [Coupon & Discount System](#coupon--discount-system)
8. [Review & Rating System](#review--rating-system)
9. [Notification System](#notification-system)
10. [Admin Panel](#admin-panel)
11. [Favorites System](#favorites-system)
12. [Membership System](#membership-system)
13. [PWA Features](#pwa-features)
14. [Internationalization](#internationalization)
15. [Analytics & Reporting](#analytics--reporting)
16. [Geolocation Services](#geolocation-services)

---

## Authentication & User Management

### 1.1 Dual Authentication System

CityScroll supports two authentication methods:

#### Email + Password Authentication

**Features**:

- Secure password-based login
- Bcrypt hashing (12 rounds)
- Password complexity requirements
- Password reset via email
- Email verification workflow

**User Flow**:

1. User enters email and password
2. System validates credentials
3. JWT tokens generated (access + refresh)
4. User redirected to dashboard

**Endpoints**:

- `POST /api/auth/register` - Create new account
- `POST /api/auth/signin` - Sign in with credentials
- `POST /api/auth/forgot-password` - Request password reset
- `POST /api/auth/reset-password` - Reset password with token

#### Phone + OTP Authentication

**Features**:

- SMS-based OTP verification via Twilio
- 6-digit numeric OTP
- 5-minute expiration
- Rate limiting (3 OTPs per 15 minutes)
- Hashed OTP storage
- Account linking support

**User Flow**:

1. User enters phone number with country code
2. System sends OTP via SMS
3. User enters OTP
4. System verifies and creates/links account
5. JWT tokens generated

**Endpoints**:

- `POST /api/auth/phone/request-otp` - Request OTP
- `POST /api/auth/phone/verify-otp` - Verify OTP and sign in
- `POST /api/auth/phone/link-account` - Link phone to existing account

**Security Features**:

- OTP hashing (bcrypt)
- Timing attack prevention
- User enumeration protection
- Generic error messages
- Automatic cleanup (TTL index)

### 1.2 Session Management

**JWT Token Strategy**:

**Access Token**:

- Lifetime: 15 minutes
- Storage: Memory (client state)
- Contains: userId, role, permissions
- Used for: API authentication

**Refresh Token**:

- Lifetime: 7 days
- Storage: HttpOnly cookie (secure, sameSite)
- Contains: userId, role, tokenVersion
- Used for: Token refresh

**Token Refresh Flow**:

1. Access token expires
2. Client automatically calls `/api/auth/refresh`
3. Refresh token validated from cookie
4. New access token issued
5. Client retries original request

**Endpoints**:

- `POST /api/auth/refresh` - Refresh access token
- `POST /api/auth/signout` - Clear tokens and sign out

### 1.3 User Roles & Permissions

**Three Primary Roles**:

#### Customer

**Permissions**:

- View public salons and services
- Create and manage bookings
- Make payments
- Write reviews
- Save favorites
- Update own profile
- Cancel/reschedule bookings

#### Vendor

**Permissions**:

- Manage services (CRUD)
- Manage staff members
- View and process bookings
- Access analytics dashboard
- Respond to reviews
- Configure payout settings
- Update business profile
- Create vendor-specific coupons

#### Admin

**Permissions**:

- All vendor and customer permissions
- Approve/reject vendor applications
- Manage all users
- Process manual payouts
- Configure commission rates
- Create platform-wide coupons
- View financial reports
- Access system settings
- Moderate content

### 1.4 Profile Management

**Features**:

- Profile picture upload
- Personal information update
- Address management
- Phone number linking
- Email verification
- Password change
- Account deletion

**Endpoints**:

- `GET /api/user/profile` - Get current user profile
- `PATCH /api/user/profile` - Update profile
- `POST /api/user/upload-photo` - Upload profile picture
- `DELETE /api/user/account` - Delete account

---

## Booking System

### 2.1 Booking Creation

**Features**:

- Service selection
- Date and time slot selection
- Staff selection (optional or specific)
- Customer notes
- Price calculation with discounts
- Coupon application
- Booking preview

**Booking Flow**:

1. Customer selects salon and service
2. Chooses date from available slots
3. Selects time slot (based on service duration)
4. Optionally selects preferred staff member
5. Reviews booking details and total
6. Applies coupon if available
7. Proceeds to payment
8. Booking created upon successful payment

**Endpoints**:

- `POST /api/bookings` - Create new booking
- `GET /api/bookings/availability` - Check available slots
- `POST /api/bookings/:id/confirm` - Confirm booking

### 2.2 Booking Management

**Booking Status Lifecycle**:

```
pending → confirmed → completed
              ↓
          cancelled
              ↓
           no_show
```

**Status Descriptions**:

- **pending**: Booking created, awaiting confirmation
- **confirmed**: Vendor confirmed the booking
- **completed**: Service delivered successfully
- **cancelled**: Booking cancelled by customer/vendor/admin
- **no_show**: Customer didn't show up

**Customer Actions**:

- View booking details
- Cancel booking (with refund if applicable)
- Reschedule booking
- Add notes
- Write review (after completion)

**Vendor Actions**:

- Confirm booking
- Assign/reassign staff
- Add vendor notes
- Mark as completed
- Mark as no-show
- Cancel booking

**Endpoints**:

- `GET /api/bookings` - List bookings (filtered by user)
- `GET /api/bookings/:id` - Get booking details
- `PATCH /api/bookings/:id` - Update booking
- `POST /api/bookings/:id/cancel` - Cancel booking
- `POST /api/bookings/:id/reschedule` - Reschedule booking
- `POST /api/bookings/:id/complete` - Mark as completed

### 2.3 Staff Scheduling

**Features**:

- Weekly availability management
- Time slot configuration
- Break time scheduling
- Service specializations
- Staff assignments per booking
- Conflict prevention

**Schedule Structure**:

```javascript
schedule: {
  monday: {
    isAvailable: true,
    timeSlots: [
      { start: "09:00", end: "13:00" },
      { start: "14:00", end: "18:00" }
    ],
    breakTimes: [
      { start: "13:00", end: "14:00" }
    ]
  },
  // ... other days
}
```

**Availability Checking**:

- Service duration considered
- Staff schedule checked
- Existing bookings checked
- Break times excluded
- Business hours validated

**Endpoints**:

- `GET /api/vendor/staff/:id/availability` - Get staff availability
- `POST /api/vendor/staff/:id/schedule` - Update schedule

### 2.4 Booking Reminders

**Automated Reminders**:

- Sent 24 hours before appointment
- Multi-channel: Email + SMS + In-app
- Includes booking details
- One-click actions (confirm, reschedule, cancel)

**Cron Job**:

- Runs daily at 12:00 PM UTC
- Endpoint: `/api/cron/reminders`
- Finds bookings for next day
- Sends reminders via notification service

**Template Variables**:

- Customer name
- Salon name
- Service name
- Date and time
- Staff name
- Salon address
- Booking ID

---

## Payment & Transaction System

### 3.1 Payment Processing

**Payment Gateway**: Razorpay

**Payment Flow**:

1. **Order Creation**:

   - Customer completes booking
   - Server creates Razorpay order
   - Returns orderId, amount, currency

2. **Payment Collection**:

   - Razorpay Checkout UI displayed
   - Customer enters payment details
   - Payment processed by Razorpay
   - Returns paymentId, orderId, signature

3. **Payment Verification**:

   - Server verifies signature (HMAC SHA256)
   - Updates booking status to "paid"
   - Creates transaction record
   - Calculates commission split

4. **Confirmation**:
   - Send confirmation email
   - Send confirmation SMS
   - Create in-app notification
   - Generate PDF receipt

**Supported Payment Methods**:

- Credit/Debit Cards
- Net Banking
- UPI
- Wallets (Paytm, PhonePe, etc.)
- EMI

**Endpoints**:

- `POST /api/payments/create` - Create payment order
- `POST /api/payments/verify` - Verify payment
- `POST /api/payments/webhook` - Handle webhooks

### 3.2 Commission & Revenue Split

**Default Commission**: 10% platform, 90% vendor

**Configurable Rates**:

- Default: 10%
- Minimum: 5%
- Maximum: 30%

**Split Calculation**:

```javascript
totalAmount = 1000 INR
commissionRate = 10% (0.10)

platformAmount = 1000 × 0.10 = 100 INR
vendorAmount = 1000 - 100 = 900 INR
```

**Transaction Record**:

```javascript
{
  bookingId: "...",
  type: "payment",
  amount: 1000,
  currency: "INR",
  status: "completed",
  razorpayPaymentId: "pay_xxx",
  commissionRate: 0.10,
  commissionAmount: 100,
  vendorAmount: 900,
  platformAmount: 100,
  payoutStatus: "pending"
}
```

### 3.3 Automated Payout System

**RazorpayX Integration**:

**Payout Flow**:

1. Payment received and verified
2. Commission calculated
3. Vendor amount held
4. Check vendor payout details (bank/UPI)
5. Create RazorpayX payout:
   - Create contact (vendor)
   - Create fund account (bank/UPI)
   - Initiate payout (IMPS/NEFT/UPI)
6. Update transaction with payout details
7. Notify vendor of payout

**Payout Methods**:

- **IMPS**: Instant (24/7)
- **NEFT**: Same/next day
- **RTGS**: Large amounts (>₹2 lakh)
- **UPI**: Instant to UPI ID

**Payout Requirements**:

- Vendor verification completed
- Bank account or UPI details provided
- Minimum payout amount met (optional)

**Fallback for Manual Payout**:

- If auto-payout fails
- If vendor details incomplete
- Admin processes manually via dashboard

**Endpoints**:

- `POST /api/vendor/payout-settings` - Configure payout details
- `GET /api/vendor/payouts` - List payout history
- `POST /api/admin/process-payout` - Manual payout (admin)

### 3.4 Refund Processing

**Refund Scenarios**:

- Booking cancelled by customer
- Booking cancelled by vendor
- Service not delivered
- Admin-initiated refund

**Refund Policy** (configurable):

- Full refund: >24 hours before appointment
- Partial refund: 12-24 hours before
- No refund: <12 hours before

**Refund Flow**:

1. Cancellation request received
2. Check refund eligibility
3. Calculate refund amount
4. Initiate Razorpay refund
5. Update transaction status
6. Notify customer
7. Adjust vendor payout if applicable

**Endpoints**:

- `POST /api/payments/refund` - Process refund

### 3.5 Receipt Generation

**PDF Receipt Features**:

- Company branding and logo
- Invoice number and date
- Customer and vendor details
- Service details with pricing
- Tax breakdown (if applicable)
- Payment method
- Transaction ID
- QR code for verification

**Technologies**:

- **PDFKit**: PDF generation
- **QRCode**: QR code generation

**Receipt Storage**:

- Saved to `/public/receipts/`
- Unique filename: `receipt_${bookingId}_${timestamp}.pdf`
- Emailed to customer
- Available for download

**Endpoints**:

- `GET /api/bookings/:id/receipt` - Download receipt
- `POST /api/bookings/:id/email-receipt` - Email receipt

---

## Vendor Management

### 4.1 Vendor Onboarding

**Multi-Step Process**:

**Step 1: Business Information**

- Business name
- Business type (salon, spa, barber shop, etc.)
- Description
- Contact phone
- Website (optional)

**Step 2: Location Details**

- Street address
- City, state, zip code
- Country
- Coordinates (auto-detected or manual)

**Step 3: Business Hours**

- Operating days
- Opening and closing times
- Closed days

**Step 4: Categories & Services**

- Primary categories
- Service offerings
- Pricing
- Duration

**Step 5: Gallery & Amenities**

- Upload business photos
- List amenities (parking, WiFi, etc.)
- Payment methods accepted

**Step 6: Verification Documents**

- Business license
- Tax certificate
- Insurance documents
- ID proof

**Business Type Templates**:

Pre-configured templates for quick setup:

1. **Salon**:
   - Categories: Haircut, Hair Color, Hair Treatment
   - Sample services: Women's Cut, Men's Cut, Highlights
2. **Spa**:
   - Categories: Massage, Facial, Body Treatment
   - Sample services: Swedish Massage, Deep Tissue, etc.
3. **Barber Shop**:
   - Categories: Haircut, Shave, Grooming
   - Sample services: Classic Cut, Beard Trim, etc.
4. **Nail Salon**:
   - Categories: Manicure, Pedicure, Nail Art
   - Sample services: Basic Manicure, Gel Polish, etc.
5. **Beauty Parlor**:
   - Categories: Facial, Makeup, Waxing
   - Sample services: Bridal Makeup, Threading, etc.

**Endpoints**:

- `POST /api/vendor/onboarding` - Submit onboarding data
- `GET /api/vendor/onboarding/status` - Check status
- `GET /api/vendor/onboarding/templates` - Get business templates

### 4.2 Vendor Verification System

**Verification Process**:

1. **Document Submission**:

   - Vendor uploads required documents
   - Status: pending

2. **Admin Review**:

   - Admin reviews documents
   - Checks authenticity
   - Verifies business information
   - Status: under_review

3. **Approval/Rejection**:

   - Approved: Vendor can go live
   - Rejected: Vendor receives feedback
   - Status: approved/rejected

4. **Ongoing Compliance**:
   - Document expiry tracking
   - Renewal reminders
   - Re-verification if needed

**Document Types**:

- **Business License**: Required, expiry tracked
- **Tax Certificate**: Required, GST/PAN
- **Insurance**: Optional, expiry tracked
- **ID Proof**: Required, owner/manager ID
- **Address Proof**: Optional
- **Other Documents**: Custom uploads

**Verification Score**:

Calculated based on:

- Document completeness (40%)
- Document verification status (30%)
- Profile completeness (20%)
- Customer reviews (10%)

Score ranges:

- 0-40: Not verified
- 41-70: Partially verified
- 71-90: Verified
- 91-100: Highly verified

**Compliance Tracking**:

- Health & safety compliance
- Insurance validity
- Licensing status
- Tax compliance

**Verification Status**:

- **pending**: Initial submission
- **under_review**: Admin reviewing
- **approved**: Verified and active
- **rejected**: Not approved, with reason
- **expired**: Documents expired, needs renewal
- **suspended**: Temporarily suspended

**Endpoints**:

- `POST /api/vendor/verification/submit` - Submit verification
- `GET /api/vendor/verification/status` - Get verification status
- `POST /api/admin/vendor-verification/:id/review` - Admin review

### 4.3 Service Management

**Service CRUD Operations**:

**Create Service**:

- Name, description
- Category, subcategory
- Price, discounted price
- Duration (minutes)
- Images (multiple)
- Staff assignment (optional)
- Active/inactive status

**Update Service**:

- Edit any field
- Update pricing
- Change availability
- Reassign staff

**Delete Service**:

- Soft delete (inactive)
- Cannot delete if active bookings exist

**Service Listing**:

- Filter by category
- Sort by price, popularity
- Pagination

**Endpoints**:

- `POST /api/vendor/services` - Create service
- `GET /api/vendor/services` - List services
- `GET /api/vendor/services/:id` - Get service details
- `PATCH /api/vendor/services/:id` - Update service
- `DELETE /api/vendor/services/:id` - Delete service

### 4.4 Staff Management

**Staff Operations**:

**Add Staff Member**:

- Name, email, phone
- Photo upload
- Bio and experience
- Specializations
- Weekly schedule
- Services assigned

**Staff Schedule**:

- Set availability per day
- Configure time slots
- Add break times
- Block specific dates

**Staff Performance**:

- Total bookings
- Average rating
- Customer feedback
- Revenue generated

**Endpoints**:

- `POST /api/vendor/staff` - Add staff
- `GET /api/vendor/staff` - List staff
- `GET /api/vendor/staff/:id` - Get staff details
- `PATCH /api/vendor/staff/:id` - Update staff
- `DELETE /api/vendor/staff/:id` - Remove staff
- `PATCH /api/vendor/staff/:id/schedule` - Update schedule

### 4.5 Vendor Dashboard

**Dashboard Sections**:

1. **Overview**:

   - Today's bookings
   - Pending confirmations
   - Revenue summary
   - Recent reviews

2. **Bookings**:

   - Calendar view
   - List view with filters
   - Status-wise grouping
   - Quick actions

3. **Services**:

   - Service list
   - Performance metrics
   - Popular services
   - Inactive services

4. **Staff**:

   - Staff list with availability
   - Performance comparison
   - Schedule management

5. **Analytics**:

   - Revenue trends
   - Booking statistics
   - Customer insights
   - Service popularity

6. **Reviews**:

   - Recent reviews
   - Rating distribution
   - Response management

7. **Payouts**:
   - Payout history
   - Pending amounts
   - Bank details
   - Transaction logs

**Endpoints**:

- `GET /api/vendor/dashboard` - Dashboard data
- `GET /api/vendor/analytics` - Analytics data

### 4.6 Business Profile

**Profile Components**:

- Business name and description
- Logo and cover image
- Contact information
- Address and location
- Business hours
- Categories and services
- Gallery (up to 20 images)
- Amenities and facilities
- Payment methods
- Policies (cancellation, etc.)

**Public Profile**:

- Visible to all customers
- SEO optimized
- Social sharing enabled
- Map integration

**Endpoints**:

- `GET /api/vendor/profile` - Get profile
- `PATCH /api/vendor/profile` - Update profile
- `POST /api/vendor/profile/gallery` - Upload gallery images
- `DELETE /api/vendor/profile/gallery/:imageId` - Remove image

---

## Service Discovery & Search

### 5.1 Location-Based Search

**Search by Location**:

**Input Methods**:

1. **Current Location**: Browser geolocation API
2. **Address**: Manual entry with autocomplete
3. **City/State**: Dropdown selection
4. **Zip Code**: Postal code search

**Distance Calculation**:

Uses **Haversine formula** for accurate distance:

```javascript
function calculateDistance(lat1, lon1, lat2, lon2) {
  const R = 6371; // Earth radius in km
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}
```

**Radius-Based Filtering**:

- Default: 10 km
- Options: 5, 10, 20, 50 km
- Custom radius input

**MongoDB Geospatial Query**:

```javascript
Vendor.find({
  "address.coordinates": {
    $near: {
      $geometry: {
        type: "Point",
        coordinates: [longitude, latitude],
      },
      $maxDistance: radius * 1000, // meters
    },
  },
});
```

### 5.2 Advanced Filtering

**Filter Options**:

1. **Service Category**:

   - Haircut, Hair Color, Facial, Massage, etc.
   - Multiple selection
   - Subcategory drilling

2. **Price Range**:

   - Slider: ₹0 - ₹10,000
   - Custom range input
   - Shows services in range

3. **Rating**:

   - Minimum rating filter
   - Options: 4+, 3+, 2+
   - Excludes unrated salons

4. **Availability**:

   - Date selection
   - Time slot preference
   - Only shows available salons

5. **Amenities**:

   - Parking
   - WiFi
   - Credit card accepted
   - Wheelchair accessible
   - etc.

6. **Gender Specialization**:
   - Unisex
   - Men only
   - Women only

### 5.3 Text Search

**Search Fields**:

- Salon name
- Service name
- Service description
- Location (city, area)
- Categories

**MongoDB Text Index**:

```javascript
ServiceSchema.index(
  {
    name: "text",
    description: "text",
  },
  {
    weights: {
      name: 10,
      description: 5,
    },
  },
);
```

**Search Query**:

```javascript
Service.find(
  {
    $text: { $search: searchTerm },
  },
  {
    score: { $meta: "textScore" },
  },
).sort({ score: { $meta: "textScore" } });
```

### 5.4 Sorting Options

**Available Sorts**:

- **Distance**: Nearest first (default)
- **Rating**: Highest rated first
- **Price**: Low to high, High to low
- **Popularity**: Most booked first
- **Newest**: Recently added salons

**Combined Sorting**:

```javascript
// Sort by rating, then by distance
.sort({ averageRating: -1, distance: 1 })
```

### 5.5 Search Caching

**Cache Strategy**:

- Cache search results for 5 minutes
- Cache key: `search_${location}_${filters}_${page}`
- Invalidate on vendor/service updates
- In-memory cache (production: Redis/Upstash)

**Implementation**:

```javascript
const cacheKey = `search_${lat}_${lng}_${category}_${page}`;
const cached = getCache(cacheKey);

if (cached) {
  return cached;
}

const results = await performSearch();
setCache(cacheKey, results, 5 * 60 * 1000); // 5 min TTL
return results;
```

**Endpoints**:

- `GET /api/salons/search` - Search salons
- `POST /api/salons/near-me` - Get nearby salons
- `GET /api/services/search` - Search services

---

## AI-Powered Recommendations

### 6.1 Personalized Salon Recommendations

**Recommendation Engine**:

**Input Factors**:

1. **User Profile**:

   - Location preferences
   - Past booking history
   - Favorite categories
   - Price range preferences
   - Preferred time slots

2. **Booking History**:

   - Services booked
   - Salons visited
   - Frequency of bookings
   - Average spending

3. **Context**:
   - Current location
   - Time of day
   - Day of week
   - Upcoming events

**Matching Algorithm**:

```javascript
function calculateMatchScore(user, vendor) {
  let score = 0;

  // Location match (25%)
  const distance = calculateDistance(user.location, vendor.location);
  score += (1 - Math.min(distance / 50, 1)) * 25;

  // Category preference (25%)
  const categoryMatch =
    intersection(user.preferences.categories, vendor.categories).length /
    user.preferences.categories.length;
  score += categoryMatch * 25;

  // Price range match (20%)
  const avgPrice = vendor.averageServicePrice;
  if (avgPrice >= user.priceRange.min && avgPrice <= user.priceRange.max) {
    score += 20;
  }

  // Rating consideration (15%)
  score += (vendor.averageRating / 5) * 15;

  // Time preference (15%)
  const timeMatch = checkTimeSlotAvailability(
    vendor,
    user.preferences.timeSlots,
  );
  score += timeMatch * 15;

  return score;
}
```

**Recommendation Output**:

```javascript
{
  salons: [
    {
      vendor: { ... },
      matchScore: 87,
      matchReasons: [
        "Near your location (2.3 km)",
        "Matches your preferred categories",
        "Highly rated (4.8 stars)",
        "Available at your preferred times"
      ],
      suggestedServices: [
        { service: {...}, reason: "Based on your past bookings" },
        { service: {...}, reason: "Popular in your area" }
      ]
    },
    // ... more recommendations
  ]
}
```

### 6.2 Service Recommendations

**Contextual Suggestions**:

1. **"Frequently Booked Together"**:

   - Analyze booking patterns
   - Suggest complementary services
   - Example: "Customers who booked Haircut also booked Hair Color"

2. **"You Might Also Like"**:

   - Based on service similarity
   - Same category services
   - Similar price range

3. **"Trending in Your Area"**:
   - Most booked services nearby
   - Time-sensitive trends
   - Seasonal recommendations

**Endpoints**:

- `GET /api/recommendations` - Get personalized recommendations
- `GET /api/recommendations/services/:serviceId` - Related services

---

## Coupon & Discount System

### 7.1 Coupon Types

**1. Percentage Discount**:

```javascript
{
  type: 'percentage',
  value: 20, // 20% off
  maxDiscount: 500 // Max ₹500 off
}
```

**2. Fixed Amount**:

```javascript
{
  type: 'fixed',
  value: 100 // Flat ₹100 off
}
```

**3. Free Service**:

```javascript
{
  type: 'free_service',
  applicableServices: [serviceId] // Free specific service
}
```

### 7.2 Coupon Rules & Restrictions

**Applicability**:

- **Vendor-specific**: Only for specific vendor
- **Platform-wide**: Valid for all vendors
- **Category-specific**: Only for certain categories
- **Service-specific**: Only for specific services

**Usage Limits**:

- **maxUsageTotal**: Total times coupon can be used
- **maxUsagePerCustomer**: Per customer usage limit
- **isFirstTimeOnly**: Only for first-time customers

**Date & Time Restrictions**:

- **validFrom**: Start date
- **validUntil**: End date
- **allowedDays**: Specific days of week (e.g., [1, 3, 5] for Mon, Wed, Fri)
- **allowedTimeSlots**: Specific time ranges (e.g., ["09:00-12:00"])

**Minimum Requirements**:

- **minBookingAmount**: Minimum booking value to apply coupon

**Example Coupon**:

```javascript
{
  code: "SAVE20",
  description: "Get 20% off on all services",
  type: "percentage",
  value: 20,
  minBookingAmount: 500,
  maxDiscount: 300,
  vendorId: null, // Platform-wide
  applicableCategories: ["Haircut", "Hair Color"],
  validFrom: "2026-01-01",
  validUntil: "2026-01-31",
  maxUsageTotal: 1000,
  maxUsagePerCustomer: 1,
  isFirstTimeOnly: false,
  allowedDays: [0, 6], // Weekends only
  isActive: true
}
```

### 7.3 Coupon Application

**Validation Process**:

1. Check if coupon code exists
2. Verify coupon is active
3. Check date validity
4. Verify usage limits not exceeded
5. Check customer eligibility
6. Validate vendor/category/service match
7. Check minimum booking amount
8. Verify day and time restrictions

**Discount Calculation**:

```javascript
function calculateDiscount(booking, coupon) {
  let discount = 0;

  if (coupon.type === "percentage") {
    discount = booking.amount * (coupon.value / 100);
    if (coupon.maxDiscount) {
      discount = Math.min(discount, coupon.maxDiscount);
    }
  } else if (coupon.type === "fixed") {
    discount = coupon.value;
  }

  // Ensure discount doesn't exceed booking amount
  discount = Math.min(discount, booking.amount);

  return {
    originalAmount: booking.amount,
    discount: discount,
    finalAmount: booking.amount - discount,
  };
}
```

**Endpoints**:

- `POST /api/coupons/validate` - Validate coupon
- `POST /api/coupons/apply` - Apply coupon to booking
- `GET /api/coupons/available` - List available coupons
- `POST /api/vendor/coupons` - Create vendor coupon (vendor)
- `POST /api/admin/coupons` - Create platform coupon (admin)
- `GET /api/admin/coupons` - List all coupons (admin)

### 7.4 Coupon Analytics

**Metrics Tracked**:

- Total redemptions
- Revenue impact
- Customer acquisition via coupons
- Popular coupons
- Coupon effectiveness

**Dashboard Views**:

- Coupon performance chart
- Redemption timeline
- Top performing coupons
- ROI calculation

---

## Review & Rating System

### 8.1 Review Creation

**Review Components**:

- **Rating**: 1-5 stars (required)
- **Comment**: Written feedback (optional)
- **Photos**: Up to 5 images (optional)
- **Anonymous Option**: Hide customer name
- **Verified Badge**: Automatically added if booking exists

**Review Submission**:

- Only after booking completion
- One review per booking
- Can be edited within 7 days
- Requires authentication

**Endpoints**:

- `POST /api/reviews` - Create review
- `PATCH /api/reviews/:id` - Edit review
- `DELETE /api/reviews/:id` - Delete review

### 8.2 Review Management

**Review Status**:

- **pending**: Awaiting moderation
- **published**: Live and visible
- **hidden**: Hidden by admin/vendor
- **flagged**: Reported for review

**Vendor Response**:

- Vendors can respond to reviews
- One response per review
- Response visible to all
- Shows response date

**Helpfulness Voting**:

- Customers can mark reviews as helpful
- Helps surface quality reviews
- Count displayed with review

**Moderation**:

- Admin can hide inappropriate reviews
- Can flag for further review
- Can delete spam reviews
- Provides feedback to reviewer

**Endpoints**:

- `GET /api/reviews` - List reviews (filtered)
- `GET /api/reviews/:id` - Get review details
- `POST /api/reviews/:id/respond` - Vendor response
- `POST /api/reviews/:id/helpful` - Mark as helpful
- `POST /api/admin/reviews/:id/moderate` - Admin moderation

### 8.3 Rating Aggregation

**Vendor Average Rating**:

```javascript
averageRating = totalStars / totalReviews;
```

**Rating Distribution**:

```javascript
{
  5: 45, // 45 five-star reviews
  4: 30,
  3: 15,
  2: 8,
  1: 2
}
```

**Rating Display**:

- Overall average (e.g., 4.6 stars)
- Total review count
- Distribution chart
- Recent reviews highlighted

**Staff Rating**:

- Individual staff ratings
- Affects overall vendor rating
- Displayed on staff profiles

---

## Notification System

### 9.1 Notification Channels

**Four Notification Channels**:

1. **Email** (SMTP/Nodemailer):
   - Detailed HTML emails
   - Attachments supported (receipts)
   - Transactional and promotional
2. **SMS** (Twilio):
   - Short, concise messages
   - Critical notifications only
   - OTPs and reminders
3. **Push Notifications**:
   - Browser push (PWA)
   - Mobile push (future)
   - Real-time alerts
4. **In-App Notifications**:
   - Notification center
   - Real-time updates
   - Action buttons

### 9.2 Notification Types

**Booking Notifications**:

- `booking_created` - New booking created
- `booking_confirmed` - Vendor confirmed booking
- `booking_cancelled` - Booking cancelled
- `booking_reminder` - 24h before appointment
- `booking_completed` - Service completed

**Payment Notifications**:

- `payment_successful` - Payment received
- `payment_failed` - Payment failed
- `refund_processed` - Refund completed

**Vendor Notifications**:

- `vendor_approved` - Application approved
- `vendor_rejected` - Application rejected
- `payout_processed` - Payout completed
- `document_expiring` - Verification docs expiring

**Review Notifications**:

- `review_received` - New review on vendor
- `review_response` - Vendor responded to review

**System Notifications**:

- `system_announcement` - Platform announcements
- `feature_update` - New features
- `maintenance_scheduled` - Scheduled downtime

### 9.3 Notification Preferences

**User Preferences**:

```javascript
{
  email: {
    bookings: true,
    payments: true,
    reviews: true,
    marketing: false
  },
  sms: {
    bookings: true,
    reminders: true,
    otp: true
  },
  push: {
    enabled: true,
    bookings: true,
    messages: false
  },
  inApp: {
    all: true
  }
}
```

**Endpoints**:

- `GET /api/user/notification-preferences` - Get preferences
- `PATCH /api/user/notification-preferences` - Update preferences

### 9.4 Notification Delivery

**Retry Mechanism**:

- Failed notifications retried up to 3 times
- Exponential backoff: 5min, 15min, 1hr
- Status tracked: pending → sent → delivered → failed

**Scheduled Notifications**:

- Support for future delivery
- Cron job processes scheduled notifications
- Examples: Reminders, promotional campaigns

**Batch Notifications**:

- Send to multiple users
- Used for announcements
- Rate limited to prevent spam

**Endpoints**:

- `GET /api/notifications` - List user notifications
- `PATCH /api/notifications/:id/read` - Mark as read
- `DELETE /api/notifications/:id` - Delete notification
- `POST /api/admin/notifications/broadcast` - Broadcast (admin)

---

## Admin Panel

### 10.1 Dashboard Overview

**Key Metrics**:

- Total users (customers, vendors, admins)
- Active bookings (today, this week, this month)
- Total revenue
- Commission earned
- Pending vendor approvals
- Recent transactions

**Charts & Graphs**:

- Revenue trend (daily, weekly, monthly)
- Booking volume over time
- Top performing vendors
- Popular services
- Geographic distribution
- User growth chart

**Quick Actions**:

- Approve pending vendors
- Process pending payouts
- View flagged reviews
- Respond to support tickets

### 10.2 Vendor Approval Workflow

**Approval Process**:

1. **List Pending Vendors**:

   - See all vendors awaiting approval
   - Filter by submission date
   - Priority indicators

2. **Review Application**:

   - Business details
   - Contact information
   - Services offered
   - Verification documents

3. **Verify Documents**:

   - View uploaded documents
   - Check authenticity
   - Verify business registration
   - Confirm tax compliance

4. **Decision**:

   - **Approve**: Vendor goes live
     - Send approval email
     - Create vendor dashboard access
     - Notify vendor
   - **Reject**: Vendor notified with reason
     - Provide detailed feedback
     - Option to reapply
     - Convert to customer account (optional)

5. **Post-Approval**:
   - Onboarding email sent
   - Vendor tutorial provided
   - Support team notified

**Endpoints**:

- `GET /api/admin/vendors/pending` - List pending vendors
- `GET /api/admin/vendors/:id` - View vendor details
- `POST /api/admin/vendors/:id/approve` - Approve vendor
- `POST /api/admin/vendors/:id/reject` - Reject vendor
- `POST /api/admin/vendors/:id/suspend` - Suspend vendor
- `POST /api/admin/convert-vendor-to-customer` - Convert rejected vendor

### 10.3 Payout Management

**Payout Dashboard**:

- Pending payouts list
- Total pending amount
- Payout history
- Failed payout alerts

**Process Manual Payout**:

1. Select vendor
2. Review transaction details
3. Verify bank/UPI details
4. Enter payout amount
5. Add notes (optional)
6. Initiate payout
7. Mark as completed
8. Notify vendor

**Payout Methods**:

- Automatic via RazorpayX (preferred)
- Manual bank transfer
- Manual UPI transfer
- Check/cash (rare)

**Endpoints**:

- `GET /api/admin/payouts/pending` - Pending payouts
- `GET /api/admin/payouts/history` - Payout history
- `POST /api/admin/payouts/:id/process` - Process payout
- `POST /api/admin/payouts/:id/mark-failed` - Mark as failed

### 10.4 User Management

**User Operations**:

**View Users**:

- List all users
- Filter by role (customer/vendor/admin)
- Search by name, email, phone
- Sort by registration date, activity

**User Details**:

- Personal information
- Booking history
- Transaction history
- Reviews written/received
- Account status
- Last login

**User Actions**:

- **Suspend Account**: Temporary block
- **Delete Account**: Permanent removal
- **Reset Password**: Email reset link
- **Verify Email/Phone**: Manual verification
- **Change Role**: Promote/demote user

**Endpoints**:

- `GET /api/admin/users` - List users
- `GET /api/admin/users/:id` - User details
- `PATCH /api/admin/users/:id/suspend` - Suspend user
- `DELETE /api/admin/users/:id` - Delete user
- `POST /api/admin/users/:id/reset-password` - Reset password

### 10.5 Financial Reports

**Report Types**:

1. **Revenue Report**:

   - Total revenue (all time, period)
   - Commission earned
   - Vendor payouts
   - Net income
   - Revenue by category
   - Revenue by vendor

2. **Transaction Report**:

   - All transactions
   - Successful payments
   - Failed payments
   - Refunds processed
   - Pending transactions

3. **Booking Report**:

   - Total bookings
   - Completed bookings
   - Cancelled bookings
   - No-show bookings
   - Booking by category
   - Peak booking times

4. **Vendor Performance Report**:

   - Top vendors by revenue
   - Top vendors by bookings
   - Vendor ratings
   - New vs returning customers

5. **Customer Analytics**:
   - New customers
   - Returning customers
   - Customer lifetime value
   - Churn rate
   - Geographic distribution

**Export Options**:

- CSV
- Excel
- PDF
- JSON

**Endpoints**:

- `GET /api/admin/reports/revenue` - Revenue report
- `GET /api/admin/reports/transactions` - Transaction report
- `GET /api/admin/reports/bookings` - Booking report
- `GET /api/admin/reports/vendors` - Vendor report

### 10.6 System Settings

**Platform Configuration**:

1. **Commission Settings**:

   - Default commission rate
   - Min/max commission rates
   - Vendor-specific overrides

2. **Booking Settings**:

   - Minimum booking advance time
   - Maximum booking advance time
   - Cancellation policy
   - Refund policy

3. **Payment Settings**:

   - Payment gateway configuration
   - Supported payment methods
   - Currency settings

4. **Notification Settings**:

   - Email templates
   - SMS templates
   - Notification preferences defaults

5. **Feature Flags**:
   - Enable/disable features
   - Beta feature access
   - Maintenance mode

**Endpoints**:

- `GET /api/admin/settings` - Get all settings
- `PATCH /api/admin/settings` - Update settings

---

## Favorites System

### 11.1 Add to Favorites

**Features**:

- One-click add to favorites
- Duplicate prevention
- Unlimited favorites
- Quick access from profile

**Endpoints**:

- `POST /api/favorites` - Add favorite
- `GET /api/favorites` - List favorites
- `DELETE /api/favorites/:vendorId` - Remove favorite

### 11.2 Favorites List

**Display**:

- Grid/list view
- Vendor card with key info
- Distance from current location
- Quick book button
- Remove button

---

## Membership System

### 12.1 Membership Tiers

**Three Membership Tiers**:

#### 1. Essential - ₹999/month

**Benefits**:

- 1 complimentary treatment/month (up to ₹1,500)
- 10% discount on all services
- Priority booking
- Exclusive member events

#### 2. Premium - ₹2,499/month (Most Popular)

**Benefits**:

- 2 complimentary treatments/month (up to ₹3,000 each)
- 20% discount on all services
- Priority booking
- Exclusive workshops
- Early access to new services
- 1 guest session/month

#### 3. VIP - ₹4,999/month

**Benefits**:

- 3 complimentary treatments/month (up to ₹5,000 each)
- 30% discount on all services
- Highest priority booking
- VIP events and masterclasses
- Dedicated concierge service
- 2 guest sessions/month
- Complimentary products

### 12.2 Membership Features

**Billing Options**:

- Monthly billing
- Yearly billing (20% savings)
- Auto-renewal
- Cancel anytime

**Member Benefits Tracking**:

- Complimentary treatments used/remaining
- Discount amount saved
- Member since date
- Renewal date

**Member-Only Features**:

- Exclusive services
- Priority support
- Members-only events
- Special promotions

**Endpoints**:

- `GET /api/membership/plans` - List plans
- `POST /api/membership/subscribe` - Subscribe to plan
- `POST /api/membership/cancel` - Cancel membership
- `GET /api/membership/benefits` - View benefits usage

---

## PWA Features

### 13.1 Progressive Web App Capabilities

**PWA Features**:

- **Installable**: Add to home screen
- **Offline Support**: Service worker caching
- **Push Notifications**: Browser notifications
- **App-like Experience**: Full-screen, no browser UI
- **Fast Loading**: Cached assets
- **Background Sync**: Sync data when online

### 13.2 Manifest Configuration

**App Manifest** (`public/manifest.json`):

```json
{
  "name": "CityScroll - Beauty & Salon Services",
  "short_name": "CityScroll",
  "description": "Book beauty and salon services near you",
  "start_url": "/",
  "display": "standalone",
  "background_color": "#ffffff",
  "theme_color": "#6366f1",
  "icons": [
    {
      "src": "/icon-192x192.png",
      "sizes": "192x192",
      "type": "image/png"
    },
    {
      "src": "/icon-512x512.png",
      "sizes": "512x512",
      "type": "image/png"
    }
  ],
  "shortcuts": [
    {
      "name": "Book Appointment",
      "url": "/salons",
      "icon": "/icon-book.png"
    },
    {
      "name": "View Bookings",
      "url": "/bookings",
      "icon": "/icon-bookings.png"
    },
    {
      "name": "Favorites",
      "url": "/favorites",
      "icon": "/icon-favorites.png"
    }
  ]
}
```

### 13.3 Service Worker

**Service Worker Features** (`public/sw.js`):

- Cache static assets
- Cache API responses
- Offline fallback pages
- Background sync for bookings
- Push notification handling

**Caching Strategy**:

- **Network First**: API calls
- **Cache First**: Static assets (images, CSS, JS)
- **Stale While Revalidate**: Dynamic content

### 13.4 Offline Support

**Offline Capabilities**:

- Browse cached salons
- View cached bookings
- Access favorites
- Read cached reviews
- Offline fallback page

**Online Sync**:

- Queue actions when offline
- Auto-sync when back online
- Conflict resolution

---

## Internationalization

### 14.1 Supported Languages

**12 Languages**:

1. **English** (en) - Default
2. **Spanish** (es)
3. **French** (fr)
4. **German** (de)
5. **Italian** (it)
6. **Portuguese** (pt)
7. **Chinese** (zh)
8. **Japanese** (ja)
9. **Korean** (ko)
10. **Arabic** (ar) - RTL support
11. **Hindi** (hi)
12. **Russian** (ru)

### 14.2 Multi-Currency Support

**Supported Currencies**:

- USD - US Dollar
- EUR - Euro
- GBP - British Pound
- JPY - Japanese Yen
- INR - Indian Rupee
- CNY - Chinese Yuan
- CAD - Canadian Dollar
- AUD - Australian Dollar
- CHF - Swiss Franc
- SEK - Swedish Krona

**Currency Features**:

- Automatic conversion
- Real-time exchange rates
- Symbol formatting
- Decimal precision

### 14.3 Localization Features

**Localized Content**:

- UI strings and labels
- Date and time formats
- Number formatting
- Currency display
- Error messages
- Email templates
- SMS templates

**RTL Support**:

- Right-to-left layout for Arabic
- Mirrored UI components
- Text alignment
- Icon positioning

**Context-Based Translations**:

```javascript
import { useTranslation } from "@/components/i18n/LocalizationProvider";

const { t } = useTranslation();

<button>{t("booking.confirm")}</button>;
```

**Language Selection**:

- Dropdown in navigation
- Auto-detect browser language
- Remember user preference
- Instant switching (no reload)

---

## Analytics & Reporting

### 15.1 Platform Analytics

**Dashboard Metrics**:

- Total revenue
- Total bookings
- Active users
- Active vendors
- Average booking value
- Commission earned
- Growth rates

**Charts**:

- Revenue trends
- Booking volume
- User growth
- Geographic distribution
- Category popularity
- Peak hours/days

### 15.2 Vendor Analytics

**Vendor Dashboard Metrics**:

- Total revenue
- Total bookings
- New vs returning customers
- Average rating
- Review count
- Cancellation rate
- No-show rate

**Service Performance**:

- Most booked services
- Revenue by service
- Service ratings
- Service duration vs actual

**Customer Insights**:

- Customer demographics
- Booking patterns
- Repeat customer rate
- Customer lifetime value
- Geographic distribution

**Staff Performance**:

- Bookings per staff
- Revenue per staff
- Customer ratings
- No-show rates

**Time-Based Analytics**:

- Peak booking hours
- Busy days of week
- Seasonal trends
- Year-over-year comparison

### 15.3 Customer Analytics

**Booking Behavior**:

- Booking frequency
- Average spend
- Preferred categories
- Preferred vendors
- Booking lead time
- Cancellation patterns

**Engagement Metrics**:

- App usage
- Session duration
- Feature usage
- Review activity
- Referral activity

---

## Geolocation Services

### 16.1 Location Detection

**Detection Methods**:

1. **Browser Geolocation API**: HTML5 getCurrentPosition()
2. **IP-based Geolocation**: Fallback method
3. **Manual Entry**: Address autocomplete

### 16.2 Geocoding Services

**Address to Coordinates**:

- Convert address to lat/lng
- Used for vendor registration
- Search by address

**Reverse Geocoding**:

- Convert coordinates to address
- Display location names
- Area detection

### 16.3 Distance Calculations

**Haversine Formula**:

- Accurate distance between two points
- Accounts for Earth's curvature
- Results in kilometers or miles

### 16.4 Map Integration

**Features**:

- Display vendor location on map
- Show multiple vendors (map view)
- Get directions
- Street view (if available)

---

## Conclusion

CityScroll offers a comprehensive feature set covering:

- ✅ Complete booking lifecycle
- ✅ Secure dual authentication
- ✅ Integrated payments with auto-payouts
- ✅ AI-powered recommendations
- ✅ Multi-channel notifications
- ✅ Vendor verification and onboarding
- ✅ Comprehensive admin panel
- ✅ Review and rating system
- ✅ Flexible coupon system
- ✅ Membership tiers
- ✅ PWA capabilities
- ✅ 12 language support
- ✅ Advanced analytics

The platform is designed for scalability, performance, and user satisfaction across all stakeholder groups.
