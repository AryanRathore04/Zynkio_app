# Admin Analytics Verification Guide

## ✅ HOW TO VERIFY DATA ACCURACY

This guide explains how to manually verify that all admin analytics numbers are mathematically correct.

---

## 1. Revenue Verification

### Method 1: Using MongoDB Compass or MongoDB Shell

```javascript
// Connect to your MongoDB database
use your_database_name;

// Get current month revenue from TRANSACTIONS (✅ CORRECT SOURCE)
db.transactions.aggregate([
  {
    $match: {
      type: "booking_payment",
      status: "completed",
      processedAt: {
        $gte: new Date(new Date().getFullYear(), new Date().getMonth(), 1)
      }
    }
  },
  {
    $group: {
      _id: null,
      totalRevenue: { $sum: "$amount" },
      platformCommission: { $sum: "$platformCommission" },
      vendorPayouts: { $sum: "$vendorPayout" },
      count: { $sum: 1 }
    }
  }
]);

// Expected Result:
// - totalRevenue should match "Total Revenue" in admin dashboard
// - platformCommission should match commission display
// - count is the number of successful payment transactions
```

### Method 2: Using Admin Dashboard Console

```javascript
// Open browser DevTools console on admin dashboard
// Check the logs for:
console.log("[AdminAnalytics] Revenue metrics calculated (from transactions)", {
  currentRevenue: 12345, // Should match dashboard
  previousRevenue: 10000,
  revenueChange: 23.45, // Percentage
  platformCommission: 1234,
  vendorPayouts: 11111,
});
```

---

## 2. Booking Count Verification

### MongoDB Query

```javascript
// Total bookings (all time)
db.bookings.countDocuments({});

// Current month bookings
db.bookings.countDocuments({
  createdAt: {
    $gte: new Date(new Date().getFullYear(), new Date().getMonth(), 1),
  },
});

// Paid bookings only
db.bookings.countDocuments({
  paymentStatus: "paid",
});

// Bookings by status
db.bookings.aggregate([
  {
    $group: {
      _id: "$status",
      count: { $sum: 1 },
    },
  },
]);
```

### Expected Match

- Total in MongoDB = "Total Bookings" in dashboard
- Status breakdown should match dashboard charts

---

## 3. User Count Verification

### MongoDB Query

```javascript
// Total users (non-suspended)
const adminCount = db.admins.countDocuments({ status: { $ne: "suspended" } });
const vendorCount = db.vendors.countDocuments({ status: { $ne: "suspended" } });
const customerCount = db.customers.countDocuments({
  status: { $ne: "suspended" },
});

const totalUsers = adminCount + vendorCount + customerCount;

// Should match "Total Users" in dashboard
```

---

## 4. Popular Cities Verification

### MongoDB Query

```javascript
// Get revenue by city from transactions
db.transactions.aggregate([
  {
    $match: {
      type: "booking_payment",
      status: "completed",
    },
  },
  {
    $group: {
      _id: "$vendorId",
      revenue: { $sum: "$amount" },
      bookingCount: { $sum: 1 },
    },
  },
  {
    $lookup: {
      from: "vendors",
      localField: "_id",
      foreignField: "_id",
      as: "vendor",
    },
  },
  {
    $unwind: "$vendor",
  },
  {
    $group: {
      _id: {
        city: "$vendor.businessAddress.city",
        state: "$vendor.businessAddress.state",
      },
      revenue: { $sum: "$revenue" },
      bookingCount: { $sum: "$bookingCount" },
      vendorCount: { $sum: 1 },
    },
  },
  {
    $sort: { revenue: -1 },
  },
  {
    $limit: 20,
  },
]);
```

### Expected Match

- Top city revenue should match dashboard "Popular Cities" table
- Booking counts should match
- Vendor counts should match

---

## 5. Payment Status Verification

### MongoDB Query

```javascript
// Payment status breakdown
db.bookings.aggregate([
  {
    $group: {
      _id: "$paymentStatus",
      count: { $sum: 1 },
    },
  },
]);

// Expected result:
// { "_id": "paid", "count": 150 }
// { "_id": "pending", "count": 25 }
// { "_id": "refunded", "count": 5 }
// { "_id": "refund_pending", "count": 2 }
```

### Expected Match

Dashboard "Payment Status" card should show exact same numbers.

---

## 6. Vendor Metrics Verification

### MongoDB Query

