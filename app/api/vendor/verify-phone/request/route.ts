import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/middleware";
import { connectDB } from "@/lib/mongodb";
import {
  isInCooldown,
  setCooldown,
  getRemainingCooldown,
} from "@/lib/otp-service";
import {
  sendOTPSMS,
  normalizePhoneNumber,
  isValidPhoneNumber,
} from "@/lib/sms-service";
import { phoneExists } from "@/lib/user-model-utils";
import { serverLogger as logger } from "@/lib/logger";

export const dynamic = "force-dynamic";

/**
 * POST /api/vendor/verify-phone/request
 * Request OTP for vendor phone verification using Twilio Verify
 *
 * Auth: Required (vendor only)
 * Body: { phone: string }
 *
 * NOTE: This now uses Twilio Verify API which handles OTP generation,
 * storage, expiry, and delivery internally. No need to generate or store OTP.
 */
async function requestPhoneOTPHandler(request: NextRequest) {
  const currentUser = (request as any).user;

  // Guard: Twilio credentials must be present at runtime (set in Vercel env vars)
  if (
    !process.env.TWILIO_ACCOUNT_SID ||
    !process.env.TWILIO_AUTH_TOKEN ||
    !process.env.TWILIO_VERIFY_SERVICE_SID
  ) {
    console.error("[VENDOR-PHONE] CRITICAL: Twilio env vars not configured", {
      hasAccountSid: !!process.env.TWILIO_ACCOUNT_SID,
      hasAuthToken: !!process.env.TWILIO_AUTH_TOKEN,
      hasVerifyServiceSid: !!process.env.TWILIO_VERIFY_SERVICE_SID,
    });
    return NextResponse.json(
      {
        error: "SMS service not configured",
        message: "Phone verification is temporarily unavailable. Please contact support.",
      },
      { status: 503 },
    );
  }

  console.warn("[VENDOR-PHONE] Request OTP initiated (Twilio Verify)");

  // Validate authentication
  if (!currentUser) {
    console.error("[VENDOR-PHONE] No authenticated user");
    return NextResponse.json(
      { error: "Authentication required", message: "Authentication required" },
      { status: 401 },
    );
  }

  if (currentUser.userType !== "vendor") {
    console.error("[VENDOR-PHONE] User is not a vendor:", currentUser.userType);
    return NextResponse.json(
      { error: "Only vendors can verify phone", message: "Only vendors can verify phone" },
      { status: 403 },
    );
  }

  try {
    const { phone } = await request.json();

    if (!phone) {
      return NextResponse.json(
        { error: "Phone number required" },
        { status: 400 },
      );
    }

    // Normalize and validate phone number
    const normalizedPhone = normalizePhoneNumber(phone);
    console.warn("[VENDOR-PHONE] Normalized phone:", normalizedPhone.substring(0, 3) + "***");

    if (!isValidPhoneNumber(normalizedPhone)) {
      return NextResponse.json(
        { error: "Invalid phone number format" },
        { status: 400 },
      );
    }

    // Check if phone already in use by another user (exclude current user)
    await connectDB();
    const phoneInUse = await phoneExists(normalizedPhone, currentUser.id);
    if (phoneInUse) {
      console.warn("[VENDOR-PHONE] Phone already registered to a different account");
      return NextResponse.json(
        { error: "This phone number is already registered to another account", message: "This phone number is already registered to another account." },
        { status: 409 },
      );
    }

    // Check cooldown (our own rate limiting)
    if (isInCooldown(normalizedPhone)) {
      const remaining = getRemainingCooldown(normalizedPhone);
      console.warn("[VENDOR-PHONE] Phone in cooldown:", remaining, "seconds");
      return NextResponse.json(
        {
          error: `Please wait ${remaining} seconds before requesting another code`,
          message: `Please wait ${remaining} seconds before requesting another code.`,
          remainingSeconds: remaining,
        },
        { status: 429 },
      );
    }

    // Send OTP via Twilio Verify (no need to generate or store OTP)
    // DEV BYPASS: skip Twilio entirely in non-production environments
    if (process.env.NODE_ENV !== "production") {
      setCooldown(normalizedPhone);
      console.warn("[VENDOR-PHONE] DEV MODE: Skipping Twilio, use OTP 123456");
      return NextResponse.json({
        success: true,
        message: "DEV MODE: Use code 123456 to verify",
      });
    }

    const smsResult = await sendOTPSMS(normalizedPhone);
    if (!smsResult.success) {
      console.error("[VENDOR-PHONE] Failed to send OTP:", smsResult.error);
      return NextResponse.json(
        { error: "Failed to send verification code. Please try again.", message: "Failed to send verification code. Please try again." },
        { status: 500 },
      );
    }

    // Set cooldown for our rate limiting
    setCooldown(normalizedPhone);

    logger.info("Vendor phone verification OTP sent via Twilio Verify", {
      vendorId: currentUser.id,
      phone: normalizedPhone.substring(0, 6) + "***",
    });

    console.warn("[VENDOR-PHONE] OTP sent successfully via Twilio Verify");

    return NextResponse.json({
      success: true,
      message: "Verification code sent successfully",
    });
  } catch (error: any) {
    console.error("[VENDOR-PHONE] Unexpected error:", { message: error?.message, stack: error?.stack });
    logger.error("Vendor phone verification error", { error: error.message });
    return NextResponse.json(
      { error: "Failed to process request", message: "Failed to process request. Please try again." },
      { status: 500 },
    );
  }
}

export const POST = requireAuth(requestPhoneOTPHandler);
