# KYC Security Review & Testing Guide

## Architecture Overview

```
Public Images (Profiles, Salons):
  Upload → S3 (private) → CloudFront (public cache) → Users
  ✅ No authentication needed
  ✅ Fast edge delivery

KYC Documents (Sensitive):
  Upload → S3 (private) → Presigned URL (time-limited) → Authorized User
  ✅ Authentication required
  ✅ Time-limited access
  ✅ NOT via CloudFront (security by design)
```

---

## KYC Security Pattern Review

### ✅ Current Implementation (Secure)

**Upload Flow:**
```typescript
// POST /api/kyc/upload
1. User authenticated → JWT verified
2. Generate presigned POST URL (S3)
   - Expires in 5 minutes
   - Scoped to specific key pattern
3. Client uploads directly to S3
4. Save metadata (NOT presigned URL) to database
```

**View Flow:**
```typescript
// GET /api/kyc/document/:id
1. User authenticated → JWT verified
2. Check authorization (vendorId matches or admin)
3. Generate presigned GET URL (S3)
   - Expires in 1 hour
   - Query string authentication
4. Return signed URL to client
```

### 🔒 Security Hardening Recommendations

#### 1. Short Expiration Times (Already Implemented ✅)
```typescript
// Upload presigned URL
expiresIn: 300 // 5 minutes ✅

// View presigned URL
expiresIn: 3600 // 1 hour (consider reducing to 15 min)
```

**Suggested improvement:**
```typescript
// For viewing, use shorter expiration
expiresIn: 900 // 15 minutes (refresh if needed)
```

#### 2. One-Time Use Tokens (Enhancement)
```typescript
// Track presigned URL usage to prevent replay attacks
const kycAccessLog = new Map<string, number>();

export async function generateViewUrl(documentId: string, userId: string) {
  // Check authorization...
  
  // Generate presigned URL
  const signedUrl = await getSignedUrl(s3Client, new GetObjectCommand({
    Bucket: process.env.AWS_KYC_BUCKET_NAME,
    Key: document.s3Key,
  }), { expiresIn: 900 });

  // Log access (optional: implement rate limiting)
  kycAccessLog.set(`${userId}:${documentId}`, Date.now());
  
  return signedUrl;
}
```

#### 3. IP Whitelisting (Optional for Admin Access)
```typescript
// For admin KYC approval, restrict by IP
import { headers } from 'next/headers';

export async function POST(request: Request) {
  const headersList = headers();
  const clientIp = headersList.get('x-forwarded-for') || 'unknown';
  
  // Check if admin IP is whitelisted
  const allowedAdminIps = process.env.ADMIN_IP_WHITELIST?.split(',') || [];
  
  if (user.userType === 'admin' && !allowedAdminIps.includes(clientIp)) {
    return Response.json(
      { error: 'Admin access restricted to office IPs' },
      { status: 403 }
    );
  }
  
  // Continue...
}
```

#### 4. Audit Logging (Critical)
```typescript
// Log every KYC document access
import { serverLogger } from '@/lib/logger';

export async function generateViewUrl(documentId: string, userId: string) {
  // Generate URL...
  
  // Audit log
  serverLogger.info('KYC document accessed', {
    documentId,
    userId,
    userType: user.userType,
    timestamp: new Date().toISOString(),
    ipAddress: request.headers.get('x-forwarded-for'),
    userAgent: request.headers.get('user-agent'),
  });
  
  // Also save to database for compliance
  await AuditLog.create({
    action: 'KYC_VIEW',
    userId,
    documentId,
    timestamp: new Date(),
  });
  
  return signedUrl;
}
```

#### 5. Document Encryption at Rest (Optional)
```typescript
// Use S3 SSE-KMS for sensitive documents
import { PutObjectCommand } from '@aws-sdk/client-s3';

await s3Client.send(new PutObjectCommand({
  Bucket: process.env.AWS_KYC_BUCKET_NAME,
  Key: s3Key,
  Body: fileBuffer,
  ServerSideEncryption: 'aws:kms',
  SSEKMSKeyId: process.env.AWS_KMS_KEY_ID, // Your KMS key
}));
```

---

## Testing Checklist

### 1. CloudFront Image Delivery

