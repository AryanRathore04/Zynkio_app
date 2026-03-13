import { NextRequest, NextResponse } from "next/server";
import {
  uploadToS3,
  generateS3Key,
  validateFile,
  verifyKYCBucketSecurity,
} from "@/lib/s3-service";
import { serverLogger as logger } from "@/lib/logger";
import { requireAuth } from "@/lib/middleware";
import { connectDB } from "@/lib/mongodb";
import VendorVerification from "@/models/VendorVerification";
import Vendor from "@/models/Vendor";
import { NotificationService } from "@/lib/notification-service";
import mongoose from "mongoose";

export const runtime = "nodejs";
export const maxDuration = 60;

// Allowed KYC document types
const ALLOWED_MIME_TYPES = [
  "application/pdf",
  "image/jpeg",
  "image/jpg",
  "image/png",
];

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB

/**
 * KYC Document Upload API (Batch Upload)
 *
 * Gates enforced:
 * 1. User must be authenticated vendor
 * 2. Phone must be verified (phoneVerified: true)
 * 3. KYC must not already be submitted
 *
 * Process:
 * 1. Validate all three files present and valid
 * 2. Upload each file to S3 with encryption
 * 3. Create/Update VendorVerification record with S3 URIs
 * 4. Update Vendor: kycStatus = "submitted", kycSubmittedAt = now
 * 5. Notify admins of new KYC submission
 */
