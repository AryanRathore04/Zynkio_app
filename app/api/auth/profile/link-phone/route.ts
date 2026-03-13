import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { requireAuth, AuthenticatedRequest } from "@/lib/auth";
import { serverLogger as logger } from "@/lib/logger";
import {
  normalizePhoneNumber,
  isValidPhoneNumber,
  sendOTPSMS,
} from "@/lib/sms-service";
import {
  generateOTP,
  storeOTP,
  getOTP,
  verifyOTP,
  deleteOTP,
  incrementOTPAttempts,
  isInCooldown,
  setCooldown,
  getRemainingCooldown,
} from "@/lib/otp-service";

export const dynamic = "force-dynamic";

/**
 * POST /api/auth/profile/link-phone
 *
 * Link phone number to existing authenticated user account
 *
 * Security Features:
 * - Requires active authentication (JWT)
 * - Two-step process: request OTP → verify OTP
 * - No auto-merge (explicit user intent required)
 * - Prevents phone number reuse
 * - Cooldown enforcement
 * - Rate limiting
 *
 * Flow:
 * Step 1 - Request OTP:
 * POST { action: "request", phone: "+919876543210" }
 *
 * Step 2 - Verify OTP:
 * POST { action: "verify", phone: "+919876543210", otp: "123456" }
 *
 * IMPORTANT:
 * - User must be authenticated
 * - Phone cannot be linked to another user
 * - Linking is permanent (cannot be undone via API)
 */
