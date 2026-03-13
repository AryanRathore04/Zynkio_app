import { NextRequest, NextResponse } from "next/server";
import { serverLogger as logger } from "./logger";

/**
 * Simple in-memory rate limiter
 * For production, consider using Redis or Upstash for distributed rate limiting
 */

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

// Store rate limit data in memory
const rateLimitStore = new Map<string, RateLimitEntry>();

// Clean up expired entries every 5 minutes
setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of rateLimitStore.entries()) {
    if (entry.resetAt < now) {
      rateLimitStore.delete(key);
    }
  }
}, 5 * 60 * 1000);

export interface RateLimitConfig {
  /**
   * Maximum number of requests allowed within the window
   */
  maxRequests: number;

  /**
   * Time window in seconds
   */
  windowSeconds: number;

  /**
   * Custom identifier function (default: uses IP address)
   */
  identifier?: (request: NextRequest) => string | null;

  /**
   * Skip rate limiting if this function returns true
   */
  skip?: (request: NextRequest) => boolean;
}

/**
 * Get client IP address from request
 * SECURITY: Uses platform-specific headers first (not user-controllable),
 * then uses RIGHTMOST x-forwarded-for entry (appended by infrastructure,
 * not attacker-controlled). The leftmost entry is client-set and trivially spoofable.
 */
function getClientIP(request: NextRequest): string {
  // 1. Vercel's trusted header (set by the platform, not user-controllable)
  const vercelIP = request.headers.get("x-vercel-forwarded-for");
  if (vercelIP) {
    return vercelIP.split(",")[0].trim();
  }

  // 2. Cloudflare's connecting IP (set by CF edge, not user-controllable)
  const cfIP = request.headers.get("cf-connecting-ip");
  if (cfIP) {
    return cfIP.trim();
  }

  // 3. x-real-ip set by reverse proxies (more trusted than x-forwarded-for)
  const realIP = request.headers.get("x-real-ip");
  if (realIP) {
    return realIP.trim();
  }

  // 4. x-forwarded-for — use RIGHTMOST entry (appended by infrastructure)
  // SECURITY: The leftmost entry is attacker-controlled and must NEVER be used.
  // Each proxy appends the connecting IP to the right, so the rightmost entry
  // is the one set by the first trusted proxy in the chain.
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const entries = forwarded.split(",").map((s) => s.trim());
    return entries[entries.length - 1];
  }

  // Last resort - use a generic identifier
  return "unknown";
}

/**
 * Rate limiter middleware
 *
 * @example
 * ```typescript
 * export async function POST(request: NextRequest) {
 *   const rateLimitResult = await rateLimit(request, {
 *     maxRequests: 5,
 *     windowSeconds: 60
 *   });
 *
 *   if (!rateLimitResult.success) {
 *     return rateLimitResult.response;
 *   }
 *
 *   // Continue with normal request handling
 * }
 * ```
 */
