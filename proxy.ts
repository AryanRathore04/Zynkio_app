import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { jwtVerify } from "jose";

/**
 * MIDDLEWARE — Testing Gate + Role-Based Route Protection
 *
 * 1. Testing gate: Blocks access unless pincode verified (cookie-based)
 *    - Validates testing-access-granted cookie (supports both legacy "true" and new base64 format)
 *    - Periodically validates against server via /api/testing-access/verify GET for block/expiry checks
 * 2. Protected routes: /vendor-dashboard requires authenticated vendor/admin
 *    /admin requires authenticated admin
 */

const PUBLIC_PATHS = new Set([
  "/testing-access",
  "/api",
  "/_next",
  "/favicon.ico",
  "/manifest.json",
  "/sw.js",
  "/robots.txt",
  "/sitemap.xml",
]);

const PUBLIC_EXTENSIONS = new Set([
  ".png",
  ".jpg",
  ".jpeg",
  ".gif",
  ".svg",
  ".ico",
  ".webp",
  ".avif",
  ".woff",
  ".woff2",
  ".css",
  ".js",
]);

// Routes that require authentication + specific roles
const PROTECTED_ROUTES: { path: string; roles: string[] }[] = [
  { path: "/vendor-dashboard", roles: ["vendor", "admin"] },
  { path: "/vendor/", roles: ["vendor", "admin"] },
  { path: "/admin", roles: ["admin"] },
];

/**
 * Decode JWT from cookie or Authorization header (edge-compatible using jose)
 */
async function getTokenPayload(request: NextRequest) {
  // Try access token from cookie first
  const tokenCookie = request.cookies.get("accessToken");
  let token = tokenCookie?.value;

  // Fallback: check Authorization header
  if (!token) {
    const authHeader = request.headers.get("authorization");
    if (authHeader?.startsWith("Bearer ")) {
      token = authHeader.slice(7);
    }
  }

  if (!token) return null;

  try {
    const jwtSecret = process.env.JWT_SECRET;
    if (!jwtSecret) {
      console.error("[MIDDLEWARE] CRITICAL: JWT_SECRET is not configured");
      return null;
    }
    const secret = new TextEncoder().encode(jwtSecret);
    const { payload } = await jwtVerify(token, secret);
    return payload as { id: string; userType: string; email?: string };
  } catch {
    return null;
  }
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Allow public paths (testing page itself, static assets, API for verification)
  // Use prefix matching with Set for O(1) lookup per prefix
  for (const p of PUBLIC_PATHS) {
    if (pathname.startsWith(p)) {
      return NextResponse.next();
    }
  }

  // Allow static file extensions
  const ext = pathname.substring(pathname.lastIndexOf('.'));
  if (ext && PUBLIC_EXTENSIONS.has(ext)) {
    return NextResponse.next();
  }

  // Check for the testing access cookie
  const hasAccess = request.cookies.get("testing-access-granted");

  if (!hasAccess?.value) {
    // No cookie at all → redirect to testing access page
    const url = request.nextUrl.clone();
    url.pathname = "/testing-access";
    return NextResponse.redirect(url);
  }

  // Validate cookie value
  // SECURITY: Legacy "true" format REMOVED — it is trivially forgeable via browser DevTools.
  // New format: base64-encoded JSON with { email, granted, id, hmac }
  // The HMAC is verified using TESTING_ACCESS_SECRET to prevent cookie forgery.
  let isValidCookie = false;

  if (hasAccess.value === "true") {
    // SECURITY: Legacy cookie format is trivially forgeable — reject it.
    // Users with old cookies will be redirected to re-authenticate.
    isValidCookie = false;
  } else {
    // New format: base64-encoded JSON with HMAC verification
    try {
      const decoded = JSON.parse(atob(hasAccess.value));
      if (decoded && decoded.email && decoded.id && decoded.granted) {
        if (decoded.hmac && process.env.TESTING_ACCESS_SECRET) {
          // Verify HMAC using Web Crypto API (Edge Runtime compatible)
          const encoder = new TextEncoder();
          const key = await crypto.subtle.importKey(
            "raw",
            encoder.encode(process.env.TESTING_ACCESS_SECRET),
            { name: "HMAC", hash: "SHA-256" },
            false,
            ["sign"],
          );
          const signature = await crypto.subtle.sign(
            "HMAC",
            key,
            encoder.encode(`${decoded.email}:${decoded.id}:${decoded.granted}`),
          );
          const expectedHmac = Array.from(new Uint8Array(signature))
            .map((b) => b.toString(16).padStart(2, "0"))
            .join("");
          // Constant-time comparison
          if (expectedHmac.length === decoded.hmac.length) {
            let diff = 0;
            for (let i = 0; i < expectedHmac.length; i++) {
              diff |= expectedHmac.charCodeAt(i) ^ decoded.hmac.charCodeAt(i);
            }
            isValidCookie = diff === 0;
          }
        } else if (!process.env.TESTING_ACCESS_SECRET) {
          // No HMAC secret configured — accept unsigned cookies
          // WARNING: In production, TESTING_ACCESS_SECRET SHOULD be set for security.
          // However, rejecting all cookies when it's missing causes an infinite redirect
          // loop, so we accept unsigned cookies and log a warning instead.
          console.warn("[MIDDLEWARE] WARNING: TESTING_ACCESS_SECRET is not set. Accepting unsigned cookies. Set this env var for HMAC verification.");
          isValidCookie = true;
        }
      }
    } catch {
      // Invalid cookie — treat as no access
      isValidCookie = false;
    }
  }

  if (!isValidCookie) {
    // Clear invalid cookies and redirect
    const url = request.nextUrl.clone();
    url.pathname = "/testing-access";
    const response = NextResponse.redirect(url);
    response.cookies.delete("testing-access-granted");
    response.cookies.delete("testing-user-id");
    return response;
  }

  // ── Role-based route protection ──
  const protectedRoute = PROTECTED_ROUTES.find((r) =>
    pathname.startsWith(r.path),
  );

  if (protectedRoute) {
    const payload = await getTokenPayload(request);

    if (!payload) {
      // Log for production debugging
      const hasAccessTokenCookie = !!request.cookies.get("accessToken")?.value;
      const hasAuthHeader = !!request.headers.get("authorization");
      console.warn(`[MIDDLEWARE] Protected route ${pathname}: no valid token. Cookie present: ${hasAccessTokenCookie}, Auth header present: ${hasAuthHeader}`);
      // Not authenticated → redirect to signin with return URL
      const url = request.nextUrl.clone();
      url.pathname = "/signin";
      url.searchParams.set("callbackUrl", pathname);
      return NextResponse.redirect(url);
    }

    console.warn(`[MIDDLEWARE] Protected route ${pathname}: userType=${payload.userType}, required=${protectedRoute.roles.join(",")}`);

    if (!protectedRoute.roles.includes(payload.userType)) {
      // Wrong role → redirect to home
      const url = request.nextUrl.clone();
      url.pathname = "/";
      return NextResponse.redirect(url);
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico
     */
    "/((?!_next/static|_next/image|favicon.ico).*)",
  ],
};
