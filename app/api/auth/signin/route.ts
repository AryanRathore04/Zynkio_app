import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import {
  comparePassword,
  generateAccessToken,
  generateRefreshToken,
  createRefreshTokenCookie,
} from "@/lib/auth";
import { withRateLimit } from "@/lib/middleware";
import { signinSchema, validateInput, sanitizeObject } from "@/lib/validation";
import { serverLogger as logger } from "@/lib/logger";
import { apiErrorFromThrown } from "@/lib/errors";

export const dynamic = "force-dynamic";

// Account lockout constants
const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_DURATION_MS = 15 * 60 * 1000; // 15 minutes

async function signinHandler(request: Request) {
  console.warn("🔵 [SIGNIN] Request received");
  try {
    // Read raw body and parse safely
    const rawBody = await request.text();
    let requestData: any = {};
    try {
      requestData = rawBody ? JSON.parse(rawBody) : {};
    } catch (parseErr) {
      console.warn("🔴 [SIGNIN] Failed to parse JSON body:", (parseErr as any)?.message);
      logger.warn("Failed to parse JSON body in signin");
      return NextResponse.json({ error: "Invalid JSON body", message: "Invalid JSON body" }, { status: 400 });
    }
    // Sanitize all fields EXCEPT password — passwords must never be HTML-encoded
    // before bcrypt comparison (would break sign-in for passwords with &, ', " etc.)
    const { password: rawPassword, ...nonPasswordData } = requestData;
    const sanitizedData = {
      ...sanitizeObject(nonPasswordData),
      password: rawPassword,
    };

    // Validate input
    const validation = validateInput(signinSchema, sanitizedData);
    if (!validation.success) {
      console.warn("🔴 [SIGNIN] Validation failed:", validation.error);
      return NextResponse.json(
        { error: "Invalid credentials", message: "Invalid credentials" },
        { status: 401 },
      );
    }

    const { email, password } = validation.data;

    // Connect to database
    try {
      await connectDB();
      console.warn("🟢 [SIGNIN] DB connected");
    } catch (dbError: any) {
      console.error("🔴 [SIGNIN] Database connection failed:", dbError?.message);
      logger.error("Database connection failed during signin", { error: dbError });
      return NextResponse.json(
        {
          error: "Service temporarily unavailable",
          message: "Service temporarily unavailable. Please try again later.",
          code: "DATABASE_CONNECTION_ERROR",
          timestamp: new Date().toISOString(),
        },
        { status: 503 },
      );
    }

    // Import the helper to find user across all collections
    const { findUserByEmail } = await import("@/lib/user-model-utils");

    // Find user by email
    const result = await findUserByEmail(email.toLowerCase());
    if (!result) {
      console.warn("🔴 [SIGNIN] No user found for email (masked):", email.replace(/./g, "*").slice(0, 4) + email.slice(4));
      // Generic error to prevent user enumeration
      return NextResponse.json(
        {
          error: "Invalid credentials",
          message: "Invalid credentials. Please check your email and password.",
          code: "INVALID_CREDENTIALS",
          timestamp: new Date().toISOString(),
        },
        { status: 401 },
      );
    }

    const { user, userType } = result;

    // --- Account Lockout Check ---
    if (user.lockUntil && new Date(user.lockUntil) > new Date()) {
      const remainingMs = new Date(user.lockUntil).getTime() - Date.now();
      const remainingMin = Math.ceil(remainingMs / 60000);
      console.warn("🔴 [SIGNIN] Locked account attempt:", user._id.toString());
      logger.warn("Locked account login attempt", { userId: user._id.toString() });
      const lockMsg = `Account temporarily locked due to too many failed attempts. Try again in ${remainingMin} minute${remainingMin !== 1 ? "s" : ""}.`;
      return NextResponse.json(
        {
          error: lockMsg,
          message: lockMsg,
          code: "ACCOUNT_LOCKED",
        },
        { status: 429 },
      );
    }

    // Check if user account is active
    if (user.status === "suspended") {
      console.warn("🔴 [SIGNIN] Suspended account login attempt:", user._id.toString());
      return NextResponse.json(
        { error: "Account suspended. Please contact support.", message: "Account suspended. Please contact support." },
        { status: 403 },
      );
    }

    // Verify password
    if (!user.password) {
      console.warn("🔴 [SIGNIN] OAuth-only account attempted password sign in:", user._id.toString());
      return NextResponse.json(
        {
          error: "This account uses social login (Facebook/Google). Please sign in with that provider.",
          message: "This account uses social login (Facebook/Google). Please sign in with that provider.",
        },
        { status: 401 },
      );
    }

    const isPasswordValid = await comparePassword(password, user.password);
    if (!isPasswordValid) {
      // --- Increment failed attempts ---
      const attempts = (user.failedLoginAttempts || 0) + 1;
      user.failedLoginAttempts = attempts;
      if (attempts >= MAX_FAILED_ATTEMPTS) {
        user.lockUntil = new Date(Date.now() + LOCKOUT_DURATION_MS);
        logger.warn("Account locked after failed attempts", {
          userId: user._id.toString(),
          attempts,
        });
      }
      await user.save();

      // Generic error (don't reveal how many attempts remain)
      return NextResponse.json(
        { error: "Invalid credentials", message: "Invalid credentials. Please check your email and password." },
        { status: 401 },
      );
    }

    // --- Successful login: reset lockout counters ---
    if (user.failedLoginAttempts > 0 || user.lockUntil) {
      user.failedLoginAttempts = 0;
      user.lockUntil = undefined;
    }

    // Generate tokens
    const payload = {
      id: user._id.toString(),
      email: user.email,
      phone: user.phone,
      userType: userType,
    };
    const accessToken = generateAccessToken(payload);
    const refreshToken = generateRefreshToken(payload);

    // Save refresh token to user record
    user.refreshToken = refreshToken;
    await user.save();

    // Create HttpOnly cookie for refresh token
    const refreshCookie = createRefreshTokenCookie(refreshToken);

    // Return success without sensitive information
    const safeUser: any = {
      id: user._id.toString(),
      email: user.email,
      userType: userType,
      firstName: user.firstName,
      lastName: user.lastName,
      phone: user.phone,
      businessName: user.businessName,
      businessType: user.businessType,
      status: user.status,
      verified: user.verified,
      onboardingCompleted: user.onboardingCompleted,
      profileImage: user.profileImage,
    };

    // Include vendor-specific gating fields for vendor users
    if (userType === "vendor") {
      safeUser.phoneVerified = user.phoneVerified || false;
      safeUser.phoneVerifiedAt = user.phoneVerifiedAt?.toISOString?.() || user.phoneVerifiedAt;
      safeUser.kycStatus = user.kycStatus || "not_started";
      safeUser.kycSubmittedAt = user.kycSubmittedAt?.toISOString?.() || user.kycSubmittedAt;
      safeUser.approvedAt = user.approvedAt?.toISOString?.() || user.approvedAt;
      safeUser.kycRejectionReason = user.kycRejectionReason;
      safeUser.authProvider = user.authProvider;
      safeUser.vendorStatus = user.vendorStatus || "inactive";
    }

    return NextResponse.json(
      {
        success: true,
        user: safeUser,
        accessToken,
        message: "Sign in successful",
      },
      {
        headers: { "Set-Cookie": refreshCookie },
      },
    );
  } catch (error: any) {
    console.error("🔴 [SIGNIN] Unexpected error:", {
      message: error?.message,
      stack: error?.stack,
      name: error?.name,
      code: error?.code,
    });
    logger.error("Authentication error", {
      error: error instanceof Error ? error.message : String(error),
    });
    return apiErrorFromThrown(error, "/api/auth/signin");
  }
}

// Export with rate limiting
export const POST = withRateLimit(signinHandler);
