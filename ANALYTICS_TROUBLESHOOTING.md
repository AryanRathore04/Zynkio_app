# Admin Analytics Troubleshooting Guide

## Issue Diagnosis

Your admin analytics is not working because:

### Current Status:
- ✅ API endpoints are properly configured
- ✅ Dashboard stats API is working (revenue calculated correctly)
- ✅ Popular areas API has proper authentication
- ❌ **You're logged in as a VENDOR user, not an ADMIN user**

From the terminal logs:
```
userType: 'vendor'
userId: '695be5a2c07b17dd9dc120d9'
email: 'aryan4meu@gmail.com'
```

But the analytics API requires:
```typescript
if (decoded.userType !== "admin") {
  return NextResponse.json(
    { error: "Forbidden - Admin access required" },
    { status: 403 }
  );
}
```

---

## Solution: Login as Admin

### Option 1: Use Existing Admin Account
The logs show there IS an admin account:
```
userId: '695a9716ad7f2a2bc51f79d1'
email: 'admin@beautybook.com'
userType: 'admin'
```

**Steps:**
1. Logout from current vendor account
2. Go to `/signin`
3. Login with admin credentials:
   - Email: `admin@beautybook.com`
   - Password: (your admin password)
4. Navigate to Admin Dashboard
5. Analytics should now work!

---

### Option 2: Create New Admin User

If you don't have admin credentials, you can create one via MongoDB or API:

#### Via MongoDB Direct:
```javascript
// Connect to MongoDB
use your_database_name;

// Create admin user
db.admins.insertOne({
  email: "youradmin@example.com",
  password: "$2b$10$HASHED_PASSWORD_HERE", // Use bcrypt to hash
  firstName: "Admin",
  lastName: "User",
  userType: "admin",
  status: "active",
  permissions: ["all"],
  createdAt: new Date(),
  updatedAt: new Date()
});
```

#### Via API Endpoint:
Create a temporary admin registration endpoint (for development only):

```typescript
// app/api/admin/create-first-admin/route.ts
import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";

export async function POST(request: NextRequest) {
  try {
    await connectDB();
    
    const Admin = (await import("@/models/Admin")).default;
    
    // Check if any admin exists
    const existingAdmin = await Admin.findOne({});
    if (existingAdmin) {
      return NextResponse.json(
        { error: "Admin already exists" },
        { status: 400 }
      );
    }

    const { email, password, firstName, lastName } = await request.json();
    
    const hashedPassword = await bcrypt.hash(password, 10);
    
    const admin = await Admin.create({
      email,
      password: hashedPassword,
      firstName: firstName || "Admin",
      lastName: lastName || "User",
      userType: "admin",
      status: "active",
      permissions: ["all"]
    });

    return NextResponse.json({
      success: true,
      message: "Admin created successfully",
      adminId: admin._id
    });
  } catch (error) {
    return NextResponse.json(
      { error: "Failed to create admin" },
      { status: 500 }
    );
  }
}
```

---

## How to Test Analytics After Login

Once logged in as admin:

### 1. Check Dashboard Stats
- Navigate to Admin Dashboard
- Main dashboard should show:
  - Total Users
  - Monthly Bookings
  - Revenue
  - Active Vendors

### 2. Check Analytics Section
- Click "Analytics" tab in sidebar
- Should display:
  - Popular Areas/Cities
  - Total Cities
  - Total Bookings
  - Total Revenue

### 3. Check Browser Console
Open DevTools Console (F12) and look for:
```javascript
[AnalyticsSection] Loading popular areas with token: present
[AnalyticsSection] Popular areas API response status: 200
[AnalyticsSection] Popular areas API data received: { success: true, data: {...} }
[AnalyticsSection] Cities extracted: X cities
```

---

## What's Working vs Not Working

### ✅ Working Components:
- `/api/admin/dashboard-stats` - Returns stats when logged in as admin
- `/api/admin/stats` - Returns overall platform stats
- `/api/analytics/popular-areas` - Returns geographic data (with admin auth)
- Authentication system
- MongoDB connection
- Data aggregations

### ❌ Issue:
- **You're accessing as vendor, not admin**
- Analytics requires admin role
- Vendor users don't have permission

---

## Quick Test

### Test if you're admin:
```javascript
// In browser console
const token = localStorage.getItem('accessToken');
const payload = JSON.parse(atob(token.split('.')[1]));
console.log('User Type:', payload.userType); // Should be 'admin'
```

If it says `vendor`, you need to login as admin!

---

## Expected API Responses

### When logged in as ADMIN:
```json
// GET /api/analytics/popular-areas
{
  "success": true,
  "data": {
    "cities": [
      {
        "city": "Indore",
        "state": "Madhya Pradesh",
        "bookingCount": 150,
        "revenue": 754383.8,
        "vendorCount": 12
      }
    ]
  }
}
```

### When logged in as VENDOR:
```json
{
  "error": "Forbidden - Admin access required"
}
```

---

## Summary

**Your analytics system is working correctly!** 

The issue is simply that you need to:
1. **Logout from vendor account**
2. **Login as admin** (`admin@beautybook.com`)
3. **Access Admin Dashboard**
4. **Analytics will load successfully**

The terminal logs confirm the system is functioning - it's just enforcing proper access control by blocking vendor users from accessing admin-only analytics.
