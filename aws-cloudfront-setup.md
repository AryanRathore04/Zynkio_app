# CloudFront + S3 Setup Guide

## Prerequisites
- AWS CLI configured with appropriate credentials
- Existing S3 buckets: `cityscroll-public-uploads` and `cityscroll-kyc-private`
- Admin access to AWS Console

---

## Step 1: Update S3 Bucket Policies

### 1.1 Block All Public Access (If not already done)
```bash
aws s3api put-public-access-block \
  --bucket cityscroll-public-uploads \
  --public-access-block-configuration \
    "BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true"

aws s3api put-public-access-block \
  --bucket cityscroll-kyc-private \
  --public-access-block-configuration \
    "BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true"
```

---

## Step 2: Create CloudFront Distribution

### 2.1 Via AWS Console (Recommended for First Time)

1. **Navigate to CloudFront Console**
   - Go to: https://console.aws.amazon.com/cloudfront/v3/home

2. **Create Distribution**
   - Click "Create Distribution"

3. **Origin Settings (Public Images)**
   ```
   Origin Domain: cityscroll-public-uploads.s3.us-east-1.amazonaws.com
   Origin Path: (leave empty)
   Name: cityscroll-public-uploads
   Origin Access: Origin Access Control Settings (recommended)
   ```

4. **Create Origin Access Control (OAC)**
   - Click "Create new OAC"
   - Name: `cityscroll-public-oac`
   - Signing behavior: "Sign requests (recommended)"
   - Origin type: S3
   - Click "Create"

5. **Default Cache Behavior**
   ```
   Path Pattern: Default (*)
   Compress Objects Automatically: Yes
   Viewer Protocol Policy: Redirect HTTP to HTTPS
   Allowed HTTP Methods: GET, HEAD, OPTIONS
   Cache Key and Origin Requests: CachingOptimized
   ```

6. **Settings**
   ```
   Price Class: Use Only North America and Europe (or adjust based on your users)
   Alternate Domain Names (CNAMEs): cdn.cityscroll.com (optional, requires SSL cert)
   Custom SSL Certificate: (if using custom domain)
   Supported HTTP Versions: HTTP/2, HTTP/3
   Default Root Object: (leave empty)
   Standard Logging: Off (or configure if needed)
   IPv6: On
   ```

7. **Create Distribution**
   - Click "Create Distribution"
   - **IMPORTANT**: Copy the Distribution ID (e.g., `E1234EXAMPLE`)

### 2.2 Update S3 Bucket Policy (Required after OAC creation)

After creating the distribution, CloudFront will show a banner:
> "The S3 bucket policy needs to be updated"

**Copy the suggested policy** or use this template:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "AllowCloudFrontServicePrincipal",
      "Effect": "Allow",
      "Principal": {
        "Service": "cloudfront.amazonaws.com"
      },
      "Action": "s3:GetObject",
      "Resource": "arn:aws:s3:::cityscroll-public-uploads/*",
      "Condition": {
        "StringEquals": {
          "AWS:SourceArn": "arn:aws:cloudfront::YOUR_ACCOUNT_ID:distribution/YOUR_DISTRIBUTION_ID"
        }
      }
    }
  ]
}
```

Apply to bucket:
```bash
# Save policy to file: public-bucket-policy.json
# Replace YOUR_ACCOUNT_ID and YOUR_DISTRIBUTION_ID

aws s3api put-bucket-policy \
  --bucket cityscroll-public-uploads \
  --policy file://public-bucket-policy.json
```

---

## Step 3: Add Second Origin for KYC Bucket

1. **In CloudFront Console**
   - Select your distribution
   - Go to "Origins" tab
   - Click "Create Origin"

2. **Origin Settings (KYC Private)**
   ```
   Origin Domain: cityscroll-kyc-private.s3.us-east-1.amazonaws.com
   Origin Path: (leave empty)
   Name: cityscroll-kyc-private
   Origin Access: Origin Access Control Settings
   ```

3. **Select Existing OAC** (or create new)
   - Use the same OAC: `cityscroll-public-oac`
   - Click "Create Origin"

4. **Update KYC Bucket Policy**

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "AllowCloudFrontServicePrincipal",
      "Effect": "Allow",
      "Principal": {
        "Service": "cloudfront.amazonaws.com"
      },
      "Action": "s3:GetObject",
      "Resource": "arn:aws:s3:::cityscroll-kyc-private/*",
      "Condition": {
        "StringEquals": {
          "AWS:SourceArn": "arn:aws:cloudfront::YOUR_ACCOUNT_ID:distribution/YOUR_DISTRIBUTION_ID"
        }
      }
    }
  ]
}
```

