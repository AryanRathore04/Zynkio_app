import { NextResponse, NextRequest } from "next/server";
import { connectDB } from "@/lib/mongodb";
import TestingUser from "@/models/TestingUser";

/** Detect if the incoming request is over HTTPS */
function isSecureRequest(request: NextRequest): boolean {
  // Vercel and most proxies set x-forwarded-proto
  const proto = request.headers.get("x-forwarded-proto");
  if (proto) return proto.split(",")[0].trim() === "https";
  // Fallback: check the request URL
  return request.url.startsWith("https");
}

/** Extract the root domain for cookie domain setting (e.g. .zynkio.in) */
function getCookieDomain(request: NextRequest): string | undefined {
  const host = request.headers.get("host") || "";
  // Don't set domain for localhost
  if (host.includes("localhost") || host.includes("127.0.0.1")) return undefined;
  // Extract root domain (e.g. www.zynkio.in → .zynkio.in)
  const parts = host.split(":")[0].split(".");
  if (parts.length >= 2) {
    return "." + parts.slice(-2).join(".");
  }
  return undefined;
}

// In-memory rate limiting for testing access attempts
const attemptTracker = new Map<
  string,
  { count: number; firstAttempt: number }
>();

const RATE_LIMIT_WINDOW = 15 * 60 * 1000; // 15 minutes
const MAX_ATTEMPTS_PER_WINDOW = 10; // max 10 attempts per 15 minutes
const BLOCK_THRESHOLD = 25; // auto-block after 25 total failed attempts

function getClientIp(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0].trim();
  }
  const realIp = request.headers.get("x-real-ip");
  if (realIp) return realIp;
  return "unknown";
}

function isRateLimited(identifier: string): boolean {
  const now = Date.now();
  const entry = attemptTracker.get(identifier);

  if (!entry || now - entry.firstAttempt > RATE_LIMIT_WINDOW) {
    attemptTracker.set(identifier, { count: 1, firstAttempt: now });
    return false;
  }

  entry.count++;
  if (entry.count > MAX_ATTEMPTS_PER_WINDOW) {
    return true;
  }
  return false;
}

// Clean up stale rate-limit entries every 10 minutes
if (typeof globalThis !== "undefined") {
  const g = globalThis as Record<string, unknown>;
  if (!g.__testingRateLimitCleanup) {
    g.__testingRateLimitCleanup = setInterval(() => {
      const now = Date.now();
      for (const [key, val] of attemptTracker.entries()) {
        if (now - val.firstAttempt > RATE_LIMIT_WINDOW) {
          attemptTracker.delete(key);
        }
      }
    }, 10 * 60 * 1000);
  }
}

