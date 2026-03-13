# CityScroll - Deployment Guide

Complete guide for deploying CityScroll to production environments.

## Table of Contents

1. [Prerequisites](#prerequisites)
2. [Environment Variables](#environment-variables)
3. [Database Setup](#database-setup)
4. [Third-Party Services](#third-party-services)
5. [Vercel Deployment](#vercel-deployment)
6. [Production Checklist](#production-checklist)
7. [Security Considerations](#security-considerations)
8. [Monitoring & Logging](#monitoring--logging)
9. [Backup & Recovery](#backup--recovery)
10. [Troubleshooting](#troubleshooting)
11. [Scaling Considerations](#scaling-considerations)

---

## Prerequisites

### System Requirements

**Development Environment:**

- Node.js 18.17 or later
- npm 9.x or yarn 1.22+
- Git 2.x
- MongoDB 5.x or later

**Production Environment:**

- Serverless deployment platform (Vercel recommended)
- MongoDB Atlas (or hosted MongoDB)
- Cloud storage for uploads (AWS S3, Cloudinary, etc.)

### Required Accounts

1. **Vercel** - Hosting platform
2. **MongoDB Atlas** - Database hosting
3. **Razorpay** - Payment gateway
4. **Twilio** - SMS service
5. **Email Service** - SMTP provider (Gmail, SendGrid, etc.)
6. **Google Maps** - For geolocation services

---

## Environment Variables

Create a `.env.local` file in the root directory with all required variables.

### Complete Environment Variables Template

```bash
# ==============================================
# GENERAL APPLICATION SETTINGS
# ==============================================

# Application URL (update for production)
NEXT_PUBLIC_APP_URL=https://your-domain.com
NODE_ENV=production

# ==============================================
# DATABASE CONFIGURATION
# ==============================================

# MongoDB Connection String
# Format: mongodb+srv://username:password@cluster.mongodb.net/dbname?retryWrites=true&w=majority
MONGODB_URI=mongodb+srv://your-username:your-password@your-cluster.mongodb.net/cityscroll?retryWrites=true&w=majority

# Database Name
DATABASE_NAME=cityscroll

# ==============================================
# AUTHENTICATION & SECURITY
# ==============================================

# JWT Secret Keys (generate strong random strings)
# Generate using: openssl rand -base64 32
JWT_SECRET=your-jwt-secret-key-min-32-characters
JWT_REFRESH_SECRET=your-jwt-refresh-secret-key-min-32-characters

# JWT Expiry
JWT_ACCESS_TOKEN_EXPIRY=15m
JWT_REFRESH_TOKEN_EXPIRY=7d

# Session Secret (for cookies)
SESSION_SECRET=your-session-secret-min-32-characters

# Bcrypt Salt Rounds
BCRYPT_SALT_ROUNDS=12

# ==============================================
# RAZORPAY PAYMENT GATEWAY
# ==============================================

# Razorpay API Keys (from Razorpay Dashboard)
RAZORPAY_KEY_ID=rzp_live_xxxxxxxxxx
RAZORPAY_KEY_SECRET=your-razorpay-secret-key

# RazorpayX Account ID (for payouts)
RAZORPAYX_ACCOUNT_ID=acc_xxxxxxxxxx

# Razorpay Webhook Secret (for payment verification)
RAZORPAY_WEBHOOK_SECRET=your-webhook-secret

# Public Key (exposed to frontend)
NEXT_PUBLIC_RAZORPAY_KEY_ID=rzp_live_xxxxxxxxxx

# ==============================================
# TWILIO SMS SERVICE
# ==============================================

# Twilio Credentials (from Twilio Console)
TWILIO_ACCOUNT_SID=ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
TWILIO_AUTH_TOKEN=your-twilio-auth-token
TWILIO_PHONE_NUMBER=+1234567890

# Twilio Verify Service (for OTP)
TWILIO_VERIFY_SERVICE_SID=VAxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx

# ==============================================
# EMAIL SERVICE
# ==============================================

# SMTP Configuration
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your-email@gmail.com
SMTP_PASSWORD=your-app-specific-password

# Email Sender Details
EMAIL_FROM=noreply@cityscroll.com
EMAIL_FROM_NAME=CityScroll

# Alternative: SendGrid API Key
# SENDGRID_API_KEY=SG.xxxxxxxxxx

# ==============================================
# GOOGLE MAPS & GEOLOCATION
# ==============================================

# Google Maps API Key (with Places, Geocoding, Maps JavaScript API enabled)
NEXT_PUBLIC_GOOGLE_MAPS_API_KEY=AIzaSyxxxxxxxxxxxxxxxxxxxxxxxxxx

# Google Maps API Key for server-side (same or different)
GOOGLE_MAPS_API_KEY=AIzaSyxxxxxxxxxxxxxxxxxxxxxxxxxx

# ==============================================
# FILE UPLOAD & STORAGE
# ==============================================

# Upload Directory (local development)
UPLOAD_DIR=public/uploads

# Max File Size (in MB)
MAX_FILE_SIZE=5

# Cloudinary (if using for production)
CLOUDINARY_CLOUD_NAME=your-cloud-name
CLOUDINARY_API_KEY=your-api-key
CLOUDINARY_API_SECRET=your-api-secret

# Or AWS S3
# AWS_ACCESS_KEY_ID=your-access-key
# AWS_SECRET_ACCESS_KEY=your-secret-key
# AWS_REGION=us-east-1
# AWS_S3_BUCKET=your-bucket-name

# ==============================================
# LOGGING & MONITORING
# ==============================================

# Log Level (error, warn, info, debug)
LOG_LEVEL=info

# Winston Log File Path
LOG_FILE_PATH=logs/app.log

# Sentry DSN (optional, for error tracking)
SENTRY_DSN=https://xxxxx@xxxxx.ingest.sentry.io/xxxxx
NEXT_PUBLIC_SENTRY_DSN=https://xxxxx@xxxxx.ingest.sentry.io/xxxxx

# ==============================================
# PLATFORM CONFIGURATION
# ==============================================

# Default Commission Rate (percentage)
DEFAULT_COMMISSION_RATE=10

# Currency
NEXT_PUBLIC_CURRENCY=INR
NEXT_PUBLIC_CURRENCY_SYMBOL=₹

# Timezone
TIMEZONE=Asia/Kolkata

# ==============================================
# FEATURES FLAGS
# ==============================================

# Enable/disable features
NEXT_PUBLIC_ENABLE_MEMBERSHIP=true
NEXT_PUBLIC_ENABLE_AI_RECOMMENDATIONS=true
NEXT_PUBLIC_ENABLE_COUPONS=true
NEXT_PUBLIC_ENABLE_WALLET=true
NEXT_PUBLIC_ENABLE_CHAT=false

# ==============================================
# RATE LIMITING
# ==============================================

# API Rate Limit (requests per minute)
RATE_LIMIT_MAX=100
RATE_LIMIT_WINDOW=60000

# OTP Rate Limit
OTP_RATE_LIMIT=5
OTP_RATE_LIMIT_WINDOW=3600000

# ==============================================
# ADMIN CONFIGURATION
# ==============================================

# Admin Email (for super admin account)
ADMIN_EMAIL=admin@cityscroll.com
ADMIN_PASSWORD=change-this-secure-password

# ==============================================
# CRON JOBS & SCHEDULED TASKS
# ==============================================

# Vercel Cron Secret (for authenticated cron endpoints)
CRON_SECRET=your-cron-secret-key

# ==============================================
# ANALYTICS (Optional)
# ==============================================

# Google Analytics
NEXT_PUBLIC_GA_MEASUREMENT_ID=G-XXXXXXXXXX

# Facebook Pixel
NEXT_PUBLIC_FB_PIXEL_ID=xxxxxxxxxxxxx

# ==============================================
# SOCIAL MEDIA & EXTERNAL LINKS
# ==============================================

NEXT_PUBLIC_FACEBOOK_URL=https://facebook.com/cityscroll
NEXT_PUBLIC_INSTAGRAM_URL=https://instagram.com/cityscroll
NEXT_PUBLIC_TWITTER_URL=https://twitter.com/cityscroll
NEXT_PUBLIC_LINKEDIN_URL=https://linkedin.com/company/cityscroll

# ==============================================
# DEVELOPMENT ONLY
# ==============================================

# Debug mode (set to false in production)
DEBUG=false

# Bypass OTP verification in development
BYPASS_OTP=false
```

### Generating Secure Keys

**JWT Secrets:**

```bash
# Generate JWT secrets
openssl rand -base64 32
```

**Session Secret:**

```bash
# Generate session secret
openssl rand -hex 32
```

**Cron Secret:**

```bash
# Generate cron secret
openssl rand -hex 16
```

---

## Database Setup

### MongoDB Atlas Setup

**Step 1: Create MongoDB Atlas Account**

1. Go to [MongoDB Atlas](https://www.mongodb.com/cloud/atlas)
2. Sign up or log in
3. Create a new organization (if needed)

**Step 2: Create a Cluster**

1. Click **Build a Cluster**
2. Choose **Shared** (Free tier for testing) or **Dedicated** (for production)
3. Select cloud provider and region (choose closest to your users)
4. Choose cluster tier (M10+ recommended for production)
5. Click **Create Cluster**

**Step 3: Configure Network Access**

1. Go to **Network Access** in left sidebar
2. Click **Add IP Address**
3. For development: Add your current IP
4. For production: Add `0.0.0.0/0` (allow from anywhere - Vercel uses dynamic IPs)
   - Or use MongoDB Atlas's IP whitelist feature
5. Click **Confirm**

**Step 4: Create Database User**

1. Go to **Database Access**
2. Click **Add New Database User**
3. Choose authentication method: **Password**
4. Username: `cityscroll-app`
5. Password: Generate strong password
6. User privileges: **Atlas admin** or **Read and write to any database**
7. Click **Add User**

**Step 5: Get Connection String**

1. Go to **Database** → **Connect**
2. Choose **Connect your application**
3. Driver: **Node.js**, Version: **4.1 or later**
4. Copy connection string
5. Replace `<password>` with your user password
6. Replace `<dbname>` with `cityscroll`
7. Add to `.env.local` as `MONGODB_URI`

**Example Connection String:**

```
mongodb+srv://cityscroll-app:YOUR_PASSWORD@cluster0.xxxxx.mongodb.net/cityscroll?retryWrites=true&w=majority
```

### Database Initialization

**Run Seed Script (Optional):**

```bash
npm run seed
```

This creates:

- Admin user
- Sample data
- Indexes
- Initial configurations

### Database Indexes

Indexes are automatically created by Mongoose schemas, but you can manually create them:

```javascript
// Run in MongoDB shell or Compass

// Users collection
db.users.createIndex({ email: 1 }, { unique: true });
db.users.createIndex({ phone: 1 }, { unique: true, sparse: true });
db.users.createIndex({ role: 1 });

// Vendors collection
db.vendors.createIndex({ location: "2dsphere" });
db.vendors.createIndex({ isVerified: 1, isActive: 1 });
db.vendors.createIndex({ categories: 1 });
db.vendors.createIndex({ rating: -1 });

// Bookings collection
db.bookings.createIndex({ customerId: 1, status: 1 });
db.bookings.createIndex({ vendorId: 1, status: 1 });
db.bookings.createIndex({ date: 1, status: 1 });
db.bookings.createIndex({ createdAt: -1 });

// Services collection
db.services.createIndex({ vendorId: 1, isActive: 1 });
db.services.createIndex({ category: 1, subcategory: 1 });

// Reviews collection
db.reviews.createIndex({ vendorId: 1 });
db.reviews.createIndex({ customerId: 1 });
db.reviews.createIndex({ createdAt: -1 });

// Transactions collection
db.transactions.createIndex({ userId: 1, type: 1 });
db.transactions.createIndex({ createdAt: -1 });

// OTP collection (TTL index for auto-deletion)
db.otps.createIndex({ createdAt: 1 }, { expireAfterSeconds: 300 });
```

---

## Third-Party Services

### Razorpay Setup

**Step 1: Create Razorpay Account**

1. Go to [Razorpay](https://razorpay.com/)
2. Sign up for business account
3. Complete KYC verification

**Step 2: Get API Keys**

1. Go to **Settings** → **API Keys**
2. Generate **Test Keys** for development
3. Generate **Live Keys** for production
4. Copy **Key ID** and **Key Secret**
5. Add to `.env.local`

**Step 3: Enable Payment Methods**

1. Go to **Settings** → **Payment Methods**
2. Enable: Credit/Debit Cards, UPI, Wallets, NetBanking
3. Configure accepted payment modes

**Step 4: Setup Webhooks**

1. Go to **Settings** → **Webhooks**
2. Add webhook URL: `https://your-domain.com/api/payments/webhook`
3. Select events:
   - `payment.captured`
   - `payment.failed`
   - `refund.created`
   - `refund.processed`
4. Copy webhook secret
5. Add to `.env.local` as `RAZORPAY_WEBHOOK_SECRET`

**Step 5: RazorpayX for Payouts**

1. Apply for RazorpayX
2. Complete onboarding
3. Get Account ID
4. Add to `.env.local` as `RAZORPAYX_ACCOUNT_ID`
5. Link bank account for payouts

### Twilio Setup

**Step 1: Create Twilio Account**

1. Go to [Twilio](https://www.twilio.com/)
2. Sign up and verify email/phone
3. Get free credits (trial)

**Step 2: Get Credentials**

1. Go to Dashboard
2. Copy **Account SID** and **Auth Token**
3. Add to `.env.local`

**Step 3: Get Phone Number**

1. Go to **Phone Numbers** → **Manage** → **Buy a number**
2. Select country and capabilities (SMS)
3. Buy number
4. Copy phone number
5. Add to `.env.local` as `TWILIO_PHONE_NUMBER`

**Step 4: Setup Verify Service (for OTP)**

1. Go to **Verify** in left sidebar
2. Create new service
3. Set service name: "CityScroll OTP"
4. Copy Service SID
5. Add to `.env.local` as `TWILIO_VERIFY_SERVICE_SID`

**Step 5: Upgrade for Production**

1. Upgrade to paid account
2. Remove trial restrictions
3. Set up billing

### Email Service Setup

**Option 1: Gmail SMTP**

1. Enable 2-Factor Authentication on Gmail
2. Generate App Password:
   - Google Account → Security → 2-Step Verification → App passwords
   - Select app: Mail, Select device: Other
   - Copy generated password
3. Add to `.env.local`:
   ```
   SMTP_HOST=smtp.gmail.com
   SMTP_PORT=587
   SMTP_USER=your-email@gmail.com
   SMTP_PASSWORD=generated-app-password
   ```

**Option 2: SendGrid**

1. Create [SendGrid](https://sendgrid.com/) account
2. Create API key
3. Add to `.env.local`:
   ```
   SENDGRID_API_KEY=SG.xxxxx
   ```
4. Update email service code to use SendGrid

**Option 3: AWS SES**

1. Create AWS account
2. Set up SES in AWS Console
3. Verify domain or email
4. Get SMTP credentials
5. Add to `.env.local`

### Google Maps Setup

**Step 1: Create Google Cloud Project**

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create new project: "CityScroll"
3. Enable billing

**Step 2: Enable APIs**

1. Go to **APIs & Services** → **Library**
2. Enable:
   - Maps JavaScript API
   - Places API
   - Geocoding API
   - Geolocation API

**Step 3: Create API Key**

1. Go to **APIs & Services** → **Credentials**
2. Click **Create Credentials** → **API Key**
3. Copy API key
4. Click **Restrict Key**:
   - Application restrictions: HTTP referrers (for frontend)
     - Add: `https://your-domain.com/*`
   - API restrictions: Select enabled APIs
5. Create another key for server-side (no restrictions needed)
6. Add both keys to `.env.local`

---

## Vercel Deployment

### Prerequisites

- Vercel account
- GitHub/GitLab/Bitbucket repository
- All environment variables ready

### Step-by-Step Deployment

**Step 1: Prepare Repository**

1. Push code to GitHub:

```bash
git init
git add .
git commit -m "Initial commit"
git branch -M main
git remote add origin https://github.com/your-username/cityscroll.git
git push -u origin main
```

**Step 2: Import to Vercel**

1. Go to [Vercel Dashboard](https://vercel.com/dashboard)
2. Click **Add New** → **Project**
3. Import your GitHub repository
4. Select **cityscroll** repository

**Step 3: Configure Project**

1. **Framework Preset**: Next.js (auto-detected)
2. **Root Directory**: `./` (or your Next.js app location)
3. **Build Command**: `npm run build` (default)
4. **Output Directory**: `.next` (default)
5. **Install Command**: `npm install` (default)

**Step 4: Add Environment Variables**

1. Click **Environment Variables**
2. Add ALL variables from your `.env.local` file
3. Select environment: **Production**, **Preview**, **Development**
4. Click **Add** for each variable

**Important:** Never commit `.env.local` to repository!

**Step 5: Deploy**

1. Click **Deploy**
2. Wait for build to complete (2-5 minutes)
3. Vercel will provide deployment URL

**Step 6: Configure Custom Domain**

1. Go to **Settings** → **Domains**
2. Add your custom domain (e.g., `cityscroll.com`)
3. Configure DNS:
   - Type: A Record
   - Name: @
   - Value: `76.76.21.21` (Vercel IP)
   - Or use CNAME: `cname.vercel-dns.com`
4. Wait for DNS propagation (can take up to 48 hours)
5. Vercel auto-configures SSL certificate

### Vercel Configuration File

Create `vercel.json` in root:

```json
{
  "version": 2,
  "builds": [
    {
      "src": "package.json",
      "use": "@vercel/next"
    }
  ],
  "routes": [
    {
      "src": "/api/(.*)",
      "dest": "/api/$1"
    },
    {
      "src": "/(.*)",
      "dest": "/$1"
    }
  ],
  "crons": [
    {
      "path": "/api/cron/send-reminders",
      "schedule": "0 9 * * *"
    },
    {
      "path": "/api/cron/process-payouts",
      "schedule": "0 0 * * *"
    }
  ],
  "env": {
    "NODE_ENV": "production"
  },
  "headers": [
    {
      "source": "/api/(.*)",
      "headers": [
        {
          "key": "Access-Control-Allow-Origin",
          "value": "*"
        },
        {
          "key": "Access-Control-Allow-Methods",
          "value": "GET, POST, PUT, DELETE, OPTIONS"
        },
        {
          "key": "Access-Control-Allow-Headers",
          "value": "Content-Type, Authorization"
        }
      ]
    }
  ]
}
```

### Cron Jobs Setup

Vercel supports cron jobs for scheduled tasks.

**Configure in `vercel.json`:**

```json
"crons": [
  {
    "path": "/api/cron/send-reminders",
    "schedule": "0 9 * * *"
  }
]
```

**Cron Schedule Format:**

- `0 9 * * *` = Daily at 9 AM
- `*/15 * * * *` = Every 15 minutes
- `0 0 * * 0` = Weekly on Sunday at midnight

**Secure Cron Endpoints:**

In your API route:

```javascript
export async function GET(request) {
  // Verify cron secret
  const authHeader = request.headers.get("authorization");
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return new Response("Unauthorized", { status: 401 });
  }

  // Run cron logic
  // ...
}
```

---

## Production Checklist

### Security Checklist

- [ ] All environment variables set correctly
- [ ] No `.env` files committed to git
- [ ] Strong JWT secrets (min 32 characters)
- [ ] HTTPS enabled (auto with Vercel)
- [ ] CORS configured properly
- [ ] Rate limiting enabled
- [ ] Input validation on all endpoints
- [ ] SQL injection prevention (using Mongoose)
- [ ] XSS protection
- [ ] CSRF tokens for forms
- [ ] Secure cookies (httpOnly, secure, sameSite)
- [ ] Content Security Policy headers
- [ ] Regular dependency updates

### Database Checklist

- [ ] MongoDB Atlas configured
- [ ] Database indexes created
- [ ] Backup strategy in place
- [ ] Connection pooling configured
- [ ] IP whitelist configured
- [ ] Strong database user password
- [ ] Read replicas for scaling (if needed)

### Third-Party Services

- [ ] Razorpay live keys configured
- [ ] Razorpay webhooks setup
- [ ] Twilio production account active
- [ ] Email service configured and tested
- [ ] Google Maps API key with restrictions
- [ ] File upload storage configured (Cloudinary/S3)

### Performance Checklist

- [ ] Image optimization enabled
- [ ] Lazy loading implemented
- [ ] Code splitting configured
- [ ] Static page generation where possible
- [ ] API caching implemented
- [ ] CDN configured (automatic with Vercel)
- [ ] Database query optimization
- [ ] Monitoring tools setup

### Testing Checklist

- [ ] All features tested in staging
- [ ] Payment flow tested end-to-end
- [ ] OTP verification tested
- [ ] Email/SMS notifications tested
- [ ] Mobile responsiveness verified
- [ ] Browser compatibility checked
- [ ] Load testing performed
- [ ] Error handling tested

### Compliance Checklist

- [ ] Privacy policy published
- [ ] Terms of service published
- [ ] Cookie consent implemented
- [ ] GDPR compliance (if serving EU)
- [ ] Data retention policy
- [ ] User data export functionality
- [ ] Account deletion functionality

---

## Security Considerations

### JWT Token Security

**Best Practices:**

- Use strong secrets (min 32 characters)
- Short-lived access tokens (15 minutes)
- Longer refresh tokens (7 days)
- Store refresh tokens in httpOnly cookies
- Never expose secrets to frontend
- Rotate secrets periodically

**Implementation:**

```javascript
// Set secure cookies
response.cookies.set("refreshToken", token, {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "strict",
  maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
});
```

### API Security

**Rate Limiting:**
Implemented using `lib/rate-limiter.ts`

**Authentication Middleware:**
All protected routes use JWT verification

**Input Validation:**
Using Zod schemas for request validation

**SQL Injection Prevention:**
Using Mongoose ORM (no raw queries)

**XSS Prevention:**

- Sanitize user inputs
- Use React's built-in XSS protection
- Set Content-Security-Policy headers

### Password Security

**Hashing:**

- Using bcrypt with 12 salt rounds
- Never store plain text passwords
- Enforce strong password requirements

**Password Reset:**

- Time-limited reset tokens
- One-time use tokens
- Secure token generation

### File Upload Security

**Validation:**

- File type restrictions
- File size limits (5MB default)
- Virus scanning (recommended for production)
- Store uploads outside webroot or use cloud storage

**Configuration:**

```javascript
const ALLOWED_FILE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB
```

---

## Monitoring & Logging

### Winston Logger

Already configured in `lib/logger.ts`

**Log Levels:**

- `error`: Critical errors
- `warn`: Warnings
- `info`: General information
- `debug`: Debug information

**Usage:**

```javascript
import logger from "@/lib/logger";

logger.info("User registered", { userId: user.id });
logger.error("Payment failed", { error, orderId });
```

### Vercel Analytics

**Enable:**

1. Go to Vercel Dashboard → Project → Analytics
2. Enable Web Analytics
3. Add to `app/layout.tsx`:

```javascript
import { Analytics } from "@vercel/analytics/react";

export default function RootLayout({ children }) {
  return (
    <html>
      <body>
        {children}
        <Analytics />
      </body>
    </html>
  );
}
```

### Error Tracking with Sentry

**Setup:**

```bash
npm install @sentry/nextjs
```

**Configure `sentry.client.config.js`:**

```javascript
import * as Sentry from "@sentry/nextjs";

Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  environment: process.env.NODE_ENV,
  tracesSampleRate: 0.1,
});
```

### Database Monitoring

**MongoDB Atlas Monitoring:**

- Go to Atlas Dashboard → Monitoring
- View metrics: connections, operations, memory
- Set up alerts for:
  - High CPU usage
  - Low disk space
  - Connection spikes
  - Slow queries

**Performance Insights:**

- Enable in MongoDB Atlas
- Identify slow queries
- Optimize indexes

### Uptime Monitoring

**Recommended Tools:**

- [UptimeRobot](https://uptimerobot.com/) (free)
- [Pingdom](https://www.pingdom.com/)
- [StatusCake](https://www.statuscake.com/)

**Configure:**

- Monitor: `https://your-domain.com`
- Check interval: 5 minutes
- Alert: Email/SMS on downtime

---

## Backup & Recovery

### Database Backups

**MongoDB Atlas Auto-Backups:**

1. Go to Atlas Dashboard → Backup
2. Enable continuous backups
3. Set retention period: 30 days recommended
4. Schedule: Daily at off-peak hours

**Manual Backups:**

```bash
# Export database
mongodump --uri="mongodb+srv://user:password@cluster.mongodb.net/cityscroll" --out=./backup

# Import database
mongorestore --uri="mongodb+srv://user:password@cluster.mongodb.net/cityscroll" ./backup
```

### Code Backups

**Git Repository:**

- Always push to remote repository
- Use branches for features
- Tag releases

**Vercel Deployments:**

- Every deployment is saved
- Can rollback instantly
- Go to Deployments → Select previous → Promote to Production

### File Backups

**If using local storage:**

- Backup `public/uploads` directory regularly
- Use cloud storage (S3, Cloudinary) for production

**Cloud Storage Backups:**

- Automatic with Cloudinary/S3
- Configure versioning
- Set retention policies

---

## Troubleshooting

### Common Issues

**1. MongoDB Connection Failed**

**Error:** `MongoServerError: Authentication failed`

**Solution:**

- Check `MONGODB_URI` in environment variables
- Verify database user password
- Check IP whitelist in MongoDB Atlas
- Ensure database user has correct permissions

**2. Razorpay Payment Fails**

**Error:** `Payment capture failed`

**Solution:**

- Verify Razorpay API keys are correct
- Check if using live keys in production
- Verify webhook secret
- Check Razorpay dashboard for error details

**3. Twilio SMS Not Sending**

**Error:** `Twilio authentication failed`

**Solution:**

- Verify Twilio Account SID and Auth Token
- Check Twilio phone number is correct
- Verify account is upgraded (not trial)
- Check Twilio balance
- Verify destination number format

**4. Email Not Sending**

**Error:** `SMTP connection failed`

**Solution:**

- Check SMTP credentials
- Verify SMTP host and port
- Enable "Less secure app access" (Gmail)
- Use app-specific password (Gmail)
- Check firewall settings

**5. Vercel Deployment Failed**

**Error:** `Build failed`

**Solution:**

- Check build logs in Vercel dashboard
- Verify all dependencies in `package.json`
- Check for TypeScript errors
- Verify environment variables are set
- Test build locally: `npm run build`

**6. 502 Bad Gateway**

**Error:** Vercel shows 502 error

**Solution:**

- Check function execution time (max 10s on hobby plan)
- Optimize slow API routes
- Check database connection
- Review error logs
- Upgrade Vercel plan if needed

**7. CORS Errors**

**Error:** `CORS policy blocked`

**Solution:**

- Add CORS headers in `vercel.json`
- Configure allowed origins in API routes
- Check frontend URL matches `NEXT_PUBLIC_APP_URL`

### Debug Mode

**Enable Debug Logs:**

```bash
# .env.local
DEBUG=true
LOG_LEVEL=debug
```

**View Logs:**

- Vercel: Dashboard → Project → Functions → Logs
- Local: Check `logs/app.log` file

---

## Scaling Considerations

### Database Scaling

**Vertical Scaling:**

- Upgrade MongoDB Atlas cluster tier
- More RAM and CPU
- Faster disk I/O

**Horizontal Scaling:**

- Add read replicas for read-heavy operations
- Shard collection for massive datasets
- Implement caching (Redis)

### Application Scaling

**Vercel Auto-Scales:**

- Automatically handles traffic spikes
- Serverless functions scale independently
- No configuration needed

**Optimization:**

- Implement caching strategies
- Use CDN for static assets
- Optimize images (Next.js Image component)
- Enable ISR (Incremental Static Regeneration)

### File Storage Scaling

**Migrate to Cloud Storage:**

- AWS S3: Unlimited storage
- Cloudinary: Image optimization + CDN
- Google Cloud Storage

**Benefits:**

- Offload storage from Vercel
- Better performance
- Automatic CDN distribution
- Image transformations

### Rate Limiting

**Current Implementation:**

- 100 requests per minute per IP
- Configured in `lib/rate-limiter.ts`

**Production Recommendations:**

- Use Redis for distributed rate limiting
- Implement per-user rate limits
- Add API key system for partners
- Monitor and adjust limits

---

## Performance Optimization

### Next.js Optimizations

**Image Optimization:**

```javascript
import Image from "next/image";

<Image
  src="/uploads/salon.jpg"
  alt="Salon"
  width={800}
  height={600}
  loading="lazy"
  placeholder="blur"
/>;
```

**Code Splitting:**

```javascript
import dynamic from "next/dynamic";

const HeavyComponent = dynamic(() => import("./HeavyComponent"), {
  loading: () => <p>Loading...</p>,
  ssr: false,
});
```

**Static Generation:**

```javascript
// For pages that don't change often
export async function generateStaticParams() {
  // Generate static paths
}
```

### Database Optimization

**Indexes:**
Already configured in models, ensure they're created in MongoDB

**Query Optimization:**

```javascript
// Use projection to limit fields
const user = await User.findById(id).select("name email");

// Use lean() for read-only data
const vendors = await Vendor.find().lean();

// Limit results
const bookings = await Booking.find().limit(20);
```

**Caching:**

```javascript
// Implement Redis caching for frequently accessed data
import redis from "@/lib/redis";

const vendors = await redis.get("vendors:nearby");
if (!vendors) {
  const data = await Vendor.find();
  await redis.set("vendors:nearby", JSON.stringify(data), "EX", 3600);
  return data;
}
return JSON.parse(vendors);
```

---

## Post-Deployment

### Launch Checklist

- [ ] All features working in production
- [ ] Test complete booking flow
- [ ] Test payment processing
- [ ] Verify email/SMS notifications
- [ ] Check mobile app (PWA)
- [ ] Monitor error rates
- [ ] Set up alerts and monitoring
- [ ] Announce launch!

### Ongoing Maintenance

**Weekly:**

- Review error logs
- Check system performance
- Monitor payment failures
- Review customer feedback

**Monthly:**

- Security updates
- Dependency updates
- Database optimization
- Performance review
- Analytics review

**Quarterly:**

- Security audit
- Backup testing
- Disaster recovery drill
- Feature planning

---

## Support

**Deployment Issues:**

- Vercel Support: https://vercel.com/support
- MongoDB Support: https://support.mongodb.com/

**Development Team:**

- Email: dev@cityscroll.com
- Slack: #deployments

---

**Deployment Guide Version 1.0** | Last Updated: 2025

Good luck with your deployment! 🚀
