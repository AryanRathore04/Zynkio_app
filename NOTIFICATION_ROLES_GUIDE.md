# 🔔 Notification System - Role-Based Guide

**Last Updated:** January 21, 2026  
**System Status:** ✅ Fully Functional with Proper Role-Based Filtering

---

## 📋 Table of Contents

1. [Overview](#overview)
2. [How Role-Based Filtering Works](#how-role-based-filtering-works)
3. [Customer Notifications](#customer-notifications)
4. [Vendor Notifications](#vendor-notifications)
5. [Admin Notifications](#admin-notifications)
6. [Notification Types Reference](#notification-types-reference)
7. [Security & Privacy](#security--privacy)

---

## 🎯 Overview

CityScroll's notification system automatically delivers role-specific notifications to **Customers**, **Vendors**, and **Admins**. Each user only sees notifications relevant to their role and actions.

### Key Features

- ✅ **Automatic Role Detection** - System identifies user type (customer/vendor/admin)
- ✅ **Secure Filtering** - Users only see their own notifications (by `recipientId`)
- ✅ **Multi-Channel Delivery** - Email, SMS, In-App, Push (configurable per notification)
- ✅ **Real-Time Updates** - 15-second polling interval for in-app notifications
- ✅ **Type-Based Organization** - Notifications grouped by type (bookings, payments, system)

---

## 🔒 How Role-Based Filtering Works

### Backend Architecture

```typescript
// 1. When notification is created, recipientType is auto-set
const notification = {
  recipientId: user._id,           // WHO receives it
  recipientType: user.userType,    // ROLE: customer/vendor/admin (auto-detected)
  type: "booking_confirmation",    // WHAT type of notification
  // ... other fields
}

// 2. API endpoint filters by authenticated user's ID
GET /api/notifications?page=1&limit=20
Authorization: Bearer <user-token>
→ Returns ONLY notifications where recipientId matches authenticated user
```

### Security Layers

1. **Authentication Required** - JWT token verification on all API calls
2. **User-Specific Filtering** - Query: `{ recipientId: authenticatedUser.id }`
3. **Role Metadata** - `recipientType` field for analytics (not used for filtering to prevent tampering)
4. **No Cross-User Access** - Users cannot see other users' notifications under any circumstance

---

## 👤 Customer Notifications

Customers receive notifications about their **bookings, payments, and service experiences**.

### 1️⃣ Booking Confirmation

**Trigger:** When customer books an appointment  
**Type:** `booking_confirmation`  
**Channels:** Email + In-App

**Content:**

- Booking details (service name, date, time)
- Salon/vendor name
- Staff member assigned (if available)
- Total price
- Link to view booking details

**Example:**

```
Title: "Booking Confirmed!"
Message: "Your booking for Haircut & Styling at Salon XYZ on
         Friday, January 24, 2026 at 2:00 PM has been confirmed.
         Your service will be provided by John Smith."
```

---

### 2️⃣ Payment Confirmation (Receipt)

**Trigger:** When payment is successfully processed  
**Type:** `payment_confirmation`  
**Channels:** Email + In-App

**Content:**

- Payment amount (₹XXX.XX)
- Booking details (service, date, time)
- Payment method
- Transaction ID
- PDF receipt attachment (email only)
- Link to view receipt

**Example:**

```
Title: "Payment Receipt - CityScroll"
Message: "Payment of ₹1,250.00 for Haircut & Styling at Salon XYZ
         on Friday, January 24, 2026 has been confirmed.
         Receipt #RCP-20260124-XXXX"
```

---

### 3️⃣ Booking Cancellation

**Trigger:** When customer cancels booking OR vendor cancels  
**Type:** `booking_cancellation`  
**Channels:** Email + In-App

**Content:**

- Cancellation confirmation
- Original booking details
- Refund status (if applicable)
- Cancellation reason (if provided)

**Example:**

```
Title: "Booking Cancellation Confirmed"
Message: "Your booking for Haircut & Styling at Salon XYZ
         on Friday, January 24, 2026 at 2:00 PM has been
         cancelled successfully. Your refund is being processed."
```

---

### 4️⃣ Booking Status Update

**Trigger:** When appointment status changes (e.g., "in-progress", "completed")  
**Type:** `booking_status_update`  
**Channels:** In-App (optional Email/SMS)

**Content:**

- Status change notification
- Current status
- Next steps (if any)

**Example:**

```
Title: "Appointment Status Updated"
Message: "Your appointment at Salon XYZ is now In Progress.
         Your stylist will be with you shortly."
```

---

### 5️⃣ Booking Reminder

**Trigger:** 24 hours before scheduled appointment  
**Type:** `booking_reminder`  
**Channels:** Email + SMS + In-App

**Content:**

- Reminder of upcoming appointment
- Service details
- Salon location/contact info
- Cancellation policy reminder

**Example:**

```
Title: "Appointment Reminder - Tomorrow at 2:00 PM"
Message: "Reminder: You have an appointment for Haircut & Styling
         at Salon XYZ tomorrow at 2:00 PM. Need to reschedule?
         Cancel at least 2 hours before to avoid charges."
```

---

### 6️⃣ Review Reminder

**Trigger:** After appointment is completed AND payment successful  
**Type:** `review_reminder`  
**Channels:** Email + In-App

**Content:**

- Request to rate experience
- Link to review page (salon page with review form)
- Incentive message (help others find great services)

**Example:**

```
Title: "⭐ Rate Your Experience"
Message: "Your appointment at Salon XYZ is complete! Please share
         your experience and help others find great services."
Action: "Write Review" → Opens review form
```

---

### 7️⃣ Staff Assignment

**Trigger:** When staff member is assigned/changed for booking  
**Type:** `staff_assignment`  
**Channels:** In-App (optional Email)

**Content:**

- Staff member name
- Staff profile picture (if available)
- Booking details

**Example:**

```
Title: "Staff Member Assigned"
Message: "John Smith has been assigned to your appointment
         for Haircut & Styling on Friday, January 24, 2026."
```

---

## 💼 Vendor Notifications

Vendors receive notifications about **new bookings, cancellations, and business operations**.

### 1️⃣ New Booking Received

**Trigger:** When customer books appointment  
**Type:** `booking_confirmation`  
**Channels:** Email + In-App

**Content:**

- Customer name
- Service booked
- Date and time
- Total price
- Staff assigned (if selected)
- Link to booking management

**Example:**

```
Title: "New Booking Received"
Message: "New booking from Sarah Johnson for Haircut & Styling
         on Friday, January 24, 2026 at 2:00 PM.
         Assigned to John Smith."
```

---

### 2️⃣ Booking Cancellation (by Customer)

**Trigger:** When customer cancels their booking  
**Type:** `booking_cancellation`  
**Channels:** Email + In-App

**Content:**

- Customer name and contact
- Cancelled service details
- Original booking time
- Cancellation reason (if provided)

**Example:**

```
Title: "Booking Cancelled by Customer"
Message: "Sarah Johnson cancelled their booking for Haircut & Styling
         on Friday, January 24, 2026 at 2:00 PM."
```

---

### 3️⃣ Vendor Account Approval

**Trigger:** When admin approves vendor registration  
**Type:** `vendor_approval`  
**Channels:** Email + In-App

**Content:**

- Approval confirmation
- Next steps (complete profile, add services)
- Dashboard access link
- Onboarding resources

**Example:**

```
Title: "🎉 Your Vendor Account Has Been Approved!"
Message: "Congratulations! Your account has been approved.
         You can now start adding services and accepting bookings.
         Click here to complete your profile."
```

---

### 4️⃣ Verification Started

**Trigger:** When vendor submits documents for verification  
**Type:** `vendor_verification_started`  
**Channels:** Email + In-App

**Content:**

- Confirmation of document submission
- Expected review timeline (24-48 hours)
- What happens next

**Example:**

```
Title: "Verification In Progress"
Message: "We've received your verification documents.
         Our team will review them within 24-48 hours.
         You'll receive a notification once the review is complete."
```

---

### 5️⃣ Payment/Payout Notifications

**Trigger:** When customer payment is received (vendor's share)  
**Type:** `payment_confirmation`  
**Channels:** Email + In-App

**Content:**

- Payment received amount (after platform commission)
- Booking reference
- Customer name
- Payout schedule information

**Example:**

```
Title: "Payment Received"
Message: "Payment of ₹1,062.50 received for booking #BKG-XXXX
         (Platform commission: ₹187.50).
         Amount will be transferred to your account within 2-3 business days."
```

---

## 👨‍💼 Admin Notifications

Admins receive **critical alerts, financial notifications, and system-wide issues**.

### 1️⃣ Transfer Failure Alert (Critical)

**Trigger:** When automatic payout to vendor fails  
**Type:** `transfer_failure_alert`  
**Channels:** Email + In-App  
**Priority:** HIGH ⚠️

**Content:**

- Failure reason
- Vendor details (name, ID)
- Amount that failed to transfer
- Platform commission vs vendor payout breakdown
- Transaction ID
- Action required: Manual payout
- Link to admin payout dashboard

**Example:**

```
Title: "⚠️ Transfer Failed - Manual Payout Required"
Message: "Transfer of ₹1,062.50 to Salon XYZ failed.
         Reason: Invalid bank account details.
         Please process manual payout."
Data:
  - Booking ID: BKG-20260124-XXXX
  - Vendor: Salon XYZ (vendor_abc123)
  - Total Amount: ₹1,250.00
  - Platform Commission: ₹187.50
  - Vendor Payout: ₹1,062.50
  - Failure Reason: Invalid bank account details
  - Transaction ID: txn_xyz789
Action: View in Admin Dashboard → Process Manual Payout
```

---

### 2️⃣ Manual Payout Required

**Trigger:** When vendor doesn't have linked bank account  
**Type:** `manual_payout_required`  
**Channels:** Email + In-App  
**Priority:** MEDIUM 📋

**Content:**

- Vendor name and contact info
- Amount to be paid manually
- Booking reference
- Reason (no linked account)
- Link to admin payout dashboard

**Example:**

```
Title: "📋 Manual Payout Required"
Message: "Vendor Salon XYZ doesn't have a linked bank account.
         Manual payout of ₹1,062.50 is required for
         booking #BKG-20260124-XXXX."
Data:
  - Vendor Email: vendor@salonxyz.com
  - Total Amount: ₹1,250.00
  - Platform Commission: ₹187.50
  - Vendor Payout: ₹1,062.50
  - Reason: No linked bank account
Action: Contact Vendor → Process Manual Payment
```

---

### 3️⃣ System Announcements

**Trigger:** Manual admin broadcast (downtime, new features, policy changes)  
**Type:** `system_announcement`  
**Channels:** Email + In-App  
**Priority:** Varies

**Content:**

- Announcement title and message
- Effective date (if applicable)
- Action items (if any)
- Links to documentation

**Example:**

```
Title: "Platform Maintenance Scheduled"
Message: "Scheduled maintenance on January 25, 2026 from
         2:00 AM to 4:00 AM IST. Platform will be unavailable
         during this time. Please plan accordingly."
```

---

### 4️⃣ Vendor Approval Requests

**Trigger:** When new vendor registers  
**Type:** `vendor_approval` (internal)  
**Channels:** In-App + Email

**Content:**

- New vendor details
- Business information
- Documents submitted
- Link to approval dashboard

**Example:**

```
Title: "New Vendor Registration Pending Review"
Message: "Salon ABC has registered and submitted verification documents.
         Review required."
Action: Review in Admin Dashboard
```

---

## 📊 Notification Types Reference

### Complete Type List

| Type                          | Customer | Vendor | Admin | Channels             | Priority |
| ----------------------------- | -------- | ------ | ----- | -------------------- | -------- |
| `booking_confirmation`        | ✅       | ✅     | ❌    | Email + In-App       | Normal   |
| `booking_reminder`            | ✅       | ❌     | ❌    | Email + SMS + In-App | Normal   |
| `booking_cancellation`        | ✅       | ✅     | ❌    | Email + In-App       | Normal   |
| `booking_status_update`       | ✅       | ❌     | ❌    | In-App               | Low      |
| `payment_confirmation`        | ✅       | ✅     | ❌    | Email + In-App       | Normal   |
| `review_reminder`             | ✅       | ❌     | ❌    | Email + In-App       | Low      |
| `staff_assignment`            | ✅       | ❌     | ❌    | In-App               | Low      |
| `vendor_approval`             | ❌       | ✅     | ✅    | Email + In-App       | Normal   |
| `vendor_verification_started` | ❌       | ✅     | ❌    | Email + In-App       | Normal   |
| `system_announcement`         | ✅       | ✅     | ✅    | Email + In-App       | Varies   |
| `transfer_failure_alert`      | ❌       | ❌     | ✅    | Email + In-App       | **HIGH** |
| `manual_payout_required`      | ❌       | ❌     | ✅    | Email + In-App       | Medium   |

---

## 🔐 Security & Privacy

### Data Protection

1. **User Isolation**
   - Users can ONLY see notifications where `recipientId` matches their authenticated user ID
   - No shared notifications between users (except system broadcasts)

2. **Authentication Required**
   - All notification API endpoints require valid JWT token
   - Expired tokens are rejected with 401 Unauthorized

3. **Role Verification**
   - `recipientType` is automatically set from user's account type
   - Cannot be manipulated or spoofed by clients

4. **Sensitive Data Handling**
   - Payment amounts shown differently based on role:
     - **Customers:** Total amount paid
     - **Vendors:** Amount after platform commission
     - **Admins:** Full breakdown (total, commission, payout)
   - Personal information (phone, email) only shown to relevant parties

### API Security

```typescript
// All notification requests include authentication
GET /api/notifications
Authorization: Bearer <jwt-token>

// Backend verifies token and extracts user ID
const user = await verifyAuth(request);

// Query ONLY user's notifications
const notifications = await NotificationService.getUserNotifications(user.id, {
  page: 1,
  limit: 20,
  unreadOnly: false
});

// Response contains ONLY notifications for authenticated user
```

---

## 🚀 Frontend Integration

### How Customers/Vendors See Notifications

1. **Bell Icon** in header (shows unread count badge)
2. **Click Bell** → Opens drawer from right side
3. **Tabs:** All, Unread, Bookings, System
4. **Grouped by Time:** Today, Yesterday, Earlier
5. **Click Notification** → Marks as read + navigates to relevant page
6. **Auto-Refresh:** Every 15 seconds while page is active

### Notification Drawer Features

```typescript
// NotificationBell Component (in header)
<NotificationBell />  // Shows badge with unread count

// NotificationDrawer (opens on bell click)
- Blur backdrop overlay
- Tabs for filtering (All/Unread/Bookings/System)
- Time-based grouping
- Click to mark as read
- Click to navigate to booking/salon/admin page
- ESC or outside click to close
```

---

## 📱 Mobile Notifications

### In-App (Current Implementation)

- ✅ Real-time polling (15s interval)
- ✅ Bell icon in bottom navigation
- ✅ Mobile-optimized drawer
- ✅ Badge shows unread count

### Push Notifications (Future Enhancement)

- 🔄 Web Push API integration planned
- 🔄 Firebase Cloud Messaging (FCM) for mobile apps
- 🔄 Service Worker for background notifications

---

## 🎨 Notification Display Examples

### Customer Booking Confirmation Email

```
Subject: Booking Confirmation - CityScroll

[Header with CityScroll logo and gradient]

✅ Booking Confirmed!

Dear Sarah,

Your appointment has been successfully confirmed:

━━━━━━━━━━━━━━━━━━━━━━━━━━
Service:     Haircut & Styling
Salon:       Salon XYZ
Date:        Friday, January 24, 2026
Time:        2:00 PM
Stylist:     John Smith
Total:       ₹1,250.00
━━━━━━━━━━━━━━━━━━━━━━━━━━

[View Booking Details Button]

Need to reschedule or cancel? You can manage your booking
from your account dashboard.

Cancellation Policy: Free cancellation up to 2 hours before
the appointment. Late cancellations may incur charges.

Thanks for choosing CityScroll!
```

### Vendor New Booking Email

```
Subject: New Booking - CityScroll

[Header]

🎉 New Booking Received!

You have a new appointment:

━━━━━━━━━━━━━━━━━━━━━━━━━━
Customer:    Sarah Johnson
Phone:       +91 98765 43210
Service:     Haircut & Styling
Date:        Friday, January 24, 2026
Time:        2:00 PM
Assigned:    John Smith
Amount:      ₹1,250.00
━━━━━━━━━━━━━━━━━━━━━━━━━━

[View in Dashboard Button]

Please ensure your salon is ready to receive the customer
at the scheduled time.
```

### Admin Transfer Failure Alert

```
Subject: 🚨 URGENT: Transfer Failure - Booking #BKG-XXXX

[Header with warning colors]

⚠️ TRANSFER FAILED - ACTION REQUIRED

A vendor payout transfer has failed and requires manual processing.

━━━━━━━━━━━━━━━━━━━━━━━━━━
Vendor:              Salon XYZ
Vendor ID:           vendor_abc123
Vendor Email:        vendor@salonxyz.com
Booking ID:          BKG-20260124-XXXX
Transaction ID:      txn_xyz789

Total Amount:        ₹1,250.00
Platform Fee:        ₹187.50 (15%)
Vendor Payout:       ₹1,062.50

Failure Reason:      Invalid bank account details
━━━━━━━━━━━━━━━━━━━━━━━━━━

[Process Manual Payout Button]

IMMEDIATE ACTION REQUIRED
Please contact the vendor to verify their bank details
and process the payment manually.
```

---

## 🔧 Developer Notes

### Adding New Notification Types

1. **Update Notification Model** (`models/Notification.ts`)

   ```typescript
   type: {
     enum: [
       // ... existing types
       "new_notification_type",  // Add here
     ]
   }
   ```

2. **Create Notification Method** (`lib/notification-service.ts`)

   ```typescript
   static async sendNewNotification(data: any) {
     await this.createNotification({
       recipientId: user._id,
       type: "new_notification_type",
       title: "...",
       message: "...",
       channels: ["email", "in_app"],
       data: { ... }
     });
   }
   ```

3. **Trigger from Business Logic**
   ```typescript
   // In booking/payment/etc API route
   await NotificationService.sendNewNotification(data);
   ```

### Filtering by Role (Frontend)

```typescript
// Frontend can filter by notification type
const { notifications } = useNotifications({
  types: ["booking_confirmation", "payment_confirmation"],
});

// Backend automatically filters by recipientId
// No need for manual role checking!
```

---

## ✅ System Health Checklist

- [x] Role-based filtering working (recipientId-based)
- [x] Email delivery configured (SMTP)
- [x] SMS delivery configured (Twilio)
- [x] In-app notifications real-time (15s polling)
- [x] Security: Authentication required on all endpoints
- [x] Security: Users isolated (cannot see others' notifications)
- [x] Customer notifications: All 7 types implemented
- [x] Vendor notifications: All 5 types implemented
- [x] Admin notifications: All 4 types implemented
- [x] UI: Notification bell with badge in header
- [x] UI: Drawer with tabs, grouping, mark-as-read
- [x] UI: Mobile-optimized bottom nav integration

---

## 📞 Support

**Issue with notifications not appearing?**

1. Check if user is authenticated (JWT token valid)
2. Verify notification was created in database (MongoDB)
3. Check `recipientId` matches user's ID
4. Ensure `channels` includes `"in_app"`
5. Review browser console for API errors

**Email/SMS not sending?**

- Verify SMTP credentials (`SMTP_USER`, `SMTP_PASSWORD`)
- Check Twilio configuration (`TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`)
- Review `logs/` folder for delivery errors

---

**✅ System Status: Fully Operational**  
**Last Audit: January 21, 2026**  
**Notification Architecture: Secure, Role-Based, Multi-Channel**