export async function rateLimit(
  request: NextRequest,
  config: RateLimitConfig,
): Promise<{ success: true } | { success: false; response: NextResponse }> {
  try {
    // Check if we should skip rate limiting
    if (config.skip?.(request)) {
      return { success: true };
    }

    // Get identifier (default: IP address)
    const identifier = config.identifier?.(request) || getClientIP(request);

    if (!identifier || identifier === "unknown") {
      logger.warn("Unable to determine client identifier for rate limiting");
      // SECURITY: Apply stricter rate limit for unidentifiable clients
      // Use a shared key so all unidentifiable requests share one bucket
      const unknownKey = `unknown-client:${request.nextUrl.pathname}`;
      const now = Date.now();
      const windowMs = config.windowSeconds * 1000;
      let entry = rateLimitStore.get(unknownKey);
      if (!entry || entry.resetAt < now) {
        entry = { count: 1, resetAt: now + windowMs };
        rateLimitStore.set(unknownKey, entry);
        return { success: true };
      }
      entry.count++;
      if (entry.count > Math.max(1, Math.floor(config.maxRequests / 2))) {
        return {
          success: false,
          response: NextResponse.json(
            { error: "Too many requests", message: "Rate limit exceeded." },
            { status: 429, headers: { "Retry-After": String(Math.ceil((entry.resetAt - now) / 1000)) } },
          ),
        };
      }
      return { success: true };
    }

    const now = Date.now();
    const windowMs = config.windowSeconds * 1000;
    const key = `${identifier}:${request.nextUrl.pathname}`;

    // Get or create rate limit entry
    let entry = rateLimitStore.get(key);

    if (!entry || entry.resetAt < now) {
      // Create new entry or reset expired one
      entry = {
        count: 1,
        resetAt: now + windowMs,
      };
      rateLimitStore.set(key, entry);

      return { success: true };
    }

    // Increment counter
    entry.count++;

    // Check if limit exceeded
    if (entry.count > config.maxRequests) {
      const resetIn = Math.ceil((entry.resetAt - now) / 1000);

      logger.warn("Rate limit exceeded", {
        identifier,
        path: request.nextUrl.pathname,
        count: entry.count,
        limit: config.maxRequests,
        resetIn,
      });

      return {
        success: false,
        response: NextResponse.json(
          {
            error: "Too many requests",
            message: `Rate limit exceeded. Please try again in ${resetIn} seconds.`,
            retryAfter: resetIn,
          },
          {
            status: 429,
            headers: {
              "Retry-After": String(resetIn),
              "X-RateLimit-Limit": String(config.maxRequests),
              "X-RateLimit-Remaining": "0",
              "X-RateLimit-Reset": String(Math.floor(entry.resetAt / 1000)),
            },
          },
        ),
      };
    }

    // Request allowed
    return { success: true };
  } catch (error) {
    logger.error("Rate limiter error", {
      error: error instanceof Error ? error.message : String(error),
    });

    // SECURITY: Fail CLOSED — deny requests when rate limiter errors out.
    // Failing open would let attackers bypass rate limiting by triggering errors.
    return {
      success: false,
      response: NextResponse.json(
        {
          error: "Service temporarily unavailable",
          message: "Please try again shortly.",
        },
        {
          status: 429,
          headers: { "Retry-After": "10" },
        },
      ),
    };
  }
}

/**
 * Predefined rate limit configurations
 */
export const RATE_LIMITS = {
  /**
   * Authentication endpoints (login, register, forgot password)
   * 5 requests per minute per IP
   */
  AUTH: {
    maxRequests: 5,
    windowSeconds: 60,
  } as RateLimitConfig,

  /**
   * Password reset endpoints
   * 3 requests per 15 minutes per IP
   */
  PASSWORD_RESET: {
    maxRequests: 3,
    windowSeconds: 15 * 60,
  } as RateLimitConfig,

  /**
   * API endpoints (general)
   * 100 requests per minute per IP
   */
  API: {
    maxRequests: 100,
    windowSeconds: 60,
  } as RateLimitConfig,

  /**
   * Payment endpoints
   * 10 requests per minute per IP
   */
  PAYMENT: {
    maxRequests: 10,
    windowSeconds: 60,
  } as RateLimitConfig,

  /**
   * Admin endpoints
   * 30 requests per minute per IP
   */
  ADMIN: {
    maxRequests: 30,
    windowSeconds: 60,
  } as RateLimitConfig,
};

/**
 * HOC to wrap API handlers with rate limiting
 *
 * @example
 * ```typescript
 * export const POST = withRateLimit(
 *   RATE_LIMITS.AUTH,
 *   async (request: NextRequest) => {
 *     // Your handler logic
 *   }
 * );
 * ```
 */
export function withRateLimit(
  config: RateLimitConfig,
  handler: (request: NextRequest) => Promise<NextResponse>,
) {
  return async (request: NextRequest): Promise<NextResponse> => {
    const rateLimitResult = await rateLimit(request, config);

    if (!rateLimitResult.success) {
      return rateLimitResult.response;
    }

    return handler(request);
  };
}