```javascript
// Active vendors
db.vendors.countDocuments({ status: "approved" });

// Pending approval
db.vendors.countDocuments({ status: "pending" });

// Total vendors (non-suspended)
db.vendors.countDocuments({ status: { $ne: "suspended" } });
```

---

## 7. Common Discrepancy Checks

### ❌ If revenue is HIGHER than expected:

**Problem**: Including pending/unpaid bookings  
**Solution**: Verify only transactions with `status: "completed"` are counted

### ❌ If revenue is LOWER than expected:

**Problem**: Not all transactions are being counted  
**Solution**: Check if transactions exist in DB for recent bookings

### ❌ If booking counts don't match:

**Problem**: Status filtering might be wrong  
**Solution**: Verify query matches expected status values

### ❌ If popular cities show zero revenue:

**Problem**: No completed transactions yet  
**Solution**: This is expected if no payments have been processed

---

## 8. API Response Validation

### Test Dashboard Stats API

```bash
# Replace <token> with actual admin access token
curl -H "Authorization: Bearer <token>" \
  http://localhost:3000/api/admin/dashboard-stats

# Response should include:
{
  "success": true,
  "totalUsers": 1234,
  "totalRevenue": 567890,
  "totalBookings": 456,
  "activeVendors": 78,
  "paymentBreakdown": {
    "paid": 400,
    "pending": 50,
    "refunded": 5,
    "refundPending": 1
  }
}
```

### Test Popular Areas API

```bash
curl -H "Authorization: Bearer <token>" \
  http://localhost:3000/api/analytics/popular-areas

# Response should include:
{
  "success": true,
  "data": {
    "cities": [
      {
        "city": "Mumbai",
        "state": "Maharashtra",
        "bookingCount": 150,
        "revenue": 250000,
        "vendorCount": 25,
        "averageRating": 4.5
      }
    ]
  }
}
```

---

## 9. Browser Console Verification

### Open Admin Dashboard → DevTools Console

Look for these logs:

```
[AdminAnalytics] User metrics calculated {totalUsers: 1234, userChange: 5.2}
[AdminAnalytics] Booking metrics calculated {totalBookings: 456, bookingChange: 12.5}
[AdminAnalytics] Revenue metrics calculated (from transactions) {currentRevenue: 567890, ...}
[AdminAnalytics] Vendor metrics calculated {activeVendors: 78, ...}
[AdminAnalytics] Popular cities calculated {cityCount: 9, topCity: "Mumbai"}
```

These logs show the ACTUAL numbers being calculated before display.

---

## 10. Data Consistency Checklist

- [ ] Revenue from dashboard = Sum of completed transactions in DB
- [ ] Booking count from dashboard = Total bookings in DB
- [ ] User count = Admin + Vendor + Customer (non-suspended)
- [ ] Active vendors = Vendors with status "approved"
- [ ] Popular cities revenue = Transaction revenue grouped by vendor city
- [ ] Payment breakdown = Bookings grouped by paymentStatus
- [ ] All percentage changes are mathematically correct
- [ ] No cached/stale data shown (refresh shows updated numbers)

---

## 11. Production Verification Steps

1. **Login to Admin Dashboard**
2. **Navigate to Analytics Section**
3. **Check console logs** (F12 → Console)
4. **Compare with MongoDB queries** above
5. **Verify all numbers match**
6. **Test data refresh** (reload page, numbers should update)

---

## ✅ SUCCESS CRITERIA

**Admin analytics are CORRECT if:**

1. ✅ Revenue = Sum of Transaction(type=booking_payment, status=completed).amount
2. ✅ Bookings = Count of all Booking documents
3. ✅ Users = Count of Admin + Vendor + Customer (non-suspended)
4. ✅ Popular cities revenue matches transaction data
5. ✅ Payment breakdown matches booking paymentStatus
6. ✅ All percentage changes are accurate
7. ✅ No stale/cached data
8. ✅ Console logs show correct calculations

---

## 🔴 KNOWN CORRECT BEHAVIOR

- **Revenue only counts COMPLETED transactions** (actual payments received)
- **Pending bookings do NOT contribute to revenue**
- **Refunded bookings are tracked separately**
- **Popular cities ranked by transaction revenue, not booking totals**
- **Commission calculations are automatic from transaction records**

---

## Support

If numbers still don't match after verification:

1. Check MongoDB connection
2. Verify transactions are being created correctly
3. Check for timezone issues in date filters
4. Review logs for errors
5. Confirm booking → transaction creation workflow
