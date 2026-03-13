# NOTIFICATION SYSTEM - QUICK START TESTING GUIDE

## 🚀 How to Test the New Notification System

### Prerequisites

- Application running locally or on staging
- Access to 3 test accounts: Customer, Vendor, Admin

---

## Test 1: Customer Booking Flow (5 mins)

### Steps:

1. **Sign in as Customer**
   - Go to `/signin`
   - Use customer credentials

2. **Check Bell Icon**
   - Look at top right corner
   - Bell icon should be visible
   - Badge should show current unread count

3. **Book a Service**
   - Go to `/salons`
   - Select a salon and service
   - Complete booking

4. **Wait 15 Seconds**
   - Notification system polls every 15s
   - Bell badge should increment

5. **Open Notification Drawer**
   - Click bell icon
   - Drawer should slide from right
   - Background should blur
   - See "Booking Confirmed!" notification

6. **Click Notification**
   - Should navigate to booking details page
   - Badge should decrease
   - Notification marked as read

### Expected Results:

- ✅ Bell icon visible in header
- ✅ Badge updates within 15 seconds
- ✅ Drawer opens with smooth animation
- ✅ Background blurs when drawer open
- ✅ Notification shows under "Today" section
- ✅ Clicking notification navigates correctly
- ✅ Badge decreases after marking as read

---

## Test 2: Vendor Dashboard (5 mins)

### Steps:

1. **Sign in as Vendor**
   - Use vendor credentials

2. **Check Vendor Dashboard**
   - Bell icon should be in header
   - Check for pending booking notifications

3. **Wait for Customer Booking**
   - Have a customer book your service
   - Wait 15 seconds
   - Badge should show "1"

4. **Open Drawer**
   - Click bell icon
   - See "New Booking Received"
   - Shows customer name, service, date/time

5. **Click Notification**
   - Goes to vendor bookings page
   - Can manage the booking

### Expected Results:

- ✅ Bell in VendorHeader
- ✅ Receives vendor-specific notifications
- ✅ Does NOT see customer notifications
- ✅ Navigates to vendor booking management

---

## Test 3: Mobile Experience (5 mins)

### Steps:

1. **Open on Mobile Device**
   - iPhone, Android, or responsive mode in browser

2. **Check Bottom Navigation**
   - Should see 5 tabs: Explore | Nearby | Bookings | Alerts | Profile
   - "Alerts" tab is the notification bell

3. **Tap Alerts**
   - Drawer opens (full width on mobile)
   - Smooth animation
   - All notifications visible

4. **Scroll Through Notifications**
   - Should scroll smoothly using ScrollArea
   - Grouped by Today/Yesterday/Earlier

5. **Close Drawer**
   - Tap outside drawer
   - Or tap X button
   - Drawer closes smoothly

### Expected Results:

- ✅ Alerts tab in bottom nav
- ✅ Badge on alerts icon
- ✅ Drawer full width on mobile
- ✅ Touch-friendly interaction
- ✅ Smooth scrolling

---

## Test 4: Notification Types (10 mins)

### Test Each Type:

#### 1. Booking Confirmation

- Book a service → See "Booking Confirmed!"

#### 2. Payment Receipt

- Complete payment → See "Payment Receipt"
- Email should have PDF attached

#### 3. Booking Status Update

- Vendor changes status → Customer sees "Booking Status Updated"

#### 4. Booking Cancellation

- Cancel booking → See "Booking Cancelled"

#### 5. Vendor Notifications (as vendor)

- New booking → See "New Booking Received"
- Cancellation → See "Booking Cancelled by Customer"

#### 6. Admin Notifications (as admin)

- Transfer failure → See urgent alert
- Manual payout needed → See "Manual Payout Required"

---

## Test 5: Edge Cases (5 mins)

### Test Scenarios:

#### 1. Empty State

- Mark all notifications as read
- Open drawer
- Should see "No Notifications" with empty state

#### 2. Error Handling

- Turn off internet
- Open drawer
- Should see error state with retry button

#### 3. Long List

- Have 50+ notifications
- Open drawer
- Should scroll smoothly
- No performance issues

#### 4. Rapid Clicks

- Click notification quickly
- Should not create duplicate navigations
- Drawer closes properly

