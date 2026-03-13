/**
 * AWS S3 Service for Secure File Storage
 *
 * This service handles secure file uploads to AWS S3 with strict bucket separation:
 * - KYC documents → cityscroll-kyc-private (encrypted, private)
 * - Public assets → cityscroll-public-uploads (profiles, thumbnails, etc.)
 *
 * All KYC documents are stored with server-side encryption (AES-256).
 * Access is provided via signed URLs with limited expiration.
 */

import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

// Initialize S3 Client
const s3Client = new S3Client({
  region: process.env.AWS_REGION || "us-east-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID!,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY!,
  },
});

// Bucket configuration - EXPLICIT SEPARATION
const KYC_BUCKET = process.env.AWS_KYC_BUCKET_NAME || "";
const PUBLIC_BUCKET = process.env.AWS_S3_BUCKET_NAME || "";

// KYC document types for validation
const KYC_DOCUMENT_TYPES = [
  "governmentId",
  "businessProof",
  "bankProof",
] as const;
type KYCDocumentType = (typeof KYC_DOCUMENT_TYPES)[number];

// Bucket type for explicit separation
export type BucketType = "public" | "kyc";

/**
 * Get bucket name based on type with validation
 */
function getBucketName(bucketType: BucketType): string {
  if (bucketType === "kyc") {
    if (!KYC_BUCKET) {
      throw new Error("AWS_KYC_BUCKET_NAME not configured");
    }
    return KYC_BUCKET;
  }

  if (!PUBLIC_BUCKET) {
    throw new Error("AWS_S3_BUCKET_NAME not configured");
  }
  return PUBLIC_BUCKET;
}

/**
 * Security check: Ensure KYC documents NEVER go to public bucket
 */
function validateKYCUpload(documentType: string, bucketType: BucketType): void {
  const isKYCDocument = KYC_DOCUMENT_TYPES.includes(documentType as any);

  if (isKYCDocument && bucketType !== "kyc") {
    throw new Error(
      `SECURITY VIOLATION: KYC document "${documentType}" must use private bucket. ` +
        `Attempted to upload to: ${bucketType}`,
    );
  }

  if (bucketType === "kyc" && !isKYCDocument) {
    console.warn(
      `⚠️ Non-KYC document "${documentType}" uploaded to KYC bucket. ` +
        `This may be intentional but should be reviewed.`,
    );
  }
}

/**
 * Upload file to S3 with explicit bucket separation
 *
 * @param file - File buffer
 * @param key - S3 object key (path)
 * @param contentType - MIME type of the file
 * @param bucketType - REQUIRED: "public" or "kyc" bucket
 * @returns S3 URI (s3://bucket/key)
 */
export async function uploadToS3(
  file: Buffer,
  key: string,
  contentType: string,
  bucketType: BucketType = "public",
): Promise<string> {
  if (!bucketType) {
    throw new Error("bucketType is required: must be 'public' or 'kyc'");
  }

  const bucket = getBucketName(bucketType);

  // Security check: Extract document type from key and validate
  const keyParts = key.split("/");
  if (keyParts[0] === "kyc" && keyParts.length >= 3) {
    const documentType = keyParts[2]; // kyc/{vendorId}/{documentType}/...
    validateKYCUpload(documentType, bucketType);
  }

  try {
    const commandParams: any = {
      Bucket: bucket,
      Key: key,
      Body: file,
      ContentType: contentType,
      Metadata: {
        uploadedAt: new Date().toISOString(),
        service: "zynkio",
        bucketType,
      },
    };

    // KYC uploads MUST be encrypted and private
    if (bucketType === "kyc") {
      commandParams.ServerSideEncryption = "AES256"; // Encrypt at rest
      // ACL is undefined (private by default)
    } else {
      // Public uploads can optionally be encrypted
      commandParams.ServerSideEncryption = "AES256";
    }

    const command = new PutObjectCommand(commandParams);
    await s3Client.send(command);

    console.log(
      `✅ [S3] File uploaded successfully to ${bucketType} bucket:`,
      key,
    );

    // Return S3 URI (NOT a public URL)
    return `s3://${bucket}/${key}`;
  } catch (error: any) {
    console.error(`❌ [S3] Upload failed to ${bucketType} bucket:`, error);
    throw new Error(`Failed to upload file to S3: ${error.message}`);
  }
}

/**
 * Generate signed URL for secure file access
 *
 * URLs expire after specified time for security
 *
 * @param key - S3 object key
 * @param bucketType - REQUIRED: "public" or "kyc" bucket
 * @param expiresIn - Expiration time in seconds (default: 3600 = 1 hour)
 * @returns Signed URL for temporary access
 */
