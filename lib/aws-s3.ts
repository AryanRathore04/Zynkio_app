import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { serverLogger as logger } from "@/lib/logger";

// Initialize S3 client
const s3Client = new S3Client({
  region: process.env.AWS_REGION || "us-east-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID || "",
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || "",
  },
});

// Bucket names
const KYC_BUCKET_NAME = process.env.AWS_KYC_BUCKET_NAME || "";
const MAIN_BUCKET_NAME = process.env.AWS_S3_BUCKET_NAME || ""; // For profiles, salons, coupons, etc.

// Upload types and their bucket mapping
export type UploadType = "kyc" | "profile" | "salon" | "coupon" | "general";

function getBucketForType(type: UploadType): string {
  if (type === "kyc") {
    return KYC_BUCKET_NAME;
  }
  return MAIN_BUCKET_NAME;
}

// Validate AWS configuration
export function validateAWSConfig(type: UploadType = "general"): {
  valid: boolean;
  error?: string;
} {
  if (!process.env.AWS_ACCESS_KEY_ID) {
    return { valid: false, error: "AWS_ACCESS_KEY_ID not configured" };
  }
  if (!process.env.AWS_SECRET_ACCESS_KEY) {
    return { valid: false, error: "AWS_SECRET_ACCESS_KEY not configured" };
  }
  if (!process.env.AWS_REGION) {
    return { valid: false, error: "AWS_REGION not configured" };
  }

  const bucket = getBucketForType(type);
  if (!bucket) {
    return {
      valid: false,
      error: `AWS bucket not configured for type: ${type}`,
    };
  }

  return { valid: true };
}

/**
 * Generate S3 key for KYC document
 * Format: kyc/vendors/{vendorId}/{documentType}-{timestamp}.{ext}
 */
export function generateKYCKey(
  vendorId: string,
  documentType: string,
  fileName: string,
): string {
  const timestamp = Date.now();
  const ext = fileName.split(".").pop() || "pdf";
  const sanitizedType = documentType.toLowerCase().replace(/[^a-z0-9]/g, "-");
  return `kyc/vendors/${vendorId}/${sanitizedType}-${timestamp}.${ext}`;
}

/**
 * Generate S3 key for general uploads (profiles, salons, coupons)
 * Format: {folder}/{timestamp}-{filename}
 */
export function generateS3Key(
  folder: string,
  fileName: string,
  userId?: string,
): string {
  const timestamp = Date.now();
  const sanitizedFileName = fileName.toLowerCase().replace(/[^a-z0-9.]/g, "-");

  if (userId) {
    return `${folder}/${userId}/${timestamp}-${sanitizedFileName}`;
  }

  return `${folder}/${timestamp}-${sanitizedFileName}`;
}

/**
 * Upload KYC document to S3
 * Returns the S3 key for the uploaded document
 */
export async function uploadKYCDocument(
  buffer: Buffer,
  vendorId: string,
  documentType: string,
  fileName: string,
  mimeType: string,
): Promise<{ s3Key: string; bucket: string }> {
  const config = validateAWSConfig("kyc");
  if (!config.valid) {
    throw new Error(`AWS configuration error: ${config.error}`);
  }

  const s3Key = generateKYCKey(vendorId, documentType, fileName);
  const bucket = getBucketForType("kyc");

  try {
    const command = new PutObjectCommand({
      Bucket: bucket,
      Key: s3Key,
      Body: buffer,
      ContentType: mimeType,
      ServerSideEncryption: "AES256", // Enable encryption at rest
      Metadata: {
        vendorId,
        documentType,
        originalFileName: fileName,
        uploadedAt: new Date().toISOString(),
      },
    });

    await s3Client.send(command);

    logger.info("KYC document uploaded to S3", {
      vendorId,
      documentType,
      s3Key,
      bucket,
    });

    return { s3Key, bucket };
  } catch (error: any) {
    logger.error("Failed to upload KYC document to S3", {
      error: error.message,
      vendorId,
      documentType,
      s3Key,
    });
    throw new Error(`Failed to upload document: ${error.message}`);
  }
}

/**
 * Upload any file to S3 (profiles, salons, coupons, etc.)
 * Returns the S3 key and public URL for the uploaded file
 */
