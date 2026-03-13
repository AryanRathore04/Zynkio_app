# KYC Migration Script

## Purpose

One-time migration script to move KYC documents for vendor `aryanetsec123@gmail.com` from the incorrect public bucket to the private KYC bucket.

## Problem

Due to a bug, this vendor's KYC files were uploaded to:

```
cityscroll-public-uploads/kyc/{vendorId}/...
```

They should be in:

```
cityscroll-kyc-private/kyc/{vendorId}/...
```

## What It Does

1. ✅ Finds vendor by email
2. ✅ Locates their VendorVerification record
3. ✅ For each KYC document (governmentId, businessRegistration, bankAccountProof):
   - Copies from `cityscroll-public-uploads` to `cityscroll-kyc-private`
   - Enables AES256 encryption
   - Deletes source file
   - Updates database with new S3 URI
4. ✅ Provides detailed logging and safety checks

## Safety Features

- ✅ DRY RUN mode - test before executing
- ✅ Skips if destination already exists
- ✅ Won't delete source if copy fails
- ✅ Only touches this specific vendor
- ✅ Doesn't modify kycStatus or timestamps
- ✅ Comprehensive logging

## Usage

### 0. Check Current Status (Optional but Recommended)

```bash
npm run kyc:check
# OR
npx ts-node scripts/check-vendor-kyc-status.ts
```

This shows:

- Current S3 bucket locations
- Which documents need migration
- Vendor info and KYC status

### 1. Test Run (DRY RUN - No Changes)

```bash
npm run kyc:migrate:dry
# OR
set DRY_RUN=true && npx ts-node scripts/migrate-single-vendor-kyc.ts
```

### 2. Actual Migration (LIVE)

```bash
npm run kyc:migrate
# OR
npx ts-node scripts/migrate-single-vendor-kyc.ts
```

### 3. Verify After Migration

```bash
npm run kyc:check
```

## Prerequisites

```bash
npm install -g ts-node
npm install @aws-sdk/client-s3 mongodb dotenv
```

## Expected Output

```
🚀 Starting KYC Migration Script
=================================
Mode: LIVE MIGRATION
Vendor Email: aryanetsec123@gmail.com
Source Bucket: cityscroll-public-uploads
Destination Bucket: cityscroll-kyc-private
=================================

📦 Connecting to MongoDB...
✅ Connected to MongoDB

🔍 Finding vendor: aryanetsec123@gmail.com
✅ Found vendor: 6977a19ba5096d59f18d56a5
   Name: Aryan Rathore
   Business: N/A
   KYC Status: submitted

🔍 Finding VendorVerification record...
✅ Found VendorVerification record
   Status: pending

📄 Migrating KYC Documents
==========================

📄 Processing: governmentId
   Current URI: s3://cityscroll-public-uploads/kyc/6977.../governmentId/...
✅ Copied: kyc/.../governmentId/... → cityscroll-kyc-private/kyc/.../
🗑️  Deleted source: cityscroll-public-uploads/kyc/.../governmentId/...
✅ governmentId: Migration complete
💾 Updated database: governmentId

... (similar for other documents)

📊 Migration Summary
===================
✅ Successful: 3
⏭️  Skipped: 0
❌ Failed: 0
📋 Total: 3

✅ Migration script completed successfully!
```

## Verification

After running, verify:

1. ✅ Admin dashboard can view KYC documents
2. ✅ Signed URLs work correctly
3. ✅ No KYC files remain in `cityscroll-public-uploads`
4. ✅ Vendor doesn't need to re-upload

## Rollback

If needed, you can manually restore by:

1. Copying files back to public bucket
2. Updating database URIs

However, the correct state is having files in the **private bucket**.

## Note

This script is designed to run **once only**. After successful migration, it can be deleted or archived.
