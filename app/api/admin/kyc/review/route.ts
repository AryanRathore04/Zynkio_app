import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { requirePermission } from "@/lib/middleware";
import { PERMISSIONS } from "@/lib/permissions";
import { serverLogger as logger } from "@/lib/logger";
import mongoose from "mongoose";

// Dynamic import of models
const getModels = async () => {
  const [VendorVerification, Vendor] = await Promise.all([
    import("@/models/VendorVerification").then((m) => m.default),
    import("@/models/Vendor").then((m) => m.default),
  ]);
  return { VendorVerification, Vendor };
};

/**
 * GET /api/admin/kyc/review
 * Get all vendors with pending KYC verification
 */
async function getPendingKYCHandler(request: NextRequest) {
  try {
    await connectDB();
    const { VendorVerification, Vendor } = await getModels();

    // Get all verifications with status 'pending' or 'under_review'
    const pendingVerifications = await VendorVerification.find({
      status: { $in: ["pending", "under_review"] },
    })
      .populate("vendorId", "firstName lastName email phone businessName")
      .sort({ createdAt: -1 })
      .lean();

    logger.info("Fetched pending KYC verifications", {
      count: pendingVerifications.length,
    });

    return NextResponse.json({
      success: true,
      data: {
        verifications: pendingVerifications,
        total: pendingVerifications.length,
      },
    });
  } catch (error) {
    logger.error("Error fetching pending KYC verifications", { error });
    return NextResponse.json(
      { success: false, error: "Failed to fetch pending verifications" },
      { status: 500 },
    );
  }
}

/**
 * POST /api/admin/kyc/review
 * Approve or reject a specific document or entire KYC application
 */
