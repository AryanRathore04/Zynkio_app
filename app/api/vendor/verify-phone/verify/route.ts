import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/middleware";
import { connectDB } from "@/lib/mongodb";
import { normalizePhoneNumber, verifyOTPSMS } from "@/lib/sms-service";
import { serverLogger as logger } from "@/lib/logger";
import Vendor from "@/models/Vendor";

export const dynamic = "force-dynamic";

/**
 * POST /api/vendor/verify-phone/verify
 * Verify phone number with OTP code using Twilio Verify
 *
 * Auth: Required (vendor only)
 * Body: { phone: string, otp: string }
 *
 * NOTE: This now uses Twilio Verify API which handles OTP verification,
 * attempt tracking, and expiry internally. No need to check stored OTP.
 */
async function verifyPhoneOTPHandler(request: NextRequest) {
  const currentUser = (request as any).user;

  console.warn("[VENDOR-PHONE-VERIFY] Starting verification (Twilio Verify)");

  // Validate authentication
  if (!currentUser) {
    console.error("[VENDOR-PHONE-VERIFY] No authenticated user");
    return NextResponse.json(
      { error: "Authentication required", message: "Authentication required" },
      { status: 401 },
    );
  }

  if (currentUser.userType !== "vendor") {
    console.error("[VENDOR-PHONE-VERIFY] User is not a vendor");
    return NextResponse.json(
      { error: "Only vendors can verify phone", message: "Only vendors can verify phone" },
      { status: 403 },
    );
  }

  try {
    const { phone, otp } = await request.json();

    if (!phone || !otp) {
      return NextResponse.json(
        { error: "Phone number and verification code are required" },
        { status: 400 },
      );
    }

    const normalizedPhone = normalizePhoneNumber(phone);
    console.warn("[VENDOR-PHONE-VERIFY] Verifying OTP for phone:", normalizedPhone.substring(0, 3) + "***");

    // Verify OTP via Twilio Verify (handles all validation internally)
    // DEV BYPASS: accept "123456" in non-production environments
    if (process.env.NODE_ENV !== "production") {
      if (otp !== "123456") {
        return NextResponse.json(
          { error: "DEV MODE: Use code 123456", message: "DEV MODE: Use code 123456" },
          { status: 401 },
        );
      }
    } else {
    const verifyResult = await verifyOTPSMS(normalizedPhone, otp);

    if (!verifyResult.success) {
      console.error("[VENDOR-PHONE-VERIFY] Invalid OTP");
      return NextResponse.json(
        {
          error:
            verifyResult.error ||
            "Invalid verification code. Please try again.",
          message: verifyResult.error || "Invalid verification code. Please try again.",
        },
        { status: 401 },
      );
    }
    }

    console.warn("[VENDOR-PHONE-VERIFY] OTP verified successfully");

    // Update vendor in database
    await connectDB();
    const vendor = await Vendor.findById(currentUser.id);

    if (!vendor) {
      console.error("[VENDOR-PHONE-VERIFY] Vendor not found");
      return NextResponse.json({ error: "Vendor not found", message: "Vendor not found" }, { status: 404 });
    }

    // Update phone verification
    const oldPhone = vendor.phone;
    vendor.phone = normalizedPhone;
    vendor.phoneVerified = true;
    vendor.phoneVerifiedAt = new Date();
    await vendor.save();

    console.warn("[VENDOR-PHONE-VERIFY] Vendor updated successfully", { vendorId: currentUser.id });

    logger.info("Vendor phone verified successfully via Twilio Verify", {
      vendorId: currentUser.id,
      phone: normalizedPhone.substring(0, 6) + "***",
    });

    return NextResponse.json({
      success: true,
      message: "Phone number verified successfully",
      data: {
        phoneVerified: true,
        phone: normalizedPhone,
      },
    });
  } catch (error: any) {
    console.error("[VENDOR-PHONE-VERIFY] Unexpected error:", { message: error?.message, stack: error?.stack });
    logger.error("Vendor phone verification error", { error: error.message });
    return NextResponse.json(
      { error: "Failed to verify phone number", message: "Failed to verify phone number. Please try again." },
      { status: 500 },
    );
  }
}

export const POST = requireAuth(verifyPhoneOTPHandler);