```bash
# Test: Public images load via CloudFront
$ curl -I https://d1k456vd5gtsn4.cloudfront.net/profiles/test-avatar.jpg

Expected:
✅ HTTP/2 200
✅ x-cache: Hit from cloudfront (or Miss on first request)
✅ server: CloudFront
✅ Content-Type: image/jpeg
```

### 2. Direct S3 Access Blocked

```bash
# Test: Direct S3 access returns 403
$ curl -I https://cityscroll-public-uploads.s3.us-east-1.amazonaws.com/profiles/test-avatar.jpg

Expected:
✅ HTTP/1.1 403 Forbidden
✅ Message: Access Denied
```

### 3. No IPv6 Warnings

```bash
# Test: Start dev server, no warnings
$ npm run dev

Expected Terminal Output:
✅ No "⨯ upstream image resolved to private ip" warnings
✅ Images load normally
```

### 4. KYC Presigned URLs Work

```typescript
// Test: Upload KYC document
const response = await fetch('/api/kyc/upload', {
  method: 'POST',
  headers: { 
    'Authorization': `Bearer ${token}`,
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({ 
    filename: 'test-document.pdf',
    contentType: 'application/pdf',
  }),
});

const { presignedUrl, fields } = await response.json();

// Upload to presigned URL
const formData = new FormData();
Object.entries(fields).forEach(([key, value]) => {
  formData.append(key, value as string);
});
formData.append('file', file);

const uploadResponse = await fetch(presignedUrl, {
  method: 'POST',
  body: formData,
});

Expected:
✅ 204 No Content (successful upload)
✅ Document appears in admin KYC dashboard
```

```typescript
// Test: View KYC document (authorized)
const response = await fetch(`/api/kyc/document/${documentId}`, {
  headers: { 'Authorization': `Bearer ${token}` },
});

const { signedUrl } = await response.json();

// Access document via presigned URL
const docResponse = await fetch(signedUrl);

Expected:
✅ 200 OK
✅ Document loads correctly
✅ URL expires after 1 hour
```

```typescript
// Test: View KYC document (unauthorized)
const response = await fetch(`/api/kyc/document/${otherVendorDocId}`, {
  headers: { 'Authorization': `Bearer ${myToken}` },
});

Expected:
✅ 403 Forbidden
✅ Error: "Not authorized to view this document"
```

### 5. Cache Behavior

```bash
# Test: First request (cache miss)
$ curl -I https://d1k456vd5gtsn4.cloudfront.net/profiles/avatar.jpg
# x-cache: Miss from cloudfront

# Test: Second request (cache hit)
$ curl -I https://d1k456vd5gtsn4.cloudfront.net/profiles/avatar.jpg
# x-cache: Hit from cloudfront

Expected:
✅ First request: Miss (slower ~200ms)
✅ Subsequent requests: Hit (faster ~20-50ms)
```

### 6. KYC URLs NOT Transformed

```typescript
// Test: KYC URLs remain as presigned S3 URLs
const kycUrl = 'https://cityscroll-kyc-private.s3.us-east-1.amazonaws.com/doc.pdf?X-Amz-Signature=...';
const transformed = transformToCloudFrontUrl(kycUrl);

Expected:
✅ transformed === kycUrl (unchanged)
✅ KYC URLs never go through CloudFront
```

---

## Security Checklist

### Public Bucket (cityscroll-public-uploads)
- [x] Bucket is private (public access blocked)
- [x] CloudFront OAC configured
- [x] Bucket policy allows only CloudFront service principal
- [x] Direct S3 access returns 403
- [x] Images load via CloudFront only

### KYC Bucket (cityscroll-kyc-private)
- [x] Bucket is fully private
- [x] No CloudFront access (by design)
- [x] Presigned URLs only (time-limited)
- [x] Authorization check before URL generation
- [x] Audit logging (recommended: implement)
- [ ] One-time use tokens (optional enhancement)
- [ ] SSE-KMS encryption (optional for compliance)

### Application Code
- [x] `transformToCloudFrontUrl()` excludes KYC bucket
- [x] KYC upload requires authentication
- [x] KYC view requires authorization (vendorId match or admin)
- [x] Presigned URLs have short expiration (5 min upload, 1 hour view)
- [ ] Rate limiting on presigned URL generation (recommended)
- [ ] Audit log table for compliance (recommended)

---

## Common Issues & Fixes

