# CityScroll - Beauty & Salon Services Marketplace

<div align="center">

![CityScroll Logo](public/icon-192x192.png)

**A comprehensive multi-sided marketplace platform connecting customers with beauty and salon service providers**

[![Next.js](https://img.shields.io/badge/Next.js-16-black)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19.2-blue)](https://reactjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.5-blue)](https://www.typescriptlang.org/)
[![MongoDB](https://img.shields.io/badge/MongoDB-8.x-green)](https://www.mongodb.com/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-3.4-38B2AC)](https://tailwindcss.com/)
[![License](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

[Features](#features) • [Tech Stack](#tech-stack) • [Quick Start](#quick-start) • [Documentation](#documentation) • [Deployment](#deployment)

</div>

---

## 📋 Table of Contents

- [About](#about)
- [Features](#features)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Prerequisites](#prerequisites)
- [Quick Start](#quick-start)
- [Environment Variables](#environment-variables)
- [Documentation](#documentation)
- [User Roles](#user-roles)
- [Development](#development)
- [Testing](#testing)
- [Deployment](#deployment)
- [Contributing](#contributing)
- [License](#license)
- [Support](#support)

---

## 🎯 About

**CityScroll** is a production-ready, enterprise-grade beauty services marketplace platform that seamlessly connects customers seeking beauty and salon services with verified vendors. Built with modern web technologies, it provides a complete ecosystem for booking management, payment processing, vendor onboarding, and platform administration.

### Key Highlights

- 🏪 **Multi-sided Platform**: Serves customers, vendors/salon owners, and platform administrators
- 📅 **Smart Booking System**: Real-time availability, staff scheduling, automated reminders
- 💳 **Integrated Payments**: Razorpay integration with automated 80/20 revenue split
- 📍 **Location Intelligence**: Geolocation-based service discovery with distance calculations
- 🤖 **AI Recommendations**: Personalized salon suggestions based on user preferences
- 🌍 **Global Ready**: 12 languages, multi-currency support, RTL languages
- 📱 **Progressive Web App**: Installable, offline-capable, push notifications
- 🔒 **Enterprise Security**: JWT authentication, OTP verification, rate limiting
- 📊 **Advanced Analytics**: Real-time dashboards for vendors and admins
- ⚡ **Performance Optimized**: Server-side caching, image optimization, virtualized lists

---

## ✨ Features

### For Customers

- 🔍 **Advanced Search**: Find salons by location, services, price range, ratings
- 📅 **Easy Booking**: Book appointments with preferred staff or auto-assignment
- 💰 **Secure Payments**: Multiple payment methods via Razorpay
- ⭐ **Reviews & Ratings**: Write reviews with photos, see verified bookings
- ❤️ **Favorites**: Save preferred salons for quick access
- 🎫 **Coupons & Discounts**: Apply promotional codes for savings
- 👑 **Membership Tiers**: Essential, Premium, and VIP plans with exclusive benefits
- 🔔 **Multi-channel Notifications**: Email, SMS, and in-app alerts

### For Vendors/Salon Owners

- 📝 **Easy Onboarding**: Step-by-step process with business type templates
- ✅ **Verification System**: Upload documents for platform approval
- 🎨 **Service Management**: Full CRUD operations for services and pricing
- 👥 **Staff Management**: Add staff with schedules, specializations, availability
- 📊 **Booking Dashboard**: Manage appointments, view history, track status
- 💼 **Business Analytics**: Revenue tracking, customer insights, performance metrics
- 💸 **Automated Payouts**: Bank transfers or UPI with 80% revenue share
- 📸 **Gallery Management**: Showcase work with image uploads
- 🎯 **Custom Coupons**: Create vendor-specific promotional offers

### For Administrators

- 📈 **Platform Dashboard**: Comprehensive metrics and KPIs
- ✅ **Vendor Approval**: Review applications and verification documents
- 💰 **Payout Management**: Process manual/automatic vendor payouts
- 👥 **User Management**: View, suspend, manage all platform users
- 🎟️ **Coupon Control**: Create platform-wide promotional campaigns
- 📊 **Financial Reports**: Revenue analytics, commission tracking, trends
- ⚙️ **System Settings**: Configure commission rates, platform parameters
- 🛡️ **Content Moderation**: Review and moderate user-generated content

### Platform Features

- 🔐 **Dual Authentication**: Email/password + Phone/OTP (SMS via Twilio)
- 🌐 **Internationalization**: 12 languages (English, Spanish, French, German, Italian, Portuguese, Chinese, Japanese, Korean, Arabic, Hindi, Russian)
- 💱 **Multi-currency**: Support for USD, EUR, GBP, JPY, INR, CNY, and more
- 📱 **PWA Capabilities**: Installable app, offline support, push notifications
- 🎨 **Dark/Light Mode**: Theme switching with system preference detection
- ♿ **Accessibility**: WCAG compliant with Radix UI components
- 🚀 **Performance**: Optimized images (AVIF, WebP), server-side caching
- 📧 **Email Receipts**: Automated PDF generation with QR codes

---

## 🛠️ Tech Stack

### Frontend

- **Framework**: Next.js 16 (App Router, React Server Components)
- **UI Library**: React 19.2.3
- **Language**: TypeScript 5.5.3
- **Styling**: Tailwind CSS 3.4.11
- **Components**: Radix UI + shadcn/ui
- **Icons**: Lucide React 0.462.0
- **State Management**: TanStack React Query 5.56.2
- **Forms**: React Hook Form 7.62.0
- **Validation**: Zod 4.1.11

### Backend

- **Runtime**: Node.js
- **Database**: MongoDB with Mongoose ODM 8.18.2
- **Authentication**: JWT (jsonwebtoken 9.0.2), bcrypt
- **API**: Next.js API Routes (App Router)

### Payment & Communication

- **Payment Gateway**: Razorpay 2.9.6 (orders, verification, payouts)
- **Email**: Nodemailer 7.0.7 (SMTP)
- **SMS**: Twilio 5.10.1 (OTP verification)

### Infrastructure & DevOps

- **Hosting**: Vercel
- **Analytics**: Vercel Analytics & Speed Insights
- **Logging**: Winston 3.17.0
- **Monitoring**: Error boundaries, health checks
- **Caching**: Vercel KV, in-memory caching

### Additional Libraries

- **Date Handling**: date-fns 4.1.0
- **PDF Generation**: PDFKit 0.17.2
- **QR Codes**: QRCode 1.5.4
- **Charts**: Recharts 2.15.4
- **Drag & Drop**: @dnd-kit suite
- **Virtualization**: react-window 2.1.2
- **Carousel**: embla-carousel-react 8.3.0
- **Notifications**: sonner 1.7.4

### Testing

- **Framework**: Jest 30.2.0
- **Testing Library**: @testing-library/react 16.3.0
- **Mocking**: @faker-js/faker 10.0.0

---

## 📁 Project Structure

```
Next-Cityscroll/
├── app/                          # Next.js App Router
│   ├── api/                      # API routes
│   │   ├── auth/                 # Authentication endpoints
│   │   ├── bookings/             # Booking management
│   │   ├── payments/             # Payment processing
│   │   ├── vendor/               # Vendor APIs
│   │   ├── admin/                # Admin APIs
│   │   └── cron/                 # Scheduled jobs
│   ├── (routes)/                 # Application pages
│   │   ├── signin/               # Sign in page
│   │   ├── signup/               # Sign up page
│   │   ├── salons/               # Salon listings
│   │   ├── bookings/             # Booking pages
│   │   ├── vendor-dashboard/     # Vendor dashboard
│   │   ├── admin/                # Admin panel
│   │   └── ...                   # Other routes
│   ├── layout.tsx                # Root layout
│   ├── page.tsx                  # Home page
│   └── globals.css               # Global styles
│
├── components/                   # React components
│   ├── ui/                       # shadcn/ui components
│   ├── booking/                  # Booking components
│   ├── home/                     # Homepage components
│   ├── nav/                      # Navigation components
│   ├── search/                   # Search components
│   ├── vendor/                   # Vendor components
│   └── ...                       # Other components
│
├── lib/                          # Core libraries & utilities
│   ├── auth.ts                   # Authentication utilities
│   ├── mongodb.ts                # Database connection
│   ├── razorpay-payout-service.ts # Payout automation
│   ├── ai-recommendation-service.ts # AI recommendations
│   ├── notification-service.ts   # Multi-channel notifications
│   ├── geolocation-service.ts    # Location services
│   ├── email-service.ts          # Email sending
│   ├── sms-service.ts            # SMS via Twilio
│   ├── utils.ts                  # Utility functions
│   └── ...                       # Other services
│
├── models/                       # MongoDB Mongoose models
│   ├── User.ts                   # Unified user model
│   ├── Customer.ts               # Customer model
│   ├── Vendor.ts                 # Vendor model
│   ├── Admin.ts                  # Admin model
│   ├── Booking.ts                # Booking model
│   ├── Service.ts                # Service model
│   ├── Staff.ts                  # Staff model
│   ├── Review.ts                 # Review model
│   ├── Transaction.ts            # Transaction model
│   └── ...                       # Other models (18 total)
│
├── hooks/                        # Custom React hooks
│   ├── useAuth.tsx               # Authentication hook
│   ├── useLocationAwareStores.tsx # Location hook
│   ├── useRazorpay.ts            # Razorpay hook
│   └── ...                       # Other hooks
│
├── services/                     # Business logic services
│   └── vendor.ts                 # Vendor services
│
├── public/                       # Static assets
│   ├── manifest.json             # PWA manifest
│   ├── sw.js                     # Service worker
│   ├── icon-*.png                # App icons
│   └── ...                       # Other assets
│
├── scripts/                      # Utility scripts
│   ├── test scripts              # Testing scripts
│   └── data analysis scripts     # Data scripts
│
├── docs/                         # Documentation
│   ├── ARCHITECTURE.md           # System architecture
│   ├── FEATURES.md               # Feature documentation
│   ├── API_REFERENCE.md          # API documentation
│   ├── USER_GUIDE_CUSTOMER.md    # Customer guide
│   ├── USER_GUIDE_VENDOR.md      # Vendor guide
│   ├── USER_GUIDE_ADMIN.md       # Admin guide
│   ├── DEPLOYMENT.md             # Deployment guide
│   ├── PHONE_AUTH_IMPLEMENTATION.md # Phone auth details
│   ├── SMS_SETUP_GUIDE.md        # SMS setup
│   └── SECURITY_AUDIT_REPORT.md  # Security audit
│
├── __tests__/                    # Test files
├── next.config.ts                # Next.js configuration
├── tailwind.config.ts            # Tailwind configuration
├── tsconfig.json                 # TypeScript configuration
├── package.json                  # Dependencies
└── README.md                     # This file
```

---

## 📋 Prerequisites

Before you begin, ensure you have the following installed:

- **Node.js**: v18.17.0 or higher
- **npm**: v9.0.0 or higher (or yarn/pnpm)
- **MongoDB**: v6.0 or higher (local or Atlas)
- **Git**: Latest version

### Required Third-Party Services

You'll need accounts and API keys for:

1. **MongoDB Atlas** (or local MongoDB)
2. **Razorpay** - Payment gateway
3. **Twilio** - SMS/OTP service
4. **SMTP Email Service** - Nodemailer-compatible (Gmail, SendGrid, etc.)

---

## 🚀 Quick Start

### 1. Clone the Repository

```bash
git clone https://github.com/yourusername/cityscroll.git
cd cityscroll
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Set Up Environment Variables

Create a `.env.local` file in the root directory:

```bash
cp .env.example .env.local
```

Then edit `.env.local` with your configuration. See [Environment Variables](#environment-variables) section.

### 4. Set Up Database

Ensure MongoDB is running, then optionally seed initial data:

```bash
npm run seed
```

### 5. Run Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### 6. Build for Production

```bash
npm run build
npm start
```

---

## 🔐 Environment Variables

Create a `.env.local` file with the following variables:

```bash
# Database
MONGODB_URI=mongodb://localhost:27017/cityscroll
# or MongoDB Atlas: mongodb+srv://user:pass@cluster.mongodb.net/cityscroll

# Application
NEXT_PUBLIC_APP_URL=http://localhost:3000
NODE_ENV=development

# JWT Authentication
JWT_SECRET=your-super-secure-jwt-secret-min-32-chars
JWT_REFRESH_SECRET=your-super-secure-refresh-secret-min-32-chars
JWT_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=7d

# Razorpay Payment Gateway
RAZORPAY_KEY_ID=rzp_test_xxxxxxxxxxxx
RAZORPAY_KEY_SECRET=your_razorpay_key_secret
NEXT_PUBLIC_RAZORPAY_KEY_ID=rzp_test_xxxxxxxxxxxx
RAZORPAY_WEBHOOK_SECRET=your_webhook_secret

# RazorpayX Payouts (for vendor payouts)
RAZORPAYX_ACCOUNT_NUMBER=your_account_number
RAZORPAYX_API_KEY=rzp_live_xxxxxxxxxxxx
RAZORPAYX_API_SECRET=your_razorpayx_secret

# Twilio SMS (for OTP)
TWILIO_ACCOUNT_SID=ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
TWILIO_AUTH_TOKEN=your_twilio_auth_token
TWILIO_PHONE_NUMBER=+1234567890

# Email Service (SMTP)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-app-specific-password
SMTP_FROM=noreply@cityscroll.com
SMTP_FROM_NAME=CityScroll

# Vercel KV (optional, for rate limiting in production)
KV_REST_API_URL=https://xxxxx.kv.vercel-storage.com
KV_REST_API_TOKEN=your_kv_token

# Admin Configuration
ADMIN_EMAIL=admin@cityscroll.com
ADMIN_PASSWORD=your_secure_admin_password

# Commission Configuration
DEFAULT_COMMISSION_RATE=10
MIN_COMMISSION_RATE=5
MAX_COMMISSION_RATE=30

# Feature Flags (optional)
ENABLE_SMS_OTP=true
ENABLE_EMAIL_NOTIFICATIONS=true
ENABLE_PUSH_NOTIFICATIONS=false

# Analytics (optional)
NEXT_PUBLIC_GOOGLE_ANALYTICS_ID=G-XXXXXXXXXX
```

**⚠️ Security Notes:**

- Never commit `.env.local` to version control
- Use strong, unique secrets for production
- Rotate secrets regularly
- Use environment-specific values

See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) for detailed configuration guide.

---

## 📚 Documentation

Comprehensive documentation is available in the `docs/` directory:

| Document                                                          | Description                                                             |
| ----------------------------------------------------------------- | ----------------------------------------------------------------------- |
| [ARCHITECTURE.md](docs/ARCHITECTURE.md)                           | System architecture, database models, authentication flow, integrations |
| [FEATURES.md](docs/FEATURES.md)                                   | Detailed feature documentation for all platform capabilities            |
| [API_REFERENCE.md](docs/API_REFERENCE.md)                         | Complete API endpoint documentation with examples                       |
| [USER_GUIDE_CUSTOMER.md](docs/USER_GUIDE_CUSTOMER.md)             | Customer user guide for browsing, booking, and payments                 |
| [USER_GUIDE_VENDOR.md](docs/USER_GUIDE_VENDOR.md)                 | Vendor guide for onboarding and business management                     |
| [USER_GUIDE_ADMIN.md](docs/USER_GUIDE_ADMIN.md)                   | Administrator guide for platform management                             |
| [DEPLOYMENT.md](docs/DEPLOYMENT.md)                               | Deployment instructions and production setup                            |
| [PHONE_AUTH_IMPLEMENTATION.md](docs/PHONE_AUTH_IMPLEMENTATION.md) | Phone authentication system details                                     |
| [SMS_SETUP_GUIDE.md](docs/SMS_SETUP_GUIDE.md)                     | SMS/Twilio configuration guide                                          |
| [SECURITY_AUDIT_REPORT.md](docs/SECURITY_AUDIT_REPORT.md)         | Security audit and best practices                                       |

---

## 👥 User Roles

CityScroll supports three primary user roles:

### 🛍️ Customer

- Browse and search salons
- Book appointments
- Make payments
- Write reviews
- Manage favorites
- Subscribe to memberships

### 💼 Vendor/Salon Owner

- Complete onboarding and verification
- Manage services and pricing
- Manage staff schedules
- View and process bookings
- Access analytics dashboard
- Receive automated payouts

### 🔧 Administrator

- Platform-wide dashboard
- Approve vendor applications
- Process payouts
- Manage users
- Configure system settings
- View financial reports

---

## 💻 Development

### Development Scripts

```bash
# Start development server
npm run dev

# Build for production
npm run build

# Start production server
npm start

# Run tests
npm test

# Run tests in watch mode
npm run test:watch

# Lint code
npm run lint

# Format code
npm run format

# Type check
npm run type-check

# Seed database
npm run seed
```

### Code Style

This project uses:

- **ESLint** for linting
- **Prettier** for code formatting
- **TypeScript** for type safety
- **Conventional Commits** for commit messages

### Directory Conventions

- **Server Components**: Default in App Router
- **Client Components**: Add `'use client'` directive
- **API Routes**: `/app/api/[endpoint]/route.ts`
- **Page Routes**: `/app/[route]/page.tsx`
- **Layouts**: `/app/[route]/layout.tsx`

---

## 🧪 Testing

### Run Tests

```bash
# Run all tests
npm test

# Run tests in watch mode
npm run test:watch

# Run tests with coverage
npm run test:coverage

# Run specific test file
npm test -- utilities.test.ts
```

### Test Structure

```
__tests__/
├── setup.test.js          # Jest setup verification
├── utilities.test.ts      # Utility function tests
└── ...                    # Other test files

scripts/
├── auth-comprehensive.test.js      # Auth flow tests
├── bookings-comprehensive.test.js  # Booking tests
└── ...                             # Other test scripts
```

### Testing Strategy

- **Unit Tests**: Core utilities and functions
- **Integration Tests**: API endpoints and services
- **E2E Tests**: Critical user flows
- **Manual Testing**: UI/UX validation

---

## 🚀 Deployment

### Vercel Deployment (Recommended)

1. **Push to GitHub**

   ```bash
   git push origin main
   ```

2. **Import to Vercel**

   - Visit [vercel.com](https://vercel.com)
   - Import your GitHub repository
   - Configure environment variables
   - Deploy

3. **Configure Environment Variables**

   - Add all variables from `.env.local`
   - Set production values
   - Save and redeploy

4. **Verify Deployment**
   - Test all critical flows
   - Monitor logs and analytics

### Manual Deployment

See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) for:

- Self-hosting options
- Docker configuration
- Database setup
- SSL/TLS configuration
- Monitoring setup
- Backup strategies

---

## 🤝 Contributing

We welcome contributions! Please follow these steps:

1. **Fork the repository**
2. **Create a feature branch**
   ```bash
   git checkout -b feature/amazing-feature
   ```
3. **Commit your changes**
   ```bash
   git commit -m 'feat: add amazing feature'
   ```
4. **Push to the branch**
   ```bash
   git push origin feature/amazing-feature
   ```
5. **Open a Pull Request**

### Contribution Guidelines

- Follow the existing code style
- Write meaningful commit messages
- Add tests for new features
- Update documentation
- Ensure all tests pass

---

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

---

## 📞 Support

### Getting Help

- **Documentation**: Check the [docs/](docs/) directory
- **Issues**: Open an issue on GitHub
- **Email**: support@cityscroll.com
- **Discord**: [Join our community](https://discord.gg/cityscroll)

### Reporting Bugs

When reporting bugs, please include:

- Steps to reproduce
- Expected behavior
- Actual behavior
- Screenshots (if applicable)
- Environment details (OS, browser, etc.) 

hello

### Feature Requests

We love feature requests! Please:

- Check existing issues first
- Provide clear use cases
- Explain the expected behavior
- Include mockups if applicable

---

## 🙏 Acknowledgments

Built with these amazing technologies:

- [Next.js](https://nextjs.org/) - React framework
- [Tailwind CSS](https://tailwindcss.com/) - Utility-first CSS
- [Radix UI](https://www.radix-ui.com/) - Accessible components
- [shadcn/ui](https://ui.shadcn.com/) - Component library
- [MongoDB](https://www.mongodb.com/) - Database
- [Razorpay](https://razorpay.com/) - Payment gateway
- [Twilio](https://www.twilio.com/) - SMS service
- [Vercel](https://vercel.com/) - Hosting platform

---

## 📊 Project Status

- ✅ **Core Features**: Complete
- ✅ **Authentication**: Dual auth (email + phone OTP)
- ✅ **Payments**: Razorpay integrated with auto payouts
- ✅ **Admin Panel**: Fully functional
- ✅ **PWA**: Implemented
- ✅ **i18n**: 12 languages supported
- ⏳ **Push Notifications**: Structure in place, needs implementation
- 📈 **Active Development**: Ongoing improvements

---

<div align="center">

**Made with ❤️ by the CityScroll Team**

[Website](https://cityscroll.com) • [Documentation](docs/) • [GitHub](https://github.com/yourusername/cityscroll)

</div>
