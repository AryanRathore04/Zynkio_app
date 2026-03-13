import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { serverLogger as logger } from "@/lib/logger";
import { apiErrorFromThrown } from "@/lib/errors";
import crypto from "crypto";
import { findUserByEmail, updateUser } from "@/lib/user-model-utils";
import { sendPasswordResetEmail } from "@/lib/email-service";
import { rateLimit, RATE_LIMITS } from "@/lib/rate-limiter";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  // SECURITY: Rate limit password reset requests (3 per 15 minutes per IP)
  const rateLimitResult = await rateLimit(request, RATE_LIMITS.PASSWORD_RESET);
  if (!rateLimitResult.success) {
    return rateLimitResult.response;
  }

  try {
    const body = await request.json();
    const { email } = body;

    if (!email) {
      return NextResponse.json(
        { success: false, error: "Email is required", message: "Email is required" },
        { status: 400 },
      );
    }

    await connectDB();

    // Find user by email across all collections
    const result = await findUserByEmail(email.toLowerCase());
    const user = result?.user;

    // Always return success (don't reveal if email exists for security)
    if (!user) {
      logger.info("Password reset requested for non-existent email", {
        email,
      });
      return NextResponse.json({
        success: true,
        message:
          "If an account exists with this email, a password reset link has been sent.",
      });
    }

    // Generate reset token
    const resetToken = crypto.randomBytes(32).toString("hex");
    const resetTokenHash = crypto
      .createHash("sha256")
      .update(resetToken)
      .digest("hex");

    // Save reset token to user (expires in 30 minutes)
    await updateUser(user._id.toString(), result!.userType, {
      passwordResetToken: resetTokenHash,
      passwordResetExpires: new Date(Date.now() + 30 * 60 * 1000), // 30 minutes
    });

    // In production, send email with reset link
    // For now, just log the token (in production, send via email service)
    const resetUrl = `${
      process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"
    }/reset-password?token=${resetToken}`;

    logger.info("Password reset token generated", {
      userId: user._id,
      email: user.email,
    });

    // Send password reset email
    const userName = user.firstName || user.businessName || "User";
    const emailSent = await sendPasswordResetEmail(
      user.email,
      userName,
      resetUrl,
    );

    if (!emailSent) {
      logger.error("Failed to send password reset email", {
        userId: user._id,
        email: user.email,
      });
      // In production, fail if email cannot be sent (token is useless without email)
      if (process.env.NODE_ENV === "production") {
        return NextResponse.json(
          { success: false, error: "Unable to send reset email. Please try again later.", message: "Unable to send reset email. Please try again later." },
          { status: 500 },
        );
      }
    }

    return NextResponse.json({
      success: true,
      message:
        "If an account exists with this email, a password reset link has been sent.",
      // In development, return the URL for testing
      ...(process.env.NODE_ENV === "development" && { resetUrl }),
    });
  } catch (error) {
    console.error("[forgot-password] Unexpected error:", { message: (error as any)?.message, stack: (error as any)?.stack });
    logger.error("Forgot password error", {
      error: error instanceof Error ? error.message : String(error),
    });
    return apiErrorFromThrown(error, "/api/auth/forgot-password");
  }
}
