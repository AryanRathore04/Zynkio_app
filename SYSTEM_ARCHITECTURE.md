# CityScroll (Zynkio) — Complete System Architecture

> **Version**: 1.0  
> **Last Updated**: March 2026  
> **Platform**: Multi-Vendor Salon & Beauty Services Marketplace  
> **Codebase**: Next.js 16 + MongoDB + TypeScript

---

## Table of Contents

1. [Project Overview](#1-project-overview)
2. [Technology Stack](#2-technology-stack)
3. [System Architecture](#3-system-architecture)
4. [Folder Structure Explanation](#4-folder-structure-explanation)
5. [Authentication System](#5-authentication-system)
6. [Vendor System](#6-vendor-system)
7. [Booking System](#7-booking-system)
8. [Payment System](#8-payment-system)
9. [Coupon System](#9-coupon-system)
10. [Notification System](#10-notification-system)
11. [Search and Recommendation System](#11-search-and-recommendation-system)
12. [Admin Dashboard](#12-admin-dashboard)
13. [Performance Optimization](#13-performance-optimization)
14. [Security Architecture](#14-security-architecture)
15. [Deployment Architecture](#15-deployment-architecture)
16. [External Services Used](#16-external-services-used)
17. [Future Improvements](#17-future-improvements)

---

## 1. Project Overview

### What the Platform Does

CityScroll (branded as **Zynkio**) is a **multi-vendor salon and beauty services marketplace** built for the Indian market. It connects customers seeking salon, spa, bridal, wellness, and beauty services with local service providers (vendors). The platform handles the entire lifecycle — from salon discovery and appointment booking through payment processing and vendor payouts.

### Problem Statement

The unorganized beauty services sector in India lacks a unified digital platform where:
- **Customers** can discover, compare, and book salon services with transparent pricing
- **Vendors** can manage their business digitally — services, bookings, staff, availability, and earnings
- **Platform operators** can oversee quality through KYC verification, approval workflows, and analytics

### Platform Type

Multi-sided marketplace with three distinct user roles:

| Role | Description |
|------|-------------|
| **Customer** | Discovers salons, books appointments, makes payments, leaves reviews |
| **Vendor** | Manages salon profile, services, availability, staff, and earnings |
| **Admin** | Approves vendors, manages platform, views analytics, processes payouts |

### Key Features

| Feature | Description |
|---------|-------------|
| **Salon Discovery** | Location-aware search with AI-powered recommendations, collaborative filtering, and content-based personalization |
| **Appointment Booking** | Slot-based booking with real-time availability, conflict detection, and GST-aware pricing |
| **Payment Processing** | Razorpay integration with automated commission calculation, vendor payouts, and receipt generation |
| **Vendor Onboarding** | 4-gate verification: phone → KYC documents → admin review → approval |
| **Vendor Dashboard** | Full business management: services, bookings, earnings, analytics, coupons, staff |
| **Admin Dashboard** | Real-time platform management: vendor approval, analytics, bookings, payouts, fraud detection |
| **Coupon System** | Platform-wide and vendor-specific coupons with anti-fraud atomic operations |
| **Review System** | Post-booking reviews with moderation, vendor responses, and quality metrics |
| **Chat System** | Booking-linked customer–vendor messaging with contact info redaction |
| **Notification System** | Multi-channel (email, SMS, in-app) with smart re-engagement |
| **Behavior Tracking** | User activity logging feeding recommendation algorithms |
| **PWA Support** | Installable web app with offline detection and native share |
| **SEO** | Structured data (JSON-LD), city-based URL rewrites, sitemap generation |

---

## 2. Technology Stack

### Frontend

| Technology | Purpose | Details |
|-----------|---------|---------|
| **Next.js 16** | Full-stack React framework | App Router, React Server Components, API Routes, typed routes, standalone output |
| **React 19** | UI library | Server Components + Client Components, Suspense boundaries, dynamic imports |
| **TypeScript 5.5** | Type safety | Strict mode enabled, path aliases (`@/components`, `@/lib`, etc.) |
| **TailwindCSS 3.4** | Utility-first CSS | Class-based dark mode, custom brand color palette, Inter/Poppins/Manrope font stack |
| **shadcn/ui** | Component library | 60+ Radix UI-based components (New York style), tree-shaken imports |
| **Radix UI** | Headless UI primitives | Accordion, Dialog, Dropdown, Tabs, Toast, Tooltip, etc. |
| **React Hook Form** | Form handling | Used with Zod validation schemas |
| **Zod** | Schema validation | Input validation for all API endpoints and forms |
| **TanStack React Query** | Server state management | 5-min stale time, 30-min cache, single retry, no auto-refetch |
| **TanStack React Table** | Data tables | Admin dashboard tables with sorting, filtering, pagination |
| **Recharts** | Charts & analytics | Admin and vendor analytics dashboards |
| **Leaflet** | Maps | Salon location display, address picker |
| **Lucide React** | Icons | Consistent icon set across the UI |
| **Embla Carousel** | Image carousels | Salon image galleries |
| **@dnd-kit** | Drag and drop | Service reordering in vendor dashboard |
| **date-fns** | Date utilities | Booking calendar, date formatting |
| **Sonner** | Toast notifications | User-facing status messages |

### Backend

| Technology | Purpose | Details |
|-----------|---------|---------|
| **Next.js API Routes** | Backend API layer | RESTful endpoints under `/app/api/`, server-side only with edge-compatible middleware |
| **Mongoose 8** | MongoDB ODM | 31 models with indexes, virtuals, middleware hooks, text search |
| **MongoDB Atlas** | Cloud database | Connection pooling (2–10 connections), optimized timeouts for Vercel serverless |
| **JSON Web Tokens (jose + jsonwebtoken)** | Authentication | Access tokens (15 min) + refresh tokens (7 days), HS256 signing |
| **bcryptjs** | Password hashing | 12 salt rounds for password storage |
| **Nodemailer** | Email delivery | SMTP (Gmail) with HTML templates, TLS enforcement in production |
| **Twilio** | SMS/OTP delivery | Phone verification via Verify API, mock provider for development |
| **PDFKit** | PDF generation | Booking receipts with QR codes |
| **QRCode** | QR code generation | Embedded in PDF receipts |
| **Winston** | Server logging | File + console transports (dev), console-only (prod) |
| **crypto-js** | Cryptographic operations | Payment signature verification |

### Database

| Technology | Purpose | Details |
|-----------|---------|---------|
| **MongoDB Atlas** | Primary database | Cloud-hosted, connection string via `MONGODB_URI` |
| **Mongoose** | ODM layer | Schema definitions, middleware, indexing, transactions, text search |

**Why MongoDB**: The platform stores heterogeneous data — vendor profiles with varying fields by business type, flexible service configurations, and nested document structures (working hours, staff schedules, KYC documents). MongoDB's document model naturally accommodates this without complex migrations.

**31 Data Models**:

| Model | Purpose |
|-------|---------|
| `User` | Core user entity (customer/vendor/admin) |
| `Customer` | Customer-specific fields |
| `Vendor` | Vendor-specific fields (business, KYC, payout) |
| `Admin` | Admin-specific fields |
| `Service` | Salon services with pricing and categories |
| `Booking` | Appointments with full pricing breakdown |
| `VendorVerification` | KYC document tracking |
| `VendorAvailability` | Working hours, breaks, blocked slots |
| `Staff` | Salon staff members with schedules |
| `Review` | Customer ratings and reviews |
| `Coupon` | Discount codes with restrictions |
| `Notification` | Multi-channel notifications |
| `NotificationPreferences` | Per-user notification settings |
| `ChatRoom` | Booking-linked chat sessions |
| `Message` | Individual chat messages |
| `Transaction` | Financial transaction records |
| `Order` | Razorpay order tracking |
| `PayoutLog` | Vendor payout records |
| `Favorite` | Customer favorites |
| `FeedbackReport` | User feedback/reports |
| `SearchLog` | Search query analytics |
| `UserActivity` | Behavior tracking events |
| `UserPreferenceProfile` | Materialized preference profiles |
| `AlgorithmScore` | Recommendation scoring data |
| `FraudSignal` | Fraud detection flags |
| `PricingInsight` | Pricing intelligence data |
| `OTP` | Phone verification codes |
| `CompanyInfo` | Platform configuration |
| `TestingUser` | QA test accounts |

### Authentication

| Technology | Purpose |
|-----------|---------|
| **Custom JWT** | Access tokens (15 min) + refresh tokens (7 days) in HttpOnly cookies |
| **Google OAuth 2.0** | Social login with CSRF protection (nonce in state + HttpOnly cookie) |
| **bcryptjs** | Password hashing (12 rounds) |
| **Twilio Verify** | Phone number OTP verification |

### Payments

| Technology | Purpose |
|-----------|---------|
| **Razorpay** | Payment gateway — order creation, payment capture, signature verification |
| **RazorpayX** | Vendor payouts via IMPS/NEFT/RTGS/UPI |
| **HMAC-SHA256** | Payment signature verification (timing-safe comparison) |

### File Storage

| Technology | Purpose |
|-----------|---------|
| **AWS S3** | File storage — two buckets: public (salon images) + private (KYC documents) |
| **AWS CloudFront** | CDN for public assets — transforms S3 URLs to cached CDN URLs |
| **AES-256** | Server-side encryption for all S3 uploads |
| **Presigned URLs** | Secure time-limited access to private KYC documents |

### Deployment & Monitoring

| Technology | Purpose |
|-----------|---------|
| **Vercel** | Hosting — serverless functions, edge network, Mumbai region (`bom1`) |
| **Vercel Speed Insights** | Core Web Vitals monitoring |
| **Vercel Analytics** | Traffic and usage analytics |
| **Vercel Cron Jobs** | Scheduled tasks (reminders, notification processing) |

---

## 3. System Architecture

### High-Level Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                     CLIENT (Browser)                         │
│  React 19 + Next.js App Router + TailwindCSS + shadcn/ui   │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────────┐  │
│  │   Customer    │  │    Vendor    │  │      Admin       │  │
│  │   Pages       │  │  Dashboard   │  │    Dashboard     │  │
│  └──────┬───────┘  └──────┬───────┘  └──────┬───────────┘  │
│         │                  │                  │              │
│  ┌──────┴──────────────────┴──────────────────┴───────────┐ │
│  │              React Context Providers                    │ │
│  │  Auth → Notifications → Location → SiteSettings → Query│ │
│  └─────────────────────────┬──────────────────────────────┘ │
└────────────────────────────┼────────────────────────────────┘
                             │ HTTPS (JWT Bearer Token)
                             ▼
┌─────────────────────────────────────────────────────────────┐
│                   NEXT.JS API LAYER                          │
│  ┌─────────────┐  ┌────────────┐  ┌──────────────────────┐ │
│  │  Middleware  │  │   CORS     │  │    Rate Limiter      │ │
│  │  (JWT + DB)  │  │  Headers   │  │  (IP-based, 10/min) │ │
│  └──────┬──────┘  └─────┬──────┘  └──────────┬───────────┘ │
│         │                │                     │             │
│  ┌──────┴────────────────┴─────────────────────┴──────────┐ │
│  │                   API Route Handlers                    │ │
│  │  /api/auth/*  /api/bookings/*  /api/payments/*         │ │
│  │  /api/vendor/*  /api/admin/*  /api/notifications/*     │ │
│  │  /api/search/*  /api/recommendations/*  /api/chat/*    │ │
│  └──────┬──────────────┬───────────────┬──────────────────┘ │
│         │              │               │                     │
│  ┌──────┴──────┐ ┌─────┴──────┐ ┌─────┴───────────────┐   │
│  │  Services   │ │ Algorithms │ │  Notification Svc   │   │
│  │  (business  │ │ (scoring,  │ │  (email, SMS,       │   │
│  │   logic)    │ │  filtering)│ │   in-app, smart)    │   │
│  └──────┬──────┘ └─────┬──────┘ └─────┬───────────────┘   │
└─────────┼──────────────┼───────────────┼────────────────────┘
          │              │               │
          ▼              ▼               ▼
┌─────────────────────────────────────────────────────────────┐
│                    DATA & SERVICES LAYER                      │
│                                                               │
│  ┌──────────────┐  ┌──────────────┐  ┌────────────────────┐ │
│  │  MongoDB     │  │   AWS S3     │  │    Razorpay        │ │
│  │  Atlas       │  │  (2 buckets) │  │  (payments +       │ │
│  │  (31 models) │  │              │  │   payouts)         │ │
│  └──────────────┘  └──────────────┘  └────────────────────┘ │
│                                                               │
│  ┌──────────────┐  ┌──────────────┐  ┌────────────────────┐ │
│  │  CloudFront  │  │   Google     │  │    Twilio          │ │
│  │  CDN         │  │   OAuth +    │  │  (SMS/OTP)         │ │
│  │              │  │   Maps       │  │                    │ │
│  └──────────────┘  └──────────────┘  └────────────────────┘ │
└─────────────────────────────────────────────────────────────┘
```

### Request Lifecycle

```
User Action (e.g., "Book Service")
  │
  ▼
Frontend Event Handler
  │  — Form validation (Zod + React Hook Form)
  │  — Optimistic UI update
  │
  ▼
API Call (fetch with JWT Bearer token)
  │  — Access token from localStorage
  │  — Refresh token auto-rotation on 401
  │
  ▼
API Route Handler
  │  — CORS validation
  │  — Rate limit check (10 req/min per IP)
  │  — JWT verification + DB user existence check
  │  — Permission/role validation
  │
  ▼
Business Logic (Service Layer)
  │  — Input validation (Zod schemas)
  │  — Business rule enforcement
  │  — Pricing calculation (GST, commission, discounts)
  │
  ▼
Database Operation (Mongoose + MongoDB)
  │  — Transaction for multi-document operations
  │  — Conflict detection (e.g., double-booking)
  │  — Atomic coupon application
  │
  ▼
Side Effects
  │  — Notification dispatch (email + SMS + in-app)
  │  — Analytics event emission
  │  — Receipt PDF generation
  │  — Admin real-time event broadcast
  │
  ▼
JSON Response → Frontend State Update → UI Re-render
```

### Provider Hierarchy

The React context tree is structured to ensure proper dependency ordering:

```
<QueryClientProvider>           ← TanStack React Query (server state cache)
  <ThemeProvider>               ← next-themes (light mode forced)
    <SiteSettingsProvider>      ← Admin-configurable platform settings
      <AuthProvider>            ← JWT auth state, sign-in/out, token refresh
        <NotificationProvider>  ← Real-time notification polling (15s interval)
          <UserLocationProvider>← Browser geolocation context
            <TooltipProvider>   ← Radix UI tooltip config
              <Toaster />       ← Toast notification renderer
              {children}        ← Application pages
```

---

## 4. Folder Structure Explanation

```
Next-Cityscroll/
│
├── app/                          # Next.js App Router — pages, layouts, and API routes
│   ├── layout.tsx                # Root layout: fonts, metadata, SEO, providers, analytics
│   ├── page.tsx                  # Home page: server-side data aggregation + dynamic imports
│   ├── globals.css               # Global styles + Tailwind directives + CSS variables
│   ├── not-found.tsx             # Custom 404 page
│   │
│   ├── auth/                     # Auth UI pages
│   │   ├── google-callback/      # OAuth callback landing
│   │   └── select-role/          # Post-OAuth role selection (customer/vendor)
│   │
│   ├── signin/                   # Sign-in page
│   ├── signup/                   # Registration page
│   ├── forgot-password/          # Password recovery
│   ├── reset-password/           # Password reset form
│   │
│   ├── salon/[id]/               # Dynamic salon detail page
│   │   ├── page.tsx              # Server component: data fetching
│   │   ├── SalonDetailClient.tsx # Client component: interactive UI
│   │   ├── book/                 # Booking sub-page
│   │   ├── layout.tsx            # Salon page layout
│   │   └── loading.tsx           # Loading skeleton
│   │
│   ├── salons/                   # Salon listing/search page
│   ├── bookings/                 # Customer booking history
│   ├── booking-success/          # Post-payment confirmation
│   ├── payment/                  # Payment processing page
│   ├── favorites/                # Customer saved salons
│   ├── reviews/                  # Customer review management
│   ├── messages/                 # Chat interface
│   ├── notifications/            # Notification center
│   ├── offers/                   # Active offers/coupons page
│   │
│   ├── account/                  # Customer account management
│   │   ├── profile/              # Profile view
│   │   ├── edit/                 # Profile editing
│   │   ├── addresses/            # Saved addresses
│   │   ├── change-password/      # Password change
│   │   ├── notifications/        # Notification preferences
│   │   └── reports/              # Feedback reports
│   │
│   ├── vendor/                   # Vendor onboarding pages
│   │   ├── verify-phone/         # Phone verification gate
│   │   ├── kyc-upload/           # KYC document upload gate
│   │   └── kyc-status/           # KYC approval status gate
│   │
│   ├── vendor-dashboard/         # Vendor management interface
│   │   ├── page.tsx              # Dashboard with lazy-loaded sections
│   │   ├── layout.tsx            # Dashboard layout
│   │   ├── components/           # Dashboard-specific components
│   │   │   ├── BookingsSection.tsx
│   │   │   ├── ServicesSection.tsx
│   │   │   ├── VendorOverview.tsx
│   │   │   ├── VendorAnalyticsSection.tsx
│   │   │   ├── VendorEarningsSection.tsx
│   │   │   ├── CouponsSection.tsx
│   │   │   ├── ProfileSection.tsx
│   │   │   ├── ServiceAvailability.tsx
│   │   │   ├── StaffSection.tsx
│   │   │   ├── VendorMessagesSection.tsx
│   │   │   └── ...more sections
│   │   └── payouts/              # Payout history
│   │
│   ├── admin/                    # Admin management interface
│   │   ├── page.tsx              # Dashboard with real-time events
│   │   ├── layout.tsx            # Admin layout with auth guard
│   │   └── components/           # Admin-specific components
│   │       ├── VendorApproval.tsx
│   │       ├── VendorKYCReview.tsx
│   │       ├── BookingsSection.tsx
│   │       ├── AnalyticsSection.tsx
│   │       ├── BusinessAnalyticsDashboard.tsx
│   │       ├── CouponsSection.tsx
│   │       ├── UsersSection.tsx
│   │       ├── PayoutsSection.tsx
│   │       └── ...more sections
│   │
│   ├── become-partner/           # Vendor signup landing
│   ├── city-services/[city]/     # City-specific service pages (SEO)
│   ├── blog/                     # Blog content
│   ├── about/                    # About page
│   ├── help/                     # Help center
│   ├── privacy/                  # Privacy policy
│   ├── membership/               # Membership plans
│   ├── offline/                  # Offline fallback (PWA)
│   ├── sitemap.xml/              # Dynamic sitemap generation
│   │
│   └── api/                      # Backend API routes
│       ├── auth/                 # Authentication endpoints
│       │   ├── signin/           # Email/phone login
│       │   ├── register/         # New user registration
│       │   ├── google/           # Google OAuth initiation + callback
│       │   ├── facebook/         # Facebook OAuth
│       │   ├── phone/            # Phone OTP request/verify
│       │   ├── refresh/          # Token refresh
│       │   ├── signout/          # Logout
│       │   ├── select-role/      # Post-OAuth role assignment
│       │   ├── forgot-password/  # Reset request
│       │   ├── reset-password/   # Reset completion
│       │   ├── change-password/  # Authenticated password change
│       │   ├── verify/           # Email verification
│       │   └── profile/          # Auth profile fetch
│       │
│       ├── bookings/             # Booking CRUD + validation
│       ├── payments/             # Razorpay order/verify/webhook
│       ├── vendor/               # Vendor management APIs
│       │   ├── services/         # Service CRUD
│       │   ├── availability/     # Schedule management
│       │   ├── kyc/              # KYC upload
│       │   ├── kyc-status/       # KYC status check
│       │   ├── bookings/         # Vendor's bookings
│       │   ├── analytics/        # Vendor analytics
│       │   ├── coupons/          # Vendor coupons
│       │   ├── images/           # Image management
│       │   ├── payouts/          # Payout history
│       │   ├── profile/          # Vendor profile CRUD
│       │   ├── heartbeat/        # Online status ping
│       │   ├── onboarding/       # Onboarding wizard data
│       │   └── ...more endpoints
│       │
│       ├── admin/                # Admin-only APIs
│       │   ├── dashboard-stats/  # Platform statistics
│       │   ├── analytics/        # Business analytics
│       │   ├── vendor-approval/  # Vendor approve/reject
│       │   ├── kyc/              # KYC document review
│       │   ├── bookings/         # All bookings management
│       │   ├── coupons/          # Platform coupon CRUD
│       │   ├── users/            # User management
│       │   ├── services/         # Service oversight
│       │   ├── pending-payouts/  # Payout queue
│       │   ├── process-payout/   # Execute payout
│       │   ├── live-events/      # Real-time event stream
│       │   ├── reports/          # Report management
│       │   ├── fraud-detection/  # Fraud alerts
│       │   └── ...more endpoints
│       │
│       ├── notifications/        # Notification CRUD + preferences
│       ├── chat/                 # Chat rooms + messages
│       ├── reviews/              # Review CRUD
│       ├── search/               # Search endpoint
│       ├── recommendations/      # AI recommendations
│       ├── salons/               # Salon listing
│       ├── favorites/            # Favorites CRUD
│       ├── coupons/              # Coupon validation
│       ├── upload/               # File upload handler
│       ├── geocode/              # Geocoding proxy
│       ├── staff/                # Staff management
│       ├── feedback/             # Feedback reports
│       ├── cron/                 # Scheduled tasks
│       ├── health/               # Health check
│       └── ...more endpoints
│
├── components/                   # Shared React components
│   ├── ui/                       # 60+ shadcn/ui primitives (button, dialog, table, etc.)
│   ├── nav/                      # Navigation (header, bottom nav, mobile header)
│   ├── booking/                  # Booking flow components
│   │   ├── BookingCalendar.tsx   # Date/time picker
│   │   ├── BookingForm.tsx       # Multi-step booking form
│   │   ├── CouponInput.tsx       # Coupon code entry
│   │   └── BookingTrustBar.tsx   # Trust signals
│   ├── chat/                     # Chat UI components
│   ├── coupons/                  # Coupon display/application
│   ├── home/                     # Homepage components
│   │   ├── HomeSearch.tsx        # Search bar
│   │   ├── CategoryGrid.tsx      # Service categories
│   │   ├── NearbySalonsSection.tsx
│   │   ├── SmartWelcomeBanner.tsx
│   │   └── SalonSections.tsx
│   ├── map/                      # Leaflet map components
│   ├── notifications/            # Notification bell, drawer, provider
│   ├── recommendations/          # AI/personalized recommendation UI
│   ├── reviews/                  # Review form, card, list
│   ├── search/                   # Search overlay, location search
│   ├── vendor/                   # KYC dashboard, onboarding wizard
│   ├── staff/                    # Staff management dashboard
│   ├── feedback/                 # Feedback dialog
│   ├── seo/                      # JSON-LD structured data
│   ├── pwa/                      # PWA install prompt
│   ├── i18n/                     # Language/currency selector
│   ├── providers.tsx             # Context provider hierarchy
│   ├── ErrorBoundary.tsx         # React error boundary
│   └── ClientInit.tsx            # Client-side initialization
│
├── lib/                          # Server-side utilities and services
│   ├── auth.ts                   # JWT generation, verification, password hashing
│   ├── middleware.ts             # Core middleware: auth, rate limit, permissions
│   ├── middleware/               # Middleware modules
│   │   ├── auth.ts               # Route-level auth wrapper (delegates to core)
│   │   ├── cors.ts               # CORS header management
│   │   ├── timeout.ts            # Request/DB timeout wrappers
│   │   └── index.ts              # Middleware exports
│   ├── permissions.ts            # Role-based permission system (RBAC)
│   ├── errors.ts                 # Custom error classes + API error utilities
│   ├── validation.ts             # Zod schemas for all inputs
│   ├── rate-limiter.ts           # IP-based rate limiting
│   ├── mongodb.ts                # MongoDB connection with pooling
│   ├── logger.ts                 # Winston (server) + console (client) logging
│   │
│   ├── razorpay-payment-service.ts  # Payment processing + refunds
│   ├── razorpay-payout-service.ts   # Vendor payouts via RazorpayX
│   ├── commission-service.ts        # Pricing/commission calculations
│   ├── commission-payout-service.ts # Payout orchestration
│   ├── receipt-generator.ts         # PDF receipt + QR code generation
│   │
│   ├── coupon-service.ts            # Coupon validation + atomic application
│   ├── notification-service.ts      # Multi-channel notification dispatch
│   ├── smart-notification-service.ts # AI-driven re-engagement notifications
│   ├── email-service.ts             # SMTP email delivery
│   ├── sms-service.ts               # Twilio SMS/OTP delivery
│   ├── otp-service.ts               # Cryptographic OTP generation + verification
│   │
│   ├── vendor-id-generator.ts       # Structured vendor ID creation
│   ├── vendor-verification-service.ts # KYC review workflow
│   ├── vendor-availability.ts       # Slot generation algorithm
│   ├── vendor-onboarding-templates.ts # Pre-built service templates
│   ├── vendor-analytics-service.ts  # Per-vendor metrics
│   │
│   ├── ai-recommendation-service.ts # 6-factor scoring system
│   ├── smart-recommendation-engine.ts # 4-layer recommendation strategy
│   ├── recommendation-cache.ts      # In-memory LRU cache with TTL
│   ├── algorithms/                  # ML/scoring algorithms
│   │   ├── scoring-engine.ts        # Multi-factor scoring framework
│   │   ├── collaborative-filtering.ts # User–user + item–item CF
│   │   ├── content-based-filtering.ts # Feature vector cosine similarity
│   │   ├── context-engine.ts        # Time/season/location boosts
│   │   ├── search-ranking.ts        # Search result pipeline
│   │   ├── conversion-optimizer.ts  # Booking probability prediction
│   │   ├── fraud-detector.ts        # Multi-signal fraud detection
│   │   ├── pricing-intelligence.ts  # Dynamic pricing insights
│   │   ├── continuous-learner.ts    # Model adaptation
│   │   └── explainability.ts        # Recommendation explanations
│   │
│   ├── admin-analytics-service.ts   # Platform-wide metrics
│   ├── business-analytics-service.ts # Deep business intelligence
│   ├── analytics-service.ts         # General analytics
│   ├── geolocation-service.ts       # Geo search + Haversine distance
│   ├── distance-utils.ts            # Batch distance calculations
│   │
│   ├── aws-s3.ts                    # S3 client configuration
│   ├── s3-service.ts                # S3 upload/download/presign
│   ├── cloudfront-utils.ts          # S3→CloudFront URL transformation
│   ├── cloudinary.ts                # Legacy Cloudinary (being phased out)
│   │
│   ├── brand.ts                     # Brand constants (name, emails, domain)
│   ├── site-settings-service.ts     # DB-configurable platform settings
│   ├── server-site-settings.ts      # Server-side settings accessor
│   ├── client-env.ts                # Environment detection utilities
│   ├── auth-fetch.ts                # Authenticated fetch wrapper
│   ├── user-model-utils.ts          # User model query helpers
│   ├── test-automation.ts           # Test automation utilities
│   │
│   ├── seo/                         # SEO utilities
│   │   ├── metadata.ts              # Page metadata generators
│   │   ├── schemas.ts               # JSON-LD schema builders
│   │   └── cityConfig.ts            # City-specific SEO config
│   │
│   ├── i18n/                        # Internationalization
│   │   ├── config.ts                # i18n configuration
│   │   ├── translations.ts          # Translation strings
│   │   └── LocalizationProvider.tsx  # i18n React context
│   │
│   ├── blog/                        # Blog data management
│   │   ├── data.ts                  # Blog content
│   │   └── types.ts                 # Blog type definitions
│   │
│   └── events/                      # Event system
│       └── admin-events.ts          # Admin real-time event types
│
├── hooks/                        # Custom React hooks
│   ├── useAuth.tsx               # Authentication state + methods (600+ lines)
│   ├── useNotifications.tsx      # Notification context consumer
│   ├── useBookingNotifications.ts # Vendor booking alerts with sound
│   ├── useRazorpay.ts           # Razorpay SDK loader + payment handler
│   ├── useUserLocation.tsx      # Browser geolocation with caching
│   ├── useLocationAwareStores.tsx # Distance-based store grouping
│   ├── useBehaviorTracking.ts   # Event batching + flush to analytics API
│   ├── useAdminRealtimeData.ts  # Admin dashboard polling
│   ├── useAlertSounds.ts       # Audio alerts (urgency-based)
│   ├── useVendorHeartbeat.ts    # Vendor online status heartbeat
│   ├── useSiteSettings.tsx      # Platform settings context
│   ├── usePWA.tsx               # PWA install/share/offline
│   ├── use-mobile.tsx           # Responsive breakpoint detection
│   └── use-toast.ts             # Toast notification hook
│
├── models/                       # Mongoose schema definitions (31 models)
├── types/                        # TypeScript type definitions
├── utils/                        # Client-side utility functions
│   ├── geocoding.ts              # Forward/reverse geocoding
│   └── location.ts               # Location helpers
│
├── services/                     # Client-side API service wrappers
│   └── vendor.ts                 # Vendor API methods
│
├── scripts/                      # Development/deployment scripts
├── public/                       # Static assets
├── docs/                         # Project documentation
└── __tests__/                    # Test suite
```

---

## 5. Authentication System

### Authentication Architecture

The platform uses a **custom JWT-based authentication system** with dual-token rotation:

| Token | Storage | Lifetime | Purpose |
|-------|---------|----------|---------|
| **Access Token** | localStorage + non-HttpOnly cookie | 15 minutes | API authorization |
| **Refresh Token** | HttpOnly cookie | 7 days | Silent token renewal |

### User Roles

```
┌──────────────┐     ┌──────────────┐     ┌──────────────┐
│   Customer   │     │    Vendor    │     │    Admin     │
├──────────────┤     ├──────────────┤     ├──────────────┤
│ Book services│     │ Manage salon │     │ Approve      │
│ Leave reviews│     │ Track income │     │   vendors    │
│ Chat vendors │     │ Set schedule │     │ View all     │
│ Track orders │     │ Create offers│     │   analytics  │
│ Save favs    │     │ Staff mgmt   │     │ Process      │
│ View history │     │ View metrics │     │   payouts    │
└──────────────┘     └──────────────┘     └──────────────┘
```

### Permission System (RBAC)

Defined in `lib/permissions.ts`:

| Admin Permissions | Vendor Permissions | Customer Permissions |
|------------------|-------------------|---------------------|
| `manage:users` | `manage:own_services` | `create:bookings` |
| `approve:vendors` | `view:own_bookings` | `view:own_bookings_customer` |
| `view:all_analytics` | `update:own_profile` | `update:own_profile_customer` |
| `manage:platform_settings` | `manage:own_staff` | `cancel:own_bookings` |
| `view:financial_reports` | `view:own_analytics` | `reschedule:own_bookings` |
| `process:payouts` | `create:coupons` | `view:public_services` |
| | `manage:availability` | `view:public_vendors` |

### Email/Password Registration Flow

```
User submits form (name, email, password, role)
  │
  ▼
POST /api/auth/register
  │  — Zod validation (12+ char password, mixed case/digit/special)
  │  — Check for existing email (across Customer + Vendor + Admin collections)
  │
  ▼
Create User Document
  │  — Password hashed with bcrypt (12 rounds)
  │  — Customer → Customer collection
  │  — Vendor → Vendor collection (status: "pending_approval")
  │
  ▼
Generate Token Pair
  │  — Access token: JWT { id, email, userType } signed with HS256, 15 min expiry
  │  — Refresh token: JWT signed with separate secret, 7 day expiry
  │  — Refresh token stored in DB + HttpOnly cookie (SameSite=Lax, Secure in prod)
  │
  ▼
Response → Client stores access token in localStorage
  │
  ▼
[If vendor] → Admin notified of new vendor signup
```

### Email/Password Sign-In Flow

```
User submits credentials
  │
  ▼
POST /api/auth/signin
  │
  ▼
Account Lockout Check
  │  — 5 failed attempts → 15-minute lockout (lockUntil field)
  │  — Returns remaining lockout time if locked
  │
  ▼
Password Verification
  │  — bcrypt.compare(input, stored_hash)
  │  — On failure: increment failedLoginAttempts
  │  — On success: reset failedLoginAttempts to 0
  │
  ▼
Token Generation + Cookie Set
  │  — Same dual-token approach as registration
  │  — Refresh token rotated on every sign-in
  │
  ▼
Response: { user, accessToken } + Set-Cookie: refreshToken
```

### Google OAuth Flow

```
┌──────────┐     ┌──────────────────┐     ┌──────────────┐
│  Client   │     │   /api/auth/     │     │   Google     │
│  Browser  │     │   google         │     │   OAuth API  │
└─────┬────┘     └────────┬─────────┘     └──────┬───────┘
      │                    │                       │
      │  GET /api/auth/google?userType=customer    │
      │  ──────────────────►                       │
      │                    │                       │
      │  Generate CSRF nonce                       │
      │  Set nonce in HttpOnly cookie              │
      │  Build state = { userType, nonce, explicitRole }
      │                    │                       │
      │  302 Redirect to Google OAuth              │
      │  ◄──────────────────────────────────────── │
      │                    │                       │
      │  User authorizes on Google                 │
      │  ────────────────────────────────────────► │
      │                    │                       │
      │  Redirect to /api/auth/google/callback     │
      │                    │  ?code=X&state=Y      │
      │                    │                       │
      │                    │  Verify CSRF nonce     │
      │                    │  matches cookie        │
      │                    │                       │
      │                    │  Exchange code for     │
      │                    │  Google access token   │
      │                    │  ─────────────────────►│
      │                    │                       │
      │                    │  Fetch user info       │
      │                    │  (email, name, avatar) │
      │                    │  ◄─────────────────────│
      │                    │                       │
      │          ┌─────────┴─────────┐             │
      │          │ Existing user?    │             │
      │          └────┬──────┬───────┘             │
      │               │      │                     │
      │           YES │      │ NO                  │
      │               ▼      ▼                     │
      │         Link Google  Store pending         │
      │         ID + issue   profile in signed     │
      │         tokens       JWT cookie →          │
      │               │      redirect to           │
      │               │      /auth/select-role     │
      │               │           │                │
      │               │      User picks role       │
      │               │           │                │
      │               │      POST /api/auth/       │
      │               │      google/complete       │
      │               │           │                │
      │               │      Create user with      │
      │               │      selected role +       │
      │               │      issue tokens          │
      │               ▼           ▼                │
      │  ◄────── Redirect to dashboard ────────    │
```

### Token Refresh Mechanism

```
Client makes API request with expired access token
  │
  ▼
API returns 401 Unauthorized
  │
  ▼
useAuth hook intercepts 401
  │
  ▼
POST /api/auth/refresh
  │  — Sends HttpOnly refresh token cookie automatically
  │  — Server verifies refresh token (JWT + DB match)
  │  — Checks: user exists, not suspended, password not changed since token issued
  │
  ▼
New token pair issued
  │  — New access token (15 min)
  │  — New refresh token (7 days) — rotation for security
  │  — Old refresh token invalidated
  │
  ▼
Original request retried with new access token
```

### Middleware Protection Stack

Every protected API route passes through:

1. **JWT Verification** — Validates access token signature and expiry
2. **Database User Check** — Confirms user exists, isn't suspended
3. **Password Change Check** — Rejects tokens issued before a password change
4. **Role Validation** — `requireRole(['vendor', 'admin'])` for role-gated routes
5. **Permission Check** — `requirePermission(PERMISSIONS.MANAGE_USERS)` for granular access
6. **Resource Ownership** — `requireResourceOwnership()` ensures users access only their own data

---

## 6. Vendor System

### Vendor Onboarding Flow (4-Gate Process)

```
Vendor Registration
  │
  ▼
┌─────────────────────────────┐
│  GATE 1: Phone Verification │
│                             │
│  /vendor/verify-phone       │
│  OTP sent via Twilio        │
│  6-digit crypto-random OTP  │
│  Hashed with bcrypt + TTL   │
│  60s cooldown between sends │
│  Max 5 verification attempts│
│                             │
│  Sets: phoneVerified = true │
└──────────────┬──────────────┘
               │
               ▼
┌─────────────────────────────┐
│  GATE 2: KYC Submission     │
│                             │
│  /vendor/kyc-upload         │
│  Required documents:        │
│  • governmentId (identity)  │
│  • businessProof (license)  │
│  • bankProof (address)      │
│                             │
│  Validation:                │
│  • PDF/JPEG/PNG only        │
│  • 5MB max per file         │
│  • Uploaded to private S3   │
│    KYC bucket (AES-256)     │
│                             │
│  Sets: kycStatus=submitted  │
│  Admin notified             │
└──────────────┬──────────────┘
               │
               ▼
┌─────────────────────────────┐
│  GATE 3: Admin KYC Review   │
│                             │
│  Admin downloads via        │
│  presigned S3 URLs          │
│  Reviews each document      │
│  ─ Approve or Reject with   │
│    reason                   │
│                             │
│  Verification score: 0-100  │
│  Compliance flags:          │
│  • Health & Safety          │
│  • Insurance                │
│  • Licensing                │
│  • Taxation                 │
│                             │
│  Sets: kycStatus=approved   │
│  Expiry: +1 year            │
└──────────────┬──────────────┘
               │
               ▼
┌─────────────────────────────┐
│  GATE 4: Vendor Approval    │
│                             │
│  Admin approves vendor:     │
│  • Structured Vendor ID     │
│    generated                │
│  • Status → approved/active │
│  • Welcome email sent       │
│  • In-app notification      │
│                             │
│  On Rejection:              │
│  • Convert to customer      │
│  • Rejection email sent     │
│  • Vendor record soft-      │
│    deleted                  │
└──────────────┬──────────────┘
               │
               ▼
┌─────────────────────────────┐
│  Vendor Dashboard Access    │
│                             │
│  Full dashboard with:       │
│  • Overview & Analytics     │
│  • Service Management       │
│  • Booking Management       │
│  • Availability Settings    │
│  • Staff Management         │
│  • Coupon Creation          │
│  • Earnings & Payouts       │
│  • Messages & Reviews       │
│  • Profile & Settings       │
└─────────────────────────────┘
```

### Vendor ID Generation

Format: `{ServiceCode}{PinCode}{SequentialNumber}`

| Business Type | Code | Example ID |
|--------------|------|------------|
| Salon | SAL | SAL452012001 |
| Spa | SPA | SPA400001002 |
| Bridal | BRD | BRD110001003 |
| Nails | NLS | NLS560001001 |
| Barber | BRB | BRB302001005 |
| Beauty | BEA | BEA600001001 |
| Wellness | WEL | WEL500001001 |
| Fitness | FIT | FIT700001001 |
| Massage | MAS | MAS800001001 |
| Skin/Derma | SKI | SKI900001001 |
| Tattoo | TAT | TAT110001001 |
| Makeup Artist | MUA | MUA200001001 |

**Algorithm**:
1. Extract service code from `businessType`
2. Normalize pincode to 6 digits
3. Query highest existing vendorId with same `prefix + pincode`
4. Increment sequence number (zero-padded to 3 digits)
5. Result: `SAL452012001` → `SAL` (salon) + `452012` (Indore) + `001` (first vendor)

### Service Management

Vendors create and manage services with:

| Field | Description |
|-------|-------------|
| `name` | Service name (e.g., "Premium Haircut") |
| `description` | Detailed description |
| `price` | Base price (server-side) |
| `displayPrice` | Customer-facing price (may differ) |
| `duration` | Duration in minutes (15–480) |
| `category` | Service category |
| `isActive` | Visibility toggle |
| `homeServiceAvailable` | Home service flag |
| `images` | Service gallery |
| `features` | Feature highlights |

**Onboarding Templates**: Pre-configured service templates by business type (6 services each for Salon, Spa, Wellness, Beauty Studio, Massage, Hair Studio, Nail Salon, Barbershop) with suggested names, descriptions, durations, and prices.

### Availability & Slot Management

```
VendorAvailability Schema
│
├── workingHours (per day of week)
│   ├── isOpen: boolean
│   ├── startTime: "09:00"
│   ├── endTime: "21:00"
│   └── breaks: [{ startTime: "13:00", endTime: "14:00" }]
│
├── blockedSlots (specific dates)
│   ├── date: "2026-03-15"
│   ├── slots: ["09:00", "09:30"] (or allDay: true)
│   └── reason: "Holiday"
│
├── recurringBlocks (weekly patterns)
│   ├── dayOfWeek: "sunday"
│   └── isBlocked: true
│
├── dateRangeBlocks (vacation periods)
│   ├── startDate, endDate
│   └── reason: "Annual leave"
│
└── slotInterval: 30 (minutes, configurable 15–120)
```

**Slot Generation Algorithm**:
1. Check if date is blocked (recurring → all-day → date-range)
2. Get working hours for day of week
3. Generate time slots at `slotInterval` intervals from `startTime` to `endTime`
4. Exclude slots falling within break periods
5. Cross-reference with existing bookings
6. Mark each slot as: `available`, `booked`, or `blocked`

### Vendor Dashboard Sections

The vendor dashboard uses hash-based navigation with lazy-loaded code-split sections:

| Section | Features |
|---------|----------|
| **Overview** | Key metrics, recent bookings, quick actions |
| **Bookings** | Booking management, status updates, filters |
| **Services** | CRUD for services, pricing, activation |
| **Availability** | Working hours, breaks, blocked days |
| **Earnings** | Revenue tracking, commission breakdown, payout history |
| **Analytics** | Booking trends, service performance, customer insights |
| **Coupons** | Create/manage discount codes |
| **Messages** | Customer chat interface |
| **Reviews** | View and respond to reviews |
| **Staff** | Staff CRUD, scheduling, specializations |
| **Profile** | Business info, images, address, payout settings |
| **Settings** | Account preferences, notification settings |
| **Growth Insights** | AI-powered improvement suggestions |

**Real-time Features**:
- **Heartbeat**: Sends ping every 60 seconds to maintain online status
- **Booking Alerts**: Polls for new bookings every 30 seconds with toast + audio alerts

---

## 7. Booking System

### Complete Booking Flow

```
Customer browses salon page
  │
  ▼
Select service(s) from service list
  │
  ▼
Open BookingForm (multi-step)
  │
  ├── Step 1: Calendar Selection
  │   │  — Fetch vendor availability for selected date
  │   │  — Display available time slots
  │   │  — Highlight unavailable/booked/blocked slots
  │   └── Select date + time
  │
  ├── Step 2: Booking Details
  │   │  — Add notes or special requests
  │   │  — Select gender preference (for staff assignment)
  │   └── Optional: Enter coupon code
  │
  ├── Step 3: Coupon Application (if entered)
  │   │  — POST /api/coupons/validate
  │   │  — Server validates: expiry, usage limits, eligibility
  │   │  — Discount amount calculated server-side
  │   └── Pricing breakdown displayed
  │
  ├── Step 4: Price Review
  │   │  — Service Price:    ₹1,000
  │   │  — Discount (CODE):  -₹300
  │   │  — Subtotal:         ₹700
  │   │  — GST (18%):        +₹126
  │   │  — Total Payable:    ₹826
  │   └── Trust signals + cancellation policy
  │
  └── Step 5: Payment
      │
      ▼
  POST /api/bookings (pre-validation)
      │
      ▼
  POST /api/payments/create-order (Razorpay order)
      │
      ▼
  Razorpay payment modal opens
      │
      ▼
  Payment completed → POST /api/payments/verify-signature
      │
      ▼
  Booking confirmed → redirect to /booking-success
```

### Booking Creation (Server-Side) — Transactional

The booking creation happens inside a **MongoDB transaction** to ensure atomicity:

```
POST /api/bookings
  │
  ▼
1. Validate Service & Vendor
   │  — Service must exist and be active
   │  — Vendor ID derived from service (NEVER from client request)
   │  — Vendor must not be suspended/rejected
   │
   ▼
2. Conflict Detection (CRITICAL)
   │  — Query for overlapping bookings within the same transaction:
   │    Existing bookings where:
   │      vendorId matches AND
   │      status is pending/confirmed AND
   │      time range overlaps with requested slot
   │  — Uses $expr for computed datetime + duration overlap
   │  — Returns 409 TIME_SLOT_CONFLICT if overlap found
   │
   ▼
3. Server-Side Coupon Validation
   │  — If coupon code provided, validate via CouponService
   │  — NEVER trust client-sent discount amount
   │  — Recalculate discount atomically
   │
   ▼
4. Pricing Calculation (GST-Aware)
   │
   │  discountedPrice = displayPrice - discountAmount
   │  gstAmount = discountedPrice × 18%
   │  customerPayable = discountedPrice + gstAmount
   │
   │  commissionRate = vendorRate (default 20%)
   │  commissionAmount = discountedPrice × commissionRate
   │  commissionGst = commissionAmount × 18%
   │  totalPlatformDeduction = commissionAmount + commissionGst
   │  vendorPayout = customerPayable - totalPlatformDeduction
   │
   ▼
5. Create Booking Document (within transaction)
   │  — All pricing fields are immutable (server-calculated)
   │  — Status: "pending"
   │  — paymentStatus: "pending"
   │
   ▼
6. Apply Coupon Atomically (if applicable)
   │  — Atomic increment of coupon usage count
   │  — Post-update verification (rollback if limits exceeded)
   │  — Link coupon to booking
   │
   ▼
7. Commit Transaction
   │
   ▼
8. Post-Transaction Side Effects
   — Send booking confirmation notification (customer + vendor)
   — Emit admin real-time event
   — Log analytics event
```

### Booking States

```
pending ──────► confirmed ──────► completed
   │                │                 │
   │                │                 ▼
   │                │            (review eligible)
   │                │
   ▼                ▼
cancelled        cancelled
   │
   ▼
(refund if paid)

Additional states: no_show, disputed
```

### Booking Model — Key Fields

| Field Group | Fields |
|-------------|--------|
| **Identity** | customerId, vendorId, serviceId, staffId |
| **Timing** | datetime, duration |
| **Status** | status (pending/confirmed/completed/cancelled/no_show/disputed) |
| **Pricing** | totalPrice, originalPrice, discountAmount, gstRate, gstAmount, discountedPrice, customerPayable |
| **Commission** | commissionRate, commissionAmount, commissionGst, totalPlatformDeduction, vendorPayout |
| **Coupon** | couponCode, couponType (vendor/platform) |
| **Payment** | paymentStatus (pending/paid/refunded/refund_pending), receiptUrl |
| **Timestamps** | createdAt, updatedAt, confirmedAt, completedAt, cancelledAt |
| **Location** | customerLocation { city, state, coordinates } |

### Database Indexes for Booking Performance

| Index | Purpose |
|-------|---------|
| `customerId + status + datetime` | Customer booking history queries |
| `vendorId + datetime` | Vendor schedule views |
| `vendorId + status + datetime` | Vendor booking management |
| `vendorId + serviceId + datetime + status` | Slot conflict detection |

---

## 8. Payment System

### Razorpay Integration Architecture

```
┌──────────┐          ┌──────────────┐          ┌──────────────┐
│  Client   │          │  API Server  │          │  Razorpay    │
│  Browser  │          │              │          │              │
└─────┬────┘          └──────┬───────┘          └──────┬───────┘
      │                       │                         │
      │  1. Create Order      │                         │
      │  POST /api/payments/  │                         │
      │  create-order         │                         │
      │  ─────────────────────►                         │
      │                       │  Razorpay.orders.create │
      │                       │  ─────────────────────► │
      │                       │  ◄───── Order ID ────── │
      │  ◄── Order ID ────── │                         │
      │                       │                         │
      │  2. Open Razorpay     │                         │
      │     Checkout Modal    │                         │
      │  ─────────────────────────────────────────────► │
      │                       │                         │
      │  3. Payment Success   │                         │
      │  ◄────────────────────────────────────────────  │
      │                       │                         │
      │  4. Verify Signature  │                         │
      │  POST /api/payments/  │                         │
      │  verify-signature     │                         │
      │  ─────────────────────►                         │
      │                       │                         │
      │                       │  Verify HMAC-SHA256     │
      │                       │  (timing-safe compare)  │
      │                       │                         │
      │                       │  5. Verify amount       │
      │                       │  consistency (prevents  │
      │                       │  downgrade attacks)     │
      │                       │                         │
      │                       │  6. Update booking to   │
      │                       │  paymentStatus: "paid"  │
      │                       │                         │
      │                       │  7. Create Transaction  │
      │                       │  record                 │
      │                       │                         │
      │                       │  8. Attempt Razorpay    │
      │                       │  Transfer to vendor     │
      │                       │  linked account         │
      │                       │  ─────────────────────► │
      │                       │                         │
      │                       │  9. Generate PDF receipt│
      │                       │  (QR code included)     │
      │                       │                         │
      │                       │  10. Send notifications │
      │                       │  (email + in-app)       │
      │                       │                         │
      │  ◄── Confirmation ── │                         │
      │                       │                         │
      │  11. Webhook (backup) │                         │
      │                       │  ◄── payment.captured ─ │
      │                       │  (idempotent handling)  │
```

### Commission Calculation Formula

```
Input: Service displayPrice, discountAmount, commissionRate (default 20%)

discountedPrice     = displayPrice - discountAmount
gstAmount           = discountedPrice × 0.18
customerPayable     = discountedPrice + gstAmount

commissionAmount    = discountedPrice × commissionRate
commissionGst       = commissionAmount × 0.18
totalPlatformDeduction = commissionAmount + commissionGst

vendorPayout        = customerPayable - totalPlatformDeduction
```

**Example** (₹1,000 service, 30% coupon, 20% commission):

| Line Item | Amount |
|-----------|--------|
| Service Price | ₹1,000 |
| Coupon Discount (30%) | -₹300 |
| Discounted Price | ₹700 |
| GST (18%) | +₹126 |
| **Customer Pays** | **₹826** |
| Commission (20% of ₹700) | ₹140 |
| Commission GST (18% of ₹140) | ₹25.20 |
| Total Platform Deduction | ₹165.20 |
| **Vendor Receives** | **₹660.80** |

### Vendor Payout System

| Mode | Description |
|------|-------------|
| **Automatic (Phase 3)** | Razorpay Route/Transfer attempts immediate payout to vendor's linked account |
| **Manual Fallback (Phase 4)** | If auto-transfer fails, admin is notified for manual payout processing |
| **Payout Methods** | IMPS, NEFT, RTGS, UPI (via RazorpayX) |

### Receipt Generation

- PDF generated via **PDFKit** with embedded **QR code**
- Includes: booking details, pricing breakdown, payment ID, vendor info
- Stored on **S3 + served via CloudFront**
- Emailed as attachment to customer

### Security Measures

| Measure | Implementation |
|---------|---------------|
| Signature verification | HMAC-SHA256 with timing-safe comparison |
| Amount validation | Server rechecks paid amount matches expected amount |
| Idempotency | Unique index on `(gatewayTransactionId, bookingId)` prevents duplicate processing |
| Webhook fallback | Server-to-server webhook handles cases where client callback fails |
| Customer ID enforcement | Extracted from auth token only — never from request body |

---

## 9. Coupon System

### Coupon Types

| Type | Description | Example |
|------|-------------|---------|
| `percentage` | Percentage discount (capped at 100%) | 20% off, max ₹200 |
| `fixed_amount` | Fixed rupee discount | ₹150 off |
| `free_service` | Entire service free | Free haircut |

### Coupon Scope

| Scope | Description |
|-------|-------------|
| **Platform Coupons** | Created by admin, applicable platform-wide |
| **Vendor Coupons** | Created by vendor, applicable to their services only |

### Coupon Restrictions

| Restriction | Description |
|-------------|-------------|
| `startDate` / `endDate` | Time-bound validity |
| `maxUses` | Total usage limit across all customers |
| `maxUsesPerCustomer` | Per-customer usage cap |
| `minAmount` | Minimum order value |
| `maxDiscount` | Maximum discount cap (for percentage coupons) |
| `firstTimeOnly` | Restricts to first-time customers |
| `serviceCategories` | Applicable to specific service categories |
| `serviceIds` | Applicable to specific services |
| `dayOfWeek` | Day-specific restrictions (e.g., weekdays only) |
| `timeSlotRestrictions` | Time-specific restrictions (e.g., 10 AM–2 PM) |

### Anti-Fraud Protection

The coupon application uses **atomic operations** to prevent race conditions:

```
Two concurrent requests both validate coupon at count = 9 (limit = 10)
  │
  ▼
Without atomicity:
  Both see count 9 < 10 → Both apply → Count reaches 11 (exceeds limit!)

With atomicity (CouponService.applyCoupon):
  1. findOneAndUpdate with $inc: { usedCount: 1 } + condition { usedCount: { $lt: maxUses } }
  2. If no document returned → limit already reached → reject
  3. Post-update verification: if usedCount now exceeds maxUses → rollback with $inc: -1
  4. Only one request succeeds → Count stays at 10
```

### Validation Pipeline

```
POST /api/coupons/validate
  │
  ├── Code exists?
  ├── Coupon active?
  ├── Within date range?
  ├── Usage limit not reached?
  ├── Per-customer limit not reached?
  ├── First-time customer check (if restricted)?
  ├── Minimum order amount met?
  ├── Service category/ID match?
  ├── Day-of-week restriction?
  ├── Time slot restriction?
  │
  ▼
Return: { valid, discountAmount, discountPercent, finalPrice }
```

---

## 10. Notification System

### Multi-Channel Architecture

```
Notification Service
  │
  ├── In-App Notifications
  │   │  — Stored in Notification model
  │   │  — Polled every 15 seconds by frontend
  │   │  — Unread count + badge display
  │   └── Retry: 3 attempts on failure
  │
  ├── Email Notifications
  │   │  — Nodemailer + SMTP (Gmail)
  │   │  — HTML + plain text templates
  │   │  — PDF receipt attachments
  │   │  — TLS enforced in production
  │   └── Ethereal test account in dev
  │
  ├── SMS Notifications
  │   │  — Twilio Verify API
  │   │  — E.164 phone format
  │   │  — Mock provider for development
  │   └── Booking confirmations, OTP
  │
  └── Browser Notifications
      │  — Web Notification API
      │  — Admin dashboard only
      │  — Permission request on mount
      └── Urgency-based sounds
```

### Notification Types

| Type | Recipient | Trigger |
|------|-----------|---------|
| `booking_confirmation` | Customer + Vendor | Booking created |
| `booking_cancelled` | Customer + Vendor | Booking cancelled |
| `payment_confirmation` | Customer | Payment verified |
| `review_reminder` | Customer | 24h after completed booking |
| `vendor_approval` | Vendor | Admin approves vendor |
| `vendor_rejection` | Vendor | Admin rejects vendor |
| `kyc_submitted` | Admin | Vendor uploads KYC |
| `transfer_failure_alert` | Admin | Auto-payout fails |
| `system_announcement` | All users | Platform-wide messages |
| `coupon_alert` | Favorited customers | Vendor creates offer |
| `re_engagement` | Inactive customers | 30–60 days since last booking |
| `demand_alert` | Customers | "Slots filling fast" (5+ bookings in a time slot) |

### Smart Notification Service

AI-driven notification triggers:

| Strategy | Logic | Spam Prevention |
|----------|-------|-----------------|
| **Re-engagement** | Targets customers who booked 30–60 days ago | 2-day cooldown per customer |
| **Favorite Salon Offers** | Notifies customers who favorited a vendor or booked in past 90 days | Deduplication |
| **Demand Alerts** | "Slots filling fast" when 5+ bookings in a timestamp | 24-hour dedup per vendor |

### Notification Preferences Model

| Field | Description |
|-------|-------------|
| Channel toggles | Enable/disable per channel (email, SMS, push, in-app) |
| Category preferences | Per-notification-type on/off |
| Quiet hours | Start/end time (HH:MM format) — no sounds during these hours |
| Sound preference | Enable/disable notification sounds |

### Frontend Implementation

- **NotificationProvider**: Centralized polling (15s), single source of truth, prevents duplicate API calls
- **NotificationBell**: Badge with unread count
- **NotificationDrawer**: Slide-out panel with notification list
- **useBookingNotifications**: Vendor-specific hook with toast + audio alerts (30s poll)
- **useAlertSounds**: Urgency-based audio (low/medium/high/critical sounds)

---

## 11. Search and Recommendation System

### Search Architecture

```
User enters search query
  │
  ▼
Search Ranking Pipeline
  │
  ├── 1. Query Understanding
  │   │  — Spell correction (saloon → salon)
  │   │  — Category detection (from keyword mapping)
  │   │  — Intent classification (browse, specific, location)
  │   └── Query expansion (synonyms)
  │
  ├── 2. Candidate Retrieval
  │   │  — MongoDB text search ($text index)
  │   │  — Category match filter
  │   │  — Geo filter (radius up to 100km)
  │   └── Up to 100 candidates
  │
  ├── 3. Multi-Factor Scoring
  │   │  — Rating weight: 22%
  │   │  — Repeat customer rate: 15%
  │   │  — Distance: 13%
  │   │  — Service match: 12%
  │   │  — Review volume: 10%
  │   │  — Response time: 8%
  │   │  — Price competitiveness: 7%
  │   │  — Profile completeness: 5%
  │   │  — Availability: 5%
  │   └── Booking recency: 3%
  │
  ├── 4. Re-ranking
  │   │  — Context-aware boosts (time of day, season)
  │   │  — Conversion probability boost
  │   └── Diversity enforcement
  │
  └── 5. Pagination & Facets
      │  — Default 20, max 50 per page
      │  — Category facets with counts
      └── Highlights for matched terms
```

### Recommendation Engine (4-Layer Architecture)

```
┌─────────────────────────────────────────────────────┐
│  Layer 1: Basic Personalized (0.9–0.95 match score) │
│  ├── Recently Viewed salons                          │
│  └── Re-book (past services with days-since-visit)   │
├─────────────────────────────────────────────────────┤
│  Layer 2: Intelligent (60 candidates max)            │
│  ├── Build user preference profile from bookings     │
│  ├── Score by 6 factors:                             │
│  │   Category (25p), Price (20p), Rating (20p),      │
│  │   Distance (15p), Variety (10p), Availability(10p)│
│  └── Filter: 50km default, 0.3 minimum threshold     │
├─────────────────────────────────────────────────────┤
│  Layer 3: Contextual                                 │
│  ├── Collaborative Filtering                         │
│  │   (Jaccard similarity on vendor overlap)          │
│  ├── Seasonal/Trending                               │
│  │   (Morning→haircuts 1.4x, Winter→spa 1.5x)       │
│  └── Co-booking patterns                             │
├─────────────────────────────────────────────────────┤
│  Layer 4: Conversion-Optimized                       │
│  ├── Predict booking completion probability (0–1)    │
│  │   Historic rate 25%, Rating 18%, Price 15%,       │
│  │   Response time 12%, Repeat 10%, Reviews 8%       │
│  └── Boost high-conversion vendors in results        │
└─────────────────────────────────────────────────────┘
```

### Recommendation Algorithms

| Algorithm | File | Technique |
|-----------|------|-----------|
| **Scoring Engine** | `scoring-engine.ts` | Multi-factor weighted scoring with 7 normalization types (linear, log, sigmoid, step, inverse, capped, exponential) + configurable decay functions |
| **Collaborative Filtering** | `collaborative-filtering.ts` | User–User CF (Jaccard similarity on vendor visit overlap) + Item–Item CF (co-booked service cross-sell) |
| **Content-Based Filtering** | `content-based-filtering.ts` | Feature vector cosine similarity across 5 dimensions: categories (35%), price (25%), rating (15%), location (15%), service type (10%) |
| **Context Engine** | `context-engine.ts` | Time-of-day, day-of-week, seasonal, location, and engagement boosts (capped at 2.5x per factor, 2.0x total) |
| **Conversion Optimizer** | `conversion-optimizer.ts` | Booking probability prediction combining 8 factors, segments vendors into performance tiers |
| **Fraud Detector** | `fraud-detector.ts` | Multi-signal fraud detection: velocity abuse, coupon abuse, bot behavior, fake reviews, impossible travel, self-booking |
| **Search Ranking** | `search-ranking.ts` | Full pipeline: query understanding → retrieval → scoring → re-ranking → pagination |

### Recommendation Cache

- **Type**: In-memory LRU with TTL (future: Redis)
- **Capacity**: 500 entries max
- **TTL by key pattern**:
  - `feed:{userId}` → 120 seconds
  - `trust:{vendorId}` → 60 seconds
  - `trending:{lat}:{lng}` → 180 seconds
  - `profile:{userId}` → 600 seconds
- **Cleanup**: Amortized at 80% capacity

### Location Services

| Feature | Implementation |
|---------|---------------|
| **Distance calculation** | Haversine formula (±0.5% accuracy under 500km) |
| **Geocoding** | Forward + Reverse via Nominatim (OpenStreetMap, free) |
| **Store grouping** | Nearby (5km), Recommended (15km), Remaining (50km max) |
| **Auto-expand** | Search radius auto-expands if insufficient nearby results |
| **Fallback coords** | Pre-configured for major Indian cities |

---

## 12. Admin Dashboard

### Dashboard Architecture

The admin dashboard uses **hash-based navigation** (bookmarkable URLs, browser back/forward) with code-split sections loaded via `React.lazy`:

```
Admin Dashboard
│
├── Eagerly Loaded (above the fold)
│   ├── Section Cards (key metrics)
│   ├── Interactive Charts
│   └── Data Table
│
└── Dynamically Loaded (per section)
    ├── #vendor-approval  → VendorApproval.tsx
    ├── #analytics        → AnalyticsSection.tsx
    ├── #business         → BusinessAnalyticsDashboard.tsx
    ├── #users            → UsersSection.tsx
    ├── #bookings         → BookingsSection.tsx
    ├── #services         → ServicesManagement.tsx
    ├── #coupons          → CouponsSection.tsx
    ├── #payouts          → PayoutsSection.tsx
    ├── #reports          → ReportsSection.tsx / FeedbackReportsSection.tsx
    ├── #testing          → TestingUsersSection.tsx
    └── #settings         → SettingsSection.tsx
```

### Admin Capabilities

#### Vendor Approval Workflow

```
Pending Vendors List
  │
  ▼
Admin Views Vendor Details
  │  — Business info, owner details, address
  │  — Phone verification status
  │  — KYC submission status
  │
  ▼
KYC Document Review
  │  — Fetch presigned S3 URLs for secure preview
  │  — Review 3 document types:
  │    • Identity proof (government ID)
  │    • Business license
  │    • Address proof
  │  — Mark each as verified/rejected with reason
  │
  ▼
Approval Decision
  │
  ├── APPROVE
  │   │  ✓ Generate structured vendor ID
  │   │  ✓ Set status = "active"
  │   │  ✓ Send approval email + in-app notification
  │   └── ✓ Vendor gains dashboard access
  │
  └── REJECT
      │  ✗ Convert vendor to customer account
      │  ✗ Send rejection email with reason
      └── ✗ Soft-delete vendor record
```

#### Platform Analytics

| Metric Category | Metrics |
|----------------|---------|
| **User Metrics** | Total users, breakdown by type, month-over-month change |
| **Booking Metrics** | Total bookings, by status (pending/confirmed/completed/cancelled/no-show), trends |
| **Revenue Metrics** | Total revenue (from Transaction model), today's revenue, platform commission, vendor payouts |
| **Payment Breakdown** | Paid, pending, refunded, refund_pending counts |
| **Vendor Metrics** | Total vendors, active count, pending approval, growth rate |

#### Business Intelligence (7 Sections)

| Section | Key Insights |
|---------|-------------|
| **Customer Behavior** | Repeat rate, retention curves (30/60/90-day), customer lifetime value, avg bookings per customer |
| **Funnel Metrics** | Booking → Payment → Completion drop-off analysis, cancellation rates |
| **Demand Timing** | Peak hours (24h heatmap), peak days (7-day breakdown), hourly distribution |
| **City Demand** | Per-city: bookings, revenue, vendors, customers, avg rating, growth rate |
| **Search Analytics** | Most searched services with conversion %, trending services (growth/decline) |
| **Quality Metrics** | Rating trends (time series), by-service/city ratings, review volume |
| **Vendor Performance** | Response time, acceptance rate, cancellation rate, top performers ranking |

#### Real-Time Features

| Feature | Implementation |
|---------|---------------|
| **Polling** | 30-second interval for dashboard stats |
| **Browser Notifications** | Permission-gated, icon + badge support |
| **Alert Sounds** | Volume-controllable, urgency-based (low/medium/high/critical) |
| **Live Event Feed** | `payout:failed`, `payment:failed`, `review:reported`, `booking:cancelled`, `alert:critical` |

#### Other Admin Functions

| Function | Description |
|----------|-------------|
| **Coupon Management** | Create/edit/delete platform coupons, view usage stats |
| **User Management** | Search across all users, filter by type, view details |
| **Booking Oversight** | View all bookings with advanced filters (status, payment, date range, search) |
| **Payout Processing** | View pending payouts, execute manual payouts via RazorpayX |
| **Service Management** | Platform-wide service oversight |
| **Feedback/Reports** | Review user-submitted feedback and reports |
| **Testing Users** | Manage QA test accounts |
| **Platform Settings** | Configure site-wide settings |

---

## 13. Performance Optimization

### Build Optimizations

| Optimization | Implementation |
|-------------|---------------|
| **Package Import Optimization** | Tree-shaking for Radix UI, Lucide, date-fns, TanStack, Recharts, Embla, @dnd-kit, cmdk |
| **Server External Packages** | Mongoose, Nodemailer, PDFKit, Winston, Twilio, bcryptjs excluded from client bundle |
| **Standalone Output** | Self-contained build for deployment — no `node_modules` dependency at runtime |
| **Console Removal** | `console.log` and `console.info` stripped in production (only `error` + `warn` kept) |
| **Typed Routes** | Compile-time route validation |

### Runtime Optimizations

| Optimization | Implementation |
|-------------|---------------|
| **React Query Caching** | `staleTime: 5min`, `gcTime: 30min`, single retry, no auto-refetch on focus/reconnect |
| **Dynamic Imports** | Heavy components lazy-loaded: admin sections, vendor dashboard sections, maps, charts |
| **Code Splitting** | Each admin/vendor section is a separate chunk loaded on navigation |
| **Image Optimization** | Next.js Image component with AVIF + WebP formats, responsive device sizes (640–1920px) |
| **Image Caching** | 1-year immutable cache (`max-age=31536000`) for images via CloudFront |
| **Static Asset Caching** | JS/CSS/fonts: `public, max-age=31536000, immutable` |
| **API No-Cache** | API routes: `no-store, max-age=0` (prevents stale data) |
| **Preconnect** | DNS/TCP preconnect to external domains (Unsplash, Razorpay, Vercel Analytics) |
| **Font Display Swap** | `display: swap` for Inter, Poppins, Manrope — prevents invisible text during load |
| **Recommendation Cache** | In-memory LRU (500 entries, 60–600s TTL) for recommendation results |
| **Parallel Data Fetching** | Home page fetches stats, cities, categories, featured salons in parallel |

### Database Optimizations

| Optimization | Implementation |
|-------------|---------------|
| **Connection Pooling** | 2–10 connections (tuned for Vercel serverless) |
| **Timeouts** | 10s server selection, 30s socket, 60s connect |
| **Compound Indexes** | Multi-field indexes on high-query-volume collections (bookings, services, vendors) |
| **Text Search Indexes** | Full-text search on service name, description, category |
| **Sparse Indexes** | Email and phone fields use sparse indexes (not all users have both) |
| **TTL Indexes** | OTP records auto-expire after 5 minutes, UserActivity after 365 days |

### Monitoring

| Tool | Scope |
|------|-------|
| **Vercel Speed Insights** | Core Web Vitals (LCP, FID, CLS) |
| **Vercel Analytics** | Page views, unique visitors, referrers |
| **Winston Logger** | Server-side error tracking (file + console) |

---

## 14. Security Architecture

### Defense Layers

```
┌──────────────────────────────────────────────┐
│  Layer 1: Network & Transport                 │
│  ├── HSTS (1 year, includeSubDomains)        │
│  ├── TLS enforced in production              │
│  ├── Secure cookies flag                     │
│  └── upgrade-insecure-requests (CSP)         │
├──────────────────────────────────────────────┤
│  Layer 2: HTTP Security Headers              │
│  ├── Content-Security-Policy (strict)        │
│  ├── X-Frame-Options: DENY                   │
│  ├── X-Content-Type-Options: nosniff         │
│  ├── X-XSS-Protection: 1; mode=block        │
│  ├── Referrer-Policy: strict-origin          │
│  ├── Permissions-Policy (camera, mic, geo)   │
│  └── SVG disabled (prevents XSS)            │
├──────────────────────────────────────────────┤
│  Layer 3: CORS & Rate Limiting              │
│  ├── Origin whitelist (env-driven)           │
│  ├── No wildcard with credentials            │
│  ├── IP-based rate limiting (10 req/min)     │
│  └── Rightmost X-Forwarded-For (spoof-safe)  │
├──────────────────────────────────────────────┤
│  Layer 4: Authentication                     │
│  ├── JWT with HS256 (separate access/refresh)│
│  ├── Password: 12+ chars, mixed complexity   │
│  ├── bcrypt 12 rounds                        │
│  ├── Account lockout (5 fails → 15 min)      │
│  ├── Token rotation on refresh               │
│  ├── HttpOnly cookies for refresh tokens     │
│  ├── SameSite=Lax (CSRF mitigation)         │
│  └── OAuth CSRF (nonce in state + cookie)    │
├──────────────────────────────────────────────┤
│  Layer 5: Authorization                      │
│  ├── Role-based access control (RBAC)        │
│  ├── Permission-based checks                 │
│  ├── Resource ownership validation           │
│  ├── DB user existence check on every request│
│  └── Suspension check on every request       │
├──────────────────────────────────────────────┤
│  Layer 6: Input Validation                   │
│  ├── Zod schemas for all inputs              │
│  ├── Server-side pricing recalculation       │
│  ├── MongoDB ObjectId validation             │
│  ├── Phone normalization + validation        │
│  └── File type + size validation (uploads)   │
├──────────────────────────────────────────────┤
│  Layer 7: Data Protection                    │
│  ├── KYC docs in separate private S3 bucket  │
│  ├── AES-256 encryption for all uploads      │
│  ├── Presigned URLs for KYC access           │
│  ├── Chat message contact info redaction     │
│  ├── OTP hashed with bcrypt before storage   │
│  ├── Timing-safe OTP verification            │
│  └── Password change invalidates all tokens  │
├──────────────────────────────────────────────┤
│  Layer 8: Business Logic Protection          │
│  ├── MongoDB transactions for bookings       │
│  ├── Atomic coupon operations (race-safe)    │
│  ├── Vendor ID derived from service (not req)│
│  ├── Payment signature verification          │
│  ├── Customer ID from auth (not request)     │
│  └── Idempotent payment processing           │
├──────────────────────────────────────────────┤
│  Layer 9: Fraud Detection                    │
│  ├── Booking velocity monitoring             │
│  ├── Coupon abuse detection                  │
│  ├── Bot behavior analysis (timing)          │
│  ├── Fake review detection (bombing)         │
│  ├── Impossible travel detection             │
│  ├── Self-booking prevention                 │
│  └── Flags for admin review (no auto-block)  │
└──────────────────────────────────────────────┘
```

### Content Security Policy (CSP)

```
default-src      'self'
script-src       'self' 'unsafe-inline' https://apis.google.com https://checkout.razorpay.com
style-src        'self' 'unsafe-inline' https://fonts.googleapis.com https://unpkg.com
font-src         'self' https://fonts.gstatic.com
img-src          'self' data: https: blob:
connect-src      'self' https://vercel.live https://api.razorpay.com
                 https://lumberjack.razorpay.com https://api.cloudinary.com
                 https://*.s3.*.amazonaws.com https://*.tile.openstreetmap.org
                 https://nominatim.openstreetmap.org
frame-src        'self' https://api.razorpay.com
object-src       'none'
base-uri         'self'
form-action      'self'
upgrade-insecure-requests
```

### Request Timeout Protection

| Scope | Timeout | Purpose |
|-------|---------|---------|
| HTTP request | 30 seconds | Prevents hung serverless functions |
| Database operation | 10 seconds | Prevents slow query accumulation |

### Error Handling Strategy

| Error Type | Response | Logging |
|-----------|----------|---------|
| Validation errors | 400 + specific field errors | Info |
| Auth failures | 401 + generic message | Warn |
| Permission denied | 403 + permission needed | Warn |
| Not found | 404 + resource type | Debug |
| Conflict (dupe booking) | 409 + conflict detail | Info |
| Rate limit | 429 + Retry-After header | Warn |
| Internal errors | 500 + sanitized message (no stack trace) | Error |
| Timeout | 504 + REQUEST_TIMEOUT code | Warn |

---

## 15. Deployment Architecture

### Vercel Deployment Configuration

```
┌─────────────────────────────────────────────────┐
│  Vercel (Production)                             │
│                                                   │
│  Region: bom1 (Mumbai)                           │
│  Framework: Next.js 16                           │
│  Build Output: Standalone                        │
│                                                   │
│  ┌─────────────────────────────────────────────┐ │
│  │  Edge Network (CDN)                         │ │
│  │  ├── Static assets (immutable, 1-year)      │ │
│  │  ├── Next.js ISR pages                      │ │
│  │  └── Image optimization (AVIF, WebP)        │ │
│  └─────────────────────────────────────────────┘ │
│                                                   │
│  ┌─────────────────────────────────────────────┐ │
│  │  Serverless Functions                       │ │
│  │  ├── API routes (default config)            │ │
│  │  ├── KYC upload (60s timeout, 1GB memory)   │ │
│  │  └── SSR pages                              │ │
│  └─────────────────────────────────────────────┘ │
│                                                   │
│  ┌─────────────────────────────────────────────┐ │
│  │  Cron Jobs                                  │ │
│  │  ├── /api/cron/reminders (daily 12:00 UTC)  │ │
│  │  └── /api/cron/process-notifications        │ │
│  │      (daily 13:00 UTC)                      │ │
│  └─────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────┘
         │                    │
         ▼                    ▼
┌──────────────────┐  ┌──────────────────┐
│  MongoDB Atlas   │  │  AWS S3 + CF     │
│  (cityscroll DB) │  │  (2 buckets +    │
│                  │  │   CloudFront     │
│  Connection:     │  │   CDN)           │
│  2-10 pool       │  │                  │
│  60s timeout     │  │  Public: images  │
│                  │  │  Private: KYC    │
└──────────────────┘  └──────────────────┘
```

### Environment Variables

| Category | Variables |
|----------|-----------|
| **Database** | `MONGODB_URI` |
| **JWT** | `JWT_SECRET`, `JWT_REFRESH_SECRET`, `ACCESS_TOKEN_EXPIRY`, `REFRESH_TOKEN_EXPIRY` |
| **Auth** | `NEXTAUTH_URL`, `NEXTAUTH_SECRET` |
| **Google OAuth** | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI` |
| **Razorpay** | `RAZORPAY_KEY_ID_TEST`, `RAZORPAY_KEY_SECRET_TEST` |
| **AWS S3** | `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_REGION`, `AWS_S3_BUCKET_NAME`, `AWS_KYC_BUCKET_NAME` |
| **CloudFront** | `NEXT_PUBLIC_CDN_DOMAIN` |
| **Email** | `EMAIL_FROM`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` |
| **SMS** | `SMS_PROVIDER`, `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_VERIFY_SERVICE_SID` |
| **Facebook** | `NEXT_PUBLIC_FACEBOOK_APP_ID`, `FACEBOOK_APP_SECRET` |
| **CORS** | `ALLOWED_ORIGINS` |
| **Dev** | `NODE_ENV`, `TESTING_PINCODE` |

### SEO URL Rewrites

| Friendly URL | Internal Route |
|-------------|---------------|
| `/salons-in-{city}` | `/city-services/{city}/salons` |
| `/spa-services-{city}` | `/city-services/{city}/spa` |
| `/bridal-makeup-{city}` | `/city-services/{city}/bridal` |
| `/home-beauty-services-{city}` | `/city-services/{city}/home` |
| `/beauty-services-{city}` | `/city-services/{city}` |

### Build Pipeline

```
Source Code → TypeScript Compilation → Next.js Build (standalone)
  │
  ├── Static Generation (pages without dynamic data)
  ├── Server Components (streamed SSR)
  ├── Client Components (bundled JS)
  ├── API Routes (serverless functions)
  └── Static Assets (public/, CSS, fonts, images)
```

---

## 16. External Services Used

### Service Integration Map

| Service | Usage | Integration Point |
|---------|-------|------------------|
| **Google OAuth 2.0** | Social login authentication | `/api/auth/google` — OAuth 2.0 authorization code flow with PKCE-like CSRF protection |
| **Razorpay** | Payment collection from customers | `/api/payments/*` — Order creation, checkout modal, payment verification, webhook |
| **RazorpayX** | Vendor payouts (IMPS/NEFT/RTGS/UPI) | `razorpay-payout-service.ts` — Automated transfers with manual fallback |
| **Google Maps / Nominatim** | Geocoding + reverse geocoding | `lib/geolocation-service.ts` — Address resolution, location search (Nominatim = free OSM alternative) |
| **Leaflet + OpenStreetMap** | Interactive maps in UI | `components/map/` — Salon locations, address picker |
| **AWS S3** | File storage (2 buckets) | `lib/s3-service.ts` — Public bucket (salon images, receipts), private bucket (KYC documents with AES-256) |
| **AWS CloudFront** | CDN for public S3 assets | `lib/cloudfront-utils.ts` — S3 URL → CloudFront URL transformation for optimized delivery |
| **Twilio** | SMS/OTP delivery | `lib/sms-service.ts` — Phone verification via Verify API, E.164 format |
| **SMTP (Gmail)** | Email notifications | `lib/email-service.ts` — Booking confirmations, approval emails, password resets, receipt attachments |
| **Vercel Analytics** | Traffic analytics | Root layout — Automatic page view and visitor tracking |
| **Vercel Speed Insights** | Core Web Vitals monitoring | Root layout — LCP, FID, CLS monitoring with real-user data |
| **Vercel Cron** | Scheduled background jobs | `vercel.json` — Daily reminder emails + notification processing |

### Data Flow Between Services

```
Customer Payment Flow:
  Client → Razorpay Checkout → Razorpay Server → Webhook → Our API → MongoDB + S3 (receipt) + Email (SMTP)

Vendor Payout Flow:
  Admin/Auto → Our API → RazorpayX → Vendor Bank Account

Image Upload Flow:
  Client → Our API → S3 (upload) → CloudFront (serve) → Client (display)

KYC Document Flow:
  Vendor → Our API → Private S3 (encrypted) → Admin → Presigned URL → Secure Preview

Notification Flow:
  Trigger Event → Notification Service → Email (SMTP) + SMS (Twilio) + In-App (MongoDB) → Client Polling
```

---

## 17. Future Improvements

### Scalability

| Improvement | Rationale |
|-------------|-----------|
| **Redis/Upstash for rate limiting** | Current in-memory rate limiting works for single-server but will fail with horizontal scaling on Vercel |
| **Redis for OTP cooldown** | Same issue — in-memory cooldown tracking is single-process only |
| **Redis for recommendation cache** | In-memory LRU cache (500 entries) doesn't persist across serverless function invocations |
| **WebSocket/SSE for real-time** | Current polling (15–30s) creates unnecessary load — true real-time would reduce API calls and improve UX |
| **Database read replicas** | Separate read/write workloads for analytics-heavy queries |
| **Queue-based notification processing** | Replace synchronous notification dispatch with a job queue (e.g., BullMQ) for resilience and retry |

### Performance

| Improvement | Rationale |
|-------------|-----------|
| **Eliminate `unsafe-inline` from CSP** | Use nonce-based or hash-based CSP for scripts/styles to strengthen XSS protection |
| **Implement Partial Prerendering (PPR)** | Currently disabled (`ppr: false`) — enable when Next.js stabilizes the feature for faster TTFB |
| **Database connection warm-up** | Serverless cold starts include MongoDB connection time — implement connection caching strategies |
| **Search index optimization** | Move to dedicated search engine (Meilisearch, Typesense) for faster full-text search |
| **Image lazy loading** | Ensure below-fold images use native lazy loading |

### Security

| Improvement | Rationale |
|-------------|-----------|
| **Signed CloudFront URLs** | Currently placeholder — implement for premium content or time-limited image access |
| **API key rotation** | Implement automated rotation for Razorpay, AWS, and other service credentials |
| **CSRF tokens for forms** | Currently relies on SameSite cookies — add explicit CSRF tokens for form submissions |
| **Webhook signature rotation** | Implement key rotation for Razorpay webhook verification |
| **Security audit logging** | Dedicated audit trail for all admin actions and sensitive operations |
| **Content-Security-Policy nonces** | Replace `unsafe-inline` with per-request nonces for script/style tags |

### Architecture

| Improvement | Rationale |
|-------------|-----------|
| **Microservice extraction** | Notification, payment, and analytics services could be extracted for independent scaling |
| **Event-driven architecture** | Replace direct function calls with an event bus (e.g., EventBridge) for loose coupling |
| **GraphQL API** | Reduce over-fetching on complex pages (salon detail, dashboard) |
| **Background job system** | Dedicated worker for receipt generation, analytics aggregation, notification batching |
| **Multi-tenancy support** | Architecture currently single-platform — prepare for white-label deployment |
| **Comprehensive test coverage** | Expand unit and integration test suite for business logic and API routes |
| **Sitemap generation** | Implement dynamic XML sitemap for improved SEO crawlability |
| **i18n completion** | Translation infrastructure exists but needs full coverage for multi-language support |

---

## Appendix A: API Endpoint Reference

### Authentication

| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| POST | `/api/auth/register` | User registration | Public |
| POST | `/api/auth/signin` | Email/phone login | Public |
| GET | `/api/auth/google` | Google OAuth initiation | Public |
| GET | `/api/auth/google/callback` | Google OAuth callback | Public |
| POST | `/api/auth/google/complete` | Complete OAuth registration | Public |
| POST | `/api/auth/phone` | Phone OTP request/verify | Public |
| POST | `/api/auth/refresh` | Token refresh | Cookie |
| POST | `/api/auth/signout` | Logout | Auth |
| POST | `/api/auth/forgot-password` | Password reset request | Public |
| POST | `/api/auth/reset-password` | Password reset | Public |
| POST | `/api/auth/change-password` | Change password | Auth |

### Bookings & Payments

| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| POST | `/api/bookings` | Create booking | Customer |
| GET | `/api/bookings` | List bookings | Auth |
| GET | `/api/bookings/[id]` | Get booking details | Auth |
| PUT | `/api/bookings/[id]` | Update booking status | Auth |
| POST | `/api/payments/create-order` | Create Razorpay order | Customer |
| POST | `/api/payments/verify-signature` | Verify payment | Customer |
| POST | `/api/payments/webhook` | Razorpay webhook | Public |

### Vendor

| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| GET/PUT | `/api/vendor/profile` | Vendor profile CRUD | Vendor |
| GET/POST/PUT/DELETE | `/api/vendor/services` | Service management | Vendor |
| GET/PATCH/POST/DELETE | `/api/vendor/availability` | Schedule management | Vendor |
| POST | `/api/vendor/kyc/upload` | KYC document upload | Vendor |
| GET | `/api/vendor/kyc-status` | KYC status check | Vendor |
| POST | `/api/vendor/verify-phone` | Phone verification | Vendor |
| POST | `/api/vendor/heartbeat` | Online status ping | Vendor |
| GET | `/api/vendor/analytics` | Vendor metrics | Vendor |
| GET/POST | `/api/vendor/coupons` | Vendor coupons | Vendor |

### Admin

| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| GET | `/api/admin/dashboard-stats` | Platform stats | Admin |
| GET | `/api/admin/analytics` | Business analytics | Admin |
| GET/PUT | `/api/admin/vendor-approval` | Vendor approve/reject | Admin |
| GET | `/api/admin/kyc` | KYC document review | Admin |
| GET | `/api/admin/bookings` | All bookings | Admin |
| GET/POST/PUT/DELETE | `/api/admin/coupons` | Platform coupons | Admin |
| GET | `/api/admin/users` | User management | Admin |
| GET | `/api/admin/pending-payouts` | Payout queue | Admin |
| POST | `/api/admin/process-payout` | Execute payout | Admin |

### Public

| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| GET | `/api/salons` | Salon listing | Public |
| GET | `/api/salon/[id]/full` | Salon details | Public |
| GET | `/api/search` | Search | Public |
| GET/POST | `/api/recommendations` | Recommendations | Optional |
| GET | `/api/services` | Service listing | Public |
| POST | `/api/coupons/validate` | Coupon validation | Auth |

---

## Appendix B: Data Model Relationships

```
                 ┌──────────────┐
                 │    Admin     │
                 └──────────────┘

┌──────────────┐                 ┌──────────────┐
│   Customer   │◄────────────────│   Booking    │────────────►┌──────────────┐
│              │   customerId    │              │  serviceId  │   Service    │
│  favorites ──┼──►┌──────────┐ │  datetime    │             │              │
│              │   │ Favorite │ │  status      │             │  vendorId ───┼──┐
└──────────────┘   └──────────┘ │  pricing...  │             └──────────────┘  │
       │                        │  couponCode  │                               │
       │                        └──────┬───────┘                               │
       │                               │                                       │
       │                        ┌──────┴───────┐                               │
       │                        │vendorId      │                               ▼
       │                        ▼              │                        ┌──────────────┐
       │                 ┌──────────────┐      │                        │    Vendor    │
       │                 │  Transaction │      │                        │              │
       │                 └──────────────┘      │                        │  services    │
       │                 ┌──────────────┐      │                        │  bookings    │
       │                 │    Order     │◄─────┘                        │  staff       │
       │                 └──────────────┘                               │  availability│
       │                 ┌──────────────┐                               │  coupons     │
       │                 │   Review     │◄──── bookingId                │  verification│
       │                 └──────────────┘                               └──────┬───────┘
       │                 ┌──────────────┐                                      │
       │                 │  ChatRoom    │◄──── bookingId                       │
       │                 │              │                                      │
       │                 │  messages ───┼──►┌──────────┐               ┌───────┴──────┐
       │                 └──────────────┘   │ Message  │               │VendorVerif.  │
       │                                    └──────────┘               │(KYC docs)    │
       │                                                               └──────────────┘
       │                                                               ┌──────────────┐
       │                 ┌──────────────┐                               │VendorAvail.  │
       └────────────────►│  UserActivity│                               │(schedule)    │
                         └──────────────┘                               └──────────────┘
                         ┌──────────────┐                               ┌──────────────┐
                         │UserPrefProf. │                               │    Staff     │
                         └──────────────┘                               └──────────────┘
                         ┌──────────────┐                               ┌──────────────┐
                         │ Notification │                               │  PayoutLog   │
                         └──────────────┘                               └──────────────┘
                         ┌──────────────┐
                         │  SearchLog   │
                         └──────────────┘
                         ┌──────────────┐
                         │   Coupon     │
                         └──────────────┘
```

---

## Appendix C: Key File Reference

| Concern | Primary File |
|---------|-------------|
| JWT Auth | `lib/auth.ts` |
| API Middleware | `lib/middleware.ts` |
| Route Auth Guard | `lib/middleware/auth.ts` |
| RBAC Permissions | `lib/permissions.ts` |
| Rate Limiting | `lib/rate-limiter.ts` |
| Input Validation | `lib/validation.ts` |
| DB Connection | `lib/mongodb.ts` |
| Payment Processing | `lib/razorpay-payment-service.ts` |
| Commission Calc | `lib/commission-service.ts` |
| Vendor Payouts | `lib/razorpay-payout-service.ts` |
| Coupon Logic | `lib/coupon-service.ts` |
| Notifications | `lib/notification-service.ts` |
| Smart Notifications | `lib/smart-notification-service.ts` |
| Email | `lib/email-service.ts` |
| SMS/OTP | `lib/sms-service.ts`, `lib/otp-service.ts` |
| Recommendations | `lib/smart-recommendation-engine.ts` |
| Search Ranking | `lib/algorithms/search-ranking.ts` |
| Scoring Framework | `lib/algorithms/scoring-engine.ts` |
| Fraud Detection | `lib/algorithms/fraud-detector.ts` |
| Vendor IDs | `lib/vendor-id-generator.ts` |
| Slot Generation | `lib/vendor-availability.ts` |
| S3 Uploads | `lib/s3-service.ts` |
| CloudFront | `lib/cloudfront-utils.ts` |
| Brand Config | `lib/brand.ts` |
| Auth Hook | `hooks/useAuth.tsx` |
| Razorpay Hook | `hooks/useRazorpay.ts` |
| Behavior Tracking | `hooks/useBehaviorTracking.ts` |

---

*This document was generated by analyzing the complete CityScroll (Zynkio) codebase — all 31 data models, 80+ API routes, 60+ UI components, and supporting libraries.*
