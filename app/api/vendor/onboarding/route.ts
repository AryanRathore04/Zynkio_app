import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { verifyAuth } from "@/lib/middleware";
import { serverLogger as logger } from "@/lib/logger";
import Vendor from "@/models/Vendor";
export const dynamic = "force-dynamic";

// POST /api/vendor/onboarding - Mark onboarding as complete
export async function POST(request: NextRequest) {
  try {
    logger.info("Starting onboarding completion");

    const user = await verifyAuth(request);

    if (!user) {
      logger.warn("Onboarding completion failed: No authentication");
      return NextResponse.json(
        { success: false, error: "Authentication required" },
        { status: 401 },
      );
    }

    if (user.userType !== "vendor") {
      logger.warn("Onboarding completion failed: User is not a vendor", {
        userId: user.id,
        userType: user.userType,
      });
      return NextResponse.json(
        { success: false, error: "Only vendors can complete onboarding" },
        { status: 403 },
      );
    }

    // Connect to database
    logger.info("Connecting to database", { vendorId: user.id });
    await connectDB();

    // Check if vendor exists
    const vendor = await Vendor.findById(user.id);
    if (!vendor) {
      logger.error("Vendor not found in database", { vendorId: user.id });
      return NextResponse.json(
        { success: false, error: "Vendor profile not found" },
        { status: 404 },
      );
    }
    
    // Enforce all gates before allowing onboarding completion
    
    // Gate 1: Phone must be verified
    if (!vendor.phoneVerified) {
      logger.warn("Onboarding blocked: Phone not verified", { vendorId: user.id });
      return NextResponse.json(
        { 
          success: false, 
          error: "Phone verification required",
          message: "Please verify your phone number before completing onboarding",
          redirectTo: "/vendor/verify-phone"
        },
        { status: 403 },
      );
    }
    
    // Gate 2: KYC must be approved
    if (vendor.kycStatus !== "approved") {
      logger.warn("Onboarding blocked: KYC not approved", { 
        vendorId: user.id, 
        kycStatus: vendor.kycStatus 
      });
      
      let message = "KYC verification is required before completing onboarding";
      let redirectTo = "/vendor/kyc-upload";
      
      if (vendor.kycStatus === "not_started") {
        message = "Please submit your KYC documents to continue";
      } else if (vendor.kycStatus === "submitted" || vendor.kycStatus === "pending") {
        message = "Your KYC documents are under review. Please wait for admin approval";
        redirectTo = "/vendor/kyc-status";
      } else if (vendor.kycStatus === "rejected") {
        message = "Your KYC documents were rejected. Please resubmit corrected documents";
        redirectTo = "/vendor/kyc-upload";
      }
      
      return NextResponse.json(
        { 
          success: false, 
          error: "KYC approval required",
          message,
          redirectTo,
          kycStatus: vendor.kycStatus
        },
        { status: 403 },
      );
    }
    
    // Gate 3: Admin must have approved account (vendorStatus must be active)
    if (vendor.vendorStatus !== "active") {
      logger.warn("Onboarding blocked: Vendor account not active", { 
        vendorId: user.id, 
        vendorStatus: vendor.vendorStatus 
      });
      
      let message = "Your account must be activated by an administrator";
      if (vendor.vendorStatus === "suspended") {
        message = "Your account is currently suspended. Please contact support";
      }
      
      return NextResponse.json(
        { 
          success: false, 
          error: "Account not active",
          message,
          redirectTo: "/vendor/kyc-status",
          vendorStatus: vendor.vendorStatus
        },
        { status: 403 },
      );
    }
    
    // Gate 4: Admin approval timestamp must exist
    if (!vendor.approvedAt) {
      logger.warn("Onboarding blocked: No admin approval timestamp", { vendorId: user.id });
      return NextResponse.json(
        { 
          success: false, 
          error: "Admin approval required",
          message: "Your account must be approved by an administrator before completing onboarding",
          redirectTo: "/vendor/kyc-status"
        },
        { status: 403 },
      );
    }

    logger.info("All gates passed, updating vendor onboarding status", { vendorId: user.id });

    // Update vendor's onboarding status and mark as permanent (no longer provisional)
    const updatedVendor = await Vendor.findByIdAndUpdate(
      user.id,
      {
        onboardingCompleted: true,
        isProvisional: false,
        updatedAt: new Date(),
      },
      { new: true },
    );

    // Final migration: delete the original customer record now that vendor onboarding is complete.
    // We only do this if this vendor was created via customer conversion (convertedFromCustomerId).
    // We select the field since it uses select: false in the schema.
    const vendorWithMeta = await Vendor.findById(user.id).select("+convertedFromCustomerId");
    if (vendorWithMeta?.convertedFromCustomerId) {
      try {
        const Customer = (await import("@/models/Customer")).default;
        await Customer.findByIdAndDelete(vendorWithMeta.convertedFromCustomerId);
        logger.info("Customer record deleted after successful vendor onboarding", {
          customerId: vendorWithMeta.convertedFromCustomerId,
          vendorId: user.id,
        });
      } catch (cleanupErr) {
        // Non-critical — the vendor is fully onboarded regardless
        logger.warn("Failed to delete customer record after onboarding", {
          error: cleanupErr instanceof Error ? cleanupErr.message : String(cleanupErr),
          vendorId: user.id,
        });
      }
    }

    logger.info("Vendor onboarding completed successfully", {
      vendorId: user.id,
      onboardingCompleted: updatedVendor?.onboardingCompleted,
    });

    return NextResponse.json({
      success: true,
      message: "Onboarding completed successfully",
      vendor: {
        id: updatedVendor?._id,
        onboardingCompleted: updatedVendor?.onboardingCompleted,
      },
    });
  } catch (error) {
    logger.error("Error completing onboarding", { error });
    return NextResponse.json(
      {
        success: false,
        error: "Failed to complete onboarding",
        ...(process.env.NODE_ENV !== "production" && { details: error instanceof Error ? error.message : "Unknown error" }),
      },
      { status: 500 },
    );
  }
}

// GET /api/vendor/onboarding - Check onboarding status
export async function GET(request: NextRequest) {
  try {
    const user = await verifyAuth(request);

    if (!user) {
      return NextResponse.json(
        { success: false, error: "Authentication required" },
        { status: 401 },
      );
    }

    if (user.userType !== "vendor") {
      return NextResponse.json({ success: false, onboardingCompleted: true });
    }

    // Connect to database
    await connectDB();

    const vendor = await Vendor.findById(user.id).select("onboardingCompleted");

    return NextResponse.json({
      success: true,
      onboardingCompleted: vendor?.onboardingCompleted || false,
    });
  } catch (error) {
    logger.error("Error checking onboarding status", { error });
    return NextResponse.json(
      { success: false, error: "Failed to check onboarding status" },
      { status: 500 },
    );
  }
}
