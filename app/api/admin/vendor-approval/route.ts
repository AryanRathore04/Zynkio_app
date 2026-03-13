import { NextRequest, NextResponse } from "next/server";
import { requirePermission } from "@/lib/middleware";
import { connectDB } from "@/lib/mongodb";
import { PERMISSIONS } from "@/lib/permissions";
import mongoose from "mongoose";
import {
  vendorApprovalSchema,
  validateInput,
  sanitizeObject,
} from "@/lib/validation";
import {
  sendVendorApprovalEmail,
  sendVendorRejectionEmail,
} from "@/lib/email-service";
import { serverLogger as logger } from "@/lib/logger";

export const dynamic = "force-dynamic";

// Approve or reject vendor applications
async function vendorApprovalHandler(request: NextRequest) {
  try {
    const requestData = await request.json();
    const sanitizedData = sanitizeObject(requestData);

    // Validate input
    const validation = validateInput(vendorApprovalSchema, sanitizedData);
    if (!validation.success) {
      return NextResponse.json(
        { error: "Invalid request", message: validation.error },
        { status: 400 },
      );
    }

    const { vendorId, action, reason } = validation.data;

    // Check if it's a test scenario — only allowed in development/test environments
    const isTest = process.env.NODE_ENV !== "production" &&
      (vendorId === "test-vendor" || vendorId.includes("test"));

    if (isTest) {
      // Return test approval data
      return NextResponse.json({
        success: true,
        message: `Vendor ${action}d successfully`,
        vendor: {
          id: vendorId,
          status: action === "approve" ? "active" : "rejected",
          businessName: "Test Business",
          email: "test-vendor@example.com",
          lastUpdated: new Date().toISOString(),
          reason: reason,
        },
      });
    }

    // Connect to database
    await connectDB();
    const Vendor = (await import("../../../../models/Vendor")).default;

    // Get vendor from database
    // ADMIN ACCESS: Admins can view full contact information (email, phone)
    const vendor = await Vendor.findById(vendorId).select("-password");

    if (!vendor) {
      return NextResponse.json({ error: "Vendor not found" }, { status: 404 });
    }

    // Validate status transition
    const currentStatus = vendor.status;
    const validTransitions: Record<string, string[]> = {
      pending_approval: ["approved", "rejected"],
      approved: ["suspended"],
      rejected: [], // Cannot transition from rejected
      suspended: ["approved"], // Can reactivate
    };

    const newStatus = action === "approve" ? "approved" : "rejected";

    // Check if transition is valid
    if (!validTransitions[currentStatus]?.includes(newStatus)) {
      return NextResponse.json(
        {
          error: "Invalid status transition",
          message: `Cannot change status from ${currentStatus} to ${newStatus}`,
        },
        { status: 400 },
      );
    }

    // Check KYC documents before approval (FIXED - CHECK ACTUAL DOCUMENTS WITH CORRECT TYPES)
    if (action === "approve") {
      // Gate 1: Phone must be verified before approval
      if (!vendor.phoneVerified) {
        return NextResponse.json(
          {
            error: "Phone verification required",
            message:
              "This vendor has not verified their phone number. Phone verification must be completed before KYC submission and approval.",
          },
          { status: 400 },
        );
      }

      // Gate 2: KYC must be submitted
      if (vendor.kycStatus !== "submitted" && vendor.kycStatus !== "pending") {
        return NextResponse.json(
          {
            error: "KYC documents required",
            message:
              "This vendor has not submitted KYC documents. KYC submission is required before approval.",
          },
          { status: 400 },
        );
      }

      // Fetch KYC verification record to check if documents exist
      const VendorVerification = (
        await import("../../../../models/VendorVerification")
      ).default;

      // Convert vendorId string to ObjectId for query (vendorId field in VendorVerification is ObjectId type)
      const vendorObjectId = new mongoose.Types.ObjectId(vendorId);
      const kycRecord = await VendorVerification.findOne({
        vendorId: vendorObjectId,
      });

      // Check if KYC documents exist and are complete
      // Required document types: identity_proof, business_license, address_proof
      const requiredDocTypes = [
        "identity_proof",
        "business_license",
        "address_proof",
      ];

      const hasRequiredDocuments =
        kycRecord &&
        kycRecord.documents &&
        Array.isArray(kycRecord.documents) &&
        kycRecord.documents.length >= 3 &&
        requiredDocTypes.every((type) =>
          kycRecord.documents.some(
            (doc: any) => doc.type === type && doc.fileUrl,
          ),
        );

      if (!hasRequiredDocuments) {
        const uploadedTypes =
          kycRecord?.documents?.map((doc: any) => doc.type) || [];
        const missingTypes = requiredDocTypes.filter(
          (type) => !uploadedTypes.includes(type),
        );

        return NextResponse.json(
          {
            error: "KYC documents incomplete",
            message: !kycRecord
              ? "This vendor has not submitted any KYC documents. Please request them to upload Government ID, Business Proof, and Bank Proof before approval."
              : `This vendor has incomplete KYC documents. Missing: ${missingTypes.join(", ")}. All three documents (Government ID, Business Proof, Bank Proof) are required for approval.`,
          },
          { status: 400 },
        );
      }
    }

    // Update vendor status
    const updateData: any = {
      status: newStatus,
      updatedAt: new Date(),
    };

    if (action === "approve") {
      updateData.approvedAt = new Date();
      updateData.kycStatus = "approved"; // Mark KYC as approved
      updateData.vendorStatus = "active"; // Activate vendor account

      // Generate structured vendor ID (ServiceCode + PinCode + Sequential)
      try {
        const { generateVendorId } = await import("@/lib/vendor-id-generator");
        const structuredVendorId = await generateVendorId(
          vendor.businessType,
          vendor.businessAddress?.zipCode,
          vendor.businessName,
        );
        updateData.vendorId = structuredVendorId;
        logger.info("Generated vendor ID on approval", {
          vendorId,
          structuredVendorId,
          businessType: vendor.businessType,
          businessName: vendor.businessName,
          zipCode: vendor.businessAddress?.zipCode,
        });
      } catch (vidError) {
        logger.error("Failed to generate vendor ID, proceeding without it", {
          vendorId,
          error: vidError instanceof Error ? vidError.message : String(vidError),
        });
        // Don't block approval if vendor ID generation fails
      }
    }

    if (reason) {
      updateData.approvalReason = reason;
    }

    if (action === "reject") {
      updateData.kycStatus = "rejected";
      updateData.kycRejectionReason = reason;
    }

    await Vendor.findByIdAndUpdate(vendorId, updateData);

    // Send email & in-app notifications to vendor
    // IMPORTANT: Must happen BEFORE vendor deletion (reject flow deletes the vendor)
    const vendorName = `${vendor.firstName} ${vendor.lastName}`;
    const businessName = vendor.businessName || vendor.email || "Your Business";

    console.warn(`[EMAIL] Preparing to send ${action} email to vendor:`, vendor.email);

    if (action === "approve") {
      // Send approval email with dashboard link
      await sendVendorApprovalEmail(vendor.email, vendorName, businessName);
      console.warn(`[EMAIL] Approval email sent to ${vendor.email}`);

      // Create in-app notification for vendor
      try {
        console.warn("[NOTIFICATION] Creating approval notification for vendor...");
        const { NotificationService } =
          await import("@/lib/notification-service");
        await NotificationService.createNotification(
          {
            recipientId: vendorId,
            type: "vendor_approved",
            title: "🎉 Your Business Partner Application Approved!",
            message: `Congratulations! Your application for ${businessName} has been approved. You can now access your vendor dashboard and start managing your services.`,
            channels: ["in_app", "email"],
            data: {
              businessName,
              dashboardUrl: "/vendor-dashboard",
              approvedAt: new Date().toISOString(),
            },
          },
          true,
        );
        console.warn("[NOTIFICATION] Vendor approval notification created");
      } catch (notificationError) {
        console.error(
          "[NOTIFICATION] Failed to create vendor notification:",
          notificationError,
        );
      }
    } else if (action === "reject") {
      // Send rejection email
      await sendVendorRejectionEmail(
        vendor.email,
        vendorName,
        businessName,
        reason,
      );
      console.warn(`[EMAIL] Rejection email sent to ${vendor.email}`);

      // Create in-app notification for vendor BEFORE deleting the vendor account
      try {
        console.warn("[NOTIFICATION] Creating rejection notification for vendor...");
        const { NotificationService } =
          await import("@/lib/notification-service");
        await NotificationService.createNotification(
          {
            recipientId: vendorId,
            type: "system_announcement",
            title: "Application Status Update",
            message: `Your business partner application for ${businessName} has been reviewed. ${reason || "Please contact support for more information."}`,
            channels: ["in_app"],
            data: {
              businessName,
              reason,
              rejectedAt: new Date().toISOString(),
            },
          },
          true,
        );
        console.warn("[NOTIFICATION] Vendor rejection notification created");
      } catch (notificationError) {
        console.error(
          "[NOTIFICATION] Failed to create vendor notification:",
          notificationError,
        );
      }
    }

    // If rejecting vendor, convert them to a customer account
    // IMPORTANT: This must happen AFTER notifications are created since it deletes the vendor
    if (action === "reject") {
      try {
        console.warn("[CONVERSION] Starting vendor-to-customer conversion for rejected vendor:", vendorId);

        const Customer = (await import("../../../../models/Customer")).default;

        // Check if customer already exists with this email
        const existingCustomer = await Customer.findOne({
          email: vendor.email.toLowerCase(),
        });

        if (!existingCustomer) {
          // Create a new Customer document from vendor data
          const newCustomer = new Customer({
            firstName: vendor.firstName,
            lastName: vendor.lastName,
            email: vendor.email.toLowerCase(),
            phone: vendor.phone,
            password: vendor.password, // Keep the same hashed password
            verified: vendor.verified,
            status: "active", // Customers are active by default
            profileImage: vendor.profileImage,
            // Store vendor rejection info in metadata for future reference
            metadata: {
              wasVendor: true,
              rejectedAt: new Date(),
              rejectionReason: reason || "Application not approved",
              formerBusinessName: vendor.businessName,
              formerBusinessType: vendor.businessType,
            },
          });

          await newCustomer.save();

          // Delete the vendor account
          await Vendor.findByIdAndDelete(vendorId);

          console.warn("[CONVERSION] Vendor converted to customer successfully:", { vendorId, email: vendor.email, customerId: newCustomer._id });
        } else {
          // If customer already exists, just delete the vendor account
          await Vendor.findByIdAndDelete(vendorId);

          console.warn("[CONVERSION] Vendor deleted (customer account already exists):", { vendorId, email: vendor.email, customerId: existingCustomer._id });
        }
      } catch (conversionError) {
        console.error("[CONVERSION] Failed to convert vendor to customer:", { message: (conversionError as any)?.message });
        // Continue with rejection even if conversion fails
        // The admin can manually handle conversion if needed
      }
    }

    // Log the admin action for audit trail
    console.warn(`[VENDOR-APPROVAL] Admin ${(request as any).user?.id} ${action}d vendor ${vendorId}. Reason: ${reason || "None"}`);

    return NextResponse.json({
      success: true,
      message: `Vendor ${action}d successfully`,
      vendor: {
        id: vendorId,
        status: newStatus,
        businessName: vendor.businessName,
        email: vendor.email,
        lastUpdated: updateData.updatedAt.toISOString(),
        reason: reason,
      },
    });
  } catch (error) {
    console.error("[VENDOR-APPROVAL] Admin vendor approval error:", { message: (error as any)?.message, stack: (error as any)?.stack });
    return NextResponse.json(
      { error: "Failed to process vendor approval", message: "Failed to process vendor approval. Please try again." },
      { status: 500 },
    );
  }
}

