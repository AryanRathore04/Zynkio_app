# CloudFront Production Quick Reference

## Domain
`d1k456vd5gtsn4.cloudfront.net`

---

## Environment Setup

```bash
# Production
NEXT_PUBLIC_CDN_DOMAIN=d1k456vd5gtsn4.cloudfront.net

# Development (optional - for testing)
NEXT_PUBLIC_CDN_DOMAIN=d1k456vd5gtsn4.cloudfront.net

# Development (direct S3 - faster)
# Leave NEXT_PUBLIC_CDN_DOMAIN unset
```

---

## Code Usage

### Transform S3 URLs
```typescript
import { transformToCloudFrontUrl } from '@/lib/cloudfront-utils';

// After S3 upload
const s3Url = `https://cityscroll-public-uploads.s3.us-east-1.amazonaws.com/${key}`;
const cdnUrl = transformToCloudFrontUrl(s3Url);
// Returns: https://d1k456vd5gtsn4.cloudfront.net/${key}

// Save cdnUrl to database
```

### Display Images
```tsx
import { getImageSrc } from '@/lib/cloudfront-utils';

<Image 
  src={getImageSrc(user.profileImage)} 
  width={100} 
  height={100} 
  alt="Avatar" 
/>
```

---

## Testing

```bash
# Test CloudFront works
curl -I https://d1k456vd5gtsn4.cloudfront.net/profiles/test.jpg
# Expected: 200 OK, x-cache: Hit from cloudfront

# Test S3 blocked
curl -I https://cityscroll-public-uploads.s3.us-east-1.amazonaws.com/profiles/test.jpg
# Expected: 403 Forbidden

# Test no warnings
npm run dev
# No "⨯ upstream image resolved to private ip" warnings
```

---

## Rollback

```bash
# Remove env var, redeploy
# NEXT_PUBLIC_CDN_DOMAIN=
# Images fall back to S3 (with warnings, but works)
```

---

## Key Points

✅ Public images → CloudFront (cached, fast)
✅ KYC documents → Presigned URLs (NOT CloudFront)
✅ S3 buckets private (no direct access)
✅ No hardcoded domains (uses env var)

---

## Files

- `next.config.ts` - Image configuration
- `lib/cloudfront-utils.ts` - URL transformation
- `PRODUCTION_TESTING.md` - Full test suite
- `CLOUDFRONT_PRODUCTION_SUMMARY.md` - Complete guide
