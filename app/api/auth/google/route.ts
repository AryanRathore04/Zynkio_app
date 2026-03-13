import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";

export const dynamic = "force-dynamic";

// Only allow customer or vendor as userType (never admin)
const ALLOWED_ROLES = new Set(["customer", "vendor"]);

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const rawUserType = searchParams.get("userType") || "customer";
  // SECURITY: Validate userType at runtime — only allow customer/vendor
  const userType = ALLOWED_ROLES.has(rawUserType) ? rawUserType : "customer";
  // explicitRole=true means the user explicitly chose this role (from select-role page)
  const explicitRole = searchParams.get("explicitRole") === "true";
  
  const { GOOGLE_CLIENT_ID } = process.env;

  if (!GOOGLE_CLIENT_ID) {
    console.error("[GOOGLE AUTH] Missing GOOGLE_CLIENT_ID");
    return NextResponse.json(
      { error: "Google OAuth not configured", message: "Google OAuth is not configured." },
      { status: 500 },
    );
  }

  // Build redirect URI
  let redirectUri = process.env.GOOGLE_REDIRECT_URI;
  if (!redirectUri) {
    const proto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() || "https";
    const host = request.headers.get("x-forwarded-host") || request.headers.get("host") || request.nextUrl.host;
    redirectUri = `${proto}://${host}/api/auth/google/callback`;
  }

  const scope = encodeURIComponent(
    "https://www.googleapis.com/auth/userinfo.profile https://www.googleapis.com/auth/userinfo.email",
  );

  // SECURITY: Include a random nonce in state to prevent OAuth CSRF (login CSRF)
  const nonce = crypto.randomBytes(16).toString("hex");
  const state = encodeURIComponent(JSON.stringify({ userType, nonce, explicitRole }));

  const url = `https://accounts.google.com/o/oauth2/v2/auth?client_id=${GOOGLE_CLIENT_ID}&redirect_uri=${encodeURIComponent(
    redirectUri,
  )}&response_type=code&scope=${scope}&access_type=offline&prompt=consent&state=${state}`;

  if (process.env.NODE_ENV !== "production") {
    console.warn("[GOOGLE AUTH] Redirecting to Google with userType:", userType, "explicitRole:", explicitRole);
  }

  // Set nonce in HttpOnly cookie for verification in callback
  const response = NextResponse.redirect(url);
  const isProduction = process.env.NODE_ENV === "production";
  response.headers.append(
    "Set-Cookie",
    `oauth_nonce=${nonce}; Path=/; HttpOnly; ${isProduction ? "Secure; " : ""}SameSite=Lax; Max-Age=600`
  );
  return response;
}
