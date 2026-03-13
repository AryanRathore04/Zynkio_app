import { NextRequest, NextResponse } from "next/server";
import { verifyAccessToken, extractTokenFromHeader } from "@/lib/auth";
import { connectDB } from "@/lib/mongodb";
import { withRateLimit } from "@/lib/middleware";
import { findUserById } from "@/lib/user-model-utils";
import { apiErrorFromThrown } from "@/lib/errors";

export const dynamic = "force-dynamic";

async function verifyTokenHandler(request: NextRequest) {
  try {
    const authHeader = request.headers.get("authorization");
    const token = extractTokenFromHeader(authHeader);

    if (!token) {
      console.warn("[verify] Missing authorization header");
      return NextResponse.json(
        { error: "Authorization header required", message: "Authorization header required" },
        { status: 401 },
      );
    }

    // Verify the access token
    const decodedToken = verifyAccessToken(token);
    if (!decodedToken) {
      console.warn("[verify] Invalid or expired token");
      return NextResponse.json(
        { error: "Invalid or expired token", message: "Invalid or expired token" },
        { status: 401 },
      );
    }

    // Check if token has userType (new tokens should have it)
    if (!decodedToken.userType) {
      console.warn("[verify] Token missing userType — user must re-login");
      return NextResponse.json(
        { error: "Session expired. Please sign in again.", message: "Session expired. Please sign in again." },
        { status: 401 },
      );
    }

    // Connect to database and get user profile
    try {
      await connectDB();
    } catch (dbErr) {
      console.error("[verify] DB connection failed:", (dbErr as any)?.message);
      return NextResponse.json(
        { error: "Service temporarily unavailable. Please try again.", message: "Service temporarily unavailable. Please try again." },
        { status: 503 },
      );
    }
    const user = await findUserById(decodedToken.id, decodedToken.userType);

    if (!user) {
      console.warn("[verify] User not found for id:", decodedToken.id);
      return NextResponse.json(
        { error: "User not found", message: "User not found" },
        { status: 404 },
      );
    }

    // If this is a customer logging in / refreshing, clean up any provisional vendor
    // record they may have left behind (abandoned onboarding = refresh/close = stay customer)
    if (decodedToken.userType === "customer" && user.email) {
      try {
        const Vendor = (await import("@/models/Vendor")).default;
        await Vendor.deleteOne({ email: user.email, isProvisional: true });
      } catch {
        // Non-critical — log silently and continue
        console.warn("[verify] Failed to clean up provisional vendor for:", user.email);
      }
    }

    // Return user information with vendor-specific fields
    const userResponse: any = {
      id: user._id.toString(),
      email: user.email,
      userType: user.userType,
      firstName: user.firstName,
      lastName: user.lastName,
      phone: user.phone,
      profileImage: user.profileImage,
      businessName: user.businessName,
      businessType: user.businessType,
      businessAddress: user.businessAddress,
      description: user.description,
      verified: user.verified,
      status: user.status,
      rating: user.rating,
      onboardingCompleted: user.onboardingCompleted,
      createdAt: user.createdAt?.toISOString(),
      updatedAt: user.updatedAt?.toISOString(),
    };

    // Include vendor-specific fields for vendor users
    if (user.userType === "vendor") {
      userResponse.phoneVerified = user.phoneVerified || false;
      userResponse.phoneVerifiedAt = user.phoneVerifiedAt?.toISOString();
      userResponse.kycStatus = user.kycStatus || "not_started";
      userResponse.kycSubmittedAt = user.kycSubmittedAt?.toISOString();
      userResponse.approvedAt = user.approvedAt?.toISOString();
      userResponse.kycRejectionReason = user.kycRejectionReason;
      userResponse.authProvider = user.authProvider;
      userResponse.vendorStatus = user.vendorStatus || user.status;
    }

    return NextResponse.json({
      success: true,
      user: userResponse,
    });
  } catch (error: any) {
    console.error("[verify] Unexpected error:", { message: error?.message, stack: error?.stack });
    return apiErrorFromThrown(error, "/api/auth/verify");
  }
}

// Export with rate limiting for both GET and POST (frontend uses GET)
export const GET = withRateLimit(verifyTokenHandler);
export const POST = withRateLimit(verifyTokenHandler);
