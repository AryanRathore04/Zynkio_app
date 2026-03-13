# CloudFront Implementation Checklist

Use this checklist to track your CloudFront setup progress.

---

## Phase 1: AWS Infrastructure (30 min)

### CloudFront Distribution Setup
- [ ] Open AWS CloudFront Console
- [ ] Click "Create Distribution"
- [ ] Set Origin Domain: `cityscroll-public-uploads.s3.us-east-1.amazonaws.com`
- [ ] Create Origin Access Control (OAC): `cityscroll-public-oac`
- [ ] Set Viewer Protocol Policy: "Redirect HTTP to HTTPS"
- [ ] Enable Compress Objects Automatically
- [ ] Set Price Class (e.g., North America + Europe)
- [ ] (Optional) Add Custom Domain Name (requires ACM certificate)
- [ ] Click "Create Distribution"
- [ ] Copy Distribution ID: `_________________`
- [ ] Copy CloudFront Domain: `_________________`
- [ ] Wait for Status: Deploying → **Enabled** (⏱️ 15 min)

### S3 Bucket Policy (Public Uploads)
- [ ] Copy suggested policy from CloudFront banner
- [ ] Update `YOUR_ACCOUNT_ID` with your AWS account ID
- [ ] Update `YOUR_DISTRIBUTION_ID` with copied ID above
- [ ] Apply to bucket: `cityscroll-public-uploads`
- [ ] Test: Direct S3 URL should return **403 Forbidden** ✅

### Add Second Origin (KYC Bucket)
- [ ] In CloudFront Console → Origins tab
- [ ] Click "Create Origin"
- [ ] Set Origin Domain: `cityscroll-kyc-private.s3.us-east-1.amazonaws.com`
- [ ] Use existing OAC: `cityscroll-public-oac`
- [ ] Click "Create Origin"

### S3 Bucket Policy (KYC Private)
- [ ] Copy same policy template
- [ ] Update bucket name to `cityscroll-kyc-private`
- [ ] Apply to KYC bucket
- [ ] Test: Direct S3 URL should return **403 Forbidden** ✅

### Cache Behavior for KYC Path
- [ ] In CloudFront Console → Behaviors tab
- [ ] Click "Create Behavior"
- [ ] Set Path Pattern: `/kyc/*`
- [ ] Set Origin: `cityscroll-kyc-private`
- [ ] Set Viewer Protocol Policy: "Redirect HTTP to HTTPS"
- [ ] Enable Compress Objects
- [ ] Click "Create Behavior"
- [ ] Verify Priority: `/kyc/*` should be **Priority 0**

---

## Phase 2: Application Configuration (15 min)

### Environment Variables
- [ ] Copy CloudFront domain from Phase 1
- [ ] Add to `.env.local`:
  ```env
  NEXT_PUBLIC_CDN_DOMAIN=d123456abcdef.cloudfront.net
  ```
- [ ] Add to `.env.production` (if separate file)
- [ ] **Never commit** CloudFront domain to git (use env vars)

### Code Verification
- [ ] Verify `next.config.ts` updated (already done ✅)
- [ ] Verify `lib/cloudfront-utils.ts` exists (already done ✅)
- [ ] Verify `.env.example` updated (already done ✅)

---

## Phase 3: Code Integration (20 min)

### Update Image Upload Endpoints
- [ ] Find all S3 upload functions
  ```bash
  grep -r "s3Client.send" --include="*.ts" app/
  ```
- [ ] For each upload function:
  - [ ] Import: `import { transformToCloudFrontUrl } from '@/lib/cloudfront-utils';`
  - [ ] After S3 upload, transform URL:
    ```typescript
    const s3Url = `https://${bucket}.s3.${region}.amazonaws.com/${key}`;
    const cdnUrl = transformToCloudFrontUrl(s3Url);
    // Save cdnUrl to database
    ```

**Common Files to Update:**
- [ ] `app/api/user/upload-avatar/route.ts`
- [ ] `app/api/vendor/upload-logo/route.ts`
- [ ] `app/api/salon/upload-images/route.ts`
- [ ] `app/api/kyc/upload/route.ts`

### Update Image Display Components
- [ ] Find all Image components with S3 URLs
  ```bash
  grep -r "s3.us-east-1.amazonaws.com" --include="*.tsx" components/
  ```
- [ ] For each component:
  - [ ] Import: `import { getImageSrc } from '@/lib/cloudfront-utils';`
  - [ ] Wrap src: `src={getImageSrc(user.profileImage)}`

**Common Files to Update:**
- [ ] `components/UserAvatar.tsx`
- [ ] `components/VendorCard.tsx`
- [ ] `components/SalonCard.tsx`
- [ ] `app/profile/page.tsx`

---

## Phase 4: Testing (15 min)

### Local Development Testing
- [ ] Clear Next.js cache: `rm -rf .next`
- [ ] Start dev server: `npm run dev`
- [ ] Open browser DevTools → Network tab
- [ ] Navigate to page with images
- [ ] Verify images load from CloudFront domain ✅
- [ ] Check Response Headers:
  - [ ] `x-cache: Miss from cloudfront` (first request)
  - [ ] `x-cache: Hit from cloudfront` (subsequent requests)
- [ ] Check Terminal: **NO IPv6 warnings** ✅

### Upload Testing
- [ ] Test image upload (e.g., profile picture)
- [ ] Verify URL saved to database is CloudFront URL
- [ ] Verify image displays correctly
- [ ] Check Network tab: Image loads from CloudFront

### Fallback Testing (Development Mode)
- [ ] Remove `NEXT_PUBLIC_CDN_DOMAIN` from `.env.local`
- [ ] Restart server
- [ ] Verify images still load (from S3 directly)
- [ ] Check Terminal: IPv6 warnings appear ⚠️
- [ ] Restore `NEXT_PUBLIC_CDN_DOMAIN`

### Security Testing
- [ ] Try accessing S3 directly: `https://bucket.s3.amazonaws.com/key`
- [ ] Expected: **403 Forbidden** ✅
- [ ] Try accessing via CloudFront: `https://d123.cloudfront.net/key`
- [ ] Expected: **200 OK** ✅

