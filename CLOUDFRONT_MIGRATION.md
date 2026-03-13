# CloudFront Migration Guide

## Overview

This guide helps you migrate from direct S3 access to CloudFront CDN, eliminating Next.js IPv6/DNS64 warnings and improving performance.

---

## Why CloudFront Solves the Problem

### The Issue
```
⨯ upstream image resolved to private ip ["64:ff9b::305:1119",...]
```

**Root Cause:**
- Direct S3 URLs resolve through DNS64/NAT64 translation (IPv6)
- Next.js 16 flags IPv6 addresses starting with `64:ff9b::` as "private"
- These are actually public AWS addresses, but trigger security warnings

**CloudFront Solution:**
- CloudFront uses AWS's global edge network with stable IP addresses
- No DNS64 translation needed
- Next.js recognizes CloudFront as a trusted CDN
- **Result: Zero warnings** ✅

---

## Architecture Comparison

### Before (Direct S3)
```
Next.js App → S3 Bucket (IPv6 DNS64) → [⚠️ Private IP Warning]
```

### After (CloudFront)
```
Next.js App → CloudFront Edge (Global CDN) → S3 Origin (Private, via OAC)
```

**Benefits:**
- ✅ No DNS64 warnings
- ✅ Faster image loading (edge caching)
- ✅ Lower S3 data transfer costs (CloudFront is cheaper)
- ✅ Secure (S3 is private, only CloudFront can access)
- ✅ Supports signed URLs for private content

---

## Step-by-Step Migration

### Phase 1: AWS Setup (30 minutes)
1. Follow [aws-cloudfront-setup.md](./aws-cloudfront-setup.md)
2. Create CloudFront distribution
3. Configure Origin Access Control (OAC)
4. Update S3 bucket policies
5. Test CloudFront domain

**Output:** CloudFront domain (e.g., `d1a2b3c4d5e6f7.cloudfront.net`)

---

### Phase 2: Code Integration (15 minutes)

#### 2.1 Update Environment Variables

Add to `.env.local`:
```env
NEXT_PUBLIC_CDN_DOMAIN=d1a2b3c4d5e6f7.cloudfront.net
```

#### 2.2 Update Image Upload Code

**Before:**
```typescript
const imageUrl = `https://cityscroll-public-uploads.s3.us-east-1.amazonaws.com/profiles/${filename}`;
```

**After:**
```typescript
import { transformToCloudFrontUrl } from '@/lib/cloudfront-utils';

const s3Url = `https://cityscroll-public-uploads.s3.us-east-1.amazonaws.com/profiles/${filename}`;
const imageUrl = transformToCloudFrontUrl(s3Url);
// Returns: https://d1a2b3c4d5e6f7.cloudfront.net/profiles/${filename}
```

#### 2.3 Update Image Components

**Option A: Automatic transformation (Recommended)**
```tsx
import Image from 'next/image';
import { getImageSrc } from '@/lib/cloudfront-utils';

export function UserAvatar({ user }: { user: User }) {
  return (
    <Image
      src={getImageSrc(user.profileImage)} // Automatically converts S3 → CloudFront
      width={100}
      height={100}
      alt={user.name}
    />
  );
}
```

**Option B: Direct usage (if URL is already CloudFront)**
```tsx
<Image
  src={user.profileImage} // Already a CloudFront URL from upload
  width={100}
  height={100}
  alt={user.name}
/>
```

---

### Phase 3: Database Migration (Optional, for existing URLs)

If you have existing S3 URLs in your database, you have two options:

**Option 1: Transform on-the-fly (Recommended)**
```typescript
// No database changes needed
// Use getImageSrc() utility everywhere
const displayUrl = getImageSrc(user.profileImage);
```

**Option 2: Migrate database URLs**
```typescript
// One-time migration script
import { transformToCloudFrontUrl } from '@/lib/cloudfront-utils';

