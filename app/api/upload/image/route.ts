import { NextRequest, NextResponse } from "next/server";
import { uploadToS3, validateAWSConfig } from "@/lib/aws-s3";
import { serverLogger as logger } from "@/lib/logger";
import { requireAuth } from "@/lib/middleware";

export const runtime = "nodejs";
export const maxDuration = 60; // Maximum execution time in seconds

async function uploadImageHandler(request: NextRequest) {
  try {
    // Validate AWS configuration first
    const awsConfig = validateAWSConfig("general");
    if (!awsConfig.valid) {
      logger.error("AWS configuration invalid", { error: awsConfig.error });
      return NextResponse.json(
        {
          error: "File upload is not configured. Please contact support.",
          details: awsConfig.error,
        },
        { status: 503 },
      );
    }

    const formData = await request.formData();
    const file = formData.get("file") as File;
    const uploadType = (formData.get("type") as string) || "profile"; // Default to profile

    if (!file) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }

    // Check if it's a KYC document (should use dedicated KYC endpoint)
    const isKYCDocument = uploadType === "kyc-document";
    if (isKYCDocument) {
      return NextResponse.json(
        { error: "KYC documents must be uploaded via /api/vendor/kyc/upload" },
        { status: 400 },
      );
    }

    // Validate file type (MIME + magic bytes)
    const validImageTypes = [
      "image/jpeg",
      "image/jpg",
      "image/png",
      "image/webp",
      "image/gif",
    ];

    if (!validImageTypes.includes(file.type)) {
      return NextResponse.json(
        {
          error:
            "Invalid file type. Only JPEG, PNG, WebP, and GIF are allowed.",
        },
        { status: 400 },
      );
    }

    // Validate file size (max 5MB)
    const maxSize = 5 * 1024 * 1024; // 5MB in bytes
    if (file.size > maxSize) {
      return NextResponse.json(
        { error: "File too large. Maximum size is 5MB." },
        { status: 400 },
      );
    }

    // Convert file to buffer
    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    // SECURITY: Validate magic bytes to prevent disguised file uploads
    const magicBytes: Record<string, number[][]> = {
      "image/jpeg": [[0xFF, 0xD8, 0xFF]],
      "image/jpg": [[0xFF, 0xD8, 0xFF]],
      "image/png": [[0x89, 0x50, 0x4E, 0x47]],
      "image/webp": [[0x52, 0x49, 0x46, 0x46]], // "RIFF"
      "image/gif": [[0x47, 0x49, 0x46, 0x38]], // "GIF8"
    };

    const expectedMagic = magicBytes[file.type];
    if (expectedMagic) {
      const fileHeader = Array.from(buffer.subarray(0, 8));
      const matchesMagic = expectedMagic.some((magic) =>
        magic.every((byte, i) => fileHeader[i] === byte)
      );
      if (!matchesMagic) {
        return NextResponse.json(
          { error: "File content does not match declared type. Upload rejected." },
          { status: 400 },
        );
      }
    }

    // Determine folder based on upload type
    const folder =
      uploadType === "coupon"
        ? "coupons"
        : uploadType === "profile"
          ? "profiles"
          : uploadType === "salon"
            ? "salons"
            : "general";

    // Get user ID from token if available (for better organization)
    const authHeader = request.headers.get("authorization");
    let userId: string | undefined;
    if (authHeader) {
      // Extract user ID from JWT if needed - simplified for now
      // You can decode the JWT here if you want user-specific folders
    }

    // Upload to AWS S3
    const result = await uploadToS3(
      buffer,
      folder,
      file.name,
      file.type,
      userId,
      true, // Make public for profile/salon images
    );

    logger.info("File uploaded successfully to S3", {
      s3Key: result.s3Key,
      folder,
      uploadType,
      fileType: file.type,
    });

    return NextResponse.json(
      {
        success: true,
        url: result.url, // Public URL
        secureUrl: result.url, // Same as url for S3
        publicId: result.s3Key, // Use S3 key as publicId for compatibility
        filename: file.name,
      },
      { status: 200 },
    );
  } catch (error: any) {
    logger.error("Error uploading file", {
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
    });

    return NextResponse.json(
      {
        error: "Failed to upload file",
        ...(process.env.NODE_ENV !== "production" && { message: error.message || "Unknown error occurred" }),
      },
      { status: 500 },
    );
  }
}

export const POST = requireAuth(uploadImageHandler);