---

## Phase 5: Staging Deployment (30 min)

### Deploy to Staging Environment
- [ ] Add `NEXT_PUBLIC_CDN_DOMAIN` to staging environment variables
- [ ] Deploy application
- [ ] Wait for deployment to complete
- [ ] Test staging URL

### Staging Verification
- [ ] Open staging site
- [ ] Test user profile images
- [ ] Test vendor/salon images
- [ ] Test KYC document access (if applicable)
- [ ] Check browser console: No errors
- [ ] Check CloudFront metrics (AWS Console):
  - [ ] Requests > 0
  - [ ] Data Transfer > 0 MB
  - [ ] Error Rate < 1%

### Performance Testing
- [ ] Use Lighthouse (Chrome DevTools)
- [ ] Check "Largest Contentful Paint" (LCP)
- [ ] Expected: Faster load times ✅
- [ ] Use WebPageTest.org
- [ ] Compare before/after CloudFront
- [ ] Expected: Lower TTFB ✅

---

## Phase 6: Production Deployment (15 min)

### Pre-Production Checklist
- [ ] All staging tests passed ✅
- [ ] Team reviewed changes
- [ ] CloudFront distribution fully deployed
- [ ] Backup database (before changes)
- [ ] Document rollback plan

### Production Deploy
- [ ] Add `NEXT_PUBLIC_CDN_DOMAIN` to production environment
- [ ] Deploy application
- [ ] Monitor deployment logs
- [ ] Wait for deployment to complete

### Production Verification
- [ ] Open production site
- [ ] Test critical user flows:
  - [ ] User signup with profile image
  - [ ] Vendor dashboard with images
  - [ ] Salon listing page
  - [ ] Image upload/display
- [ ] Check production logs: No errors
- [ ] Monitor for 30 minutes after deploy

---

## Phase 7: Post-Deployment (Ongoing)

### Monitoring Setup
- [ ] Set up CloudWatch Alarms:
  - [ ] HighErrorRate (5xxErrorRate > 5%)
  - [ ] LowCacheHitRatio (CacheHitRate < 50%)
- [ ] Set up AWS Budget Alert:
  - [ ] CloudFront cost > $10/month
- [ ] Add CloudFront metrics to dashboard (if exists)

### Performance Monitoring (First Week)
- [ ] Day 1: Check CloudFront metrics
  - [ ] Requests: _____ (record baseline)
  - [ ] Cache Hit Ratio: _____ % (should be >80%)
  - [ ] Error Rate: _____ % (should be <1%)
- [ ] Day 3: Review error logs
- [ ] Day 7: Compare performance metrics
  - [ ] Page load time: Before _____ → After _____
  - [ ] TTFB: Before _____ → After _____

### Cost Monitoring (First Month)
- [ ] Week 1: Check AWS bill (CloudFront costs)
  - [ ] Requests: _____
  - [ ] Data Transfer: _____ GB
  - [ ] Cost: $_____ 
- [ ] Week 4: Review monthly costs
  - [ ] Total CloudFront cost: $_____
  - [ ] Compare to direct S3: $_____ (expected savings)

---

## Phase 8: Documentation & Cleanup (15 min)

### Team Documentation
- [ ] Add CloudFront domain to team wiki/docs
- [ ] Document rollback procedure
- [ ] Update deployment guide
- [ ] Share architecture diagrams

### Code Cleanup
- [ ] Remove any hardcoded S3 URLs
- [ ] Verify all Image components use `getImageSrc()`
- [ ] Add comments for CloudFront usage
- [ ] Update README.md with CloudFront info

### Legacy Code Removal (Optional)
- [ ] Remove development-only S3 patterns from `next.config.ts`:
  ```typescript
  // After 2 weeks in production with no issues:
  // Remove the ...(process.env.NODE_ENV === "development" ? [...] : [])
  // Keep only CloudFront domain
  ```

---

## Rollback Plan (If Needed)

### Immediate Rollback (5 min)
- [ ] Remove `NEXT_PUBLIC_CDN_DOMAIN` from environment variables
- [ ] Restart application
- [ ] Images load directly from S3 (with warnings)
- [ ] Application still functional ✅

### Full Rollback (30 min)
- [ ] Revert code changes (git revert)
- [ ] Update S3 bucket policies (allow public read)
- [ ] Deploy previous version
- [ ] Delete CloudFront distribution (optional)

---

## Success Criteria

✅ **Launch Checklist:**
- No IPv6/DNS64 warnings in terminal
- Images load from CloudFront domain
- Cache hit ratio >80%
- No increase in error rates
- Page load time improved or same
- No user-reported issues after 7 days

---

## Support Resources

- AWS CloudFront Docs: https://docs.aws.amazon.com/cloudfront/
- Your Docs: `CLOUDFRONT_ARCHITECTURE.md`
- Migration Guide: `CLOUDFRONT_MIGRATION.md`
- Quick Ref: `CLOUDFRONT_QUICKREF.md`

---

## Notes & Issues

Use this space to track any issues encountered:

```
Date: ___________
Issue: 
Resolution:

Date: ___________
Issue:
Resolution:
```

---

**Status:** 
- [ ] Not Started
- [ ] In Progress
- [ ] Testing
- [ ] Production
- [ ] ✅ Complete

**Completion Date:** ___________  
**Team Sign-off:** ___________
