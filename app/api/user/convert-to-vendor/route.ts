import { NextRequest, NextResponse } from "next/server";
import { verifyAccessToken } from "@/lib/auth";
import { connectDB } from "@/lib/mongodb";
import Customer from "@/models/Customer";
import Vendor from "@/models/Vendor";
import { adminEvents } from "@/lib/events/admin-events";

/**
 * POST /api/user/convert-to-vendor
 * Convert a customer account to a vendor account
 */
export async function POST(request: NextRequest) {
  try {
    const authHeader = request.headers.get("authorization");
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return NextResponse.json(
        { error: "Authentication required" },
        { status: 401 },
      );
    }

    const token = authHeader.substring(7);
    const decoded = verifyAccessToken(token);

    if (!decoded || !decoded.id) {
      return NextResponse.json({ error: "Invalid token" }, { status: 401 });
    }

    await connectDB();

    // Get the current customer
    const customer = await Customer.findById(decoded.id);

    if (!customer) {
      return NextResponse.json(
        { error: "Customer not found" },
        { status: 404 },
      );
    }

    // Check if user is already a vendor (shouldn't happen with Customer model)
    const existingVendor = await Vendor.findOne({ email: customer.email });
    if (existingVendor) {
      return NextResponse.json(
        { error: "A vendor account with this email already exists" },
        { status: 400 },
      );
    }

    // Get business details from request body
    const body = await request.json();
    const { businessName, businessType, businessAddress, phone, description } =
      body;

    // Validate required business information
    if (!businessName || !businessType) {
      return NextResponse.json(
        { error: "Business name and type are required" },
        { status: 400 },
      );
    }

    // Create a new Vendor document with customer's data
    const newVendor = new Vendor({
      firstName: customer.firstName,
      lastName: customer.lastName,
      email: customer.email,
      phone: phone || customer.phone,
      password: customer.password, // Keep the same hashed password
      businessName,
      businessType,
      businessAddress: businessAddress || {},
      verified: customer.verified,
      status: "pending_approval", // Vendors start as pending approval
      profileImage: customer.profileImage,
      description: description || "",
      onboardingCompleted: false, // They need to complete vendor onboarding
      rating: 0, // Reset rating for vendor profile
      totalReviews: 0,
      totalBookings: 0,
      payoutSettings: {
        isVerified: false,
      },
    });

    await newVendor.save();

    console.warn("[CONVERT] Customer converted to vendor:", { customerId: customer._id, email: customer.email, businessName, vendorId: newVendor._id });

    // Emit admin real-time event for vendor registration
    try {
      adminEvents.emitVendorRegistered({
        vendorId: newVendor._id.toString(),
        vendorName: `${newVendor.firstName} ${newVendor.lastName}`,
        businessName: newVendor.businessName,
        email: newVendor.email,
        status: "pending",
        registeredAt:
          newVendor.createdAt?.toISOString() || new Date().toISOString(),
        location: {
          city: newVendor.businessAddress?.city || "Unknown",
          state: newVendor.businessAddress?.state || "Unknown",
        },
      });
    } catch (eventError) {
      console.error("Failed to emit vendor registered event:", eventError);
      // Don't fail vendor creation if event emission fails
    }

    return NextResponse.json(
      {
        success: true,
        message:
          "Account converted to vendor successfully. Please complete your vendor onboarding.",
        data: {
          customerId: customer._id,
          vendorId: newVendor._id,
          userType: "vendor",
          status: "pending_approval",
          onboardingRequired: true,
        },
      },
      { status: 200 },
    );
  } catch (error) {
    console.error("Error converting user to vendor:", error);
    return NextResponse.json(
      {
        error: "Failed to convert account. Please try again.",
        ...(process.env.NODE_ENV !== "production" && { details: error instanceof Error ? error.message : "Unknown error" }),
      },
      { status: 500 },
    );
  }
}

/**
 * GET /api/user/convert-to-vendor
 * Check if user is eligible for conversion
 */
export async function GET(request: NextRequest) {
  try {
    const authHeader = request.headers.get("authorization");
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return NextResponse.json(
        { error: "Authentication required" },
        { status: 401 },
      );
    }

    const token = authHeader.substring(7);
    const decoded = verifyAccessToken(token);

    if (!decoded || !decoded.id) {
      return NextResponse.json({ error: "Invalid token" }, { status: 401 });
    }

    await connectDB();

    const customer = await Customer.findById(decoded.id);

    if (!customer) {
      return NextResponse.json(
        { error: "Customer not found" },
        { status: 404 },
      );
    }

    // Check eligibility - Customer can convert if no vendor account exists with their email
    const vendorExists = await Vendor.findOne({ email: customer.email });
    const isEligible = !vendorExists;

    console.warn("[CONVERSION CHECK]", { customerId: customer._id, isEligible, vendorExists: !!vendorExists });

    return NextResponse.json({
      eligible: isEligible,
      currentUserType: "customer",
      alreadyVendor: false,
      vendorAccountExists: !!vendorExists,
      message: isEligible
        ? "You can convert your account to a vendor account"
        : "A vendor account with your email already exists",
    });
  } catch (error) {
    console.error("Error checking conversion eligibility:", error);
    return NextResponse.json(
      { error: "Failed to check eligibility" },
      { status: 500 },
    );
  }
}