export async function POST(request: NextRequest) {
  console.warn("[Testing Access] POST request received");
  try {
    const body = await request.json();
    const { email, pincode } = body;

    // ── Validate inputs ──
    if (!email || !pincode) {
      return NextResponse.json(
        { error: "Email and pincode are required." },
        { status: 400 }
      );
    }

    const emailStr = String(email).trim().toLowerCase();
    const pincodeStr = String(pincode).trim();

    // Email length cap (RFC 5321 max = 254)
    if (emailStr.length > 254) {
      return NextResponse.json(
        { error: "Email address is too long." },
        { status: 400 }
      );
    }

    // Email format validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(emailStr)) {
      return NextResponse.json(
        { error: "Please enter a valid email address." },
        { status: 400 }
      );
    }

    // Pincode format validation (alphanumeric, 4-20 chars)
    if (pincodeStr.length < 4 || pincodeStr.length > 20) {
      return NextResponse.json(
        { error: "Pincode must be between 4 and 20 characters." },
        { status: 400 }
      );
    }

    // ── Get request metadata ──
    const ipAddress = getClientIp(request);
    const userAgent = request.headers.get("user-agent") || "";
    const deviceInfo = extractDeviceInfo(userAgent);

    // ── Rate limiting (IP + email) ──
    const rateLimitKey = `${ipAddress}:${emailStr}`;
    if (isRateLimited(rateLimitKey)) {
      return NextResponse.json(
        {
          error:
            "Too many attempts. Please wait 15 minutes before trying again.",
        },
        { status: 429 }
      );
    }

    // Also rate limit by IP alone
    if (isRateLimited(`ip:${ipAddress}`)) {
      return NextResponse.json(
        {
          error: "Too many requests from this IP. Please try again later.",
        },
        { status: 429 }
      );
    }

    // ── Connect to database ──
    console.warn("[Testing Access] Connecting to database...");
    await connectDB();
    console.warn("[Testing Access] Database connected");

    // ── Check if user is blocked (by email or IP) ──
    const blockedConditions: Record<string, unknown>[] = [
      { email: emailStr, isBlocked: true },
    ];
    // Only match by IP if we actually know the IP (avoid grouping all unknown IPs)
    if (ipAddress !== "unknown") {
      blockedConditions.push({ ipAddress, isBlocked: true });
    }
    const blockedUser = await TestingUser.findOne({
      $or: blockedConditions,
    }).lean();

    if (blockedUser) {
      return NextResponse.json(
        {
          error:
            "Your access has been blocked. Please contact the administrator.",
          blocked: true,
        },
        { status: 403 }
      );
    }

    // ── Validate pincode against environment variable ──
    const validPincode = process.env.TESTING_PINCODE;
    if (!validPincode) {
      console.error(
        "TESTING_PINCODE environment variable is not set. Denying all access."
      );
      return NextResponse.json(
        {
          error:
            "Testing access is not configured. Contact the administrator.",
        },
        { status: 503 }
      );
    }

    // ── Find or create the testing user record ──
    let testingUser = await TestingUser.findOne({ email: emailStr });

    if (testingUser) {
      // Update existing record
      testingUser.numberOfAttempts += 1;
      testingUser.lastAttemptAt = new Date();
      testingUser.ipAddress = ipAddress;
      testingUser.userAgent = userAgent;
      testingUser.deviceInfo = deviceInfo;

      // Check if pincode matches
      if (pincodeStr !== validPincode.trim()) {
        testingUser.pincode = pincodeStr;

        // Auto-block after too many failed attempts
        if (testingUser.numberOfAttempts >= BLOCK_THRESHOLD) {
          testingUser.isBlocked = true;
          testingUser.blockReason = "Auto-blocked: exceeded maximum attempts";
          testingUser.blockedAt = new Date();
          testingUser.blockedBy = "system";
        }

        await testingUser.save();

        return NextResponse.json(
          { error: "Invalid pincode. Please check and try again." },
          { status: 401 }
        );
      }

      // ── Success: pincode matches ──
      testingUser.pincode = pincodeStr;
      testingUser.isAllowed = true;
      testingUser.accessGrantedAt = testingUser.accessGrantedAt || new Date();
      testingUser.lastSuccessfulAccess = new Date();

      // Set expiry: 7 days from now
      testingUser.accessExpiresAt = new Date(
        Date.now() + 7 * 24 * 60 * 60 * 1000
      );

      await testingUser.save();
    } else {
      // ── New user ──
      if (pincodeStr !== validPincode.trim()) {
        // Create record for tracking even on failed attempt
        await TestingUser.create({
          email: emailStr,
          pincode: pincodeStr,
          ipAddress,
          deviceInfo,
          userAgent,
          isBlocked: false,
          isAllowed: false,
          numberOfAttempts: 1,
          lastAttemptAt: new Date(),
        });

        return NextResponse.json(
          { error: "Invalid pincode. Please check and try again." },
          { status: 401 }
        );
      }

      // Correct pincode on first attempt
      testingUser = await TestingUser.create({
        email: emailStr,
        pincode: pincodeStr,
        ipAddress,
        deviceInfo,
        userAgent,
        isBlocked: false,
        isAllowed: true,
        accessGrantedAt: new Date(),
        lastSuccessfulAccess: new Date(),
        accessExpiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        numberOfAttempts: 1,
        lastAttemptAt: new Date(),
      });
    }

    console.warn(
      `[Testing Access] Granted to: ${emailStr} from IP: ${ipAddress} at ${new Date().toISOString()}`
    );

    // ── Set secure httpOnly cookie ──
    const response = NextResponse.json({
      success: true,
      message: "Access granted successfully.",
    });

    // Cookie contains a signed value (email + id + HMAC) to prevent tampering
    const userId = String(testingUser._id);
    const grantedTimestamp = Date.now();
    const cookiePayload: Record<string, unknown> = {
      email: emailStr,
      granted: grantedTimestamp,
      id: userId,
    };

    // SECURITY: Sign the cookie with HMAC to prevent forgery
    if (process.env.TESTING_ACCESS_SECRET) {
      const crypto = await import("crypto");
      const hmac = crypto
        .createHmac("sha256", process.env.TESTING_ACCESS_SECRET)
        .update(`${emailStr}:${userId}:${grantedTimestamp}`)
        .digest("hex");
      cookiePayload.hmac = hmac;
    }

    const cookieValue = Buffer.from(
      JSON.stringify(cookiePayload)
    ).toString("base64");

    const useSecure = isSecureRequest(request);
    const cookieDomain = getCookieDomain(request);
    console.warn(`[Testing Access] Cookie config: secure=${useSecure}, domain=${cookieDomain || '(default)'}`);

    const cookieOptions: {
      httpOnly: boolean;
      secure: boolean;
      sameSite: "lax";
      maxAge: number;
      path: string;
      domain?: string;
    } = {
      httpOnly: true,
      secure: useSecure,
      sameSite: "lax" as const,
      maxAge: 60 * 60 * 24 * 7, // 7 days
      path: "/",
    };
    if (cookieDomain) {
      cookieOptions.domain = cookieDomain;
    }

    response.cookies.set("testing-access-granted", cookieValue, cookieOptions);

    // Also set a separate cookie with the user ID for middleware lookup
    response.cookies.set("testing-user-id", userId, cookieOptions);

    return response;
  } catch (error) {
    console.error("[Testing Access] Error:", error instanceof Error ? error.message : error);
    console.error("[Testing Access] Stack:", error instanceof Error ? error.stack : "N/A");
    return NextResponse.json(
      { error: "Something went wrong. Please try again." },
      { status: 500 }
    );
  }
}

