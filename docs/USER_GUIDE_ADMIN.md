# CityScroll - Admin User Guide

Complete guide for platform administrators to manage CityScroll operations.

## Table of Contents

1. [Admin Dashboard Overview](#admin-dashboard-overview)
2. [Vendor Management](#vendor-management)
3. [User Management](#user-management)
4. [Booking Management](#booking-management)
5. [Payout Management](#payout-management)
6. [Financial Reports](#financial-reports)
7. [Content Moderation](#content-moderation)
8. [System Settings](#system-settings)
9. [Analytics & Insights](#analytics--insights)
10. [Support Management](#support-management)

---

## Admin Dashboard Overview

### Accessing Admin Panel

**URL:** `/admin/dashboard`

**Login:**

- Use admin credentials
- Protected by role-based authentication
- Requires ADMIN permission level

### Dashboard Widgets

**Key Metrics (Real-time):**

- Total Users (Customers, Vendors, Admins)
- Active Vendors (Verified vs Pending)
- Today's Bookings
- Total Revenue
- Platform Commission Earned
- Pending Payouts
- Open Support Tickets

**Charts & Graphs:**

- Revenue trend (Last 30 days)
- Booking volume trend
- New user registrations
- Vendor verification status distribution
- Top performing vendors
- Most booked services
- Geographic distribution

### Quick Actions

- Approve pending vendors
- Process pending payouts
- View flagged reviews
- Respond to support tickets
- Generate reports
- System announcements

---

## Vendor Management

### Viewing All Vendors

**Navigate:** Admin Dashboard → Vendors

**Vendor List Columns:**

- Business Name
- Owner Name
- Location
- Verification Status
- Rating
- Total Bookings
- Revenue Generated
- Join Date
- Actions

**Filters:**

- Status: All, Verified, Pending, Rejected, Suspended
- Location: City, State
- Rating: 5★, 4-5★, 3-4★, Below 3★
- Join Date: Last 7 days, Last month, Last year
- Sort by: Name, Rating, Revenue, Date

### Vendor Approval Workflow

**Step 1: Review Pending Vendors**

1. Go to **Vendors** → **Pending Approval**
2. Click on vendor to review

**Step 2: Review Submitted Documents**

- Business License
- Tax Certificate (GST/PAN)
- ID Proof
- Insurance (if provided)
- Address Proof (if provided)

**Document Verification Checklist:**

- ✅ Documents are clear and readable
- ✅ Documents are valid (not expired)
- ✅ Name matches across documents
- ✅ Business address is verifiable
- ✅ Tax registration is active
- ✅ No red flags or inconsistencies

**Step 3: Verify Business Information**

- Business name and description
- Contact information
- Address and location pin
- Business hours
- Categories and services
- Gallery photos

**Step 4: Make Decision**

**To Approve:**

1. Click **Approve Vendor**
2. Add approval notes (optional)
3. Confirm approval
4. Vendor notified via email/SMS
5. Vendor goes live on platform

**To Reject:**

1. Click **Reject**
2. Select rejection reason:
   - Invalid documents
   - Incomplete information
   - Business not eligible
   - Duplicate registration
   - Other (specify)
3. Add detailed feedback
4. Confirm rejection
5. Vendor notified with feedback
6. Vendor can resubmit with corrections

**Step 5: Set Verification Score**

- Auto-calculated based on checklist
- Can manually adjust (0-100)
- Affects vendor ranking

### Viewing Vendor Details

**Profile Tab:**

- Complete business information
- Verification documents
- Gallery
- Business hours
- Payment methods

**Services Tab:**

- All services offered
- Pricing
- Staff assignments
- Service performance

**Staff Tab:**

- Staff members
- Schedules
- Performance metrics

**Bookings Tab:**

- All bookings (past and upcoming)
- Booking status distribution
- Cancellation rate
- No-show rate

**Reviews Tab:**

- All customer reviews
- Average rating
- Flagged reviews
- Response rate

**Revenue Tab:**

- Total revenue
- Commission earned
- Payout history
- Revenue trends

**Activity Log:**

- Profile updates
- Service changes
- Login history
- Document submissions

### Suspending Vendors

**Reasons for Suspension:**

- Policy violations
- Multiple customer complaints
- Fraudulent activity
- Inactive for extended period
- Non-compliance with regulations

**To Suspend:**

1. Open vendor profile
2. Click **Suspend Account**
3. Select reason
4. Add notes
5. Set suspension duration (or indefinite)
6. Confirm
7. Vendor notified
8. Active bookings handled:
   - Upcoming bookings cancelled
   - Customers refunded
   - Vendor payouts held

**To Reactivate:**

1. Review suspension reason
2. Click **Reactivate**
3. Add notes
4. Confirm
5. Vendor notified

### Editing Vendor Information

**What Can Be Edited:**

- Contact information
- Business hours
- Categories
- Commission rate (custom rates)
- Verification status
- Featured status

**To Edit:**

1. Open vendor profile
2. Click **Edit**
3. Modify fields
4. Click **Save**
5. Changes logged in activity

---

## User Management

### Viewing All Users

**Navigate:** Admin Dashboard → Users

**User Types:**

- Customers
- Vendors
- Admins

**User List Columns:**

- Name
- Email
- Phone
- Role
- Join Date
- Status (Active, Suspended, Deleted)
- Total Bookings (for customers)
- Last Login

**Filters:**

- Role: All, Customer, Vendor, Admin
- Status: Active, Suspended, Deleted
- Join Date
- Location
- Membership Tier (Essential, Premium, VIP)

### Viewing User Details

**Customer Profile:**

- Personal information
- Membership tier
- Booking history
- Payment history
- Favorite vendors
- Reviews written
- Wallet balance
- Activity log

**Vendor Profile:**

- See [Vendor Management](#vendor-management)

### Suspending Users

**To Suspend:**

1. Open user profile
2. Click **Suspend User**
3. Select reason:
   - Policy violation
   - Fraudulent activity
   - Multiple no-shows
   - Abusive behavior
   - Payment issues
   - Other
4. Add notes
5. Set duration or indefinite
6. Confirm
7. User notified
8. User cannot login or make bookings

**To Reactivate:**

1. Click **Reactivate**
2. Add notes
3. Confirm

### Deleting Users

**Soft Delete (Recommended):**

- User marked as deleted
- Data retained for records
- Can be restored if needed
- User cannot login

**Hard Delete (Permanent):**

- User data permanently removed
- Cannot be undone
- Complies with GDPR/data deletion requests
- Bookings anonymized

**Process:**

1. User must have no active bookings
2. Settle any pending payouts/refunds
3. Click **Delete User**
4. Select soft or hard delete
5. Confirm with password
6. Action logged

### Creating Admin Users

**To Create Admin:**

1. Go to **Users** → **Add Admin**
2. Enter details:
   - Name
   - Email
   - Phone
   - Password
3. Assign permissions:
   - Full Access
   - Vendor Management
   - User Management
   - Financial Management
   - Content Moderation
   - Support Management
   - Custom permissions
4. Click **Create**
5. Admin receives welcome email

---

## Booking Management

### Viewing All Bookings

**Navigate:** Admin Dashboard → Bookings

**Booking List:**

- Booking ID
- Customer Name
- Vendor Name
- Service
- Staff Member
- Date & Time
- Status
- Amount
- Commission

**Filters:**

- Status: All, Pending, Confirmed, Completed, Cancelled, No-show
- Date Range
- Vendor
- Customer
- Service Category
- Amount Range

### Booking Details

**Information Displayed:**

- Customer details
- Vendor details
- Service details
- Staff assigned
- Date and time
- Price breakdown
- Payment status
- Commission amount
- Vendor payout amount
- Booking notes
- Status history
- Cancellation details (if applicable)

### Handling Disputes

**If Customer Disputes Charge:**

1. Review booking details
2. Check payment records
3. Contact vendor for clarification
4. Contact customer
5. Review evidence (photos, notes)
6. Make decision:
   - **Uphold Charge**: No action
   - **Partial Refund**: Refund percentage
   - **Full Refund**: Complete refund
7. Process refund if approved
8. Log decision with notes

**If Vendor Disputes Payout:**

1. Review payout calculation
2. Check commission settings
3. Verify booking completion
4. Review cancellation policy
5. Calculate correct amount
6. Adjust payout if error found
7. Process correction
8. Notify vendor

### Cancelling Bookings (Admin Override)

**When Necessary:**

- Emergency closures
- System errors
- Dispute resolution
- Policy violations

**Process:**

1. Open booking
2. Click **Admin Cancel**
3. Select reason
4. Add detailed notes
5. Choose refund option:
   - Full refund to customer
   - Partial refund
   - No refund (rare, policy violation cases)
6. Confirm
7. Both parties notified

---

## Payout Management

### Understanding Payouts

**Commission Structure:**

- Default: 10% platform commission
- Vendor receives: 90% of booking amount
- Custom rates can be set per vendor

**Example:**

- Booking Amount: ₹1,000
- Platform Commission: ₹100 (10%)
- Vendor Payout: ₹900 (90%)

### Viewing Pending Payouts

**Navigate:** Admin Dashboard → Payouts → Pending

**Payout List:**

- Vendor Name
- Booking ID
- Service Date
- Amount
- Commission
- Payout Amount
- Status
- Scheduled Date

**Filters:**

- Vendor
- Date Range
- Amount Range
- Status: Pending, Processing, Completed, Failed

### Automated Payout System

**How It Works:**

1. Booking completed
2. Commission calculated
3. Payout scheduled (24-48 hrs)
4. System initiates Razorpay payout
5. Funds transferred to vendor account
6. Status updated to Completed
7. Vendor notified

**Payout Methods:**

- IMPS (Instant)
- NEFT (Same/next business day)
- UPI (Instant)

### Manual Payout Processing

**When Manual Processing Needed:**

- Automated payout failed
- Bank details incorrect
- System error
- Special cases

**Process:**

1. Go to **Payouts** → **Failed/Pending**
2. Click on payout
3. Review details
4. Verify vendor bank/UPI details
5. Click **Process Manually**
6. Confirm
7. System retries payout
8. Monitor status

### Payout Settings

**Global Settings:**
Admin Dashboard → Settings → Payouts

**Configurable Options:**

- Default commission rate (%)
- Payout schedule (immediate, daily, weekly)
- Minimum payout amount
- Payout method priority (IMPS, NEFT, UPI)
- Auto-retry failed payouts
- Retry attempts
- Hold payouts for new vendors (days)

### Custom Commission Rates

**Setting Vendor-Specific Rates:**

1. Open vendor profile
2. Go to **Payout Settings**
3. Enable **Custom Commission Rate**
4. Set percentage (0-100%)
5. Set effective date
6. Add reason/notes
7. Save
8. Applies to future bookings only

**Use Cases:**

- Premium partners: Lower commission
- New vendors: Promotional rates
- High-volume vendors: Tiered rates
- Special partnerships

### Payout Reports

**Generate Reports:**

1. Go to **Payouts** → **Reports**
2. Select date range
3. Select vendors (or all)
4. Click **Generate**
5. Export as CSV/PDF/Excel

**Report Contains:**

- Payout summary
- Total amount paid
- Commission earned
- Payout count
- Success/failure rate
- Vendor-wise breakdown

---

## Financial Reports

### Revenue Dashboard

**Navigate:** Admin Dashboard → Financials → Revenue

**Metrics:**

- Total Revenue (All bookings)
- Platform Commission Earned
- Net Revenue
- Growth rate (MoM, YoY)

**Charts:**

- Revenue trend (daily, weekly, monthly)
- Commission earned trend
- Revenue by category
- Revenue by location
- Top revenue-generating vendors

### Transaction Reports

**View Transactions:**
Admin Dashboard → Financials → Transactions

**Transaction Types:**

- Bookings (customer to platform)
- Payouts (platform to vendor)
- Refunds (platform to customer)
- Wallet transactions
- Commission adjustments

**Filters:**

- Date range
- Transaction type
- User
- Vendor
- Amount range
- Status

**Export Options:**

- CSV for accounting software
- PDF for records
- Excel for analysis

### Booking Revenue Report

**Generate Report:**

1. Go to **Reports** → **Booking Revenue**
2. Select date range
3. Select filters (vendor, category, location)
4. Generate

**Report Contains:**

- Total bookings
- Total revenue
- Average booking value
- Commission earned
- Category-wise breakdown
- Vendor-wise breakdown
- Daily/weekly/monthly trends

### Tax Reports

**GST/Tax Reporting:**

1. Go to **Reports** → **Tax**
2. Select tax period (month, quarter)
3. Generate

**Report Contains:**

- Taxable revenue
- GST collected (if applicable)
- Vendor-wise tax summary
- Category-wise tax breakdown
- Export for tax filing

### Vendor Performance Report

**Generate Report:**

1. Go to **Reports** → **Vendor Performance**
2. Select date range
3. Select vendors or all
4. Generate

**Metrics:**

- Revenue generated
- Bookings completed
- Average rating
- Customer retention
- Cancellation rate
- Commission contributed
- Growth trend

**Use Cases:**

- Identify top performers
- Award/recognize vendors
- Offer custom commission rates
- Address underperformers

---

## Content Moderation

### Review Moderation

**Navigate:** Admin Dashboard → Moderation → Reviews

**Flagged Reviews:**

- Abusive language
- Spam
- Fake reviews
- Off-topic
- Personal information
- Copyright violation

**Review Actions:**

**Approve:**

- Review is appropriate
- Remains published
- Unflag

**Edit:**

- Remove inappropriate parts
- Keep rest of review
- Add admin note
- Notify user

**Remove:**

- Review violates policy
- Completely removed
- User notified with reason
- Logged for records

**Ban User:**

- Severe violations
- Repeat offenders
- Suspend review privileges

**Process:**

1. View flagged reviews
2. Read full review and context
3. Check user history
4. Make decision
5. Take action
6. Add notes
7. Notify user if removed

### Vendor Gallery Moderation

**Flagged Photos:**

- Inappropriate content
- Copyright violation
- Misleading images
- Low quality
- Irrelevant photos

**Actions:**

1. View flagged photo
2. Review vendor gallery context
3. Decide:
   - **Approve**: Unflag
   - **Remove**: Delete photo
   - **Request Replacement**: Ask vendor to upload better photo
4. Notify vendor if removed

### Service Listing Moderation

**Monitor:**

- Prohibited services
- Misleading descriptions
- Incorrect pricing
- Duplicate services
- Inappropriate images

**Actions:**

- Edit service details
- Deactivate service
- Request vendor correction
- Flag vendor for review

---

## System Settings

### General Settings

**Navigate:** Admin Dashboard → Settings → General

**Configurable:**

- Site name and tagline
- Contact information
- Support email/phone
- Social media links
- Terms of Service
- Privacy Policy
- Booking policies
- Cancellation policies

### Commission Settings

**Default Commission:**

- Set global commission rate (%)
- Effective for all new vendors
- Can be overridden per vendor

**Tiered Commission:**

- Set based on revenue tiers
- Example:
  - 0-₹50k: 15%
  - ₹50k-₹2L: 12%
  - Above ₹2L: 10%

### Booking Settings

**Configure:**

- Booking lead time (min hours before appointment)
- Max advance booking (days)
- Auto-confirm bookings (yes/no)
- Booking buffer time (minutes)
- Allow same-day bookings
- No-show policy
- Late cancellation policy

### Payment Settings

**Razorpay Configuration:**

- API keys
- Webhook secrets
- Payment methods enabled
- Currency
- Test mode on/off

**Refund Settings:**

- Auto-refund on cancellation
- Refund processing time
- Partial refund rules

### Notification Settings

**Configure Channels:**

- Email notifications (on/off)
- SMS notifications (on/off)
- Push notifications (on/off)
- In-app notifications (on/off)

**Notification Templates:**

- Edit email templates
- Edit SMS templates
- Customize push notifications
- Add placeholders for personalization

**User Preferences:**

- Allow users to opt-out
- Respect notification preferences
- GDPR compliance

### Feature Flags

**Enable/Disable Features:**

- Membership tiers
- AI recommendations
- Coupons
- Reviews
- Favorites
- Wallet
- Loyalty points
- Chat/messaging
- Video consultations

**Beta Features:**

- Enable for testing
- Limit to specific users
- Monitor performance

### Localization Settings

**Languages:**

- Enable/disable languages
- Currently: 12 languages supported
- Add new translations
- Edit existing translations

**Currency:**

- Primary currency
- Exchange rates (if multi-currency)
- Display format

**Date/Time:**

- Date format
- Time format
- Timezone

### SEO Settings

**Meta Information:**

- Site title
- Meta description
- Keywords
- Open Graph tags
- Twitter cards

**Sitemap:**

- Auto-generate sitemap
- Submit to search engines
- Update frequency

---

## Analytics & Insights

### User Analytics

**Metrics:**

- Total users
- New registrations (daily, weekly, monthly)
- Active users
- User retention rate
- Churn rate
- User demographics
- Geographic distribution

**Charts:**

- User growth trend
- Registration sources
- Active users over time
- Retention cohorts

### Vendor Analytics

**Metrics:**

- Total vendors
- Active vendors
- Pending approval
- Verified vendors
- Average verification time
- Vendor retention
- Revenue per vendor

### Booking Analytics

**Metrics:**

- Total bookings
- Booking volume trend
- Completion rate
- Cancellation rate
- No-show rate
- Average booking value
- Peak booking times
- Popular services
- Popular categories

**Insights:**

- Best performing days
- Peak hours
- Seasonal trends
- Service demand

### Revenue Analytics

**Metrics:**

- Total revenue
- Revenue growth rate
- Commission earned
- Average commission per booking
- Revenue by category
- Revenue by location
- Top revenue vendors

**Financial Health:**

- Monthly recurring revenue (MRR)
- Customer lifetime value (LTV)
- Customer acquisition cost (CAC)
- LTV:CAC ratio

### Platform Performance

**Technical Metrics:**

- Page load times
- API response times
- Error rates
- Uptime percentage
- Active sessions
- Concurrent users

**Tools:**

- Integrated with monitoring services
- Real-time dashboards
- Alerts for anomalies

---

## Support Management

### Viewing Support Tickets

**Navigate:** Admin Dashboard → Support

**Ticket List:**

- Ticket ID
- User Name
- Subject
- Category
- Priority
- Status
- Created Date
- Assigned To

**Filters:**

- Status: Open, In Progress, Resolved, Closed
- Priority: High, Medium, Low
- Category: Booking, Payment, Technical, Account, Other
- Assigned To: Admin name or Unassigned
- Date Range

### Responding to Tickets

**Process:**

1. Open ticket
2. Read full conversation history
3. Review related records (bookings, payments, etc.)
4. Draft response
5. Take action if needed (refund, adjust booking, etc.)
6. Send response
7. Update ticket status
8. Assign priority/category if not set

### Ticket Categories

**Booking Issues:**

- Cannot book
- Booking not confirmed
- Need to reschedule
- Cancellation issues

**Payment Issues:**

- Payment failed
- Double charged
- Refund not received
- Payment method issues

**Technical Issues:**

- Cannot login
- App crashes
- Features not working
- Performance issues

**Account Issues:**

- Cannot verify account
- Forgot password
- Update personal information
- Delete account

### Support Metrics

**Track Performance:**

- Average response time
- Average resolution time
- Ticket volume
- Open ticket count
- Customer satisfaction rating
- Tickets by category
- Tickets by priority

**Set SLAs:**

- High Priority: Respond within 1 hour, resolve within 24 hours
- Medium Priority: Respond within 4 hours, resolve within 48 hours
- Low Priority: Respond within 24 hours, resolve within 7 days

---

## System Maintenance

### Database Backups

**Auto Backups:**

- Daily automated backups
- Stored securely
- Retention: 30 days

**Manual Backup:**

1. Go to **Settings** → **Maintenance**
2. Click **Create Backup**
3. Backup generated
4. Download or store in cloud

### System Updates

**Update Process:**

1. Review release notes
2. Create backup
3. Enable maintenance mode
4. Deploy updates
5. Run migrations if needed
6. Test critical functions
7. Disable maintenance mode
8. Monitor for issues

### Logs & Monitoring

**Access Logs:**

- Error logs
- Access logs
- Audit logs
- Payment logs
- Email/SMS logs

**Monitoring:**

- Server health
- Database performance
- API performance
- Error tracking
- Uptime monitoring

---

## Best Practices

### Vendor Approval

✅ Verify within 24-48 hours
✅ Provide clear feedback if rejected
✅ Maintain high verification standards
✅ Regular compliance checks

### Payout Management

✅ Monitor failed payouts daily
✅ Resolve issues within 24 hours
✅ Maintain accurate records
✅ Regular audits

### Content Moderation

✅ Review flagged content within 24 hours
✅ Be fair and consistent
✅ Provide clear reasons for removals
✅ Educate users on policies

### Support

✅ Respond to high-priority tickets within 1 hour
✅ Be professional and empathetic
✅ Follow up on resolved issues
✅ Track metrics and improve

### Security

✅ Use strong passwords
✅ Enable 2FA
✅ Review audit logs regularly
✅ Limit admin access
✅ Keep systems updated

---

## Support & Escalation

**Admin Support:**

- 📧 Email: admin-support@cityscroll.com
- 📱 Phone: +91-1234567890 (Priority)
- 💬 Internal Chat: Available 24/7
- 📖 Admin Documentation: https://admin-docs.cityscroll.com

**For Technical Issues:**

- Contact development team
- Slack: #admin-tech-support
- Emergency: dev-emergency@cityscroll.com

**For Legal/Compliance:**

- Contact legal team
- Email: legal@cityscroll.com

---

**Admin Guide Version 1.0** | Last Updated: 2025
