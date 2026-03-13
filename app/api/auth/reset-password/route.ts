import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { hashPassword } from "@/lib/auth";
import { serverLogger as logger } from "@/lib/logger";
import { apiErrorFromThrown } from "@/lib/errors";
import crypto from "crypto";
import Admin from "@/models/Admin";
import Vendor from "@/models/Vendor";
import Customer from "@/models/Customer";
import { rateLimit, RATE_LIMITS } from "@/lib/rate-limiter";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  // SECURITY: Rate limit reset attempts (3 per 15 minutes per IP)
  const rateLimitResult = await rateLimit(request, RATE_LIMITS.PASSWORD_RESET);
  if (!rateLimitResult.success) {
    return rateLimitResult.response;
  }

  try {
    const body = await request.json();
    const { token, password } = body;

    if (!token || !password) {
      return NextResponse.json(
        { success: false, error: "Token and password are required", message: "Token and password are required" },
        { status: 400 },
      );
    }

    // SECURITY: Enforce strong password policy matching registration schema
    if (password.length < 12) {
      return NextResponse.json(
        { success: false, error: "Password must be at least 12 characters", message: "Password must be at least 12 characters" },
        { status: 400 },
      );
    }

    if (password.length > 128) {
      return NextResponse.json(
        { success: false, error: "Password must not exceed 128 characters", message: "Password must not exceed 128 characters" },
        { status: 400 },
      );
    }

    const strongPasswordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/;
    if (!strongPasswordRegex.test(password)) {
      const pwMsg = "Password must contain at least one lowercase letter, one uppercase letter, one number, and one special character";
      return NextResponse.json(
        { success: false, error: pwMsg, message: pwMsg },
        { status: 400 },
      );
    }

    await connectDB();

    // Hash the token to match stored hash
    const resetTokenHash = crypto
      .createHash("sha256")
      .update(token)
      .digest("hex");

    // Find user with valid reset token across all collections
    const searchQuery = {
      passwordResetToken: resetTokenHash,
      passwordResetExpires: { $gt: new Date() },
    };

    // SECURITY: Use findOneAndUpdate for atomic token consumption
    // This prevents race conditions where multiple concurrent requests
    // could both use the same valid token before it's cleared
    let user = null;
    let userType: "admin" | "vendor" | "customer" | null = null;

    // Hash new password before the atomic update
    const hashedPassword = await hashPassword(password);

    // Atomic find + clear token + update password + invalidate sessions
    // SECURITY: Also clear refreshToken to invalidate all existing sessions
    const atomicUpdate = {
      $set: { password: hashedPassword, passwordChangedAt: new Date() },
      $unset: {
        passwordResetToken: 1,
        passwordResetExpires: 1,
        refreshToken: 1,
      },
    };

    user = await Admin.findOneAndUpdate(searchQuery, atomicUpdate, {
      new: true,
      select: "+passwordResetToken +passwordResetExpires",
    });
    if (user) userType = "admin";

    if (!user) {
      user = await Vendor.findOneAndUpdate(searchQuery, atomicUpdate, {
        new: true,
        select: "+passwordResetToken +passwordResetExpires",
      });
      if (user) userType = "vendor";
    }

    if (!user) {
      user = await Customer.findOneAndUpdate(searchQuery, atomicUpdate, {
        new: true,
        select: "+passwordResetToken +passwordResetExpires",
      });
      if (user) userType = "customer";
    }

    if (!user || !userType) {
      console.warn("[reset-password] Invalid or expired reset token");
      const tokenMsg = "Invalid or expired reset token. Please request a new one.";
      return NextResponse.json(
        { success: false, error: tokenMsg, message: tokenMsg },
        { status: 400 },
      );
    }

    logger.info("Password reset successful", {
      userId: user._id,
      email: user.email,
    });

    return NextResponse.json({
      success: true,
      message: "Password reset successful. You can now sign in.",
    });
  } catch (error) {
    console.error("[reset-password] Unexpected error:", { message: (error as any)?.message, stack: (error as any)?.stack });
    logger.error("Reset password error", {
      error: error instanceof Error ? error.message : String(error),
    });
    return apiErrorFromThrown(error, "/api/auth/reset-password");
  }
}