/**
 * GET — Check current testing access status
 */
export async function GET(request: NextRequest) {
  try {
    const cookie = request.cookies.get("testing-access-granted");
    if (!cookie?.value) {
      return NextResponse.json({ hasAccess: false });
    }

    // Handle legacy "true" cookie value
    if (cookie.value === "true") {
      return NextResponse.json({ hasAccess: true });
    }

    // Decode the cookie to get user info
    try {
      const decoded = JSON.parse(
        Buffer.from(cookie.value, "base64").toString("utf-8")
      );

      await connectDB();
      const user = await TestingUser.findById(decoded.id).lean();

      if (!user) {
        return NextResponse.json({ hasAccess: false });
      }

      if (user.isBlocked) {
        // Clear access cookies
        const response = NextResponse.json({
          hasAccess: false,
          blocked: true,
        });
        response.cookies.delete("testing-access-granted");
        response.cookies.delete("testing-user-id");
        return response;
      }

      // Check expiry
      if (user.accessExpiresAt && new Date(user.accessExpiresAt) < new Date()) {
        const response = NextResponse.json({
          hasAccess: false,
          expired: true,
        });
        response.cookies.delete("testing-access-granted");
        response.cookies.delete("testing-user-id");
        return response;
      }

      return NextResponse.json({
        hasAccess: true,
        email: user.email,
        expiresAt: user.accessExpiresAt,
      });
    } catch {
      return NextResponse.json({ hasAccess: true }); // Legacy cookie format
    }
  } catch (error) {
    console.error("[Testing Access] Status check error:", error);
    return NextResponse.json({ hasAccess: false }, { status: 500 });
  }
}

function extractDeviceInfo(userAgent: string): string {
  if (!userAgent) return "Unknown";

  const parts: string[] = [];

  // OS detection
  if (userAgent.includes("Windows")) parts.push("Windows");
  else if (userAgent.includes("Mac OS")) parts.push("macOS");
  else if (userAgent.includes("Linux")) parts.push("Linux");
  else if (userAgent.includes("Android")) parts.push("Android");
  else if (userAgent.includes("iPhone") || userAgent.includes("iPad"))
    parts.push("iOS");

  // Browser detection
  if (userAgent.includes("Chrome") && !userAgent.includes("Edg"))
    parts.push("Chrome");
  else if (userAgent.includes("Firefox")) parts.push("Firefox");
  else if (userAgent.includes("Safari") && !userAgent.includes("Chrome"))
    parts.push("Safari");
  else if (userAgent.includes("Edg")) parts.push("Edge");

  return parts.join(" / ") || "Unknown";
}
