# 🔍 KYC Debug Guide - Missing Documents Issue

## Issue Description
Documents uploaded to Cloudinary during signup but not showing in admin dashboard.

## Debugging Steps

### 1. Check Server Logs

After signing up a vendor, check the terminal logs for:

✅ **Expected Logs:**
```
🔵 [REGISTER] Creating VendorVerification record with KYC documents...
🟢 [REGISTER] VendorVerification record created successfully:
  verificationId: <id>
  vendorId: <id>
  documentsCount: 3
  documentTypes: ['government_id', 'business_registration', 'bank_details']
  documentUrls: ['YES', 'YES', 'YES']
```

❌ **If you see:**
```
🔴 [REGISTER] Failed to create VendorVerification: <error>
```
This means the VendorVerification record failed to save.

### 2. Check Admin Dashboard Logs

When viewing the vendor list, check for:

```
[VendorApproval] Fetching KYC for X vendors: [vendorIds...]
[VendorApproval] Found X KYC records
[VendorApproval] Mapped KYC for vendor: <id>, docs: 3
```

### 3. Check MongoDB Directly

#### Option A: Using MongoDB Compass

1. Connect to: `mongodb+srv://aryan4meu_db_user:IM1tX0q6U26kjKA5@cityscrolldb.mg9wqas.mongodb.net/cityscroll`

2. **Check Vendors Collection:**
   ```javascript
   db.vendors.findOne({ email: "aryanetsec@gmail.com" })
   ```
   - Note the `_id` field
   - Check if `kycStatus` is "pending"

3. **Check VendorVerifications Collection:**
   ```javascript
   db.vendorverifications.find({ vendorId: ObjectId("<vendor-id-from-above>") })
   ```
   - Should return 1 record with 3 documents

#### Option B: Using Mongoose in Node Console

Run in project directory:
```bash
node
```

Then:
```javascript
const mongoose = require('mongoose');
mongoose.connect('mongodb+srv://aryan4meu_db_user:IM1tX0q6U26kjKA5@cityscrolldb.mg9wqas.mongodb.net/cityscroll');

// Check vendor
mongoose.connection.collection('vendors').findOne({ email: 'aryanetsec@gmail.com' }).then(v => {
  console.log('Vendor:', v._id, v.kycStatus);
  // Now check verification
  mongoose.connection.collection('vendorverifications').findOne({ vendorId: v._id }).then(kvc => {
    console.log('KYC:', kvc);
    process.exit();
  });
});
```

### 4. Common Issues & Solutions

#### Issue 1: VendorVerification record not created
**Symptom:** No error logs, but record doesn't exist
**Cause:** Silent error in try-catch block
**Solution:** Check the enhanced error logs added

#### Issue 2: vendorId mismatch
**Symptom:** Record exists but not fetched
**Cause:** vendorId stored as string instead of ObjectId
**Solution:** The code should handle this, but verify in DB

#### Issue 3: Wrong collection name
**Symptom:** Record created but not found
**Cause:** Mongoose pluralization issue
**Solution:** Verify collection is named "vendorverifications" not "vendorVerifications"

### 5. Manual Fix (If Needed)

If the vendor exists but VendorVerification is missing, you can create it manually:

```javascript
// In MongoDB Compass or shell
db.vendorverifications.insertOne({
  vendorId: ObjectId("<vendor-id>"),
  documents: [
    {
      type: "government_id",
      url: "<cloudinary-url-1>",
      status: "pending",
      uploadedAt: new Date()
    },
    {
      type: "business_registration", 
      url: "<cloudinary-url-2>",
      status: "pending",
      uploadedAt: new Date()
    },
    {
      type: "bank_details",
      url: "<cloudinary-url-3>",
      status: "pending",
      uploadedAt: new Date()
    }
  ],
  status: "pending",
  submittedAt: new Date()
});
```

Replace `<vendor-id>` and `<cloudinary-url-X>` with actual values from Cloudinary.

### 6. Test New Signup

After the logging improvements:
1. Create a NEW test vendor account
2. Upload all 3 documents
3. Check server logs immediately
4. Go to admin dashboard
5. Verify documents appear

### 7. Quick Verification Script

Create a file `verify-kyc.js`:

```javascript
const mongoose = require('mongoose');

mongoose.connect('mongodb+srv://aryan4meu_db_user:IM1tX0q6U26kjKA5@cityscrolldb.mg9wqas.mongodb.net/cityscroll')
  .then(async () => {
    console.log('Connected to MongoDB');
    
    // Find vendor
    const vendor = await mongoose.connection.collection('vendors')
      .findOne({ email: 'aryanetsec@gmail.com' });
    
    if (!vendor) {
      console.log('❌ Vendor not found');
      process.exit(1);
    }
    
    console.log('✅ Vendor found:', {
      _id: vendor._id,
      name: `${vendor.firstName} ${vendor.lastName}`,
      kycStatus: vendor.kycStatus
    });
    
    // Find KYC
    const kyc = await mongoose.connection.collection('vendorverifications')
      .findOne({ vendorId: vendor._id });
    
    if (!kyc) {
      console.log('❌ KYC record not found for this vendor');
      process.exit(1);
    }
    
    console.log('✅ KYC record found:', {
      _id: kyc._id,
      documentsCount: kyc.documents?.length || 0,
      status: kyc.status,
      documents: kyc.documents?.map(d => ({
        type: d.type,
        hasUrl: !!d.url,
        status: d.status
      }))
    });
    
    process.exit(0);
  })
  .catch(err => {
    console.error('Error:', err);
    process.exit(1);
  });
```

Run: `node verify-kyc.js`

---

## Expected Behavior

✅ **Correct Flow:**
1. Vendor signs up with KYC documents
2. VendorVerification record created in database
3. Admin dashboard fetches and displays documents
4. Approve button enabled when 3 docs present

## Next Steps

1. ✅ Enhanced logging added to both endpoints
2. ⏳ Create new test vendor to check logs
3. ⏳ Check existing vendor in database
4. ⏳ Manual fix if needed for existing vendor

---

**Updated:** January 24, 2026
