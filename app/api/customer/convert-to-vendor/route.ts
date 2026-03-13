import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { verifyAccessToken, generateTokens, createRefreshTokenCookie } from "@/lib/auth";
import { serverLogger as logger } from "@/lib/logger";

export const dynamic = "force-dynamic";

/**
 * POST /api/customer/convert-to-vendor
 * 
 * Converts a customer account to vendor_pending status,
 * creating a vendor record while preserving the customer's data.
 * The customer record is kept with metadata marking the conversion.
 */
export async function POST(request: NextRequest) {
  try {
    // Authenticate the request
    const authHeader = request.headers.get("authorization");
    const token = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : null;

    if (!token) {
      return NextResponse.json(
        { error: "Authentication required" },
        { status: 401 }
      );
    }

    const decoded = verifyAccessToken(token);
    if (!decoded || !decoded.id) {
      return NextResponse.json(
        { error: "Invalid or expired token" },
        { status: 401 }
      );
    }

    // Only customers can convert
    if (decoded.userType !== "customer") {
      return NextResponse.json(
        { error: "Only customer accounts can be converted to vendor" },
        { status: 400 }
      );
    }

    await connectDB();

    const Customer = (await import("@/models/Customer")).default;
    const Vendor = (await import("@/models/Vendor")).default;

    // Find the customer
    const customer = await Customer.findById(decoded.id).select("+password +googleId +facebookId");
    if (!customer) {
      return NextResponse.json(
        { error: "Customer account not found" },
        { status: 404 }
      );
    }

    // Check if a vendor with this email already exists
    const existingVendor = await Vendor.findOne({ email: customer.email });
    if (existingVendor) {
      // If a provisional vendor was left behind (e.g., user abandoned last time), clean it up
      if (existingVendor.isProvisional) {
        await Vendor.findByIdAndDelete(existingVendor._id);
      } else {
        return NextResponse.json(
          { error: "A vendor account with this email already exists" },
          { status: 409 }
        );
      }
    }

    // Create a provisional vendor record — only name, email, and auth data.
    // All business details (name, type, address, services) are collected during onboarding.
    const vendorData: any = {
      firstName: customer.firstName,
      lastName: customer.lastName,
      email: customer.email,
      phone: customer.phone || "",
      password: customer.password, // Already hashed — reuse existing credential
      googleId: customer.googleId || undefined,
      facebookId: customer.facebookId || undefined,
      profileImage: customer.profileImage || undefined,
      authProvider: customer.googleId ? "google" : customer.facebookId ? "facebook" : "email",

      // Provisional state — will be cleared once onboarding is fully complete
      isProvisional: true,
      convertedFromCustomerId: customer._id.toString(),

      // Defaults — filled in during onboarding steps
      serviceType: "in_store",
      verified: false,
      status: "pending_approval",
      phoneVerified: false,
      vendorStatus: "inactive",
      kycStatus: "not_started",
      averageRating: 0,
      ratingSum: 0,
      ratingCount: 0,
      totalBookings: 0,
      onboardingCompleted: false,
    };

    const newVendor = await Vendor.create(vendorData);

    logger.info("Provisional vendor created from customer", {
      customerId: decoded.id,
      vendorId: newVendor._id.toString(),
      email: customer.email,
    });

    // Generate new tokens for the vendor account
    const tokenPayload = {
      id: newVendor._id.toString(),
      email: newVendor.email,
      phone: newVendor.phone || undefined,
      userType: "vendor" as const,
    };
    const tokens = generateTokens(tokenPayload);

    const response = NextResponse.json({
      success: true,
      message: "Account converted to vendor successfully. Please complete vendor onboarding.",
      vendorId: newVendor._id.toString(),
      nextStep: "/vendor/verify-phone",
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
    });

    // Also set refresh token as HttpOnly cookie
    response.headers.set("Set-Cookie", createRefreshTokenCookie(tokens.refreshToken));

    return response;
  } catch (error) {
    logger.error("Customer to vendor conversion failed", {
      error: error instanceof Error ? error.message : String(error),
    });
    return NextResponse.json(
      { error: "Failed to convert account" },
      { status: 500 }
    );
  }
}
