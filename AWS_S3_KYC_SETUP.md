# 🔐 AWS S3 KYC Document Storage Configuration

This document provides step-by-step instructions for configuring AWS S3 for secure KYC document storage.

## Prerequisites

- AWS Account
- IAM User with S3 permissions
- Next.js application deployed or running locally

## Step 1: Create S3 Bucket

1. Log in to AWS Console
2. Navigate to S3 service
3. Click "Create bucket"
4. **Configuration:**
   - Bucket name: `your-app-kyc-documents` (must be globally unique)
   - Region: Choose closest to your users (e.g., `us-east-1` or `ap-south-1`)
   - **Block all public access**: ✅ ENABLED (Critical for security)
   - Bucket versioning: Optional (recommended)
   - Default encryption: ✅ Enable with SSE-S3
   - Object lock: Not required

## Step 2: Create IAM Policy

Create a custom IAM policy for KYC document access:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": [
        "s3:PutObject",
        "s3:GetObject",
        "s3:DeleteObject",
        "s3:PutObjectAcl"
      ],
      "Resource": "arn:aws:s3:::your-app-kyc-documents/kyc/*"
    },
    {
      "Effect": "Allow",
      "Action": ["s3:ListBucket"],
      "Resource": "arn:aws:s3:::your-app-kyc-documents",
      "Condition": {
        "StringLike": {
          "s3:prefix": "kyc/*"
        }
      }
    }
  ]
}
```

**Replace** `your-app-kyc-documents` with your actual bucket name.

## Step 3: Create IAM User

1. Navigate to IAM → Users
2. Click "Add users"
3. User name: `kyc-document-uploader`
4. Access type: ✅ Programmatic access (Access key)
5. Attach the policy created in Step 2
6. Complete user creation
7. **Save credentials securely:**
   - Access Key ID
   - Secret Access Key

⚠️ **Security Note:** Never commit these credentials to version control!

## Step 4: Configure Environment Variables

Add these variables to your `.env.local` file:

```env
# AWS S3 Configuration for KYC Documents
AWS_ACCESS_KEY_ID=AKIA****************
AWS_SECRET_ACCESS_KEY=****************************************
AWS_REGION=us-east-1
AWS_KYC_BUCKET_NAME=your-app-kyc-documents
```

**For Production (Vercel):**

1. Go to your Vercel project settings
2. Navigate to Environment Variables
3. Add each variable above
4. Set environment: Production, Preview, Development (as needed)
5. Save and redeploy

## Step 5: Test Configuration

Run this test to verify AWS configuration:

```bash
npm run test:aws-s3
```

Or create a test script:

```javascript
// scripts/test-aws-config.js
const { validateAWSConfig } = require("../lib/aws-s3");

const result = validateAWSConfig();
if (result.valid) {
  console.log("✅ AWS S3 configuration is valid");
} else {
  console.error("❌ AWS S3 configuration error:", result.error);
}
```

## Step 6: Folder Structure

Documents will be automatically organized as:

```
your-app-kyc-documents/
└── kyc/
    └── vendors/
        └── {vendorId}/
            ├── identity-proof-1234567890.pdf
            ├── business-license-1234567891.jpg
            └── address-proof-1234567892.png
```

## Security Checklist

- [ ] S3 bucket has "Block all public access" enabled
- [ ] Bucket encryption is enabled (SSE-S3 or SSE-KMS)
- [ ] IAM user has minimal required permissions only
- [ ] AWS credentials are stored in environment variables (not in code)
- [ ] Environment variables are not committed to git
- [ ] Signed URLs expire after 10 minutes (configured in code)
- [ ] Only admins and document owners can access files

## Cost Estimation

**Average costs for KYC document storage:**

- Storage: ~$0.023 per GB/month (S3 Standard)
- Requests:
  - PUT (upload): $0.005 per 1,000 requests
  - GET (download/preview): $0.0004 per 1,000 requests
- Data transfer out: First 100 GB/month free

**Example:**

- 1,000 vendors with 3 documents each (2MB average)
- Total storage: ~6 GB
- Monthly cost: **~$0.15** (storage only)
- Minimal request costs for reasonable usage

## Troubleshooting

### Error: "AWS_ACCESS_KEY_ID not configured"

**Solution:** Ensure environment variables are set correctly and restart the server.

### Error: "Access Denied" when uploading

**Solution:**

1. Verify IAM user has correct permissions
2. Check bucket name in environment variable matches actual bucket
3. Ensure bucket region matches `AWS_REGION` variable

### Documents not appearing in admin dashboard

**Solution:**

1. Check browser console for errors
2. Verify VendorVerification documents are saved correctly in MongoDB
3. Ensure `fileUrl` field contains S3 key (not full URL)

### Signed URLs not working

**Solution:**

1. Verify AWS credentials have `s3:GetObject` permission
2. Check S3 key format is correct: `kyc/vendors/{vendorId}/...`
3. Ensure signed URL hasn't expired (10 minute default)

## Migration from Cloudinary

If migrating existing KYC documents from Cloudinary to S3:

1. **Stop accepting new uploads to Cloudinary** (already done in code)
2. **New vendors:** All documents go to S3 automatically
3. **Existing vendors (optional):**
   - Create migration script to download from Cloudinary and upload to S3
   - Update database records with new S3 keys
   - This can be done gradually in background

**Note:** The system is designed to work with S3 from day one. Historical Cloudinary documents can remain as-is or be migrated later as a background task.

## Support

For AWS-related issues, consult:

- [AWS S3 Documentation](https://docs.aws.amazon.com/s3/)
- [AWS IAM Best Practices](https://docs.aws.amazon.com/IAM/latest/UserGuide/best-practices.html)
- [SDK for JavaScript v3](https://docs.aws.amazon.com/sdk-for-javascript/v3/developer-guide/)

For application-specific issues, check the implementation files:

- [lib/aws-s3.ts](../lib/aws-s3.ts) - S3 utility functions
- [app/api/vendor/kyc/upload/route.ts](../app/api/vendor/kyc/upload/route.ts) - Upload API
- [app/api/admin/kyc/document/route.ts](../app/api/admin/kyc/document/route.ts) - Signed URL API
