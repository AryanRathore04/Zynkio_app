import { NextRequest, NextResponse } from "next/server";
import { requirePermission } from "@/lib/middleware";
import { connectDB } from "@/lib/mongodb";
import { PERMISSIONS } from "@/lib/permissions";
import { validateInput, sanitizeObject } from "@/lib/validation";
import { z } from "zod";

export const dynamic = "force-dynamic";

// Schema for vendor to customer conversion
const vendorToCustomerSchema = z.object({
  vendorId: z.string().min(1, "Vendor ID is required"),
  reason: z.string().optional(),
});

/**
 * POST /api/admin/vendor-to-customer
 * Convert a rejected vendor back to a customer account
 * This allows rejected vendors to still use the platform as customers
 */
async function convertVendorToCustomerHandler(request: NextRequest) {
  try {
    const requestData = await request.json();
    const sanitizedData = sanitizeObject(requestData);

    // Validate input
    const validation = validateInput(vendorToCustomerSchema, sanitizedData);
    if (!validation.success) {
      return NextResponse.json(
        { error: "Invalid request", message: validation.error },
        { status: 400 },
      );
    }

    const { vendorId, reason } = validation.data;

    // Connect to database
    await connectDB();
    const Vendor = (await import("@/models/Vendor")).default;
    const Customer = (await import("@/models/Customer")).default;

    // Get vendor from database
    const vendor = await Vendor.findById(vendorId);

    if (!vendor) {
      return NextResponse.json({ error: "Vendor not found" }, { status: 404 });
    }

    // Check if vendor is in a state that allows conversion
    // Only rejected or suspended vendors can be converted to customers
    if (!["rejected", "suspended"].includes(vendor.status)) {
      return NextResponse.json(
        {
          error: "Invalid vendor status",
          message: `Only rejected or suspended vendors can be converted to customers. Current status: ${vendor.status}`,
        },
        { status: 400 },
      );
    }

    // Check if customer already exists with this email
    const existingCustomer = await Customer.findOne({
      email: vendor.email.toLowerCase(),
    });

    if (existingCustomer) {
      // If customer already exists, just delete the vendor account
      await Vendor.findByIdAndDelete(vendorId);

      return NextResponse.json({
        success: true,
        message:
          "Vendor account removed. User can now use their existing customer account.",
        customerId: existingCustomer._id.toString(),
        note: "Customer account already existed",
      });
    }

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
        rejectionReason: reason || "Administrative action",
        formerBusinessName: vendor.businessName,
        formerBusinessType: vendor.businessType,
      },
    });

    await newCustomer.save();

    // Delete the vendor account
    await Vendor.findByIdAndDelete(vendorId);

    console.warn("[VENDOR-TO-CUSTOMER] Vendor converted to customer:", { vendorId, email: vendor.email, businessName: vendor.businessName, customerId: newCustomer._id, reason });

    return NextResponse.json({
      success: true,
      message:
        "Vendor account converted to customer successfully. User can now use the platform as a customer.",
      data: {
        customerId: newCustomer._id.toString(),
        email: newCustomer.email,
        firstName: newCustomer.firstName,
        lastName: newCustomer.lastName,
        convertedAt: new Date().toISOString(),
      },
    });
  } catch (error) {
    console.error("[VENDOR-TO-CUSTOMER] Conversion error:", { message: (error as any)?.message, stack: (error as any)?.stack });
    return NextResponse.json(
      {
        error: "Failed to convert vendor to customer",
        message: "Failed to convert vendor to customer. Please try again.",
      },
      { status: 500 },
    );
  }
}

// Export with admin permission requirement
export const POST = requirePermission(
  PERMISSIONS.APPROVE_VENDORS,
  convertVendorToCustomerHandler,
);