export async function uploadToS3(
  buffer: Buffer,
  folder: string,
  fileName: string,
  mimeType: string,
  userId?: string,
  makePublic: boolean = true,
): Promise<{ s3Key: string; url: string; bucket: string }> {
  const uploadType: UploadType =
    folder === "kyc_documents"
      ? "kyc"
      : folder === "profiles"
        ? "profile"
        : folder === "coupons"
          ? "coupon"
          : folder.includes("salon")
            ? "salon"
            : "general";

  const config = validateAWSConfig(uploadType);
  if (!config.valid) {
    throw new Error(`AWS configuration error: ${config.error}`);
  }

  const s3Key = generateS3Key(folder, fileName, userId);
  const bucket = getBucketForType(uploadType);

  try {
    const command = new PutObjectCommand({
      Bucket: bucket,
      Key: s3Key,
      Body: buffer,
      ContentType: mimeType,
      ServerSideEncryption: "AES256",
      Metadata: {
        originalFileName: fileName,
        uploadedAt: new Date().toISOString(),
        folder,
        ...(userId && { userId }),
      },
    });

    await s3Client.send(command);

    // Generate URL
    const region = process.env.AWS_REGION || "us-east-1";
    const url = `https://${bucket}.s3.${region}.amazonaws.com/${s3Key}`;

    logger.info("File uploaded to S3", {
      folder,
      s3Key,
      bucket,
      makePublic,
    });

    return { s3Key, url, bucket };
  } catch (error: any) {
    logger.error("Failed to upload file to S3", {
      error: error.message,
      folder,
      s3Key,
    });
    throw new Error(`Failed to upload file: ${error.message}`);
  }
}

/**
 * Generate a signed URL for viewing/downloading a KYC document
 * Signed URLs expire after 10 minutes
 */
export async function generateSignedUrl(
  s3Key: string,
  expiresIn: number = 600, // 10 minutes
  bucketName?: string,
): Promise<string> {
  const config = validateAWSConfig("kyc");
  if (!config.valid) {
    throw new Error(`AWS configuration error: ${config.error}`);
  }

  // Determine bucket from s3Key or use provided bucket
  const bucket =
    bucketName ||
    (s3Key.startsWith("kyc/") ? KYC_BUCKET_NAME : MAIN_BUCKET_NAME);

  try {
    const command = new GetObjectCommand({
      Bucket: bucket,
      Key: s3Key,
    });

    const signedUrl = await getSignedUrl(s3Client, command, { expiresIn });

    logger.info("Generated signed URL", {
      s3Key,
      expiresIn,
      bucket,
    });

    return signedUrl;
  } catch (error: any) {
    logger.error("Failed to generate signed URL", {
      error: error.message,
      s3Key,
    });
    throw new Error(`Failed to generate document access URL: ${error.message}`);
  }
}

/**
 * Delete a document from S3
 * Used when a vendor re-uploads a document or when deleting files
 */
export async function deleteFromS3(
  s3Key: string,
  bucketName?: string,
): Promise<void> {
  const config = validateAWSConfig("general");
  if (!config.valid) {
    throw new Error(`AWS configuration error: ${config.error}`);
  }

  // Determine bucket from s3Key or use provided bucket
  const bucket =
    bucketName ||
    (s3Key.startsWith("kyc/") ? KYC_BUCKET_NAME : MAIN_BUCKET_NAME);

  try {
    const command = new DeleteObjectCommand({
      Bucket: bucket,
      Key: s3Key,
    });

    await s3Client.send(command);

    logger.info("Deleted file from S3", { s3Key, bucket });
  } catch (error: any) {
    logger.error("Failed to delete file from S3", {
      error: error.message,
      s3Key,
    });
    throw new Error(`Failed to delete file: ${error.message}`);
  }
}

/**
 * Delete a KYC document from S3 (alias for backward compatibility)
 */
export async function deleteKYCDocument(s3Key: string): Promise<void> {
  return deleteFromS3(s3Key, KYC_BUCKET_NAME);
}

/**
 * Extract vendor ID from S3 key
 * Format: kyc/{vendorId}/... (without "vendors" subfolder)
 */
export function extractVendorIdFromKey(s3Key: string): string | null {
  const match = s3Key.match(/^kyc\/([^/]+)\//);
  return match ? match[1] : null;
}