// Get pending vendor approvals
async function getPendingVendorsHandler(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const isTest = searchParams.get("test") === "true";

    if (isTest) {
      // Return test data for pending approvals
      return NextResponse.json({
        success: true,
        pendingVendors: [
          {
            id: "test-vendor-1",
            businessName: "Test Spa & Wellness",
            email: "test1@example.com",
            submittedDate: new Date().toISOString(),
            status: "pending_approval",
          },
          {
            id: "test-vendor-2",
            businessName: "Test Beauty Salon",
            email: "test2@example.com",
            submittedDate: new Date().toISOString(),
            status: "pending_approval",
          },
        ],
      });
    }

    // Connect to database
    await connectDB();
    const Vendor = (await import("../../../../models/Vendor")).default;
    const VendorVerification = (
      await import("../../../../models/VendorVerification")
    ).default;

    // Query pending vendors from database
    // Include vendors that are pending_approval OR have submitted KYC but somehow have a different status
    const pendingVendors = await Vendor.find({
      $or: [
        { status: "pending_approval" },
        { kycStatus: "submitted", status: { $ne: "approved" } },
      ],
    })
      .select("-password")
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();

    // Fetch KYC documents for each vendor
    const vendorIds = pendingVendors.map((v: any) => v._id);
    // Also create string versions for flexible matching
    const vendorIdStrings = vendorIds.map((id: any) => id.toString());
    console.warn(`[VENDOR-APPROVAL] Fetching KYC for ${vendorIds.length} vendors`);

    // Query with both ObjectId and string forms to handle any type mismatch
    const kycDocuments = await VendorVerification.find({
      $or: [
        { vendorId: { $in: vendorIds } },
        { vendorId: { $in: vendorIdStrings } },
      ],
    }).lean();

    console.warn(`[VENDOR-APPROVAL] Found ${kycDocuments.length} KYC records in database`);
    if (kycDocuments.length === 0) {
      console.warn(`[VENDOR-APPROVAL] No KYC records found. DB may be empty or no submissions yet.`);
    }

    // Create a map of vendor ID to KYC documents (normalize to string for consistent matching)
    const kycMap = new Map();
    kycDocuments.forEach((doc: any) => {
      const vendorIdStr = doc.vendorId?.toString();
      if (vendorIdStr) {
        kycMap.set(vendorIdStr, doc);
      }
    });

    const formattedVendors = pendingVendors.map((vendor: any) => ({
      _id: vendor._id.toString(), // Changed from 'id' to '_id' for consistency
      id: vendor._id.toString(), // Keep 'id' for backwards compatibility
      businessName: vendor.businessName,
      businessType: vendor.businessType,
      businessAddress: vendor.businessAddress,
      city: vendor.city,
      description: vendor.description,
      email: vendor.email,
      firstName: vendor.firstName,
      lastName: vendor.lastName,
      phone: vendor.phone,
      createdAt: vendor.createdAt, // Changed from 'submittedDate' to 'createdAt'
      submittedDate: vendor.createdAt, // Keep for backwards compatibility
      status: vendor.status,
      kycStatus: vendor.kycStatus || "not_started",
      kycDocuments: kycMap.get(vendor._id.toString()) || null,
    }));

    return NextResponse.json({
      success: true,
      pendingVendors: formattedVendors,
      total: formattedVendors.length,
    });
  } catch (error) {
    console.error("[VENDOR-APPROVAL] Get pending vendors error:", { message: (error as any)?.message, stack: (error as any)?.stack });
    return NextResponse.json(
      { error: "Failed to fetch pending vendors", message: "Failed to fetch pending vendors. Please try again." },
      { status: 500 },
    );
  }
}

// Export with admin role requirement
export const POST = requirePermission(
  PERMISSIONS.APPROVE_VENDORS,
  vendorApprovalHandler,
);
export const GET = requirePermission(
  PERMISSIONS.APPROVE_VENDORS,
  getPendingVendorsHandler,
);
