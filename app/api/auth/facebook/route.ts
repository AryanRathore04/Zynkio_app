import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import {
  generateAccessToken,
  generateRefreshToken,
  createRefreshTokenCookie,
} from "@/lib/auth";
import { withRateLimit } from "@/lib/middleware";
import { serverLogger as logger } from "@/lib/logger";
import { apiErrorFromThrown } from "@/lib/errors";

export const dynamic = "force-dynamic";

async function facebookAuthHandler(request: Request) {
  console.warn("[FB AUTH] Starting Facebook authentication...");
  try {
    const body = await request.json();
    const { accessToken, userId, userType: requestedUserType } = body;

    if (!accessToken) {
      console.error("[FB AUTH] Access token missing");
      return NextResponse.json(
        { error: "Access token required", message: "Access token required" },
        { status: 400 },
      );
    }

    const appId = process.env.NEXT_PUBLIC_FACEBOOK_APP_ID;
    const appSecret = process.env.FACEBOOK_APP_SECRET;

    if (!appId || !appSecret) {
      console.error("[FB AUTH] Facebook credentials missing in env");
      return NextResponse.json(
        { error: "Server configuration error", message: "Facebook login is not configured." },
        { status: 500 },
      );
    }

    console.warn("[FB AUTH] Verifying token with Facebook...");

    // 1. Verify token validity and audience (App ID) to prevent token substitution attacks
    const appAccessToken = `${appId}|${appSecret}`;
    const debugTokenUrl = `https://graph.facebook.com/debug_token?input_token=${accessToken}&access_token=${appAccessToken}`;

    const debugResponse = await fetch(debugTokenUrl);
    if (!debugResponse.ok) {
      console.error("[FB AUTH] Failed to verify token with Facebook debug endpoint");
      return NextResponse.json(
        { error: "Token verification failed", message: "Facebook token verification failed." },
        { status: 401 },
      );
    }

    const debugData = await debugResponse.json();
    if (!debugData.data || !debugData.data.is_valid) {
      console.error("[FB AUTH] Token is invalid or expired");
      return NextResponse.json(
        { error: "Invalid or expired token", message: "Your Facebook session has expired. Please try again." },
        { status: 401 },
      );
    }

    if (debugData.data.app_id !== appId) {
      console.error("[FB AUTH] Token application mismatch (Security Alert)", {
        expected: appId,
        received: debugData.data.app_id,
      });
      return NextResponse.json(
        { error: "Token not issued for this application", message: "Invalid Facebook token." },
        { status: 403 },
      );
    }

    const verifiedUserId = debugData.data.user_id;

    // 2. Get user profile data
    // We request fields: id, name, email, first_name, last_name, picture
    const fbResponse = await fetch(
      `https://graph.facebook.com/me?fields=id,name,email,first_name,last_name,picture&access_token=${accessToken}`,
    );

    if (!fbResponse.ok) {
      const errorData = await fbResponse.json();
      console.error("[FB AUTH] Facebook API error:", errorData);
      return NextResponse.json(
        { error: "Failed to fetch user profile", message: "Failed to fetch Facebook profile. Please try again." },
        { status: 401 },
      );
    }

    const fbData = await fbResponse.json();

    // Verify consistency
    if (fbData.id !== verifiedUserId) {
      console.error("[FB AUTH] User ID mismatch between debug and me endpoints");
       return NextResponse.json(
        { error: "Token validation error", message: "Facebook token validation failed." },
        { status: 401 },
      );
    }

    console.warn("[FB AUTH] Facebook profile retrieved for user:", fbData.id);

    // Connect to database
    await connectDB();

    // Import user model utils
    const { findUserByEmail, createUser, getUserModel } = await import(
      "@/lib/user-model-utils"
    );

    // 1. Try to find user by Facebook ID (we need to check all collections manually or add a helper)
    // Since findUserByEmail only checks email, let's check facebookId explicitly.
    // We'll prioritize Customer, then Vendor, then Admin
    // Actually, we should probably check all 3.

    // Helper to find by facebookId
    const findByFacebookId = async (fid: string) => {
      const Customer = getUserModel("customer");
      const Vendor = getUserModel("vendor");
      const Admin = getUserModel("admin");

      const customer = await Customer.findOne({ facebookId: fid });
      if (customer) return { user: customer, userType: "customer" as const };

      const vendor = await Vendor.findOne({ facebookId: fid });
      if (vendor) return { user: vendor, userType: "vendor" as const };

      const admin = await Admin.findOne({ facebookId: fid });
      if (admin) return { user: admin, userType: "admin" as const };

      return null;
    };

    let userResult = await findByFacebookId(fbData.id);

    // 2. If not found by Facebook ID, try by email (account linking)
    if (!userResult && fbData.email) {
      console.warn("[FB AUTH] User not found by Facebook ID, checking email...");
      userResult = await findUserByEmail(fbData.email);

      if (userResult) {
        console.warn("[FB AUTH] User found by email — linking Facebook ID...");
        // Link account
        userResult.user.facebookId = fbData.id;
        // Verify user if not already verified (since FB verified email)
        if (!userResult.user.verified) {
            userResult.user.verified = true;
        }
        await userResult.user.save();
      }
    }

    // 3. If still not found, create new user (Customer)
    if (!userResult) {
      console.warn("[FB AUTH] User not found, creating new user...");

      if (!fbData.email) {
          console.error("[FB AUTH] Email required but not provided by Facebook");
          return NextResponse.json(
              { error: "Email permission required from Facebook to create account", message: "Please grant email permission to use Facebook login." },
              { status: 400 }
          );
      }

      // Check request body for userType preference (from role selection)
      // SECURITY: Only allow "customer" or "vendor" — never "admin"
      const ALLOWED_FB_ROLES = new Set(["customer", "vendor"]);
      const intendedUserType = (requestedUserType && ALLOWED_FB_ROLES.has(requestedUserType))
        ? requestedUserType
        : "customer";
      
      console.warn("[FB AUTH] Creating new user with type:", intendedUserType);

      const newUserData: any = {
        firstName: fbData.first_name || fbData.name.split(" ")[0] || "User",
        lastName: fbData.last_name || fbData.name.split(" ").slice(1).join(" ") || "User",
        email: fbData.email,
        facebookId: fbData.id,
        verified: true, // Verified by Facebook
        profileImage: fbData.picture?.data?.url,
      };
      
      if (intendedUserType === "vendor") {
        // Create VENDOR with strict gating
        newUserData.status = "pending_approval";
        newUserData.phoneVerified = false;
        newUserData.authProvider = "facebook";
        newUserData.vendorStatus = "inactive";
        newUserData.kycStatus = "not_started";
        
        const newUser = await createUser(newUserData, "vendor");
        userResult = { user: newUser, userType: "vendor" };
        console.warn("[FB AUTH] New Vendor created:", newUser._id);
      } else {
        // Create CUSTOMER
        newUserData.status = "active";
        
        const newUser = await createUser(newUserData, "customer");
        userResult = { user: newUser, userType: "customer" };
        console.warn("[FB AUTH] New Customer created:", newUser._id);
      }
    }

    const { user, userType } = userResult;

    // Generate tokens
    const payload = {
      id: user._id.toString(),
      email: user.email,
      phone: user.phone,
      userType: userType,
    };
    const newAccessToken = generateAccessToken(payload);
    const refreshToken = generateRefreshToken(payload);

    // Save refresh token
    user.refreshToken = refreshToken;
    await user.save();

    // Create HttpOnly cookie
    const refreshCookie = createRefreshTokenCookie(refreshToken);

    // Return success
    const safeUser = user.toSafeObject ? user.toSafeObject() : user;

    return NextResponse.json(
      {
        success: true,
        user: {
            ...safeUser,
            id: user._id.toString(), // ensure id is present
            userType: userType,
        },
        accessToken: newAccessToken,
        message: "Login successful",
      },
      {
        headers: { "Set-Cookie": refreshCookie },
      },
    );

  } catch (error: any) {
    console.error("[FB AUTH] Unexpected error:", { message: error?.message, stack: error?.stack });
    logger.error("Facebook auth error", { error: error.message });
    return apiErrorFromThrown(error, "/api/auth/facebook");
  }
}

export const POST = withRateLimit(facebookAuthHandler);
