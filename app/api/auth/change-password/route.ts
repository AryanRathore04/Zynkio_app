import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { hashPassword, comparePassword } from "@/lib/auth";
import { verifyAuth } from "@/lib/middleware";
import { serverLogger as logger } from "@/lib/logger";
import { rateLimit, RATE_LIMITS } from "@/lib/rate-limiter";
import { apiErrorFromThrown } from "@/lib/errors";
import Admin from "@/models/Admin";
import Vendor from "@/models/Vendor";
import Customer from "@/models/Customer";

export const dynamic = "force-dynamic";

/**
 * POST /api/auth/change-password
 * Allows authenticated users to change their password.
 *
 * Security:
 * - Requires current password verification
 * - Enforces strong password policy (12+ chars, mixed case, number, special char)
 * - Prevents reuse of the same password
 * - Invalidates all other sessions (clears refresh token)
 * - Rate limited to prevent brute-force
 */
export async function POST(request: NextRequest) {
  // Rate limit: 5 attempts per 15 minutes
  const rateLimitResult = await rateLimit(request, RATE_LIMITS.PASSWORD_RESET);
  if (!rateLimitResult.success) {
    return rateLimitResult.response;
  }

  try {
    const user = await verifyAuth(request);
    if (!user) {
      console.warn("[change-password] Authentication required");
      return NextResponse.json(
        { success: false, error: "Authentication required", message: "Authentication required" },
        { status: 401 },
      );
    }

    const body = await request.json();
    const { currentPassword, newPassword, confirmPassword } = body;

    // ── Input validation ──
    if (!currentPassword || !newPassword || !confirmPassword) {
      return NextResponse.json(
        { success: false, error: "All fields are required", message: "All fields are required" },
        { status: 400 },
      );
    }

    if (newPassword !== confirmPassword) {
      return NextResponse.json(
        { success: false, error: "New password and confirmation do not match", message: "New password and confirmation do not match" },
        { status: 400 },
      );
    }

    // Strong password policy
    if (newPassword.length < 12) {
      return NextResponse.json(
        { success: false, error: "Password must be at least 12 characters", message: "Password must be at least 12 characters" },
        { status: 400 },
      );
    }

    if (newPassword.length > 128) {
      return NextResponse.json(
        { success: false, error: "Password must be less than 128 characters", message: "Password must be less than 128 characters" },
        { status: 400 },
      );
    }

    const strongPasswordRegex =
      /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/;
    if (!strongPasswordRegex.test(newPassword)) {
      const pwMsg = "Password must contain at least one lowercase letter, one uppercase letter, one number, and one special character (@$!%*?&)";
      return NextResponse.json(
        { success: false, error: pwMsg, message: pwMsg },
        { status: 400 },
      );
    }

    await connectDB();

    // ── Find the user with password field ──
    let userDoc: any = null;
    const Model =
      user.userType === "admin"
        ? Admin
        : user.userType === "vendor"
          ? Vendor
          : Customer;

    userDoc = await Model.findById(user.id).select("+password");

    if (!userDoc) {
      console.warn("[change-password] User not found:", user.id);
      return NextResponse.json(
        { success: false, error: "User not found", message: "User not found" },
        { status: 404 },
      );
    }

    // ── Verify current password ──
    if (!userDoc.password) {
      // User signed up via Google/Facebook — no password set
      const socialMsg = "Cannot change password for social login accounts. Please use your social provider to manage your password.";
      return NextResponse.json(
        { success: false, error: socialMsg, message: socialMsg },
        { status: 400 },
      );
    }

    const isCurrentPasswordValid = await comparePassword(
      currentPassword,
      userDoc.password,
    );
    if (!isCurrentPasswordValid) {
      console.warn("[change-password] Wrong current password for user:", user.id);
      logger.warn("Change password: wrong current password", { userId: user.id });
      return NextResponse.json(
        { success: false, error: "Current password is incorrect", message: "Current password is incorrect" },
        { status: 400 },
      );
    }

    // ── Prevent reuse of same password ──
    const isSamePassword = await comparePassword(newPassword, userDoc.password);
    if (isSamePassword) {
      const reuseMsg = "New password must be different from the current password";
      return NextResponse.json(
        { success: false, error: reuseMsg, message: reuseMsg },
        { status: 400 },
      );
    }

    // ── Hash and save new password ──
    const hashedPassword = await hashPassword(newPassword);

    // Atomic update: set new password + clear refresh token (invalidates all sessions)
    // Also set passwordChangedAt to invalidate any existing JWT tokens
    await Model.findByIdAndUpdate(user.id, {
      $set: { password: hashedPassword, passwordChangedAt: new Date() },
      $unset: {
        refreshToken: 1,
        passwordResetToken: 1,
        passwordResetExpires: 1,
      },
    });

    logger.info("Password changed successfully", {
      userId: user.id,
      userType: user.userType,
    });

    // Return success — the client should redirect to sign-in
    return NextResponse.json({
      success: true,
      message:
        "Password changed successfully. Please sign in again with your new password.",
    });
  } catch (error) {
    console.error("[change-password] Unexpected error:", { message: (error as any)?.message, stack: (error as any)?.stack });
    logger.error("Change password error", {
      error: error instanceof Error ? error.message : String(error),
    });
    return apiErrorFromThrown(error, "/api/auth/change-password");
  }
}