async function linkPhoneHandler(req: AuthenticatedRequest) {
  console.warn("[LINK-PHONE] Starting phone linking...");

  try {
    const body = await req.json();
    const { action, phone, otp } = body;

    // Validate action
    if (!action || !["request", "verify"].includes(action)) {
      return NextResponse.json(
        { error: "Invalid action. Must be 'request' or 'verify'", message: "Invalid action. Must be 'request' or 'verify'" },
        { status: 400 },
      );
    }

    // Validate phone
    if (!phone) {
      return NextResponse.json(
        { error: "Phone number is required", message: "Phone number is required" },
        { status: 400 },
      );
    }

    // Normalize phone
    const normalizedPhone = normalizePhoneNumber(phone);
    console.warn("[LINK-PHONE] Processing phone:", normalizedPhone.substring(0, 3) + "***");

    // Validate phone format
    if (!isValidPhoneNumber(normalizedPhone)) {
      return NextResponse.json(
        {
          error:
            "Invalid phone number format. Please use international format (e.g., +919876543210)",
        },
        { status: 400 },
      );
    }

    // Connect to database
    await connectDB();

    // Get authenticated user info
    const userId = req.user!.id;
    const userType = req.user!.userType as "customer" | "vendor" | "admin";

    console.warn("[LINK-PHONE] Authenticated user:", { userId, userType, action });

    // Import user utilities
    const { findUserById, phoneExists, updateUser } =
      await import("@/lib/user-model-utils");

    // Get current user
    const currentUser = await findUserById(userId, userType);
    if (!currentUser) {
      console.error("[LINK-PHONE] User not found:", userId);
      return NextResponse.json({ error: "User not found", message: "User not found" }, { status: 404 });
    }

    // Check if user already has phone linked
    if (currentUser.phone) {
      console.warn("[LINK-PHONE] User already has phone linked:", userId);
      return NextResponse.json(
        {
          error: "Phone number already linked to this account",
          message: "A phone number is already linked to your account.",
          existingPhone: currentUser.phone.substring(0, 6) + "***",
        },
        { status: 409 },
      );
    }

    // Check if phone is already used by another user (exclude current user)
    const phoneInUse = await phoneExists(normalizedPhone, userId);
    if (phoneInUse) {
      console.warn("[LINK-PHONE] Phone already in use by another account:", normalizedPhone.substring(0, 3) + "***");
      return NextResponse.json(
        {
          error: "This phone number is already registered to another account",
          message: "This phone number is already registered to another account.",
        },
        { status: 409 },
      );
    }

    // Handle REQUEST action
    if (action === "request") {
      console.warn("[LINK-PHONE] Processing OTP request...");

      // Check cooldown
      if (isInCooldown(normalizedPhone)) {
        const remaining = getRemainingCooldown(normalizedPhone);
        return NextResponse.json(
          {
            error: `Please wait ${remaining} seconds before requesting another OTP`,
            message: `Please wait ${remaining} seconds before requesting another OTP`,
            remainingSeconds: remaining,
          },
          { status: 429 },
        );
      }

      // Generate OTP
      const otp = generateOTP();

      // Store OTP
      await storeOTP(normalizedPhone, otp, 5);

      // Send SMS using Twilio Verify
      const smsResult = await sendOTPSMS(normalizedPhone);
      if (!smsResult.success && process.env.NODE_ENV !== "development") {
        console.error("[LINK-PHONE] Failed to send SMS:", smsResult.error);
        return NextResponse.json(
          { error: "Failed to send OTP. Please try again.", message: "Failed to send OTP. Please try again." },
          { status: 500 },
        );
      }

      console.warn("[LINK-PHONE] OTP sent");

      // Set cooldown
      setCooldown(normalizedPhone);

      logger.info("Phone linking OTP sent", {
        userId,
        phone: normalizedPhone.substring(0, 6) + "***",
      });

      return NextResponse.json(
        {
          success: true,
          message: "OTP sent successfully. Valid for 5 minutes.",
        },
        { status: 200 },
      );
    }

    // Handle VERIFY action
    if (action === "verify") {
      console.warn("[LINK-PHONE] Processing OTP verification...");

      // Validate OTP input
      if (!otp) {
        return NextResponse.json({ error: "OTP is required", message: "OTP is required" }, { status: 400 });
      }

      // Get stored OTP
      const storedOTPData = await getOTP(normalizedPhone);
      if (!storedOTPData) {
        return NextResponse.json(
          {
            error: "OTP expired or not found. Please request a new one.",
          },
          { status: 400 },
        );
      }

      // Check max attempts
      if (storedOTPData.attempts >= 5) {
        await deleteOTP(normalizedPhone);
        return NextResponse.json(
          {
            error: "Too many failed attempts. Please request a new OTP.",
          },
          { status: 429 },
        );
      }

      // Verify OTP
      const isValid = await verifyOTP(otp, storedOTPData.otpHash);
      if (!isValid) {
        await incrementOTPAttempts(normalizedPhone);
        return NextResponse.json(
          {
            error: "Invalid OTP. Please try again.",
            attemptsRemaining: 5 - (storedOTPData.attempts + 1),
          },
          { status: 401 },
        );
      }

      // OTP verified! Delete it
      await deleteOTP(normalizedPhone);
      console.warn("[LINK-PHONE] OTP verified successfully");

      // Double-check phone not taken (race condition protection) - exclude current user
      const phoneStillAvailable = !(await phoneExists(normalizedPhone, userId));
      if (!phoneStillAvailable) {
        return NextResponse.json(
          {
            error: "This phone number was just registered to another account",
            message: "This phone number was just registered to another account.",
          },
          { status: 409 },
        );
      }

      // Link phone to user
      console.warn("[LINK-PHONE] Linking phone to user:", userId);

      currentUser.phone = normalizedPhone;
      await currentUser.save();

      console.warn("[LINK-PHONE] Phone linked successfully");

      logger.info("Phone linked to user account", {
        userId,
        phone: normalizedPhone.substring(0, 6) + "***",
      });

      return NextResponse.json(
        {
          success: true,
          message: "Phone number linked successfully",
          user: {
            id: currentUser._id.toString(),
            email: currentUser.email,
            phone: currentUser.phone,
            firstName: currentUser.firstName,
            lastName: currentUser.lastName,
          },
        },
        { status: 200 },
      );
    }

    // Should never reach here
    return NextResponse.json({ error: "Invalid action", message: "Invalid action" }, { status: 400 });
  } catch (error) {
    console.error("[LINK-PHONE] Unexpected error:", { message: (error as any)?.message, stack: (error as any)?.stack });
    logger.error("Error linking phone", {
      error: error instanceof Error ? error.message : String(error),
    });

    return NextResponse.json(
      { error: "Failed to link phone number", message: "Failed to link phone number. Please try again." },
      { status: 500 },
    );
  }
}

// Export with authentication middleware
export const POST = requireAuth(linkPhoneHandler);
