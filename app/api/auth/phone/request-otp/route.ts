import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { withRateLimit } from "@/lib/middleware";
import { serverLogger as logger } from "@/lib/logger";
import {
  normalizePhoneNumber,
  isValidPhoneNumber,
  sendOTPSMS,
} from "@/lib/sms-service";
import {
  generateOTP,
  storeOTP,
  isInCooldown,
  setCooldown,
  getRemainingCooldown,
} from "@/lib/otp-service";

export const dynamic = "force-dynamic";

/**
 * POST /api/auth/phone/request-otp
 *
 * Request OTP for phone-based authentication
 *
 * Security Features:
 * - Rate limiting: 5 requests per 15 minutes per IP
 * - Cooldown: 60 seconds between requests per phone number
 * - Cryptographically secure OTP generation
 * - OTP hashed before storage
 * - Generic error messages (prevents user enumeration)
 * - No OTP returned in response (SMS only)
 *
 * Flow:
 * 1. Validate and normalize phone number
 * 2. Check cooldown period
 * 3. Generate secure OTP
 * 4. Hash and store OTP with 5-minute expiry
 * 5. Send OTP via SMS
 * 6. Set cooldown
 *
 * Note: This endpoint does NOT check if user exists
 * This prevents user enumeration attacks
 * Both signup and signin use the same OTP flow
 */
async function requestOTPHandler(request: Request) {
  console.warn("[REQUEST-OTP] Starting OTP request...");

  try {
    const body = await request.json();
    const { phone } = body;

    // Validate phone number presence
    if (!phone) {
      console.error("[REQUEST-OTP] Missing phone number");
      return NextResponse.json(
        { error: "Phone number is required", message: "Phone number is required" },
        { status: 400 },
      );
    }

    // Normalize phone number
    const normalizedPhone = normalizePhoneNumber(phone);
    console.warn("[REQUEST-OTP] Processing phone:", normalizedPhone.substring(0, 3) + "***");

    // Validate phone number format
    if (!isValidPhoneNumber(normalizedPhone)) {
      console.error("[REQUEST-OTP] Invalid phone number format:", normalizedPhone.substring(0, 3) + "***");
      return NextResponse.json(
        {
          error:
            "Invalid phone number format. Please use international format (e.g., +919876543210)",
          message: "Invalid phone number format. Please use international format (e.g., +919876543210)",
        },
        { status: 400 },
      );
    }

    // SECURITY: Check cooldown period (60 seconds)
    if (isInCooldown(normalizedPhone)) {
      const remaining = getRemainingCooldown(normalizedPhone);
      console.warn("[REQUEST-OTP] Phone in cooldown:", normalizedPhone.substring(0, 3) + "***", "remaining:", remaining);

      return NextResponse.json(
        {
          error: `Please wait ${remaining} seconds before requesting another OTP`,
          message: `Please wait ${remaining} seconds before requesting another OTP`,
          remainingSeconds: remaining,
        },
        { status: 429 },
      );
    }

    // Connect to database
    console.warn("[REQUEST-OTP] Connecting to database...");
    try {
      await connectDB();
      console.warn("[REQUEST-OTP] Database connection established");
    } catch (dbError) {
      console.error("[REQUEST-OTP] Database connection failed:", dbError);
      logger.error("Database connection failed during OTP request", {
        error: dbError,
      });
      return NextResponse.json(
        {
          error: "Service temporarily unavailable",
          message: "Service temporarily unavailable. Please try again.",
          code: "DATABASE_CONNECTION_ERROR",
        },
        { status: 503 },
      );
    }

    // SECURITY NOTE: We do NOT check if user exists
    // This prevents user enumeration attacks
    // The verify endpoint will handle user lookup/creation

    // Generate cryptographically secure OTP
    console.warn("[REQUEST-OTP] Generating OTP...");
    const otp = generateOTP();

    // Hash and store OTP with 5-minute expiry
    await storeOTP(normalizedPhone, otp, 5);
    console.warn("[REQUEST-OTP] OTP stored successfully");

    // Send OTP via SMS using Twilio Verify (generates and sends OTP automatically)
    console.warn("[REQUEST-OTP] Sending OTP via SMS...");
    const smsResult = await sendOTPSMS(normalizedPhone);

    if (!smsResult.success) {
      console.error("[REQUEST-OTP] Failed to send SMS:", smsResult.error);
      logger.error("Failed to send OTP SMS", {
        phone: normalizedPhone.substring(0, 6) + "***",
        error: smsResult.error,
      });

      // In development, still return success (OTP stored, just not sent)
      if (process.env.NODE_ENV !== "development") {
        return NextResponse.json(
          {
            error: "Failed to send OTP. Please try again.",
            message: "Failed to send OTP. Please try again.",
            code: "SMS_SEND_FAILED",
          },
          { status: 500 },
        );
      }
    }

    console.warn("[REQUEST-OTP] OTP sent successfully");

    // SECURITY: Set cooldown to prevent spam
    setCooldown(normalizedPhone);

    // Log success (audit trail)
    logger.info("OTP requested", {
      phone: normalizedPhone.substring(0, 6) + "***",
      messageId: smsResult.messageId,
    });

    // SECURITY: Generic success message
    // Never reveal if phone is registered or not
    // CRITICAL: OTP is NEVER returned in response (even in dev)
    // Check SMS logs or console for development testing
    return NextResponse.json(
      {
        success: true,
        message: "OTP sent successfully. Valid for 5 minutes.",
      },
      { status: 200 },
    );
  } catch (error) {
    console.error("[REQUEST-OTP] Unexpected error:", { message: (error as any)?.message, stack: (error as any)?.stack });
    logger.error("Error requesting OTP", {
      error: error instanceof Error ? error.message : String(error),
    });

    return NextResponse.json(
      {
        error: "Failed to process OTP request",
        message: "Failed to process OTP request. Please try again.",
        code: "OTP_REQUEST_FAILED",
      },
      { status: 500 },
    );
  }
}

// Rate limit: 5 requests per 15 minutes per IP
// This prevents abuse and protects SMS quota
export const POST = withRateLimit(requestOTPHandler, 900000, 5);
