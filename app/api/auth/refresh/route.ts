import { NextRequest, NextResponse } from "next/server";
import {
  verifyRefreshToken,
  generateAccessToken,
  generateRefreshToken,
  extractRefreshTokenFromCookie,
  createRefreshTokenCookie,
} from "@/lib/auth";
import { connectDB } from "@/lib/mongodb";
import { withRateLimit } from "@/lib/middleware";
import { findUserById, updateUser } from "@/lib/user-model-utils";
import { apiErrorFromThrown } from "@/lib/errors";

export const dynamic = "force-dynamic";

async function refreshTokenHandler(request: NextRequest) {
  try {
    // Always log environment state — console.warn survives production removeConsole
    console.warn("[auth/refresh] === REFRESH TOKEN REQUEST ===", {
      NODE_ENV: process.env.NODE_ENV,
      hasJwtSecret: !!process.env.JWT_SECRET,
      hasRefreshSecret: !!process.env.JWT_REFRESH_SECRET,
    });

    // Extract refresh token from HttpOnly cookie
    const cookieHeader = request.headers.get("cookie") || "";

    if (!cookieHeader) {
      console.warn("[auth/refresh] ⚠️ NO COOKIE HEADER PRESENT");
    } else {
      console.warn("[auth/refresh] Cookie header analysis:", {
        cookieCount: cookieHeader.split(";").length,
        hasRefreshToken: cookieHeader.includes("refreshToken="),
      });
    }

    const refreshToken = extractRefreshTokenFromCookie(cookieHeader);

    if (!refreshToken) {
      console.warn("[auth/refresh] No refresh token found in cookies — returning 401");
      return NextResponse.json(
        { error: "Refresh token required", message: "Session expired. Please sign in again." },
        { status: 401 },
      );
    }

    // Verify refresh token signature
    const decoded = verifyRefreshToken(refreshToken);
    if (!decoded) {
      console.warn("[auth/refresh] Refresh token verification failed — invalid or expired");
      return NextResponse.json(
        { error: "Invalid or expired refresh token", message: "Session expired. Please sign in again." },
        { status: 401 },
      );
    }

    console.warn("[auth/refresh] Token verified:", {
      userId: decoded.id,
      userType: decoded.userType,
    });

    // Check if decoded token has userType (required for new architecture)
    if (!decoded.userType) {
      console.warn("[auth/refresh] Refresh token missing userType — user needs to re-login");
      return NextResponse.json(
        { error: "Session expired. Please sign in again.", message: "Session expired. Please sign in again." },
        { status: 401 },
      );
    }

    // Connect to database
    try {
      await connectDB();
    } catch (dbErr: any) {
      console.error("[auth/refresh] Database connection failed:", dbErr?.message);
      return NextResponse.json(
        { error: "Service temporarily unavailable", message: "Service temporarily unavailable. Please try again.", code: "DATABASE_CONNECTION_ERROR" },
        { status: 503 },
      );
    }

    console.warn("[auth/refresh] Looking up user:", { userId: decoded.id, userType: decoded.userType });

    const user = await findUserById(decoded.id, decoded.userType, true); // Include refreshToken for validation

    if (!user) {
      console.error("[auth/refresh] User not found in database:", { userId: decoded.id, userType: decoded.userType });
      return NextResponse.json(
        { error: "User not found", message: "Session expired. Please sign in again." },
        { status: 404 },
      );
    }

    // Verify the refresh token matches what's stored in the database
    const storedToken = user.refreshToken;
    const tokensMatch = storedToken === refreshToken;

    console.warn("[auth/refresh] Token comparison:", {
      hasStoredToken: !!storedToken,
      tokensMatch,
    });

    if (!tokensMatch) {
      console.error("[auth/refresh] Refresh token mismatch — possible token reuse attack");
      return NextResponse.json(
        { error: "Invalid refresh token", message: "Session invalid. Please sign in again." },
        { status: 401 },
      );
    }

    // Check if user account is still active
    if (user.status === "suspended") {
      console.warn("[auth/refresh] Suspended account tried to refresh token:", user._id?.toString());
      return NextResponse.json(
        { error: "Account suspended", message: "Account suspended. Please contact support." },
        { status: 403 },
      );
    }

    // Generate new tokens (token rotation) — use DB userType, not token's
    const accessToken = generateAccessToken({
      id: user._id.toString(),
      email: user.email,
      userType: user.userType,
    });

    const newRefreshToken = generateRefreshToken({
      id: user._id.toString(),
      email: user.email,
      userType: user.userType,
    });

    // Update stored refresh token in database
    await updateUser(user._id.toString(), user.userType, {
      refreshToken: newRefreshToken,
    });

    // Set new refresh token in HttpOnly cookie
    const refreshCookie = createRefreshTokenCookie(newRefreshToken);

    const response = NextResponse.json({
      success: true,
      accessToken,
      user: {
        id: user._id.toString(),
        email: user.email,
        userType: user.userType,
        firstName: user.firstName,
        lastName: user.lastName,
        status: user.status,
        onboardingCompleted: user.onboardingCompleted,
      },
    });

    // Set the HttpOnly cookie
    response.headers.set("Set-Cookie", refreshCookie);

    console.warn("[auth/refresh] \u2705 Token refresh successful for user:", user._id?.toString());
    return response;
  } catch (error) {
    console.error("[auth/refresh] Unexpected error:", {
      message: (error as any)?.message,
      stack: (error as any)?.stack,
      name: (error as any)?.name,
    });
    return apiErrorFromThrown(error, "/api/auth/refresh");
  }
}

export const POST = withRateLimit(refreshTokenHandler);
