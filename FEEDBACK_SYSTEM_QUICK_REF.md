# Feedback System - Quick Reference

## 🚀 Quick Start

### For Users (Vendor/Customer)

**Submit a Report:**

1. Vendor: Click MessageSquare icon in dashboard header
2. Customer: Click "Report a Problem" in footer
3. Fill out form:
   - Select issue type
   - Describe problem
   - (Optional) Add booking ID
4. Click "Submit Report"

### For Admins

**View Reports:**

1. Go to Admin Dashboard
2. Click "Feedback & Support" in sidebar
3. Filter by status/role as needed

**Respond to Report:**

1. Click "View" on any report
2. Update status (In Review/Resolved)
3. Add admin response
4. Click "Update Report"
5. User automatically notified

---

## 📂 Key Files

### Models

- `models/FeedbackReport.ts` - Database schema

### Components

- `components/feedback/FeedbackReportDialog.tsx` - User dialog
- `components/feedback/GlobalFeedbackListener.tsx` - Event listener
- `app/admin/components/FeedbackReportsSection.tsx` - Admin view

### API Routes

- `app/api/feedback/report/route.ts` - Submit & view own reports
- `app/api/feedback/admin/reports/route.ts` - Admin list
- `app/api/feedback/admin/[id]/route.ts` - Admin update/delete

### Integration Points

- `app/vendor-dashboard/components/VendorHeader.tsx` - Vendor button
- `app/page.tsx` - Customer footer link
- `app/admin/page.tsx` - Admin section
- `app/layout.tsx` - Global listener

---

## 🔑 API Endpoints

### Submit Report (Public)

```bash
POST /api/feedback/report
Authorization: Bearer <token> (optional)
Content-Type: application/json

{
  "issueType": "technical_issue",
  "message": "Description...",
  "email": "user@example.com",
  "relatedBookingId": "optional"
}
```

### Get Reports (User)

```bash
GET /api/feedback/report?status=open
Authorization: Bearer <token>
```

### Get All Reports (Admin)

```bash
GET /api/feedback/admin/reports?status=open&role=vendor
Authorization: Bearer <token>
```

### Update Report (Admin)

```bash
PATCH /api/feedback/admin/<reportId>
Authorization: Bearer <token>
Content-Type: application/json

{
  "status": "resolved",
  "adminResponse": "Fixed!"
}
```

---

## 🎨 Issue Types

1. `technical_issue` - Technical Issue
2. `booking_problem` - Booking Problem
3. `payment_issue` - Payment Issue
4. `app_feedback` - App Feedback
5. `other` - Other

---

## 📊 Status Flow

```
open → in_review → resolved
  ↓         ↓          ↓
User notified on each change
```

---

## 🔒 Access Control

| Action   | Admin | Vendor | Customer | Anonymous |
| -------- | ----- | ------ | -------- | --------- |
| Submit   | ✅    | ✅     | ✅       | ✅        |
| View Own | ✅    | ✅     | ✅       | ❌        |
| View All | ✅    | ❌     | ❌       | ❌        |
| Respond  | ✅    | ❌     | ❌       | ❌        |
| Update   | ✅    | ❌     | ❌       | ❌        |

---

## 🔔 Notifications

**Triggered automatically:**

- ✅ Admin notified on new report
- ✅ User notified on status change
- ✅ User notified on admin response
- ✅ Email sent for resolved reports

**Channels:**

- In-app notifications
- Email (for resolved status)

---

## 🧪 Test Scenarios

1. **Vendor Report:**
   - Login as vendor
   - Click feedback icon
   - Submit report
   - Check admin dashboard

2. **Customer Report (Logged In):**
   - Login as customer
   - Go to homepage footer
   - Click "Report a Problem"
   - Submit report

3. **Anonymous Report:**
   - Logout
   - Go to homepage footer
   - Click "Report a Problem"
   - Enter email manually
   - Submit report

4. **Admin Response:**
   - Login as admin
   - Go to "Feedback & Support"
   - Open any report
   - Add response & mark resolved
   - Check user receives notification

---

## 💡 Tips

### For Users

- Be specific in your message
- Include booking ID if issue is booking-related
- Check notifications for admin responses

### For Admins

- Mark as "In Review" to acknowledge receipt
- Always add a response when resolving
- Use filters to prioritize open reports

---

## ⚠️ Troubleshooting

**Dialog not opening:**

- Check GlobalFeedbackListener is in app/layout.tsx
- Verify event name: "openFeedbackDialog"

**Reports not showing in admin:**

- Verify user has admin role
- Check API endpoint authentication
- Review browser console for errors

**Notifications not received:**

- Check NotificationService is configured
- Verify SMTP settings for email
- Check user notification preferences

---

## 📈 Monitoring

**Key Metrics:**

- Open reports count
- Average resolution time
- Reports by issue type
- Reports by role

**Available in Admin Dashboard:**

- Real-time status counts
- Filterable report list
- Complete audit trail

---

**Last Updated:** January 2026  
**Version:** 1.0.0  
**Status:** Production Ready