Apply:
```bash
aws s3api put-bucket-policy \
  --bucket cityscroll-kyc-private \
  --policy file://kyc-bucket-policy.json
```

---

## Step 4: Create Cache Behavior for KYC Path

1. **In CloudFront Console**
   - Select your distribution
   - Go to "Behaviors" tab
   - Click "Create Behavior"

2. **Behavior Settings**
   ```
   Path Pattern: /kyc/*
   Origin: cityscroll-kyc-private
   Viewer Protocol Policy: Redirect HTTP to HTTPS
   Allowed HTTP Methods: GET, HEAD, OPTIONS
   Cache Policy: CachingOptimized
   Compress Objects: Yes
   ```

3. **For Signed URLs Support (Optional, for future use)**
   - Under "Restrict Viewer Access": Yes
   - Trusted Key Groups: Create a trusted key group
   - Or use Trusted Signer: Self (for signed URLs)

4. **Save Behavior**

---

## Step 5: Wait for Deployment

- Distribution Status: "Deploying" → "Enabled" (5-15 minutes)
- Copy your **CloudFront Domain Name**: `d111111abcdef8.cloudfront.net`

---

## Step 6: Test the Setup

```bash
# Test public image
curl -I https://d111111abcdef8.cloudfront.net/profiles/test-image.png

# Should return:
# HTTP/2 200
# x-cache: Hit from cloudfront (or Miss from cloudfront on first request)

# Test that direct S3 access is blocked
curl -I https://cityscroll-public-uploads.s3.us-east-1.amazonaws.com/profiles/test-image.png
# Should return: 403 Forbidden
```

---

## Step 7: Update Environment Variables

Add to your `.env.local`:

```env
# CloudFront Distribution Domain
NEXT_PUBLIC_CDN_DOMAIN=d111111abcdef8.cloudfront.net

# Or if using custom domain:
# NEXT_PUBLIC_CDN_DOMAIN=cdn.cityscroll.com

# Keep S3 bucket names for upload operations
AWS_S3_BUCKET_NAME=cityscroll-public-uploads
AWS_KYC_BUCKET_NAME=cityscroll-kyc-private
```

---

## Optional: Custom Domain Setup

If you want `cdn.cityscroll.com` instead of CloudFront's default domain:

1. **Request SSL Certificate** (ACM in us-east-1)
   ```bash
   aws acm request-certificate \
     --domain-name cdn.cityscroll.com \
     --validation-method DNS \
     --region us-east-1
   ```

2. **Validate Certificate** (Add DNS records shown in ACM)

3. **Update CloudFront Distribution**
   - Add Alternate Domain Name (CNAME): `cdn.cityscroll.com`
   - Select Custom SSL Certificate: Your ACM certificate

4. **Add DNS Record** (Route 53 or your DNS provider)
   ```
   Type: CNAME
   Name: cdn
   Value: d111111abcdef8.cloudfront.net
   ```

---

## Monitoring & Troubleshooting

### Check CloudFront Metrics
```bash
aws cloudwatch get-metric-statistics \
  --namespace AWS/CloudFront \
  --metric-name Requests \
  --dimensions Name=DistributionId,Value=YOUR_DISTRIBUTION_ID \
  --start-time 2024-01-01T00:00:00Z \
  --end-time 2024-01-01T23:59:59Z \
  --period 3600 \
  --statistics Sum
```

### View CloudFront Logs (Optional)
Enable Standard Logging in CloudFront settings to track all requests.

---

## Cost Estimate

**Assumptions:**
- 10,000 requests/day
- 500 MB data transfer/day
- US/Europe regions

**Monthly Cost:**
- Data Transfer: ~$1.20 (15 GB × $0.085/GB)
- HTTP/HTTPS Requests: ~$0.30 (300K requests × $0.01/10K)
- **Total: ~$1.50/month**

*Plus S3 storage costs (typically $0.023/GB)*

---

## Security Checklist

- [✓] S3 buckets block all public access
- [✓] CloudFront uses OAC (not legacy OAI)
- [✓] HTTPS-only (TLS 1.2+)
- [✓] Origin access via service principal with SourceArn condition
- [✓] No direct S3 access possible
- [✓] Cache headers prevent stale content (1-year TTL for immutable images)

---

## Next Steps

1. Complete AWS setup above
2. Update `next.config.ts` (see main implementation)
3. Update image upload code to use new URLs
4. Test thoroughly in staging environment
5. Deploy to production