### Issue: Images not loading from CloudFront
**Check:**
```bash
echo $NEXT_PUBLIC_CDN_DOMAIN
# Should output: d1k456vd5gtsn4.cloudfront.net
```

**Fix:**
```bash
# Add to .env.local
NEXT_PUBLIC_CDN_DOMAIN=d1k456vd5gtsn4.cloudfront.net

# Restart server
npm run dev
```

### Issue: Still seeing IPv6 warnings
**Check Network Tab:**
- Images loading from CloudFront? (should be d1k456vd5gtsn4.cloudfront.net)
- Images loading from S3? (should NOT be s3.us-east-1.amazonaws.com)

**Fix:**
```bash
# Clear Next.js cache
rm -rf .next

# Restart
npm run dev
```

### Issue: KYC documents return 403
**Common causes:**
1. Presigned URL expired (check timestamp)
2. User not authorized (check vendorId)
3. IAM permissions missing on app-file-uploader user

**Fix:**
```typescript
// Check IAM policy includes:
{
  "Effect": "Allow",
  "Action": [
    "s3:GetObject",
    "s3:PutObject"
  ],
  "Resource": "arn:aws:s3:::cityscroll-kyc-private/*"
}
```

### Issue: CloudFront returns 403
**Check:**
1. S3 bucket policy allows CloudFront
2. CloudFront distribution deployed (Status: Enabled)
3. File exists in S3

**Fix:**
```bash
# Test file exists in S3
aws s3 ls s3://cityscroll-public-uploads/profiles/

# Check CloudFront distribution status
aws cloudfront get-distribution --id E1234567890ABC
```

---

## Rollback Plan

### Immediate Rollback (2 minutes)

**Step 1: Remove CloudFront env var**
```bash
# .env.local
# Comment out or remove:
# NEXT_PUBLIC_CDN_DOMAIN=d1k456vd5gtsn4.cloudfront.net
```

**Step 2: Restart application**
```bash
npm run dev
# Or in production:
# Redeploy with updated env vars
```

**Step 3: Verify**
```bash
# Images should now load directly from S3
# (IPv6 warnings will return, but app works)
```

### Full Rollback (30 minutes)

**Step 1: Update S3 bucket policy**
```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "PublicRead",
      "Effect": "Allow",
      "Principal": "*",
      "Action": "s3:GetObject",
      "Resource": "arn:aws:s3:::cityscroll-public-uploads/*"
    }
  ]
}
```

**Step 2: Apply policy**
```bash
aws s3api put-bucket-policy \
  --bucket cityscroll-public-uploads \
  --policy file://public-bucket-policy.json
```

**Step 3: Test direct S3 access**
```bash
curl -I https://cityscroll-public-uploads.s3.us-east-1.amazonaws.com/test.jpg
# Should return 200 OK
```

**Step 4: Update next.config.ts (optional)**
```typescript
// Permanently remove CloudFront patterns
// Only keep S3 patterns
```

---

## Compliance Notes

### GDPR/Data Privacy
- KYC documents contain PII (Personally Identifiable Information)
- Presigned URLs provide audit trail (who accessed what, when)
- Consider implementing:
  - Access logs to database
  - Retention policy (auto-delete after X years)
  - Data Subject Access Request (DSAR) support

### SOC 2 / ISO 27001
- Audit logging required for sensitive document access
- Encryption at rest recommended (S3 SSE-KMS)
- Regular access reviews (who has KYC viewing permissions)

### Implementation:
```typescript
// app/api/kyc/audit-log/route.ts
export async function GET(request: Request) {
  // Admin only
  if (user.userType !== 'admin') {
    return Response.json({ error: 'Unauthorized' }, { status: 403 });
  }

  const logs = await AuditLog.find({ action: 'KYC_VIEW' })
    .sort({ timestamp: -1 })
    .limit(1000);

  return Response.json({ logs });
}
```

---

## Success Criteria

✅ **Production Ready When:**
- All tests pass (checklist completed)
- No IPv6 warnings in production logs
- CloudFront cache hit ratio >80% (after 24 hours)
- KYC upload/view working for all users
- Audit logging implemented (recommended)
- Team trained on rollback procedure

---

## Support

For issues:
1. Check CloudFront distribution status (AWS Console)
2. Verify S3 bucket policies
3. Test presigned URLs with curl
4. Review server logs for authorization errors
5. Check IAM permissions on app-file-uploader user
