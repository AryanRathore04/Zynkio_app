import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import {
  generateAccessToken,
  generateRefreshToken,
  createRefreshTokenCookie,
} from "@/lib/auth";
import { withRateLimit } from "@/lib/middleware";
import { serverLogger as logger } from "@/lib/logger";
import { normalizePhoneNumber } from "@/lib/sms-service";
import {
  getOTP,
  verifyOTP,
  deleteOTP,
  incrementOTPAttempts,
} from "@/lib/otp-service";

export const dynamic = "force-dynamic";

/**
 * POST /api/auth/phone/verify-otp
 *
 * Verify OTP and sign in (or create user if first time)
 *
 * Security Features:
 * - Rate limiting: 10 attempts per 15 minutes per IP
 * - Max 5 verification attempts per OTP
 * - Constant-time OTP comparison (timing-safe)
 * - Single-use OTP (deleted after verification)
 * - Auto-delete on max attempts
 * - Generic error messages
 * - Suspended account checks
 *
 * Flow:
 * 1. Validate input
 * 2. Get stored OTP
 * 3. Check max attempts
 * 4. Verify OTP (constant-time)
 * 5. Delete OTP (single-use)
 * 6. Find or create user
 * 7. Generate JWT tokens
 * 8. Return user + tokens
 *
 * Dual Purpose:
 * - Sign in: If user exists with phone number
 * - Sign up: If no user exists (creates phone-only user)
 */
