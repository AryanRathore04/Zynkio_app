import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/middleware";
import { connectDB } from "@/lib/mongodb";

export const dynamic = "force-dynamic";

// Get vendor's KYC status
async function getKYCStatusHandler(request: NextRequest) {
  try {
    const currentUser = (request as any).user;

    if (!currentUser) {
      return NextResponse.json(
        { error: "Authentication required" },
        { status: 401 },
      );
    }

    if (currentUser.userType !== "vendor") {
      return NextResponse.json(
        { error: "Only vendors can access KYC status" },
        { status: 403 },
      );
    }

    const vendorId = currentUser.id;

    // Connect to database
    await connectDB();
    const Vendor = (await import("../../../../models/Vendor")).default;
    const VendorVerification = (
      await import("../../../../models/VendorVerification")
    ).default;

    // Get vendor's KYC status
    const vendor = await Vendor.findById(vendorId).select(
      "kycStatus kycVerificationId kycCompletedAt kycRequiredDocuments",
    );

    if (!vendor) {
      return NextResponse.json({ error: "Vendor not found" }, { status: 404 });
    }

    // Get verification details
    let documents = [];
    if (vendor.kycVerificationId) {
      const verification = await VendorVerification.findById(
        vendor.kycVerificationId,
      );

      if (verification) {
        documents = verification.documents.map((doc: any) => ({
          documentType: doc.documentType,
          status: doc.status,
          uploadedAt: doc.uploadedAt,
          reviewedAt: doc.reviewedAt,
          rejectionReason: doc.rejectionReason,
          // Don't expose cloudinary URLs for security
        }));
      }
    }

    return NextResponse.json({
      kycStatus: vendor.kycStatus || "not_started",
      kycCompletedAt: vendor.kycCompletedAt,
      requiredDocuments: vendor.kycRequiredDocuments || [
        "identity_proof",
        "business_license",
        "address_proof",
      ],
      documents,
    });
  } catch (error) {
    console.error("Get KYC status error:", error);
    return NextResponse.json(
      { error: "Failed to fetch KYC status" },
      { status: 500 },
    );
  }
}

// Export with authentication
export const GET = requireAuth(getKYCStatusHandler);
