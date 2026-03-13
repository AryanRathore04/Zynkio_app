# CityScroll - API Reference Documentation

Complete API endpoint documentation with request/response schemas and examples.

## Table of Contents

1. [Authentication](#authentication)
2. [User Management](#user-management)
3. [Bookings](#bookings)
4. [Payments](#payments)
5. [Vendors](#vendors)
6. [Services](#services)
7. [Staff](#staff)
8. [Reviews](#reviews)
9. [Favorites](#favorites)
10. [Coupons](#coupons)
11. [Notifications](#notifications)
12. [Search & Discovery](#search--discovery)
13. [Recommendations](#recommendations)
14. [Analytics](#analytics)
15. [Admin APIs](#admin-apis)
16. [Utility APIs](#utility-apis)

---

## Base URL

```
Development: http://localhost:3000/api
Production: https://cityscroll.com/api
```

## Authentication

All authenticated endpoints require an `Authorization` header with a JWT token:

```
Authorization: Bearer <access_token>
```

### Common Response Codes

- `200` - Success
- `201` - Created
- `400` - Bad Request
- `401` - Unauthorized
- `403` - Forbidden
- `404` - Not Found
- `429` - Too Many Requests
- `500` - Internal Server Error

---

## Authentication

### POST /api/auth/register

Create a new user account.

**Request Body**:

```json
{
  "name": "John Doe",
  "email": "john@example.com",
  "password": "SecurePass123!",
  "role": "customer",
  "phone": "+911234567890",
  "phoneCountryCode": "+91"
}
```

**Response** (201):

```json
{
  "success": true,
  "message": "Account created successfully",
  "data": {
    "user": {
      "_id": "507f1f77bcf86cd799439011",
      "name": "John Doe",
      "email": "john@example.com",
      "role": "customer",
      "isEmailVerified": false,
      "createdAt": "2026-01-02T10:00:00.000Z"
    },
    "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "expiresIn": "15m"
  }
}
```

---

### POST /api/auth/signin

Sign in with email and password.

**Request Body**:

```json
{
  "email": "john@example.com",
  "password": "SecurePass123!"
}
```

**Response** (200):

```json
{
  "success": true,
  "message": "Signed in successfully",
  "data": {
    "user": {
      "_id": "507f1f77bcf86cd799439011",
      "name": "John Doe",
      "email": "john@example.com",
      "role": "customer",
      "profilePicture": "https://cdn.cityscroll.com/profiles/user.jpg"
    },
    "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "expiresIn": "15m"
  }
}
```

**Note**: Refresh token set as HttpOnly cookie.

---

### POST /api/auth/phone/request-otp

Request OTP for phone authentication.

**Request Body**:

```json
{
  "phone": "+911234567890",
  "countryCode": "+91"
}
```

**Response** (200):

```json
{
  "success": true,
  "message": "OTP sent successfully",
  "data": {
    "expiresIn": 300
  }
}
```

**Rate Limit**: 3 requests per 15 minutes per phone number.

---

### POST /api/auth/phone/verify-otp

Verify OTP and sign in/create account.

**Request Body**:

```json
{
  "phone": "+911234567890",
  "otp": "123456",
  "name": "John Doe"
}
```

**Response** (200):

```json
{
  "success": true,
  "message": "Phone verified successfully",
  "data": {
    "user": {
      "_id": "507f1f77bcf86cd799439011",
      "name": "John Doe",
      "phone": "+911234567890",
      "role": "customer",
      "isPhoneVerified": true
    },
    "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "expiresIn": "15m",
    "isNewUser": true
  }
}
```

---

### POST /api/auth/phone/link-account

Link phone number to existing email account.

**Headers**: `Authorization: Bearer <token>`

**Request Body**:

```json
{
  "phone": "+911234567890",
  "otp": "123456"
}
```

**Response** (200):

```json
{
  "success": true,
  "message": "Phone number linked successfully",
  "data": {
    "user": {
      "_id": "507f1f77bcf86cd799439011",
      "email": "john@example.com",
      "phone": "+911234567890",
      "isPhoneVerified": true
    }
  }
}
```

---

### POST /api/auth/refresh

Refresh access token using refresh token cookie.

**Headers**: Cookie with refresh token (automatically sent by browser)

**Response** (200):

```json
{
  "success": true,
  "data": {
    "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "expiresIn": "15m"
  }
}
```

---

### POST /api/auth/signout

Sign out and clear tokens.

**Headers**: `Authorization: Bearer <token>`

**Response** (200):

```json
{
  "success": true,
  "message": "Signed out successfully"
}
```

---

### POST /api/auth/forgot-password

Request password reset email.

**Request Body**:

```json
{
  "email": "john@example.com"
}
```

**Response** (200):

```json
{
  "success": true,
  "message": "Password reset email sent"
}
```

---

### POST /api/auth/reset-password

Reset password with token from email.

**Request Body**:

```json
{
  "token": "reset_token_from_email",
  "password": "NewSecurePass123!"
}
```

**Response** (200):

```json
{
  "success": true,
  "message": "Password reset successfully"
}
```

---

## User Management

### GET /api/user/profile

Get current user profile.

**Headers**: `Authorization: Bearer <token>`

**Response** (200):

```json
{
  "success": true,
  "data": {
    "user": {
      "_id": "507f1f77bcf86cd799439011",
      "name": "John Doe",
      "email": "john@example.com",
      "phone": "+911234567890",
      "role": "customer",
      "profilePicture": "https://cdn.cityscroll.com/profiles/user.jpg",
      "isEmailVerified": true,
      "isPhoneVerified": true,
      "createdAt": "2026-01-01T00:00:00.000Z"
    },
    "customerProfile": {
      "dateOfBirth": "1990-01-01",
      "gender": "male",
      "address": {
        "street": "123 Main St",
        "city": "Mumbai",
        "state": "Maharashtra",
        "zipCode": "400001",
        "country": "India",
        "coordinates": {
          "lat": 19.076,
          "lng": 72.8777
        }
      },
      "preferences": {
        "preferredCategories": ["Haircut", "Spa"],
        "preferredPriceRange": {
          "min": 500,
          "max": 2000
        }
      },
      "membershipTier": "premium",
      "totalBookings": 15
    }
  }
}
```

---

### PATCH /api/user/profile

Update user profile.

**Headers**: `Authorization: Bearer <token>`

**Request Body**:

```json
{
  "name": "John Updated",
  "dateOfBirth": "1990-01-01",
  "gender": "male",
  "address": {
    "street": "123 Main St",
    "city": "Mumbai",
    "state": "Maharashtra",
    "zipCode": "400001",
    "country": "India"
  },
  "preferences": {
    "preferredCategories": ["Haircut", "Massage"],
    "preferredPriceRange": {
      "min": 500,
      "max": 3000
    }
  }
}
```

**Response** (200):

```json
{
  "success": true,
  "message": "Profile updated successfully",
  "data": {
    "user": {
      /* updated user object */
    }
  }
}
```

---

### POST /api/user/upload-photo

Upload profile picture.

**Headers**: `Authorization: Bearer <token>`

**Request**: `multipart/form-data`

- `photo`: Image file (JPEG, PNG, max 5MB)

**Response** (200):

```json
{
  "success": true,
  "message": "Profile picture uploaded successfully",
  "data": {
    "profilePicture": "https://cdn.cityscroll.com/profiles/user_123.jpg"
  }
}
```

---

## Bookings

### POST /api/bookings

Create a new booking.

**Headers**: `Authorization: Bearer <token>`

**Request Body**:

```json
{
  "vendorId": "507f1f77bcf86cd799439012",
  "serviceId": "507f1f77bcf86cd799439013",
  "staffId": "507f1f77bcf86cd799439014",
  "date": "2026-01-15",
  "timeSlot": {
    "start": "10:00",
    "end": "11:00"
  },
  "customerNotes": "Please use organic products",
  "couponCode": "SAVE20"
}
```

**Response** (201):

```json
{
  "success": true,
  "message": "Booking created successfully",
  "data": {
    "booking": {
      "_id": "507f1f77bcf86cd799439015",
      "customerId": "507f1f77bcf86cd799439011",
      "vendorId": "507f1f77bcf86cd799439012",
      "serviceId": "507f1f77bcf86cd799439013",
      "staffId": "507f1f77bcf86cd799439014",
      "date": "2026-01-15T00:00:00.000Z",
      "timeSlot": {
        "start": "10:00",
        "end": "11:00"
      },
      "status": "pending",
      "totalAmount": 1000,
      "discount": 200,
      "finalAmount": 800,
      "paymentStatus": "pending",
      "orderId": "order_abc123",
      "createdAt": "2026-01-02T10:00:00.000Z"
    },
    "order": {
      "razorpayOrderId": "order_abc123",
      "amount": 800,
      "currency": "INR"
    }
  }
}
```

---

### GET /api/bookings

List bookings for current user.

**Headers**: `Authorization: Bearer <token>`

**Query Parameters**:

- `status` (optional): Filter by status (pending, confirmed, completed, cancelled)
- `page` (optional): Page number (default: 1)
- `limit` (optional): Items per page (default: 20, max: 100)
- `sortBy` (optional): Sort field (date, createdAt)
- `order` (optional): Sort order (asc, desc)

**Example**: `/api/bookings?status=confirmed&page=1&limit=10`

**Response** (200):

```json
{
  "success": true,
  "data": {
    "bookings": [
      {
        "_id": "507f1f77bcf86cd799439015",
        "vendor": {
          "_id": "507f1f77bcf86cd799439012",
          "businessName": "Elite Salon & Spa",
          "address": {
            "city": "Mumbai",
            "state": "Maharashtra"
          }
        },
        "service": {
          "_id": "507f1f77bcf86cd799439013",
          "name": "Premium Haircut",
          "duration": 60
        },
        "staff": {
          "_id": "507f1f77bcf86cd799439014",
          "name": "Alice Smith"
        },
        "date": "2026-01-15T00:00:00.000Z",
        "timeSlot": {
          "start": "10:00",
          "end": "11:00"
        },
        "status": "confirmed",
        "finalAmount": 800,
        "paymentStatus": "paid",
        "createdAt": "2026-01-02T10:00:00.000Z"
      }
    ],
    "pagination": {
      "total": 15,
      "page": 1,
      "limit": 10,
      "pages": 2,
      "hasNext": true,
      "hasPrev": false
    }
  }
}
```

---

### GET /api/bookings/:id

Get booking details.

**Headers**: `Authorization: Bearer <token>`

**Response** (200):

```json
{
  "success": true,
  "data": {
    "booking": {
      "_id": "507f1f77bcf86cd799439015",
      "customer": {
        "_id": "507f1f77bcf86cd799439011",
        "name": "John Doe",
        "phone": "+911234567890"
      },
      "vendor": {
        "_id": "507f1f77bcf86cd799439012",
        "businessName": "Elite Salon & Spa",
        "address": {
          "street": "123 Main St",
          "city": "Mumbai",
          "state": "Maharashtra",
          "coordinates": {
            "lat": 19.076,
            "lng": 72.8777
          }
        },
        "phone": "+919876543210"
      },
      "service": {
        "_id": "507f1f77bcf86cd799439013",
        "name": "Premium Haircut",
        "description": "Includes wash, cut, and styling",
        "duration": 60,
        "price": 1000
      },
      "staff": {
        "_id": "507f1f77bcf86cd799439014",
        "name": "Alice Smith",
        "photo": "https://cdn.cityscroll.com/staff/alice.jpg",
        "rating": 4.8
      },
      "date": "2026-01-15T00:00:00.000Z",
      "timeSlot": {
        "start": "10:00",
        "end": "11:00"
      },
      "status": "confirmed",
      "totalAmount": 1000,
      "discount": 200,
      "finalAmount": 800,
      "paymentStatus": "paid",
      "customerNotes": "Please use organic products",
      "vendorNotes": "Customer prefers organic products",
      "reminderSent": true,
      "createdAt": "2026-01-02T10:00:00.000Z"
    }
  }
}
```

---

### PATCH /api/bookings/:id

Update booking (vendor only).

**Headers**: `Authorization: Bearer <token>`

**Permissions**: Vendor, Admin

**Request Body**:

```json
{
  "status": "confirmed",
  "staffId": "507f1f77bcf86cd799439014",
  "vendorNotes": "Confirmed for 10 AM"
}
```

**Response** (200):

```json
{
  "success": true,
  "message": "Booking updated successfully",
  "data": {
    "booking": {
      /* updated booking object */
    }
  }
}
```

---

### POST /api/bookings/:id/cancel

Cancel a booking.

**Headers**: `Authorization: Bearer <token>`

**Request Body**:

```json
{
  "cancellationReason": "Schedule conflict"
}
```

**Response** (200):

```json
{
  "success": true,
  "message": "Booking cancelled successfully",
  "data": {
    "booking": {
      "_id": "507f1f77bcf86cd799439015",
      "status": "cancelled",
      "cancelledBy": "customer",
      "cancellationReason": "Schedule conflict",
      "cancelledAt": "2026-01-02T11:00:00.000Z"
    },
    "refund": {
      "amount": 800,
      "status": "processing",
      "expectedDate": "2026-01-05"
    }
  }
}
```

---

### POST /api/bookings/:id/reschedule

Reschedule a booking.

**Headers**: `Authorization: Bearer <token>`

**Request Body**:

```json
{
  "date": "2026-01-20",
  "timeSlot": {
    "start": "14:00",
    "end": "15:00"
  }
}
```

**Response** (200):

```json
{
  "success": true,
  "message": "Booking rescheduled successfully",
  "data": {
    "booking": {
      /* updated booking object */
    }
  }
}
```

---

### POST /api/bookings/:id/complete

Mark booking as completed (vendor only).

**Headers**: `Authorization: Bearer <token>`

**Permissions**: Vendor, Admin

**Response** (200):

```json
{
  "success": true,
  "message": "Booking marked as completed",
  "data": {
    "booking": {
      "_id": "507f1f77bcf86cd799439015",
      "status": "completed"
    }
  }
}
```

---

### GET /api/bookings/availability

Check available time slots.

**Query Parameters**:

- `vendorId` (required): Vendor ID
- `serviceId` (required): Service ID
- `date` (required): Date (YYYY-MM-DD)
- `staffId` (optional): Specific staff member

**Example**: `/api/bookings/availability?vendorId=123&serviceId=456&date=2026-01-15`

**Response** (200):

```json
{
  "success": true,
  "data": {
    "availableSlots": [
      {
        "start": "09:00",
        "end": "10:00",
        "staffId": "507f1f77bcf86cd799439014",
        "staffName": "Alice Smith"
      },
      {
        "start": "10:00",
        "end": "11:00",
        "staffId": "507f1f77bcf86cd799439014",
        "staffName": "Alice Smith"
      },
      {
        "start": "14:00",
        "end": "15:00",
        "staffId": "507f1f77bcf86cd799439016",
        "staffName": "Bob Johnson"
      }
    ],
    "serviceDuration": 60,
    "businessHours": {
      "open": "09:00",
      "close": "20:00"
    }
  }
}
```

---

### GET /api/bookings/:id/receipt

Download booking receipt PDF.

**Headers**: `Authorization: Bearer <token>`

**Response**: PDF file

---

## Payments

### POST /api/payments/create

Create Razorpay payment order.

**Headers**: `Authorization: Bearer <token>`

**Request Body**:

```json
{
  "bookingId": "507f1f77bcf86cd799439015"
}
```

**Response** (200):

```json
{
  "success": true,
  "data": {
    "order": {
      "razorpayOrderId": "order_abc123xyz",
      "amount": 80000,
      "currency": "INR",
      "receipt": "receipt_123"
    },
    "key": "rzp_test_xxxxxxxxxxxx",
    "booking": {
      "_id": "507f1f77bcf86cd799439015",
      "finalAmount": 800
    }
  }
}
```

---

### POST /api/payments/verify

Verify payment signature.

**Headers**: `Authorization: Bearer <token>`

**Request Body**:

```json
{
  "razorpayOrderId": "order_abc123xyz",
  "razorpayPaymentId": "pay_xyz789abc",
  "razorpaySignature": "signature_hash",
  "bookingId": "507f1f77bcf86cd799439015"
}
```

**Response** (200):

```json
{
  "success": true,
  "message": "Payment verified successfully",
  "data": {
    "booking": {
      "_id": "507f1f77bcf86cd799439015",
      "status": "confirmed",
      "paymentStatus": "paid",
      "paymentId": "pay_xyz789abc"
    },
    "transaction": {
      "_id": "507f1f77bcf86cd799439020",
      "type": "payment",
      "amount": 800,
      "status": "completed",
      "vendorAmount": 720,
      "platformAmount": 80,
      "commissionRate": 0.1
    }
  }
}
```

---

### POST /api/payments/refund

Process refund (admin/automatic).

**Headers**: `Authorization: Bearer <token>`

**Permissions**: Admin, System

**Request Body**:

```json
{
  "bookingId": "507f1f77bcf86cd799439015",
  "amount": 800,
  "reason": "Booking cancelled"
}
```

**Response** (200):

```json
{
  "success": true,
  "message": "Refund processed successfully",
  "data": {
    "refund": {
      "razorpayRefundId": "rfnd_xyz123",
      "amount": 800,
      "status": "processed"
    }
  }
}
```

---

### POST /api/payments/webhook

Handle Razorpay webhooks.

**Headers**: `x-razorpay-signature: <signature>`

**Request Body**: Razorpay event payload

**Response** (200):

```json
{
  "received": true
}
```

---

## Vendors

### GET /api/vendors

List all vendors (public).

**Query Parameters**:

- `page` (optional): Page number
- `limit` (optional): Items per page
- `category` (optional): Filter by category
- `city` (optional): Filter by city
- `verified` (optional): Filter by verification status

**Response** (200):

```json
{
  "success": true,
  "data": {
    "vendors": [
      {
        "_id": "507f1f77bcf86cd799439012",
        "businessName": "Elite Salon & Spa",
        "description": "Premium beauty services",
        "address": {
          "city": "Mumbai",
          "state": "Maharashtra"
        },
        "categories": ["Haircut", "Spa", "Facial"],
        "averageRating": 4.7,
        "totalReviews": 150,
        "isVerified": true,
        "gallery": ["https://cdn.cityscroll.com/vendors/elite-1.jpg"]
      }
    ],
    "pagination": {
      /* pagination info */
    }
  }
}
```

---

### GET /api/vendors/:id

Get vendor details (public).

**Response** (200):

```json
{
  "success": true,
  "data": {
    "vendor": {
      "_id": "507f1f77bcf86cd799439012",
      "businessName": "Elite Salon & Spa",
      "businessType": "salon",
      "description": "Premium beauty services with experienced professionals",
      "address": {
        "street": "123 Main St",
        "city": "Mumbai",
        "state": "Maharashtra",
        "zipCode": "400001",
        "country": "India",
        "coordinates": {
          "lat": 19.076,
          "lng": 72.8777
        }
      },
      "phone": "+919876543210",
      "website": "https://elitesalon.com",
      "businessHours": {
        "monday": { "open": "09:00", "close": "20:00", "isClosed": false },
        "tuesday": { "open": "09:00", "close": "20:00", "isClosed": false }
      },
      "categories": ["Haircut", "Spa", "Facial"],
      "gallery": [
        "https://cdn.cityscroll.com/vendors/elite-1.jpg",
        "https://cdn.cityscroll.com/vendors/elite-2.jpg"
      ],
      "amenities": ["Parking", "WiFi", "Credit Card", "Wheelchair Accessible"],
      "paymentMethods": ["Cash", "Card", "UPI"],
      "averageRating": 4.7,
      "totalReviews": 150,
      "totalBookings": 1250,
      "isVerified": true,
      "verificationScore": 95
    },
    "services": [
      /* list of services */
    ],
    "staff": [
      /* list of staff */
    ],
    "recentReviews": [
      /* recent reviews */
    ]
  }
}
```

---

### POST /api/vendor/onboarding

Submit vendor onboarding application.

**Headers**: `Authorization: Bearer <token>`

**Permissions**: User with vendor role

**Request Body**:

```json
{
  "businessName": "Elite Salon & Spa",
  "businessType": "salon",
  "description": "Premium beauty services",
  "address": {
    "street": "123 Main St",
    "city": "Mumbai",
    "state": "Maharashtra",
    "zipCode": "400001",
    "country": "India",
    "coordinates": {
      "lat": 19.076,
      "lng": 72.8777
    }
  },
  "phone": "+919876543210",
  "website": "https://elitesalon.com",
  "businessHours": {
    /* business hours */
  },
  "categories": ["Haircut", "Spa"],
  "amenities": ["Parking", "WiFi"],
  "paymentMethods": ["Cash", "Card", "UPI"]
}
```

**Response** (201):

```json
{
  "success": true,
  "message": "Onboarding application submitted successfully",
  "data": {
    "vendor": {
      /* vendor object */
    },
    "verificationStatus": "pending"
  }
}
```

---

### GET /api/vendor/profile

Get vendor profile (authenticated vendor).

**Headers**: `Authorization: Bearer <token>`

**Permissions**: Vendor

**Response** (200):

```json
{
  "success": true,
  "data": {
    "vendor": {
      /* complete vendor profile */
    }
  }
}
```

---

### PATCH /api/vendor/profile

Update vendor profile.

**Headers**: `Authorization: Bearer <token>`

**Permissions**: Vendor

**Request Body**: Partial vendor object

**Response** (200):

```json
{
  "success": true,
  "message": "Profile updated successfully",
  "data": {
    "vendor": {
      /* updated vendor object */
    }
  }
}
```

---

### POST /api/vendor/services

Create a new service.

**Headers**: `Authorization: Bearer <token>`

**Permissions**: Vendor

**Request Body**:

```json
{
  "name": "Premium Haircut",
  "description": "Includes wash, cut, and styling",
  "category": "Haircut",
  "subcategory": "Men's Haircut",
  "price": 1000,
  "discountedPrice": 800,
  "duration": 60,
  "images": ["https://cdn.cityscroll.com/services/haircut-1.jpg"],
  "staffIds": ["507f1f77bcf86cd799439014"],
  "isActive": true
}
```

**Response** (201):

```json
{
  "success": true,
  "message": "Service created successfully",
  "data": {
    "service": {
      "_id": "507f1f77bcf86cd799439013",
      "vendorId": "507f1f77bcf86cd799439012",
      "name": "Premium Haircut",
      "category": "Haircut",
      "price": 1000,
      "discountedPrice": 800,
      "duration": 60,
      "isActive": true,
      "createdAt": "2026-01-02T10:00:00.000Z"
    }
  }
}
```

---

### GET /api/vendor/services

List vendor services.

**Headers**: `Authorization: Bearer <token>`

**Permissions**: Vendor

**Query Parameters**:

- `category` (optional): Filter by category
- `isActive` (optional): Filter by active status

**Response** (200):

```json
{
  "success": true,
  "data": {
    "services": [
      /* array of service objects */
    ]
  }
}
```

---

### PATCH /api/vendor/services/:id

Update service.

**Headers**: `Authorization: Bearer <token>`

**Permissions**: Vendor

**Request Body**: Partial service object

**Response** (200):

```json
{
  "success": true,
  "message": "Service updated successfully",
  "data": {
    "service": {
      /* updated service object */
    }
  }
}
```

---

### DELETE /api/vendor/services/:id

Delete service.

**Headers**: `Authorization: Bearer <token>`

**Permissions**: Vendor

**Response** (200):

```json
{
  "success": true,
  "message": "Service deleted successfully"
}
```

---

## Staff

### POST /api/vendor/staff

Add staff member.

**Headers**: `Authorization: Bearer <token>`

**Permissions**: Vendor

**Request Body**:

```json
{
  "name": "Alice Smith",
  "email": "alice@example.com",
  "phone": "+911234567890",
  "specializations": ["Haircut", "Hair Color"],
  "photo": "https://cdn.cityscroll.com/staff/alice.jpg",
  "bio": "10 years of experience in hair styling",
  "experience": 10,
  "schedule": {
    "monday": {
      "isAvailable": true,
      "timeSlots": [{ "start": "09:00", "end": "18:00" }],
      "breakTimes": [{ "start": "13:00", "end": "14:00" }]
    }
  },
  "isActive": true
}
```

**Response** (201):

```json
{
  "success": true,
  "message": "Staff member added successfully",
  "data": {
    "staff": {
      /* staff object */
    }
  }
}
```

---

### GET /api/vendor/staff

List staff members.

**Headers**: `Authorization: Bearer <token>`

**Permissions**: Vendor

**Response** (200):

```json
{
  "success": true,
  "data": {
    "staff": [
      /* array of staff objects */
    ]
  }
}
```

---

### PATCH /api/vendor/staff/:id

Update staff member.

**Headers**: `Authorization: Bearer <token>`

**Permissions**: Vendor

**Request Body**: Partial staff object

**Response** (200):

```json
{
  "success": true,
  "message": "Staff member updated successfully",
  "data": {
    "staff": {
      /* updated staff object */
    }
  }
}
```

---

### DELETE /api/vendor/staff/:id

Remove staff member.

**Headers**: `Authorization: Bearer <token>`

**Permissions**: Vendor

**Response** (200):

```json
{
  "success": true,
  "message": "Staff member removed successfully"
}
```

---

## Reviews

### POST /api/reviews

Create a review.

**Headers**: `Authorization: Bearer <token>`

**Request Body**:

```json
{
  "bookingId": "507f1f77bcf86cd799439015",
  "vendorId": "507f1f77bcf86cd799439012",
  "rating": 5,
  "comment": "Excellent service! Highly recommended.",
  "photos": ["https://cdn.cityscroll.com/reviews/review-1.jpg"],
  "isAnonymous": false
}
```

**Response** (201):

```json
{
  "success": true,
  "message": "Review submitted successfully",
  "data": {
    "review": {
      "_id": "507f1f77bcf86cd799439021",
      "customerId": "507f1f77bcf86cd799439011",
      "vendorId": "507f1f77bcf86cd799439012",
      "bookingId": "507f1f77bcf86cd799439015",
      "rating": 5,
      "comment": "Excellent service! Highly recommended.",
      "isVerifiedBooking": true,
      "status": "published",
      "createdAt": "2026-01-02T10:00:00.000Z"
    }
  }
}
```

---

### GET /api/reviews

List reviews.

**Query Parameters**:

- `vendorId` (optional): Filter by vendor
- `customerId` (optional): Filter by customer
- `page` (optional): Page number
- `limit` (optional): Items per page

**Response** (200):

```json
{
  "success": true,
  "data": {
    "reviews": [
      {
        "_id": "507f1f77bcf86cd799439021",
        "customer": {
          "name": "John Doe",
          "profilePicture": "https://cdn.cityscroll.com/profiles/john.jpg"
        },
        "vendor": {
          "businessName": "Elite Salon & Spa"
        },
        "rating": 5,
        "comment": "Excellent service! Highly recommended.",
        "photos": ["https://cdn.cityscroll.com/reviews/review-1.jpg"],
        "isVerifiedBooking": true,
        "vendorResponse": {
          "message": "Thank you for your kind words!",
          "respondedAt": "2026-01-02T12:00:00.000Z"
        },
        "helpfulCount": 12,
        "createdAt": "2026-01-02T10:00:00.000Z"
      }
    ],
    "pagination": {
      /* pagination info */
    }
  }
}
```

---

### POST /api/reviews/:id/respond

Vendor response to review.

**Headers**: `Authorization: Bearer <token>`

**Permissions**: Vendor

**Request Body**:

```json
{
  "message": "Thank you for your kind words! We're glad you enjoyed the service."
}
```

**Response** (200):

```json
{
  "success": true,
  "message": "Response added successfully",
  "data": {
    "review": {
      /* updated review with response */
    }
  }
}
```

---

### POST /api/reviews/:id/helpful

Mark review as helpful.

**Headers**: `Authorization: Bearer <token>`

**Response** (200):

```json
{
  "success": true,
  "message": "Review marked as helpful",
  "data": {
    "helpfulCount": 13
  }
}
```

---

## Favorites

### POST /api/favorites

Add vendor to favorites.

**Headers**: `Authorization: Bearer <token>`

**Request Body**:

```json
{
  "vendorId": "507f1f77bcf86cd799439012"
}
```

**Response** (201):

```json
{
  "success": true,
  "message": "Added to favorites",
  "data": {
    "favorite": {
      "_id": "507f1f77bcf86cd799439022",
      "customerId": "507f1f77bcf86cd799439011",
      "vendorId": "507f1f77bcf86cd799439012",
      "createdAt": "2026-01-02T10:00:00.000Z"
    }
  }
}
```

---

### GET /api/favorites

List favorite vendors.

**Headers**: `Authorization: Bearer <token>`

**Response** (200):

```json
{
  "success": true,
  "data": {
    "favorites": [
      {
        "_id": "507f1f77bcf86cd799439022",
        "vendor": {
          "_id": "507f1f77bcf86cd799439012",
          "businessName": "Elite Salon & Spa",
          "address": {
            "city": "Mumbai"
          },
          "averageRating": 4.7,
          "isVerified": true
        },
        "createdAt": "2026-01-02T10:00:00.000Z"
      }
    ]
  }
}
```

---

### DELETE /api/favorites/:vendorId

Remove vendor from favorites.

**Headers**: `Authorization: Bearer <token>`

**Response** (200):

```json
{
  "success": true,
  "message": "Removed from favorites"
}
```

---

## Coupons

### POST /api/coupons/validate

Validate coupon code.

**Headers**: `Authorization: Bearer <token>`

**Request Body**:

```json
{
  "code": "SAVE20",
  "vendorId": "507f1f77bcf86cd799439012",
  "serviceId": "507f1f77bcf86cd799439013",
  "amount": 1000,
  "date": "2026-01-15",
  "timeSlot": "10:00"
}
```

**Response** (200):

```json
{
  "success": true,
  "data": {
    "valid": true,
    "coupon": {
      "code": "SAVE20",
      "type": "percentage",
      "value": 20,
      "description": "Get 20% off on all services"
    },
    "discount": {
      "amount": 200,
      "finalAmount": 800
    }
  }
}
```

---

### GET /api/coupons/available

Get available coupons for user.

**Headers**: `Authorization: Bearer <token>`

**Query Parameters**:

- `vendorId` (optional): Filter by vendor

**Response** (200):

```json
{
  "success": true,
  "data": {
    "coupons": [
      {
        "code": "SAVE20",
        "description": "Get 20% off on all services",
        "type": "percentage",
        "value": 20,
        "minBookingAmount": 500,
        "maxDiscount": 300,
        "validUntil": "2026-01-31T23:59:59.000Z"
      }
    ]
  }
}
```

---

### POST /api/vendor/coupons

Create vendor coupon (vendor only).

**Headers**: `Authorization: Bearer <token>`

**Permissions**: Vendor

**Request Body**:

```json
{
  "code": "VENDOR20",
  "description": "20% off at our salon",
  "type": "percentage",
  "value": 20,
  "minBookingAmount": 500,
  "maxDiscount": 500,
  "applicableCategories": ["Haircut"],
  "validFrom": "2026-01-01",
  "validUntil": "2026-01-31",
  "maxUsageTotal": 100,
  "maxUsagePerCustomer": 1,
  "isActive": true
}
```

**Response** (201):

```json
{
  "success": true,
  "message": "Coupon created successfully",
  "data": {
    "coupon": {
      /* coupon object */
    }
  }
}
```

---

## Notifications

### GET /api/notifications

List user notifications.

**Headers**: `Authorization: Bearer <token>`

**Query Parameters**:

- `status` (optional): Filter by status (unread, read, all)
- `page` (optional): Page number
- `limit` (optional): Items per page

**Response** (200):

```json
{
  "success": true,
  "data": {
    "notifications": [
      {
        "_id": "507f1f77bcf86cd799439023",
        "type": "booking_confirmed",
        "title": "Booking Confirmed",
        "message": "Your booking at Elite Salon & Spa has been confirmed.",
        "data": {
          "bookingId": "507f1f77bcf86cd799439015"
        },
        "status": "sent",
        "readAt": null,
        "createdAt": "2026-01-02T10:00:00.000Z"
      }
    ],
    "unreadCount": 5,
    "pagination": {
      /* pagination info */
    }
  }
}
```

---

### PATCH /api/notifications/:id/read

Mark notification as read.

**Headers**: `Authorization: Bearer <token>`

**Response** (200):

```json
{
  "success": true,
  "message": "Notification marked as read"
}
```

---

### DELETE /api/notifications/:id

Delete notification.

**Headers**: `Authorization: Bearer <token>`

**Response** (200):

```json
{
  "success": true,
  "message": "Notification deleted"
}
```

---

## Search & Discovery

### GET /api/salons/search

Search salons.

**Query Parameters**:

- `q` (optional): Search query
- `lat` (optional): Latitude
- `lng` (optional): Longitude
- `radius` (optional): Search radius in km (default: 10)
- `category` (optional): Filter by category
- `minRating` (optional): Minimum rating
- `minPrice` (optional): Minimum price
- `maxPrice` (optional): Maximum price
- `amenities` (optional): Comma-separated amenities
- `sortBy` (optional): Sort field (distance, rating, price)
- `order` (optional): Sort order (asc, desc)
- `page` (optional): Page number
- `limit` (optional): Items per page

**Example**: `/api/salons/search?lat=19.0760&lng=72.8777&radius=10&category=Haircut&minRating=4`

**Response** (200):

```json
{
  "success": true,
  "data": {
    "results": [
      {
        "vendor": {
          /* vendor object */
        },
        "distance": 2.3,
        "matchScore": 87
      }
    ],
    "pagination": {
      /* pagination info */
    },
    "filters": {
      "appliedFilters": {
        "category": "Haircut",
        "minRating": 4
      }
    }
  }
}
```

---

### POST /api/salons/near-me

Get salons near user location.

**Request Body**:

```json
{
  "lat": 19.076,
  "lng": 72.8777,
  "radius": 10
}
```

**Response** (200):

```json
{
  "success": true,
  "data": {
    "salons": [
      /* array of nearby vendors */
    ]
  }
}
```

---

### GET /api/services/search

Search services.

**Query Parameters**:

- `q` (required): Search query
- `category` (optional): Filter by category
- `minPrice` (optional): Minimum price
- `maxPrice` (optional): Maximum price

**Response** (200):

```json
{
  "success": true,
  "data": {
    "services": [
      /* array of matching services */
    ]
  }
}
```

---

## Recommendations

### GET /api/recommendations

Get personalized salon recommendations.

**Headers**: `Authorization: Bearer <token>`

**Query Parameters**:

- `lat` (optional): Current latitude
- `lng` (optional): Current longitude

**Response** (200):

```json
{
  "success": true,
  "data": {
    "recommendations": [
      {
        "vendor": {
          /* vendor object */
        },
        "matchScore": 87,
        "matchReasons": [
          "Near your location (2.3 km)",
          "Matches your preferred categories",
          "Highly rated (4.8 stars)"
        ],
        "suggestedServices": [
          {
            "service": {
              /* service object */
            },
            "reason": "Based on your past bookings"
          }
        ]
      }
    ]
  }
}
```

---

## Analytics

### GET /api/analytics

Platform analytics (admin only).

**Headers**: `Authorization: Bearer <token>`

**Permissions**: Admin

**Query Parameters**:

- `startDate` (optional): Start date (YYYY-MM-DD)
- `endDate` (optional): End date (YYYY-MM-DD)
- `period` (optional): Period (day, week, month, year)

**Response** (200):

```json
{
  "success": true,
  "data": {
    "overview": {
      "totalRevenue": 500000,
      "totalBookings": 1500,
      "activeUsers": 5000,
      "activeVendors": 150
    },
    "trends": {
      "revenue": [
        /* time series data */
      ],
      "bookings": [
        /* time series data */
      ]
    },
    "topVendors": [
      /* top performing vendors */
    ],
    "topServices": [
      /* most booked services */
    ]
  }
}
```

---

### GET /api/vendor/analytics

Vendor analytics.

**Headers**: `Authorization: Bearer <token>`

**Permissions**: Vendor

**Query Parameters**:

- `startDate` (optional): Start date
- `endDate` (optional): End date
- `period` (optional): Period

**Response** (200):

```json
{
  "success": true,
  "data": {
    "overview": {
      "totalRevenue": 50000,
      "totalBookings": 200,
      "averageRating": 4.7,
      "repeatCustomerRate": 0.45
    },
    "bookingStats": {
      "completed": 180,
      "cancelled": 15,
      "noShow": 5
    },
    "topServices": [
      /* most booked services */
    ],
    "peakHours": [
      /* busy hours */
    ],
    "revenueByService": [
      /* revenue breakdown */
    ]
  }
}
```

---

## Admin APIs

### GET /api/admin/vendors/pending

List pending vendor approvals.

**Headers**: `Authorization: Bearer <token>`

**Permissions**: Admin

**Response** (200):

```json
{
  "success": true,
  "data": {
    "vendors": [
      /* array of pending vendors */
    ]
  }
}
```

---

### POST /api/admin/vendors/:id/approve

Approve vendor application.

**Headers**: `Authorization: Bearer <token>`

**Permissions**: Admin

**Response** (200):

```json
{
  "success": true,
  "message": "Vendor approved successfully"
}
```

---

### POST /api/admin/vendors/:id/reject

Reject vendor application.

**Headers**: `Authorization: Bearer <token>`

**Permissions**: Admin

**Request Body**:

```json
{
  "reason": "Incomplete documentation"
}
```

**Response** (200):

```json
{
  "success": true,
  "message": "Vendor rejected"
}
```

---

### GET /api/admin/payouts/pending

List pending payouts.

**Headers**: `Authorization: Bearer <token>`

**Permissions**: Admin

**Response** (200):

```json
{
  "success": true,
  "data": {
    "payouts": [
      /* array of pending payouts */
    ],
    "totalAmount": 50000
  }
}
```

---

### POST /api/admin/payouts/:id/process

Process manual payout.

**Headers**: `Authorization: Bearer <token>`

**Permissions**: Admin

**Request Body**:

```json
{
  "method": "bank_transfer",
  "notes": "Processed manually due to technical issue"
}
```

**Response** (200):

```json
{
  "success": true,
  "message": "Payout processed successfully"
}
```

---

### GET /api/admin/users

List all users.

**Headers**: `Authorization: Bearer <token>`

**Permissions**: Admin

**Query Parameters**:

- `role` (optional): Filter by role
- `search` (optional): Search by name/email
- `page` (optional): Page number
- `limit` (optional): Items per page

**Response** (200):

```json
{
  "success": true,
  "data": {
    "users": [
      /* array of users */
    ],
    "pagination": {
      /* pagination info */
    }
  }
}
```

---

### POST /api/admin/notifications/broadcast

Broadcast notification to all users.

**Headers**: `Authorization: Bearer <token>`

**Permissions**: Admin

**Request Body**:

```json
{
  "title": "Platform Maintenance",
  "message": "Scheduled maintenance on Jan 15",
  "type": "system_announcement",
  "targetRole": "all",
  "channels": ["email", "in_app"]
}
```

**Response** (200):

```json
{
  "success": true,
  "message": "Notification broadcast initiated",
  "data": {
    "recipientCount": 5000
  }
}
```

---

## Utility APIs

### GET /api/health

Health check endpoint.

**Response** (200):

```json
{
  "status": "healthy",
  "timestamp": "2026-01-02T10:00:00.000Z",
  "uptime": 86400,
  "services": {
    "database": "connected",
    "cache": "connected"
  }
}
```

---

### POST /api/geocoding

Geocode address to coordinates.

**Request Body**:

```json
{
  "address": "123 Main St, Mumbai, Maharashtra, India"
}
```

**Response** (200):

```json
{
  "success": true,
  "data": {
    "lat": 19.076,
    "lng": 72.8777,
    "formattedAddress": "123 Main St, Mumbai, Maharashtra 400001, India"
  }
}
```

---

### POST /api/upload

Upload file (images, documents).

**Headers**: `Authorization: Bearer <token>`

**Request**: `multipart/form-data`

- `file`: File to upload
- `type` (optional): File type (profile, gallery, document, service)

**Response** (200):

```json
{
  "success": true,
  "data": {
    "url": "https://cdn.cityscroll.com/uploads/file_123.jpg",
    "filename": "file_123.jpg",
    "size": 1024000
  }
}
```

---

## Rate Limits

| Endpoint Category | Limit        | Window     |
| ----------------- | ------------ | ---------- |
| Authentication    | 5 requests   | 15 minutes |
| OTP Requests      | 3 requests   | 15 minutes |
| API Endpoints     | 100 requests | 15 minutes |
| Upload            | 10 requests  | 15 minutes |

---

## Error Codes

| Code                          | Description                           |
| ----------------------------- | ------------------------------------- |
| `AUTH_INVALID_CREDENTIALS`    | Invalid email/password                |
| `AUTH_TOKEN_EXPIRED`          | JWT token expired                     |
| `AUTH_TOKEN_INVALID`          | Invalid JWT token                     |
| `OTP_EXPIRED`                 | OTP has expired                       |
| `OTP_INVALID`                 | Invalid OTP                           |
| `BOOKING_NOT_FOUND`           | Booking not found                     |
| `BOOKING_ALREADY_CANCELLED`   | Booking already cancelled             |
| `PAYMENT_VERIFICATION_FAILED` | Payment signature verification failed |
| `VENDOR_NOT_FOUND`            | Vendor not found                      |
| `SERVICE_NOT_FOUND`           | Service not found                     |
| `COUPON_INVALID`              | Coupon code invalid or expired        |
| `RATE_LIMIT_EXCEEDED`         | Too many requests                     |
| `INSUFFICIENT_PERMISSIONS`    | User lacks required permissions       |
| `VALIDATION_ERROR`            | Request validation failed             |

---

## Webhooks

### Razorpay Webhook Events

CityScroll listens for the following Razorpay webhook events:

- `payment.captured` - Payment successful
- `payment.failed` - Payment failed
- `payout.processed` - Payout completed
- `payout.failed` - Payout failed
- `refund.processed` - Refund completed

**Webhook URL**: `https://cityscroll.com/api/payments/webhook`

**Signature Verification**: All webhooks are verified using Razorpay signature.

---

## Changelog

### v1.0.0 (2026-01-02)

- Initial API release
- All core endpoints implemented
- Authentication with JWT
- Payment integration with Razorpay
- Vendor onboarding workflow
- Booking system
- Review & rating system
- Multi-channel notifications

---

## Support

For API support, contact:

- Email: api-support@cityscroll.com
- Documentation: https://docs.cityscroll.com
- Status Page: https://status.cityscroll.com