---

## Test 6: Performance (5 mins)

### Check:

1. **Network Tab**
   - Open browser DevTools → Network
   - Should see `/api/notifications` call every 15 seconds
   - Response time < 500ms

2. **React DevTools**
   - Check for unnecessary re-renders
   - NotificationBell should not re-render constantly

3. **Memory**
   - Open multiple drawers
   - Check memory doesn't leak
   - Close drawer cleans up properly

---

## Test 7: Cross-Browser (10 mins)

Test on:

- ✅ Chrome (desktop + mobile)
- ✅ Firefox
- ✅ Safari (macOS + iOS)
- ✅ Edge

Check for:

- Drawer animations work
- Background blur renders
- Badges show correctly
- Touch events work (mobile)

---

## Test 8: Security (CRITICAL) (5 mins)

### Test Cross-User Leakage:

1. **Sign in as Customer A**
   - Note your userId
   - Check notifications

2. **In browser DevTools:**

   ```javascript
   // Get your token
   localStorage.getItem("accessToken");

   // Copy token
   ```

3. **Sign out, Sign in as Customer B**

4. **In DevTools:**

   ```javascript
   // Replace with Customer A's token (DON'T DO THIS IN PROD!)
   localStorage.setItem("accessToken", "CUSTOMER_A_TOKEN");

   // Refresh page
   // Check notifications
   ```

5. **Expected Result:**
   - Should show Customer A's notifications
   - This is expected (token = identity)

6. **Real Security Test:**
   - Sign in as Customer A
   - Check notification for specific bookingId
   - Sign out
   - Sign in as Customer B
   - Try to access that booking
   - Should see 403 Forbidden or 404 Not Found

### ⚠️ CRITICAL CHECK:

- ✅ Customers cannot see vendor notifications
- ✅ Vendors cannot see customer notifications
- ✅ Only admins can see admin notifications
- ✅ API returns 401 for invalid tokens

---

## Common Issues & Solutions

### Issue: Bell icon not showing

**Cause:** User not authenticated  
**Fix:** Check localStorage has `accessToken`

### Issue: Badge not updating

**Cause:** API not responding  
**Fix:** Check `/api/notifications` in Network tab

### Issue: Drawer not opening

**Cause:** JavaScript error  
**Fix:** Check browser console for errors

### Issue: 401 errors

**Cause:** Token expired  
**Fix:** Sign out and sign back in

### Issue: No notifications showing

**Cause:** No notifications created  
**Fix:** Check MongoDB collection: `db.notifications.find()`

---

## Quick MongoDB Queries

Check notifications in database:

```javascript
// Connect to MongoDB
mongo

// Use your database
use cityscroll

// Count total notifications
db.notifications.countDocuments()

// Recent notifications
db.notifications.find().sort({createdAt: -1}).limit(10).pretty()

// Unread notifications for a user
db.notifications.find({
  recipientId: "USER_ID_HERE",
  status: {$ne: "read"}
})

// Notifications by type
db.notifications.aggregate([
  {$group: {_id: "$type", count: {$sum: 1}}},
  {$sort: {count: -1}}
])
```

---

## Success Checklist

After testing, verify:

- [ ] Bell icon shows for customers
- [ ] Bell icon shows for vendors
- [ ] Bell icon shows for admins
- [ ] Mobile bottom nav has Alerts tab
- [ ] Drawer opens smoothly
- [ ] Background blurs
- [ ] Notifications grouped by date
- [ ] Unread badge updates
- [ ] Clicking notification navigates
- [ ] Notifications marked as read
- [ ] No cross-user leakage
- [ ] No console errors
- [ ] Performance is good
- [ ] Works on all browsers
- [ ] Mobile experience smooth

---

## If All Tests Pass ✅

**Status: READY FOR PRODUCTION**

Deploy with confidence! The notification system is working correctly.

---

## If Tests Fail ❌

1. Check browser console for errors
2. Check Network tab for failed API calls
3. Check MongoDB for notification records
4. Review implementation docs
5. Contact development team

---

**Testing Time:** ~45 minutes for complete suite  
**Quick Test:** ~10 minutes (Test 1 + Test 3 only)

**Happy Testing!** 🎉