async function migrateUrls() {
  const users = await User.find({
    profileImage: { $regex: /s3\.us-east-1\.amazonaws\.com/ }
  });

  for (const user of users) {
    user.profileImage = transformToCloudFrontUrl(user.profileImage);
    await user.save();
  }
  
  console.log(`Migrated ${users.length} user profile images`);
}
```

---

### Phase 4: Testing (10 minutes)

#### 4.1 Test Image Loading
```bash
# Open browser console and check:
# Network tab → Images → Look for CloudFront domain
# Should see: d1a2b3c4d5e6f7.cloudfront.net

# Check for cache hits:
# Response Headers should include:
# x-cache: Hit from cloudfront
```

#### 4.2 Test Direct S3 Access (Should Fail)
```bash
curl -I https://cityscroll-public-uploads.s3.us-east-1.amazonaws.com/profiles/test.jpg
# Expected: 403 Forbidden (Good! S3 is now private)

curl -I https://d1a2b3c4d5e6f7.cloudfront.net/profiles/test.jpg
# Expected: 200 OK (Good! CloudFront works)
```

#### 4.3 Verify No Warnings
```bash
npm run dev
# Check terminal - should see NO warnings like:
# ⨯ upstream image resolved to private ip
```

---

## Code Examples

### Example 1: Profile Image Upload

```typescript
// app/api/user/upload-avatar/route.ts
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { transformToCloudFrontUrl } from '@/lib/cloudfront-utils';

export async function POST(request: Request) {
  // ... file validation ...

  const s3Key = `profiles/${userId}/${Date.now()}-${filename}`;
  
  // Upload to S3
  await s3Client.send(new PutObjectCommand({
    Bucket: process.env.AWS_S3_BUCKET_NAME,
    Key: s3Key,
    Body: fileBuffer,
    ContentType: file.type,
  }));

  // Generate S3 URL
  const s3Url = `https://${process.env.AWS_S3_BUCKET_NAME}.s3.${process.env.AWS_REGION}.amazonaws.com/${s3Key}`;
  
  // Transform to CloudFront URL
  const cdnUrl = transformToCloudFrontUrl(s3Url);

  // Save CDN URL to database
  await User.findByIdAndUpdate(userId, {
    profileImage: cdnUrl, // Saves CloudFront URL
  });

  return Response.json({ 
    success: true, 
    imageUrl: cdnUrl 
  });
}
```

### Example 2: Display User Avatar

```tsx
// components/UserAvatar.tsx
import Image from 'next/image';
import { getImageSrc } from '@/lib/cloudfront-utils';

interface UserAvatarProps {
  user: {
    profileImage?: string | null;
    firstName: string;
    lastName: string;
  };
  size?: number;
}

export function UserAvatar({ user, size = 40 }: UserAvatarProps) {
  const avatarSrc = getImageSrc(user.profileImage);
  
  return (
    <div className="relative">
      <Image
        src={avatarSrc}
        width={size}
        height={size}
        alt={`${user.firstName} ${user.lastName}`}
        className="rounded-full object-cover"
        // CloudFront handles caching automatically
        unoptimized={false} // Enable Next.js optimization
      />
    </div>
  );
}
```

### Example 3: KYC Document (Private Content)

```typescript
// app/api/kyc/document/route.ts
import { transformToCloudFrontUrl } from '@/lib/cloudfront-utils';

export async function POST(request: Request) {
  // Upload KYC document to private bucket
  const s3Key = `kyc-documents/${vendorId}/${Date.now()}-${filename}`;
  
  await s3Client.send(new PutObjectCommand({
    Bucket: process.env.AWS_KYC_BUCKET_NAME, // Private bucket
    Key: s3Key,
    Body: fileBuffer,
  }));

  const s3Url = `https://${process.env.AWS_KYC_BUCKET_NAME}.s3.${process.env.AWS_REGION}.amazonaws.com/${s3Key}`;
  
  // Transform to CloudFront URL (adds /kyc prefix)
  const cdnUrl = transformToCloudFrontUrl(s3Url);
  // Result: https://d1a2b3c4d5e6f7.cloudfront.net/kyc/kyc-documents/...

  return Response.json({ 
    success: true, 
    documentUrl: cdnUrl 
  });
}
```

### Example 4: Bulk URL Transformation

```typescript
// Transform multiple URLs at once
import { transformUrlsBatch } from '@/lib/cloudfront-utils';

