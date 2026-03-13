# KYC Documents Missing - Fixed!

## What Was the Problem?

The VendorVerification schema required fields like `businessName`, `businessType`, `businessAddress`, and `contactPerson` to be filled, but during vendor signup, only the `vendorId`, `documents`, `status`, and `submittedAt` were being provided. This caused the MongoDB save operation to fail silently due to validation errors.

## What Was Fixed?

### 1. **Updated VendorVerification Schema** (models/VendorVerification.ts)
   - Changed `businessName`, `businessType`, `businessAddress` fields, and `contactPerson` fields from `required: true` to `required: false`
   - This allows the record to be saved during signup even if some business details aren't available yet

### 2. **Enhanced Registration API** (app/api/auth/register/route.ts)
   - Added all required fields to the VendorVerification record creation:
     - `businessName` (from signup form or "N/A")
     - `businessType` (from signup form or "N/A")
     - `businessAddress` with street, city, state, zipCode, country
     - `contactPerson` with name, title, phone, email
   - Now populates these fields using data already collected during signup

## Testing the Fix

### For New Vendors:
1. Create a new test vendor account with KYC documents
2. Check the server terminal logs - you should see:
   ```
   🟢 [REGISTER] VendorVerification record created successfully: {
     verificationId: '...',
     vendorId: '...',
     documentsCount: 3,
     documentTypes: ['government_id', 'business_registration', 'bank_details']
   }
   ```
3. Log in to the admin dashboard and verify the vendor's KYC documents are visible

### For Existing Vendor (aryanetsec@gmail.com):

#### Option 1: Use the Fix Script (Recommended)
1. Get the Cloudinary URLs for the 3 documents:
   - Log in to Cloudinary dashboard (https://cloudinary.com/console)
   - Go to Media Library → kyc_documents folder
   - Find the documents uploaded by Bhavesh Zerbade
   - Copy the secure URLs for:
     - Government ID
     - Business Proof
     - Bank Proof

2. Edit `scripts/fix-existing-vendor-kyc.js`:
   ```javascript
   const KYC_DOCUMENTS = {
     governmentId: "https://res.cloudinary.com/da0efyquk/...",
     businessProof: "https://res.cloudinary.com/da0efyquk/...",
     bankProof: "https://res.cloudinary.com/da0efyquk/..."
   };
   ```

3. Run the script:
   ```bash
   node scripts/fix-existing-vendor-kyc.js
   ```

#### Option 2: Manual MongoDB Insert
If you have MongoDB Compass or shell access:

1. Find the vendor's ID:
   ```javascript
   db.users.findOne({ email: "aryanetsec@gmail.com" })
   // Copy the _id value
   ```

2. Insert VendorVerification record:
   ```javascript
   db.vendorverifications.insertOne({
     vendorId: ObjectId("VENDOR_ID_HERE"),
     businessName: "Bhavesh Zerbade Business",
     businessType: "N/A",
     businessAddress: {
       street: "N/A",
       city: "N/A",
       state: "N/A",
       zipCode: "N/A",
       country: "US"
     },
     contactPerson: {
       name: "Bhavesh Zerbade",
       title: "Owner",
       phone: "9893477356",
       email: "aryanetsec@gmail.com"
     },
     documents: [
       {
         type: "government_id",
         url: "CLOUDINARY_URL_1",
         status: "pending",
         uploadedAt: new Date()
       },
       {
         type: "business_registration",
         url: "CLOUDINARY_URL_2",
         status: "pending",
         uploadedAt: new Date()
       },
       {
         type: "bank_details",
         url: "CLOUDINARY_URL_3",
         status: "pending",
         uploadedAt: new Date()
       }
     ],
     status: "pending",
     submittedAt: new Date(),
     createdAt: new Date(),
     updatedAt: new Date()
   })
   ```

3. Update vendor's KYC status:
   ```javascript
   db.users.updateOne(
     { email: "aryanetsec@gmail.com" },
     { $set: { kycStatus: "pending" } }
   )
   ```

#### Option 3: Ask User to Re-upload
The vendor can simply sign up again with the same documents (if you allow duplicate emails or delete the existing account first).

## Verification

After applying the fix, verify in the admin dashboard:
1. The vendor should show "KYC Complete (3/3)" badge
2. All 3 documents should be visible with View/Download buttons
3. The Approve button should be enabled
4. No "No KYC Documents Submitted" warning should appear

## Why This Happened

The schema was designed to collect comprehensive business information during KYC submission, but the signup flow only captured basic registration data. The mismatch between required schema fields and provided data during signup caused silent failures.

The fix makes the business detail fields optional during initial signup, allowing the KYC record to be created successfully with just the documents. Additional business details can be collected later if needed.
