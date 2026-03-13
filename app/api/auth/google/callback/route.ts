import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import {
  findUserByGoogleId,
  findUserByEmail,
  createUser,
  updateUser,
  UserType,
} from "@/lib/user-model-utils";
import {
  generateAccessToken,
  generateRefreshToken,
  createRefreshTokenCookie,
} from "@/lib/auth";
import jwt from "jsonwebtoken";

export const dynamic = "force-dynamic";

// Allowed roles for OAuth registration (admin NEVER allowed)
const ALLOWED_OAUTH_ROLES = new Set(["customer", "vendor"]);

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get("code");
  const error = searchParams.get("error");
  const stateParam = searchParams.get("state");

  // Decode state to get userType + CSRF nonce + explicit role flag
  let intendedUserType: "customer" | "vendor" = "customer";
  let stateNonce: string | undefined;
  let explicitRole = false;
  if (stateParam) {
    try {
      const state = JSON.parse(decodeURIComponent(stateParam));
      // SECURITY: Runtime validation — only allow "customer" or "vendor"
      const rawType = state.userType;
      if (rawType && ALLOWED_OAUTH_ROLES.has(rawType)) {
        intendedUserType = rawType as "customer" | "vendor";
      }
      stateNonce = state.nonce;
      explicitRole = state.explicitRole === true;
      console.warn("[GOOGLE CALLBACK] Decoded state — userType:", intendedUserType, "explicit:", explicitRole);
    } catch (e) {
      console.warn("[GOOGLE CALLBACK] Failed to parse state, defaulting to customer");
    }
  }

  // SECURITY: Verify CSRF nonce from cookie matches state
  const cookieNonce = request.cookies.get("oauth_nonce")?.value;
  if (!stateNonce || !cookieNonce || stateNonce !== cookieNonce) {
    console.error("[GOOGLE CALLBACK] OAuth CSRF nonce mismatch");
    return NextResponse.redirect(new URL("/signin?error=csrf_validation_failed", request.url));
  }

  if (error) {
    console.error("[GOOGLE CALLBACK] OAuth error:", error);
    return NextResponse.redirect(new URL("/signin?error=oauth_error", request.url));
  }

  if (!code) {
    console.error("[GOOGLE CALLBACK] Missing code");
    return NextResponse.redirect(new URL("/signin?error=missing_code", request.url));
  }

  const { GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET } = process.env;

  if (!GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET) {
    console.error("[GOOGLE CALLBACK] Missing configuration");
    return NextResponse.redirect(new URL("/signin?error=server_configuration", request.url));
  }

  // Build redirect URI: must match what was sent in /api/auth/google.
  let redirectUri = process.env.GOOGLE_REDIRECT_URI;
  if (!redirectUri) {
    const proto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() || "https";
    const host = request.headers.get("x-forwarded-host") || request.headers.get("host") || new URL(request.url).host;
    redirectUri = `${proto}://${host}/api/auth/google/callback`;
  }

  try {
    // 1. Exchange code for tokens
    const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({
        code,
        client_id: GOOGLE_CLIENT_ID,
        client_secret: GOOGLE_CLIENT_SECRET,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }),
    });

    if (!tokenResponse.ok) {
      const errorData = await tokenResponse.json();
      console.error("[GOOGLE CALLBACK] Token exchange failed:", errorData);
      return NextResponse.redirect(new URL("/signin?error=token_exchange_failed", request.url));
    }

    const { access_token } = await tokenResponse.json();

    // 2. Get user info
    const userResponse = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
      headers: {
        Authorization: `Bearer ${access_token}`,
      },
    });

    if (!userResponse.ok) {
      console.error("[GOOGLE CALLBACK] Failed to get user info");
      return NextResponse.redirect(new URL("/signin?error=user_info_failed", request.url));
    }

    const googleUser = await userResponse.json();
    const { id: googleId, email, given_name: firstName, family_name: lastName, picture: profileImage } = googleUser;

    console.warn("[GOOGLE CALLBACK] Processing user:", email);

    await connectDB();

    // 3. Find existing user or handle new user registration
    let user;
    let userType: UserType = "customer";

    // Check by Google ID first
    const existingUserByGoogle = await findUserByGoogleId(googleId);

    if (existingUserByGoogle) {
      console.warn("[GOOGLE CALLBACK] Existing user found by Google ID, role:", existingUserByGoogle.userType);
      user = existingUserByGoogle.user;
      userType = existingUserByGoogle.userType;
    } else {
      // Check by email
      const existingUserByEmail = await findUserByEmail(email);

      if (existingUserByEmail) {
        console.warn("[GOOGLE CALLBACK] Existing user found by email, linking Google ID, role:", existingUserByEmail.userType);
        user = existingUserByEmail.user;
        userType = existingUserByEmail.userType;

        // Link Google ID to existing account
        await updateUser(user._id.toString(), userType, {
          googleId,
          verified: true,
        });
      } else {
        // NEW USER — role must have been explicitly selected
        if (!explicitRole) {
          // User hasn't chosen a role yet.
          // Store Google profile in a short-lived signed cookie and redirect to role selection.
          console.warn("[GOOGLE CALLBACK] New user without explicit role, redirecting to role selection");

          const pendingProfile = {
            googleId,
            email,
            firstName: firstName || "User",
            lastName: lastName || "",
            profileImage,
          };

          const pendingToken = jwt.sign(pendingProfile, process.env.JWT_SECRET!, { expiresIn: "10m" });

          const isProduction = process.env.NODE_ENV === "production";
          const pendingCookie = [
            `pending_google_profile=${pendingToken}`,
            `Path=/`,
            `HttpOnly`,
            `SameSite=Lax`,
            isProduction ? `Secure` : ``,
            `Max-Age=600`, // 10 minutes
          ].filter(Boolean).join("; ");

          const roleSelectUrl = new URL("/auth/select-role?provider=google&pending=true", request.url);
          const response = NextResponse.redirect(roleSelectUrl);
          response.headers.append("Set-Cookie", pendingCookie);
          // Clear the OAuth CSRF nonce cookie
          response.headers.append("Set-Cookie", `oauth_nonce=; Path=/; HttpOnly; Max-Age=0`);
          return response;
        }

        // Explicit role was chosen — create the user
        console.warn("[GOOGLE CALLBACK] Creating new user with explicit role:", intendedUserType);

        // SECURITY: Never create admin accounts via OAuth
        if (intendedUserType !== "customer" && intendedUserType !== "vendor") {
          console.error("[GOOGLE CALLBACK] SECURITY: Attempted to create non-customer/vendor via OAuth:", intendedUserType);
          return NextResponse.redirect(new URL("/signin?error=server_error", request.url));
        }

        if (intendedUserType === "vendor") {
          user = await createUser({
            email,
            firstName: firstName || "User",
            lastName: lastName || "",
            googleId,
            verified: true,
            status: "pending_approval",
            profileImage,
            userType: "vendor",
            phoneVerified: false,
            authProvider: "google",
            vendorStatus: "inactive",
            kycStatus: "not_started",
          }, "vendor");
          userType = "vendor";
          console.warn("[GOOGLE CALLBACK] New vendor created");
        } else {
          user = await createUser({
            email,
            firstName: firstName || "User",
            lastName: lastName || "",
            googleId,
            verified: true,
            status: "active",
            profileImage,
            userType: "customer",
          }, "customer");
          userType = "customer";
          console.warn("[GOOGLE CALLBACK] New customer created");
        }
      }
    }

    // 4. Issue App Tokens
    const payload = {
      id: user._id.toString(),
      email: user.email,
      phone: user.phone,
      userType,
    };

    const accessToken = generateAccessToken(payload);
    const refreshToken = generateRefreshToken(payload);

    // Save refresh token
    await updateUser(user._id.toString(), userType, { refreshToken });

    // 5. Redirect to frontend callback page (tokens sent via cookies)
    const refreshCookie = createRefreshTokenCookie(refreshToken);

    const callbackUrl = new URL("/auth/google-callback", request.url);

    // Set access token cookie (not HttpOnly — matches client-side syncTokenCookie format)
    const proto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() || "https";
    const isSecure = proto === "https";
    const accessTokenCookie = [
      `accessToken=${accessToken}`,
      `Path=/`,
      `SameSite=Lax`,
      isSecure ? `Secure` : ``,
      `Max-Age=900`,
    ].filter(Boolean).join("; ");

    const response = NextResponse.redirect(callbackUrl);
    response.headers.append("Set-Cookie", refreshCookie);
    response.headers.append("Set-Cookie", accessTokenCookie);
    // Clear the OAuth CSRF nonce cookie
    response.headers.append("Set-Cookie", `oauth_nonce=; Path=/; HttpOnly; Max-Age=0`);
    // Clear any pending profile cookie
    response.headers.append("Set-Cookie", `pending_google_profile=; Path=/; HttpOnly; Max-Age=0`);

    console.warn("[GOOGLE CALLBACK] Authentication complete, redirecting to frontend");
    return response;

  } catch (error: any) {
    console.error("[GOOGLE CALLBACK] Unexpected error:", { message: error?.message, stack: error?.stack });
    return NextResponse.redirect(new URL("/signin?error=server_error", request.url));
  }
}
