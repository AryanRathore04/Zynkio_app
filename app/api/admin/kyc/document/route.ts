import { NextRequest, NextResponse } from "next/server";
import { generateSignedUrl, extractVendorIdFromKey } from "@/lib/aws-s3";
import { serverLogger as logger } from "@/lib/logger";
import { requireAuth } from "@/lib/middleware/auth";
import { connectDB } from "@/lib/mongodb";
import Vendor from "@/models/Vendor";

export const runtime = "nodejs";
export const maxDuration = 30;

async function getDocumentUrlHandler(request: NextRequest) {
  try {
    await connectDB();

    // Get authenticated user from middleware
    const user = (request as any).user;
    if (!user) {
      return NextResponse.json(
        { error: "Authentication required" },
        { status: 401 },
      );
    }

    // Get S3 key from query parameters
    const { searchParams } = new URL(request.url);
    let s3Key = searchParams.get("key");

    if (!s3Key) {
      return NextResponse.json(
        { error: "Document key is required" },
        { status: 400 },
      );
    }

    // Handle S3 URI format (s3://bucket-name/key) - extract key only
    if (s3Key.startsWith("s3://")) {
      const uriParts = s3Key.replace("s3://", "").split("/");
      // Remove bucket name and reconstruct key
      uriParts.shift(); // Remove bucket name
      s3Key = uriParts.join("/");

      logger.info("Extracted key from S3 URI", {
        originalUri: searchParams.get("key"),
        extractedKey: s3Key,
      });
    }

    // Extract vendor ID from S3 key
    const documentVendorId = extractVendorIdFromKey(s3Key);
    if (!documentVendorId) {
      return NextResponse.json(
        { error: "Invalid document key" },
        { status: 400 },
      );
    }

    // Authorization check: Admin OR owning vendor
    const isAdmin = user.userType === "admin";
    const isOwner = user.userType === "vendor" && user.id === documentVendorId;

    if (!isAdmin && !isOwner) {
      logger.warn("Unauthorized KYC document access attempt", {
        userId: user.id,
        userType: user.userType,
        documentVendorId,
        s3Key,
      });

      return NextResponse.json(
        { error: "You do not have permission to access this document" },
        { status: 403 },
      );
    }

    // Generate signed URL (10 minutes expiry)
    const signedUrl = await generateSignedUrl(s3Key, 600);

    logger.info("Generated signed URL for KYC document", {
      userId: user.id,
      userType: user.userType,
      s3Key,
      documentVendorId,
    });

    return NextResponse.json({
      success: true,
      url: signedUrl,
      expiresIn: 600, // seconds
    });
  } catch (error: any) {
    logger.error("Error generating signed URL", {
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
    });

    return NextResponse.json(
      {
        error: "Failed to generate document URL",
        ...(process.env.NODE_ENV !== "production" && { message: error.message || "Unknown error occurred" }),
      },
      { status: 500 },
    );
  }
}

export const GET = requireAuth(getDocumentUrlHandler);