export async function getSignedDownloadUrl(
  key: string,
  bucketType: BucketType,
  expiresIn: number = 3600,
): Promise<string> {
  if (!bucketType) {
    throw new Error("bucketType is required: must be 'public' or 'kyc'");
  }

  const bucket = getBucketName(bucketType);

  try {
    // Remove s3:// prefix if present
    const cleanKey = key.replace(/^s3:\/\/[^\/]+\//, "");

    const command = new GetObjectCommand({
      Bucket: bucket,
      Key: cleanKey,
    });

    const signedUrl = await getSignedUrl(s3Client, command, { expiresIn });

    console.log(
      `✅ [S3] Signed URL generated for ${bucketType} bucket:`,
      cleanKey,
    );

    return signedUrl;
  } catch (error: any) {
    console.error(
      `❌ [S3] Failed to generate signed URL from ${bucketType} bucket:`,
      error,
    );
    throw new Error(`Failed to generate signed URL: ${error.message}`);
  }
}

/**
 * Delete file from S3
 *
 * @param key - S3 object key
 * @param bucketType - REQUIRED: "public" or "kyc" bucket
 */
export async function deleteFromS3(
  key: string,
  bucketType: BucketType,
): Promise<void> {
  if (!bucketType) {
    throw new Error("bucketType is required: must be 'public' or 'kyc'");
  }

  const bucket = getBucketName(bucketType);

  try {
    // Remove s3:// prefix if present
    const cleanKey = key.replace(/^s3:\/\/[^\/]+\//, "");

    const command = new DeleteObjectCommand({
      Bucket: bucket,
      Key: cleanKey,
    });

    await s3Client.send(command);

    console.log(
      `✅ [S3] File deleted successfully from ${bucketType} bucket:`,
      cleanKey,
    );
  } catch (error: any) {
    console.error(`❌ [S3] Delete failed from ${bucketType} bucket:`, error);
    throw new Error(`Failed to delete file from S3: ${error.message}`);
  }
}

/**
 * Generate S3 key (path) for vendor KYC documents
 *
 * Format: kyc/{vendorId}/{documentType}/{timestamp}_{filename}
 *
 * @param vendorId - Vendor ID
 * @param documentType - Type of document (e.g., "government_id")
 * @param filename - Original filename
 * @returns S3 key
 */
export function generateS3Key(
  vendorId: string,
  documentType: string,
  filename: string,
): string {
  const timestamp = Date.now();
  // Sanitize filename - remove special characters
  const sanitized = filename.replace(/[^a-zA-Z0-9.-]/g, "_");

  return `kyc/${vendorId}/${documentType}/${timestamp}_${sanitized}`;
}

/**
 * Validate file for S3 upload
 *
 * @param file - File to validate
 * @param maxSizeBytes - Maximum file size in bytes (default: 5MB)
 * @returns Validation result
 */
export function validateFile(
  file: File,
  maxSizeBytes: number = 5 * 1024 * 1024,
): {
  valid: boolean;
  error?: string;
} {
  // Check file size
  if (file.size > maxSizeBytes) {
    return {
      valid: false,
      error: `File size must be less than ${maxSizeBytes / (1024 * 1024)}MB`,
    };
  }

  // Check file type
  const allowedTypes = [
    "image/jpeg",
    "image/jpg",
    "image/png",
    "application/pdf",
  ];

  if (!allowedTypes.includes(file.type)) {
    return {
      valid: false,
      error: "Only JPG, PNG, and PDF files are allowed",
    };
  }

  return { valid: true };
}

/**
 * Parse S3 URI to extract bucket and key
 *
 * @param s3Uri - S3 URI (s3://bucket/key)
 * @returns Parsed bucket and key
 */
export function parseS3Uri(s3Uri: string): { bucket: string; key: string } {
  const match = s3Uri.match(/^s3:\/\/([^\/]+)\/(.+)$/);

  if (!match) {
    throw new Error(`Invalid S3 URI format: ${s3Uri}`);
  }

  return {
    bucket: match[1],
    key: match[2],
  };
}

/**
 * Check if S3 is configured
 *
 * @param bucketType - Optional: check specific bucket type
 * @returns true if AWS credentials and bucket are configured
 */
export function isS3Configured(bucketType?: BucketType): boolean {
  const baseConfig = !!(
    process.env.AWS_ACCESS_KEY_ID &&
    process.env.AWS_SECRET_ACCESS_KEY &&
    process.env.AWS_REGION
  );

  if (!baseConfig) return false;

  if (bucketType === "kyc") {
    return !!process.env.AWS_KYC_BUCKET_NAME;
  }

  if (bucketType === "public") {
    return !!process.env.AWS_S3_BUCKET_NAME;
  }

  // Check both buckets if no specific type requested
  return !!(process.env.AWS_KYC_BUCKET_NAME && process.env.AWS_S3_BUCKET_NAME);
}

/**
 * Verify S3 URI is in correct bucket for KYC documents
 *
 * @param s3Uri - S3 URI to verify
 * @returns true if URI is in KYC private bucket
 * @throws Error if KYC document is in wrong bucket
 */
export function verifyKYCBucketSecurity(s3Uri: string): boolean {
  if (!s3Uri || !s3Uri.startsWith("s3://")) {
    throw new Error(`Invalid S3 URI format: ${s3Uri}`);
  }

  const parsed = parseS3Uri(s3Uri);
  const expectedBucket = KYC_BUCKET;

  if (!expectedBucket) {
    throw new Error("AWS_KYC_BUCKET_NAME not configured");
  }

  // Check if this is a KYC document path
  if (parsed.key.startsWith("kyc/")) {
    if (parsed.bucket !== expectedBucket) {
      throw new Error(
        `🔴 SECURITY VIOLATION: KYC document found in wrong bucket!\n` +
          `Expected: ${expectedBucket}\n` +
          `Found: ${parsed.bucket}\n` +
          `Key: ${parsed.key}`,
      );
    }

    console.log(
      "✅ [S3 SECURITY] KYC document verified in correct private bucket",
    );
    return true;
  }

  return true;
}