async function uploadKYCHandler(request: NextRequest) {
  try {
    // SECURITY CHECK 1: Ensure KYC bucket is configured
    if (!process.env.AWS_KYC_BUCKET_NAME) {
      console.error("🔴 [SECURITY] AWS_KYC_BUCKET_NAME not configured!");
      return NextResponse.json(
        { error: "KYC upload service not properly configured" },
        { status: 500 },
      );
    }

    // SECURITY CHECK 2: Verify we're NOT using the public bucket for KYC
    if (process.env.AWS_KYC_BUCKET_NAME === process.env.AWS_S3_BUCKET_NAME) {
      console.error(
        "🔴 [SECURITY] KYC and public buckets are the same! This is a security violation.",
      );
      return NextResponse.json(
        { error: "Security configuration error" },
        { status: 500 },
      );
    }

    console.warn("[KYC-UPLOAD] Security checks passed, using private bucket:", process.env.AWS_KYC_BUCKET_NAME);

    await connectDB();

    // Get authenticated user from middleware
    const user = (request as any).user;
    if (!user || user.userType !== "vendor") {
      return NextResponse.json(
        { error: "Only vendors can upload KYC documents" },
        { status: 403 },
      );
    }

    const vendorId = user.id;

    // Fetch vendor with current status
    const vendor = await Vendor.findById(vendorId);
    if (!vendor) {
      return NextResponse.json({ error: "Vendor not found" }, { status: 404 });
    }

    // Gate 1: Phone must be verified before KYC
    if (!vendor.phoneVerified) {
      return NextResponse.json(
        {
          error: "Phone verification required before KYC submission",
          redirectTo: "/vendor/verify-phone",
        },
        { status: 403 },
      );
    }

    // Gate 2: Prevent duplicate submissions (but allow resubmission after rejection)
    if (
      vendor.kycStatus === "submitted" ||
      vendor.kycStatus === "pending" ||
      vendor.kycStatus === "approved"
    ) {
      return NextResponse.json(
        {
          error: "KYC documents already submitted",
          redirectTo: "/vendor/kyc-status",
        },
        { status: 400 },
      );
    }

    // If KYC was rejected, reset status to allow resubmission
    if (vendor.kycStatus === "rejected") {
      console.warn("[KYC-UPLOAD] Vendor resubmitting after rejection, resetting status...");
    }

    // Parse form data
    const formData = await request.formData();

    const governmentIdFile = formData.get("governmentId") as File | null;
    const businessProofFile = formData.get("businessProof") as File | null;
    const bankProofFile = formData.get("bankProof") as File | null;

    // Validate all files present
    if (!governmentIdFile || !businessProofFile || !bankProofFile) {
      return NextResponse.json(
        {
          error:
            "All three documents are required: governmentId, businessProof, bankProof",
        },
        { status: 400 },
      );
    }

    // Validate each file
    const governmentIdValidation = validateFile(
      governmentIdFile,
      MAX_FILE_SIZE,
    );
    if (!governmentIdValidation.valid) {
      return NextResponse.json(
        { error: `Government ID: ${governmentIdValidation.error}` },
        { status: 400 },
      );
    }

    const businessProofValidation = validateFile(
      businessProofFile,
      MAX_FILE_SIZE,
    );
    if (!businessProofValidation.valid) {
      return NextResponse.json(
        { error: `Business Proof: ${businessProofValidation.error}` },
        { status: 400 },
      );
    }

    const bankProofValidation = validateFile(bankProofFile, MAX_FILE_SIZE);
    if (!bankProofValidation.valid) {
      return NextResponse.json(
        { error: `Bank Proof: ${bankProofValidation.error}` },
        { status: 400 },
      );
    }

    // Upload files to S3 KYC private bucket in parallel
    const uploadPromises = [
      {
        file: governmentIdFile,
        type: "governmentId" as const,
      },
      {
        file: businessProofFile,
        type: "businessProof" as const,
      },
      {
        file: bankProofFile,
        type: "bankProof" as const,
      },
    ].map(async ({ file, type }) => {
      const buffer = Buffer.from(await file.arrayBuffer());
      const s3Key = generateS3Key(vendorId, type, file.name);

      // CRITICAL: Always upload KYC documents to private bucket
      const s3Uri = await uploadToS3(buffer, s3Key, file.type, "kyc");

      console.warn(`[KYC-UPLOAD] ${type} uploaded to private bucket:`, s3Key);

      return { type, s3Uri, filename: file.name };
    });

    const uploadResults = await Promise.all(uploadPromises);

    // SECURITY CHECK 3: Verify all uploaded files are in the correct KYC private bucket
    console.warn("[KYC-UPLOAD] Verifying uploaded files are in private bucket...");
    for (const result of uploadResults) {
      try {
        verifyKYCBucketSecurity(result.s3Uri);
      } catch (error: any) {
        console.error("🔴 [SECURITY VIOLATION]", error.message);
        // This should never happen if uploadToS3 is working correctly,
        // but we check anyway as a safety net
        return NextResponse.json(
          {
            error:
              "Security validation failed: Files uploaded to incorrect bucket",
          },
          { status: 500 },
        );
      }
    }
    console.warn("[KYC-UPLOAD] All files verified in correct private bucket");

    // Organize S3 URIs by document type
    const s3Uris: Record<string, string> = {};
    uploadResults.forEach((result) => {
      s3Uris[result.type] = result.s3Uri;
    });

    // Find or create VendorVerification document
    let verification = await VendorVerification.findOne({ vendorId });

    // Map document types to proper VerificationDocumentType
    const docTypeMapping: Record<string, string> = {
      governmentId: "identity_proof",
      businessProof: "business_license",
      bankProof: "address_proof", // Using address_proof as it's the closest match
    };

    if (!verification) {
      // Create new verification document with documents array
      const documentsArray = uploadResults.map((result) => ({
        type: docTypeMapping[result.type],
        fileName: result.filename,
        fileUrl: result.s3Uri,
        uploadedAt: new Date(),
        verified: false,
      }));

      verification = new VendorVerification({
        vendorId,
        businessName: user.businessName || vendor.businessName || "",
        businessType: user.businessType || vendor.businessType || "",
        businessAddress: vendor.businessAddress || {
          street: "",
          city: "",
          state: "",
          zipCode: "",
          country: "India",
        },
        documents: documentsArray,
        status: "pending",
        submittedAt: new Date(),
      });
    } else {
      // Update existing record - replace or add documents
      uploadResults.forEach((result) => {
        const docType = docTypeMapping[result.type];

        // Find existing document of this type
        const existingIndex = verification.documents.findIndex(
          (doc: any) => doc.type === docType,
        );

        const newDoc = {
          type: docType,
          fileName: result.filename,
          fileUrl: result.s3Uri,
          uploadedAt: new Date(),
          verified: false,
        };

        if (existingIndex >= 0) {
          // Replace existing
          verification.documents[existingIndex] = newDoc;
        } else {
          // Add new
          verification.documents.push(newDoc);
        }
      });

      verification.status = "pending";
      verification.submittedAt = new Date();
    }

    await verification.save();

    // Update vendor KYC status and link the verification record
    vendor.kycStatus = "submitted";
    vendor.kycSubmittedAt = new Date();
    vendor.kycVerificationId = verification._id as mongoose.Types.ObjectId;
    await vendor.save();

    // Notify admins of new KYC submission
    try {
      // Get all admin users
      const Admin = (await import("@/models/Admin")).default;
      const admins = await Admin.find({}).select(
        "_id email firstName lastName",
      );

      if (admins.length > 0) {
        // Send notification to each admin
        const adminNotificationPromises = admins.map((admin: any) =>
          NotificationService.createNotification({
            recipientId: admin._id.toString(),
            type: "system_announcement",
            title: "New KYC Submission",
            message: `${vendor.businessName || vendor.fullName} has submitted KYC documents for review`,
            channels: ["email", "in_app"],
            emailSubject: "New KYC Submission - Zynkio Admin",
            data: {
              vendorId,
              vendorName: vendor.businessName || vendor.fullName,
              submittedAt: new Date().toISOString(),
              url: `${process.env.NEXT_PUBLIC_APP_URL}/admin/vendors?tab=pending`,
            },
          }),
        );

        await Promise.allSettled(adminNotificationPromises);
        console.warn("[KYC-UPLOAD] Admin notifications sent for KYC submission");
      }
    } catch (notifError) {
      console.error("Failed to send admin notification:", notifError);
      // Don't fail the request if notification fails
    }

    logger.info("KYC documents uploaded successfully", {
      vendorId,
      filesUploaded: uploadResults.length,
    });

    return NextResponse.json({
      success: true,
      message:
        "KYC documents uploaded successfully. Your submission is under review.",
      kycStatus: "submitted",
      submittedAt: vendor.kycSubmittedAt,
    });
  } catch (error: any) {
    logger.error("Error uploading KYC documents", {
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
    });

    // Handle specific S3 errors
    if (error.name === "S3ServiceException" || error.$metadata) {
      return NextResponse.json(
        { error: "File upload failed. Please try again." },
        { status: 500 },
      );
    }

    return NextResponse.json(
      {
        error: "Failed to upload KYC documents",
        ...(process.env.NODE_ENV !== "production" && { message: error.message || "Unknown error occurred" }),
      },
      { status: 500 },
    );
  }
}

export const POST = requireAuth(uploadKYCHandler);