async function reviewKYCHandler(request: NextRequest) {
  try {
    await connectDB();
    const { VendorVerification, Vendor } = await getModels();

    const body = await request.json();
    const {
      verificationId,
      documentType,
      action, // 'approve' or 'reject'
      rejectionReason,
      reviewerNotes,
    } = body;

    // Validate input
    if (!verificationId || !action) {
      return NextResponse.json(
        {
          success: false,
          error: "Missing required fields: verificationId, action",
        },
        { status: 400 },
      );
    }

    if (!["approve", "reject"].includes(action)) {
      return NextResponse.json(
        { success: false, error: "Invalid action. Must be 'approve' or 'reject'" },
        { status: 400 },
      );
    }

    if (action === "reject" && !rejectionReason) {
      return NextResponse.json(
        {
          success: false,
          error: "Rejection reason is required when rejecting documents",
        },
        { status: 400 },
      );
    }

    // Get admin user ID from request
    const adminUser = (request as any).user;
    if (!adminUser) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    // Find verification
    const verification = await VendorVerification.findById(verificationId);
    if (!verification) {
      return NextResponse.json(
        { success: false, error: "Verification not found" },
        { status: 404 },
      );
    }

    let statusChanged = false;

    if (documentType) {
      // Review specific document
      const document = verification.documents.find(
        (doc: any) => doc.type === documentType,
      );

      if (!document) {
        return NextResponse.json(
          { success: false, error: "Document not found" },
          { status: 404 },
        );
      }

      if (action === "approve") {
        document.verified = true;
        document.verifiedAt = new Date();
        document.verifiedBy = new mongoose.Types.ObjectId(adminUser.id);
        document.rejectionReason = undefined; // Clear any previous rejection

        logger.info("Document approved", {
          verificationId,
          documentType,
          adminId: adminUser.id,
        });
      } else {
        // reject
        document.verified = false;
        document.verifiedAt = undefined;
        document.verifiedBy = undefined;
        document.rejectionReason = rejectionReason;

        // Update verification status to rejected
        if (verification.status !== "rejected") {
          verification.status = "rejected";
          statusChanged = true;
        }

        logger.info("Document rejected", {
          verificationId,
          documentType,
          reason: rejectionReason,
          adminId: adminUser.id,
        });
      }

      // Check if all required documents are now approved
      const allRequiredApproved = verification.requiredDocuments.every(
        (reqType: string) => {
          const doc = verification.documents.find(
            (d: any) => d.type === reqType,
          );
          return doc && doc.verified === true;
        },
      );

      // If all required docs approved and no rejected docs, mark as approved
      if (
        allRequiredApproved &&
        verification.status !== "approved" &&
        action === "approve"
      ) {
        verification.status = "approved";
        verification.verifiedAt = new Date();
        statusChanged = true;

        logger.info("All documents approved - KYC complete", {
          verificationId,
          vendorId: verification.vendorId,
        });
      }
    } else {
      // Review entire application (approve/reject all)
      if (action === "approve") {
        // Approve all required documents
        verification.requiredDocuments.forEach((reqType: string) => {
          const doc = verification.documents.find(
            (d: any) => d.type === reqType,
          );
          if (doc && !doc.verified) {
            doc.verified = true;
            doc.verifiedAt = new Date();
            doc.verifiedBy = new mongoose.Types.ObjectId(adminUser.id);
            doc.rejectionReason = undefined;
          }
        });

        verification.status = "approved";
        verification.verifiedAt = new Date();
        statusChanged = true;

        logger.info("KYC application fully approved", {
          verificationId,
          vendorId: verification.vendorId,
          adminId: adminUser.id,
        });
      } else {
        // Reject application
        verification.status = "rejected";
        statusChanged = true;

        logger.info("KYC application rejected", {
          verificationId,
          vendorId: verification.vendorId,
          reason: rejectionReason,
          adminId: adminUser.id,
        });
      }
    }

    // Add review to history
    verification.reviewHistory.push({
      reviewer: new mongoose.Types.ObjectId(adminUser.id),
      reviewedAt: new Date(),
      status: verification.status,
      comments: reviewerNotes || rejectionReason,
      documentsChecked: documentType ? [documentType] : verification.requiredDocuments,
    });

    // Update admin notes if provided
    if (reviewerNotes) {
      verification.adminNotes = reviewerNotes;
    }

    await verification.save();

    // Update vendor's KYC status
    const vendor = await Vendor.findById(verification.vendorId);
    if (vendor) {
      if (verification.status === "approved") {
        vendor.kycStatus = "approved";
        vendor.kycCompletedAt = new Date();
        // ALSO fully approve the vendor when KYC is approved
        // This prevents the vendor from being stuck in "pending_approval" state
        vendor.status = "approved";
        vendor.vendorStatus = "active";
        vendor.approvedAt = new Date();
        
        logger.info("Vendor fully approved via KYC review", {
          vendorId: vendor._id,
        });
      } else if (verification.status === "rejected") {
        vendor.kycStatus = "rejected";
      } else if (verification.status === "under_review") {
        vendor.kycStatus = "under_review";
      }
      vendor.kycVerificationId = verification._id;

      await vendor.save();

      logger.info("Vendor KYC status updated", {
        vendorId: vendor._id,
        kycStatus: vendor.kycStatus,
        vendorStatus: vendor.status,
      });

      // Send notification to vendor about the review decision
      if (verification.status === "approved" || verification.status === "rejected") {
        try {
          const { NotificationService } = await import("@/lib/notification-service");
          const vendorName = `${vendor.firstName || ""} ${vendor.lastName || ""}`.trim();
          const businessName = vendor.businessName || vendor.email || "Your Business";
          
          if (verification.status === "approved") {
            await NotificationService.createNotification({
              recipientId: vendor._id.toString(),
              type: "vendor_approved",
              title: "Your Business Partner Application Approved!",
              message: `Congratulations! Your application for ${businessName} has been approved. You can now access your vendor dashboard and start managing your services.`,
              channels: ["in_app", "email"],
              data: {
                businessName,
                dashboardUrl: "/vendor-dashboard",
                approvedAt: new Date().toISOString(),
              },
            }, true);
          } else {
            await NotificationService.createNotification({
              recipientId: vendor._id.toString(),
              type: "system_announcement",
              title: "Application Status Update",
              message: `Your business partner application for ${businessName} requires attention. ${rejectionReason || "Please check your documents and resubmit."}`,
              channels: ["in_app"],
              data: {
                businessName,
                reason: rejectionReason,
                rejectedAt: new Date().toISOString(),
              },
            }, true);
          }
          logger.info("Vendor notification sent", { vendorId: vendor._id, status: verification.status });
        } catch (notifError) {
          logger.error("Failed to send vendor notification", { error: notifError });
        }
      }
    }

    return NextResponse.json({
      success: true,
      message: `Document ${action}d successfully`,
      data: {
        verification,
        statusChanged,
      },
    });
  } catch (error) {
    logger.error("Error reviewing KYC", { error });
    return NextResponse.json(
      { success: false, error: "Failed to review KYC" },
      { status: 500 },
    );
  }
}

// Export with admin permission requirement
export const GET = requirePermission(
  PERMISSIONS.APPROVE_VENDORS,
  getPendingKYCHandler,
);

export const POST = requirePermission(
  PERMISSIONS.APPROVE_VENDORS,
  reviewKYCHandler,
);
