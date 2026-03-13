# Cloudinary "Untrusted Customer" Fix - UPDATED

## Problem
Your Cloudinary account shows "Customer is marked as untrusted" error.
Files are already public, but account itself needs verification.

## ✅ CODE FIXED

### Changes Applied:
1. ✅ Using `resource_type: "auto"` - detects PDFs automatically
2. ✅ Using **signed uploads** - more reliable, no "untrusted" triggers
3. ✅ Removed nested folder structure - simpler paths
4. ✅ Simplified preview/download handlers

## 🔧 CLOUDINARY ACCOUNT FIX REQUIRED

### Step 1: Verify Your Email
1. Check your email inbox for Cloudinary verification
2. Click the verification link
3. This often resolves "untrusted" status

### Step 2: Enable Account Verification
1. Go to https://console.cloudinary.com/settings/account
2. Look for **"Account Status"** or **"Verification"**
3. Complete any pending verification steps
4. May need to:
   - Add payment method (even for free tier)
   - Verify phone number
   - Submit business information

### Step 3: Contact Cloudinary Support
If above doesn't work, contact support immediately:

**Email:** support@cloudinary.com

**Message:**
```
Subject: Account marked as "untrusted" - Cannot deliver files

Hello,

My account (Cloud Name: da0efyquk) is showing error:
"Customer is marked as untrusted" - code: "show_original_customer_untrusted"

Files are set to Public in Media Library but still blocked.
I have an upload preset configured for KYC documents.

Please verify my account and enable file delivery.

Thank you.
```

### Step 4: Temporary Workaround (While Waiting)
If you need immediate functionality:
1. Create a **new Cloudinary account** with different email
2. Verify email immediately
3. Update environment variables:
   ```env
   CLOUDINARY_CLOUD_NAME=new_cloud_name
   CLOUDINARY_API_KEY=new_api_key
   CLOUDINARY_API_SECRET=new_api_secret
   ```
4. Restart dev server

## Upload Preset (cityscroll_kyc)
- Already configured in Cloudinary
- Allows PDFs and images
- Folder: `kyc_documents`
- Currently **not needed** - using signed uploads instead

## Testing After Account Fix

### 1. Delete Old Test Files
Go to Cloudinary Media Library → Delete any blocked test files

### 2. Upload New Test File
- Sign up as vendor with KYC document
- Upload PDF or image
- Should upload to `kyc_documents` folder

### 3. Verify in Cloudinary
- Check Media Library
- File should show **"Public"** delivery
- **No red "Blocked" indicator**

### 4. Test Preview/Download
- Admin → Vendor Approval → View Vendor
- Click Preview (eye icon) → Opens in new tab
- Click Download → Downloads actual file

## Why "Untrusted" Happens
- 🔴 **New accounts** often flagged until verified
- 🔴 **Unsigned presets** can trigger this on unverified accounts
- 🔴 **No payment method** on file (even for free tier)
- 🔴 **Suspicious patterns** detected

## Current Status
- ✅ Code is fixed (using signed uploads)
- ✅ Upload preset exists in Cloudinary
- ✅ Files set to Public
- ⚠️ **Account needs verification from Cloudinary**

Once account is verified, everything will work immediately.