async function verifyOTPHandler(request: Request) {
  console.warn("[VERIFY-OTP] Starting OTP verification...");

  try {
    const body = await request.json();
    const { phone, otp, firstName, lastName } = body;

    // Validate required fields
    if (!phone || !otp) {
      console.error("[VERIFY-OTP] Missing required fields");
      return NextResponse.json(
        { error: "Phone number and OTP are required", message: "Phone number and OTP are required" },
        { status: 400 },
      );
    }

    // Normalize phone number
    const normalizedPhone = normalizePhoneNumber(phone);
    console.warn("[VERIFY-OTP] Verifying OTP for phone:", normalizedPhone.substring(0, 3) + "***");

    // Get stored OTP record
    const storedOTPData = await getOTP(normalizedPhone);

    if (!storedOTPData) {
      console.error("[VERIFY-OTP] No OTP found for phone:", normalizedPhone.substring(0, 3) + "***");
      return NextResponse.json(
        {
          error: "OTP expired or not found. Please request a new one.",
          message: "OTP expired or not found. Please request a new one.",
          code: "OTP_NOT_FOUND",
        },
        { status: 400 },
      );
    }

    // SECURITY: Check max attempts (prevent brute force)
    if (storedOTPData.attempts >= 5) {
      console.error("[VERIFY-OTP] Max attempts reached:", normalizedPhone.substring(0, 3) + "***");
      await deleteOTP(normalizedPhone);
      return NextResponse.json(
        {
          error: "Too many failed attempts. Please request a new OTP.",
          message: "Too many failed attempts. Please request a new OTP.",
          code: "MAX_ATTEMPTS_EXCEEDED",
        },
        { status: 429 },
      );
    }

    // SECURITY: Verify OTP using constant-time comparison
    const isValid = await verifyOTP(otp, storedOTPData.otpHash);

    if (!isValid) {
      console.error("[VERIFY-OTP] Invalid OTP attempt:", normalizedPhone.substring(0, 3) + "***");

      // Increment attempt counter
      await incrementOTPAttempts(normalizedPhone);

      return NextResponse.json(
        {
          error: "Invalid OTP. Please try again.",
          message: "Invalid OTP. Please try again.",
          code: "INVALID_OTP",
          attemptsRemaining: 5 - (storedOTPData.attempts + 1),
        },
        { status: 401 },
      );
    }

    // OTP is valid! Delete it immediately (single-use)
    console.warn("[VERIFY-OTP] OTP verified successfully");
    await deleteOTP(normalizedPhone);

    // Connect to database
    console.warn("[VERIFY-OTP] Connecting to database...");
    try {
      await connectDB();
    } catch (dbError) {
      console.error("[VERIFY-OTP] Database connection failed:", dbError);
      logger.error("Database connection failed during OTP verification", {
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

    // Find user by phone number
    const { findUserByPhone, createUser, phoneExists } = await import(
      "@/lib/user-model-utils"
    );

    console.warn("[VERIFY-OTP] Looking up user by phone...");
    let result = await findUserByPhone(normalizedPhone);
    let isNewUser = false;

    // If user doesn't exist, create new phone-only user
    if (!result) {
      console.warn("[VERIFY-OTP] User not found, creating new user...");

      // Validate name fields for new users
      if (!firstName || !lastName) {
        console.error("[VERIFY-OTP] Missing name fields for new user");
        return NextResponse.json(
          {
            error: "First name and last name are required for new users",
            message: "First name and last name are required to create an account.",
            code: "MISSING_NAME_FIELDS",
          },
          { status: 400 },
        );
      }

      // Check if phone already exists (shouldn't happen, but safety check)
      const phoneAlreadyExists = await phoneExists(normalizedPhone);
      if (phoneAlreadyExists) {
        console.error("[VERIFY-OTP] Phone already registered:", normalizedPhone.substring(0, 3) + "***");
        return NextResponse.json(
          {
            error: "This phone number is already registered",
            message: "This phone number is already registered.",
            code: "PHONE_ALREADY_EXISTS",
          },
          { status: 409 },
        );
      }

      // Create phone-only user (no email, no password)
      const newUserData = {
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        phone: normalizedPhone,
        // No email, no password for phone-only auth
        userType: "customer", // Default to customer
        verified: true, // Phone verified via OTP
        status: "active",
      };

      console.warn("[VERIFY-OTP] Creating phone-only user...");
      const newUser = await createUser(newUserData, "customer");
      result = { user: newUser, userType: "customer" };
      isNewUser = true;

      console.warn("[VERIFY-OTP] New user created:", newUser._id.toString());
      logger.info("New phone-only user created", {
        userId: newUser._id.toString(),
        phone: normalizedPhone.substring(0, 6) + "***",
      });
    } else {
      console.warn("[VERIFY-OTP] Existing user found:", {
        userId: result.user._id.toString(),
        userType: result.userType,
        status: result.user.status,
      });
    }

    const { user, userType } = result;

    // SECURITY: Check if account is suspended
    if (user.status === "suspended") {
      console.error("[VERIFY-OTP] Account suspended:", user._id.toString());
      return NextResponse.json(
        {
          error: "Account suspended. Please contact support.",
          message: "Account suspended. Please contact support.",
          code: "ACCOUNT_SUSPENDED",
        },
        { status: 403 },
      );
    }

    // Generate JWT tokens
    const payload = {
      id: user._id.toString(),
      email: user.email || undefined, // Optional for phone-only users
      phone: user.phone || undefined,
      userType: userType,
    };

    console.warn("[VERIFY-OTP] Generating tokens for user:", user._id.toString());
    const accessToken = generateAccessToken(payload);
    const refreshToken = generateRefreshToken(payload);

    // Save refresh token to user record
    user.refreshToken = refreshToken;
    await user.save();
    console.warn("[VERIFY-OTP] Tokens generated and refresh token saved");

    // Create HttpOnly cookie for refresh token
    const refreshCookie = createRefreshTokenCookie(refreshToken);

    // Prepare safe user data (no sensitive fields)
    const safeUser = {
      id: user._id.toString(),
      email: user.email,
      phone: user.phone,
      firstName: user.firstName,
      lastName: user.lastName,
      userType: userType,
      businessName: user.businessName,
      profileImage: user.profileImage,
      verified: user.verified,
      status: user.status,
      onboardingCompleted: user.onboardingCompleted,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };

    console.warn("[VERIFY-OTP] Phone authentication completed successfully");
    logger.info(
      isNewUser ? "User signed up via phone" : "User signed in via phone",
      {
        userId: user._id.toString(),
        phone: normalizedPhone.substring(0, 6) + "***",
        isNewUser,
      },
    );

    return NextResponse.json(
      {
        message: isNewUser
          ? "Account created successfully"
          : "Sign in successful",
        accessToken,
        user: safeUser,
        isNewUser,
      },
      {
        status: 200,
        headers: {
          "Set-Cookie": refreshCookie,
        },
      },
    );
  } catch (error) {
    console.error("[VERIFY-OTP] Unexpected error:", { message: (error as any)?.message, stack: (error as any)?.stack });
    logger.error("Error verifying OTP", {
      error: error instanceof Error ? error.message : String(error),
    });

    return NextResponse.json(
      {
        error: "Failed to verify OTP",
        message: "Failed to verify OTP. Please try again.",
        code: "OTP_VERIFICATION_FAILED",
      },
      { status: 500 },
    );
  }
}

// Rate limit: 10 attempts per 15 minutes per IP
// More lenient than request-otp to allow for typos
export const POST = withRateLimit(verifyOTPHandler, 900000, 10);
