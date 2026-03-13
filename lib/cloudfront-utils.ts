/**
 * CloudFront Image URL Utilities (Production)
 * 
 * S3 Buckets and CloudFront domain configured via environment variables.
 */

const CDN_DOMAIN = process.env.NEXT_PUBLIC_CDN_DOMAIN || '';
const USE_CLOUDFRONT = Boolean(CDN_DOMAIN);

// SECURITY: Read bucket names from environment variables, not hardcoded
const S3_PUBLIC_BUCKET_NAME = process.env.AWS_S3_BUCKET_NAME || 'cityscroll-public-uploads';
const S3_PUBLIC_BUCKET = `${S3_PUBLIC_BUCKET_NAME}.s3.${process.env.AWS_REGION || 'us-east-1'}.amazonaws.com`;
const S3_PATH_STYLE_DOMAIN = `s3.${process.env.AWS_REGION || 'us-east-1'}.amazonaws.com`;

// KYC bucket should NEVER be transformed to CloudFront (uses presigned URLs only)
const S3_KYC_BUCKET_NAME = process.env.AWS_KYC_BUCKET_NAME || 'cityscroll-kyc-private';
const S3_KYC_BUCKET = `${S3_KYC_BUCKET_NAME}.s3.${process.env.AWS_REGION || 'us-east-1'}.amazonaws.com`;

/**
 * Transform S3 URL to CloudFront URL
 * 
 * SECURITY: Only transforms public bucket URLs. KYC bucket URLs are left as-is
 * (they must use presigned URLs for access control).
 * 
 * @example
 * transformToCloudFrontUrl('https://cityscroll-public-uploads.s3.us-east-1.amazonaws.com/profiles/avatar.jpg')
 * // Returns: 'https://d1k456vd5gtsn4.cloudfront.net/profiles/avatar.jpg'
 * 
 * @example
 * transformToCloudFrontUrl('https://cityscroll-kyc-private.s3.us-east-1.amazonaws.com/doc.pdf')
 * // Returns: (unchanged - KYC uses presigned URLs)
 * 
 * @param s3Url - S3 URL to transform
 * @returns CloudFront URL or original URL
 */
export function transformToCloudFrontUrl(s3Url: string | null | undefined): string {
  // Handle null/undefined
  if (!s3Url) return '';
  
  // If CloudFront is not configured, return original URL
  if (!USE_CLOUDFRONT) {
    return s3Url;
  }

  // If URL is already a CloudFront URL, return as-is
  if (s3Url.includes(CDN_DOMAIN)) {
    return s3Url;
  }

  // SECURITY: Never transform KYC bucket URLs (they use presigned URLs)
  if (s3Url.includes(S3_KYC_BUCKET) || s3Url.includes(S3_KYC_BUCKET_NAME)) {
    return s3Url;
  }

  try {
    const url = new URL(s3Url);

    // Handle public bucket (bucket-style URL)
    // https://cityscroll-public-uploads.s3.us-east-1.amazonaws.com/profiles/avatar.jpg
    if (url.hostname === S3_PUBLIC_BUCKET) {
      return `https://${CDN_DOMAIN}${url.pathname}`;
    }

    // Handle path-style URLs
    // https://s3.us-east-1.amazonaws.com/cityscroll-public-uploads/profiles/avatar.jpg
    if (url.hostname === S3_PATH_STYLE_DOMAIN) {
      const pathParts = url.pathname.split('/').filter(Boolean);
      
      if (pathParts[0] === S3_PUBLIC_BUCKET_NAME) {
        const path = '/' + pathParts.slice(1).join('/');
        return `https://${CDN_DOMAIN}${path}`;
      }
    }

    // If URL doesn't match known patterns, return original
    return s3Url;
  } catch (error) {
    // Invalid URL, return original
    console.warn('[transformToCloudFrontUrl] Invalid URL:', s3Url);
    return s3Url;
  }
}

/**
 * Helper for Image component src prop
 * Automatically transforms public S3 URLs to CloudFront
 * 
 * @example
 * <Image src={getImageSrc(user.profileImage)} width={100} height={100} alt="Profile" />
 */
export function getImageSrc(url: string | null | undefined): string {
  if (!url) return '/placeholder.png';
  return transformToCloudFrontUrl(url);
}

/**
 * Check if CloudFront is configured
 */
export function isCloudFrontEnabled(): boolean {
  return USE_CLOUDFRONT;
}

/**
 * Get the CDN domain
 */
export function getCdnDomain(): string {
  return CDN_DOMAIN;
}

/**
 * Transform multiple URLs in bulk
 */
export function transformUrlsBatch(urls: (string | null | undefined)[]): string[] {
  return urls.map(transformToCloudFrontUrl).filter((url): url is string => Boolean(url));
}


/**
 * Generate signed URL for CloudFront (for private/KYC content)
 * 
 * NOTE: This requires CloudFront Key Pairs and should be done server-side.
 * This is a placeholder for future implementation.
 * 
 * Server-side implementation needed:
 * 1. Create CloudFront Key Pair in AWS Console
 * 2. Store private key in environment variable
 * 3. Use AWS SDK to sign URLs
 * 
 * @see https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/private-content-signed-urls.html
 */
export async function getSignedCloudFrontUrl(
  path: string,
  expirationMinutes: number = 60
): Promise<string> {
  // This should be implemented server-side
  // Call your API endpoint that signs URLs
  
  const response = await fetch('/api/cdn/sign-url', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ path, expirationMinutes }),
  });

  if (!response.ok) {
    throw new Error('Failed to generate signed URL');
  }

  const { signedUrl } = await response.json();
  return signedUrl;
}
