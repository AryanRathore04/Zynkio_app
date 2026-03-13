import { NextRequest, NextResponse } from "next/server";
import jwt from "jsonwebtoken";
import { connectDB } from "@/lib/mongodb";
import {
  createUser,
  updateUser,
  emailExists,
  findUserByGoogleId,
} from "@/lib/user-model-utils";
import {
  generateAccessToken,
  generateRefreshToken,
  createRefreshTokenCookie,
} from "@/lib/auth";
import { withRateLimit } from "@/lib/middleware";

export const dynamic = "force-dynamic";

// SECURITY: Only allow customer/vendor — admin never via OAuth
const ALLOWED_ROLES = new Set(["customer", "vendor"]);

interface PendingGoogleProfile {
  googleId: string;
  email: string;
  firstName: string;
  lastName: string;
  profileImage?: string;
}

async function completeRegistrationHandler(request: NextRequest) {
  try {
    // 1. Read the chosen role from request body
    const body = await request.json();
    const { userType: rawUserType } = body;

    if (!rawUserType || !ALLOWED_ROLES.has(rawUserType)) {
      return NextResponse.json(
        { error: "Invalid role selection", message: "Please select Customer or Vendor." },
        { status: 400 },
      );
    }
    const userType = rawUserType as "customer" | "vendor";

    // 2. Read the pending Google profile from the signed cookie
    const pendingToken = request.cookies.get("pending_google_profile")?.value;
    if (!pendingToken) {
      return NextResponse.json(
        { error: "Session expired", message: "Your sign-up session has expired. Please try again with Google." },
        { status: 400 },
      );
    }

    // 3. Verify the JWT signature and decode the profile
    let profile: PendingGoogleProfile;
    try {
      profile = jwt.verify(pendingToken, process.env.JWT_SECRET!) as PendingGoogleProfile;
    } catch (err) {
      console.error("[GOOGLE COMPLETE] Invalid or expired pending profile token:", (err as Error).message);
      return NextResponse.json(
        { error: "Session expired", message: "Your sign-up session has expired. Please try again with Google." },
        { status: 400 },
      );
    }

    // 4. Validate required fields
    if (!profile.googleId || !profile.email) {
      console.error("[GOOGLE COMPLETE] Pending profile missing required fields");
      return NextResponse.json(
        { error: "Invalid profile data", message: "Please try signing in with Google again." },
        { status: 400 },
      );
    }

    await connectDB();

    // 5. Check that the user doesn't already exist (race condition protection)
    const existingByGoogle = await findUserByGoogleId(profile.googleId);
    if (existingByGoogle) {
      console.warn("[GOOGLE COMPLETE] User already exists for googleId, signing in instead");
      // User was created between the OAuth callback and this request — sign them in
      const user = existingByGoogle.user;
      const existingType = existingByGoogle.userType;

      const payload = {
        id: user._id.toString(),
        email: user.email,
        phone: user.phone,
        userType: existingType,
      };

      const accessToken = generateAccessToken(payload);
      const refreshToken = generateRefreshToken(payload);
      await updateUser(user._id.toString(), existingType, { refreshToken });

      const response = NextResponse.json({
        success: true,
        accessToken,
        user: {
          id: user._id.toString(),
          email: user.email,
          userType: existingType,
          firstName: user.firstName,
          lastName: user.lastName,
        },
      });

      response.headers.append("Set-Cookie", createRefreshTokenCookie(refreshToken));
      response.headers.append("Set-Cookie", `pending_google_profile=; Path=/; HttpOnly; Max-Age=0`);
      return response;
    }

    const alreadyExists = await emailExists(profile.email);
    if (alreadyExists) {
      return NextResponse.json(
        { error: "Account exists", message: "An account with this email already exists. Please sign in instead." },
        { status: 409 },
      );
    }

    // 6. Create the user with the chosen role
    let user;
    if (userType === "vendor") {
      user = await createUser({
        email: profile.email,
        firstName: profile.firstName,
        lastName: profile.lastName,
        googleId: profile.googleId,
        verified: true,
        status: "pending_approval",
        profileImage: profile.profileImage,
        userType: "vendor",
        phoneVerified: false,
        authProvider: "google",
        vendorStatus: "inactive",
        kycStatus: "not_started",
      }, "vendor");
      console.warn("[GOOGLE COMPLETE] New vendor created:", profile.email);
    } else {
      user = await createUser({
        email: profile.email,
        firstName: profile.firstName,
        lastName: profile.lastName,
        googleId: profile.googleId,
        verified: true,
        status: "active",
        profileImage: profile.profileImage,
        userType: "customer",
      }, "customer");
      console.warn("[GOOGLE COMPLETE] New customer created:", profile.email);
    }

    // 7. Issue tokens
    const payload = {
      id: user._id.toString(),
      email: user.email,
      phone: user.phone,
      userType,
    };

    const accessToken = generateAccessToken(payload);
    const refreshToken = generateRefreshToken(payload);
    await updateUser(user._id.toString(), userType, { refreshToken });

    // 8. Build response with tokens
    const isProduction = process.env.NODE_ENV === "production";
    const proto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() || "https";
    const isSecure = proto === "https" || isProduction;

    const accessTokenCookie = [
      `accessToken=${accessToken}`,
      `Path=/`,
      `SameSite=Lax`,
      isSecure ? `Secure` : ``,
      `Max-Age=900`,
    ].filter(Boolean).join("; ");

    const response = NextResponse.json({
      success: true,
      accessToken,
      user: {
        id: user._id.toString(),
        email: user.email,
        userType,
        firstName: user.firstName,
        lastName: user.lastName,
        phoneVerified: userType === "vendor" ? false : undefined,
        kycStatus: userType === "vendor" ? "not_started" : undefined,
        vendorStatus: userType === "vendor" ? "inactive" : undefined,
      },
      redirectUrl: userType === "vendor" ? "/vendor/verify-phone" : "/",
    });

    response.headers.append("Set-Cookie", createRefreshTokenCookie(refreshToken));
    response.headers.append("Set-Cookie", accessTokenCookie);
    // Clear the pending profile cookie
    response.headers.append("Set-Cookie", `pending_google_profile=; Path=/; HttpOnly; Max-Age=0`);

    return response;
  } catch (error: any) {
    console.error("[GOOGLE COMPLETE] Unexpected error:", { message: error?.message, stack: error?.stack });
    return NextResponse.json(
      { error: "Registration failed", message: "An unexpected error occurred. Please try again." },
      { status: 500 },
    );
  }
}

export const POST = withRateLimit(completeRegistrationHandler);