const salons = await Salon.find({});

const salonsWithCdnUrls = salons.map(salon => ({
  ...salon.toObject(),
  images: transformUrlsBatch(salon.images), // Convert all image URLs
  logo: transformToCloudFrontUrl(salon.logo),
}));
```

---

## Performance Impact

### Before CloudFront (Direct S3)
```
TTFB (Time to First Byte): ~200-400ms
Cache: None (every request hits S3)
Data Transfer Cost: $0.09/GB
Warning: IPv6 private IP warnings ⚠️
```

### After CloudFront
```
TTFB (Time to First Byte): ~20-50ms (Edge location)
Cache: 1 year (images served from edge)
Data Transfer Cost: $0.085/GB (5% cheaper)
Warning: None ✅
```

**Improvement: 80-90% faster on cached requests**

---

## Cost Comparison

### Scenario: 100,000 image requests/month, 50 GB data transfer

**Direct S3:**
```
Requests: 100,000 × $0.0004/1000 = $0.04
Data Transfer: 50 GB × $0.09 = $4.50
Total: $4.54/month
```

**CloudFront:**
```
Requests: 100,000 × $0.01/10,000 = $0.10
Data Transfer: 50 GB × $0.085 = $4.25
Total: $4.35/month
```

**Savings: $0.19/month** (4% cheaper + massive performance gain)

---

## Rollback Plan

If you need to rollback:

1. **Remove CloudFront domain from environment:**
   ```env
   NEXT_PUBLIC_CDN_DOMAIN=
   ```

2. **Restart application**
   - `transformToCloudFrontUrl()` will return original S3 URLs
   - Images load directly from S3 again

3. **Update S3 bucket policy (if needed)**
   - Remove CloudFront-only restriction
   - Add public read access (if required)

**Note:** Your code doesn't need to change—utilities handle both modes.

---

## Troubleshooting

### Issue: Images not loading from CloudFront
**Solution:**
1. Check CloudFront distribution status (must be "Deployed")
2. Verify S3 bucket policy allows CloudFront OAC
3. Test direct CloudFront URL: `https://YOUR-DOMAIN.cloudfront.net/test.jpg`

### Issue: Still seeing IPv6 warnings
**Solution:**
1. Verify `NEXT_PUBLIC_CDN_DOMAIN` is set correctly
2. Check images are using CloudFront domain in Network tab
3. Clear `.next` cache: `rm -rf .next && npm run dev`

### Issue: 403 Forbidden from CloudFront
**Solution:**
1. Check S3 bucket policy has correct SourceArn
2. Verify file exists in S3
3. Check CloudFront Origin configuration

---

## Security Best Practices

- ✅ **S3 buckets are private** (no public access)
- ✅ **CloudFront uses OAC** (not legacy OAI)
- ✅ **HTTPS-only** (TLS 1.2+)
- ✅ **Signed URLs** for sensitive content (KYC documents)
- ✅ **WAF recommended** for production (DDoS protection)

---

## Next Steps

1. ✅ Complete AWS CloudFront setup
2. ✅ Add `NEXT_PUBLIC_CDN_DOMAIN` to environment
3. ✅ Update image upload code to use CloudFront URLs
4. ✅ Test in development
5. ✅ Deploy to production
6. ✅ Monitor CloudFront metrics in AWS Console
7. 📊 Consider enabling CloudFront logs for analytics

---

## Support

For issues:
1. Check AWS CloudFront documentation
2. Review CloudFront access logs
3. Test with curl to isolate problem
4. Check S3 bucket policies match CloudFront OAC

Happy caching! 🚀
