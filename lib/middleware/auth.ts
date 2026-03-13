import { NextRequest, NextResponse } from "next/server";
import { requireAuth as requireAuthSecure } from "@/lib/middleware";

/**
 * SECURITY: This module re-exports the DB-checking requireAuth from lib/middleware.ts
 * 
 * Previously, this module had its own JWT-only requireAuth that did NOT check:
 * - Whether the user still exists in the database
 * - Whether the user account is suspended
 * 
 * Now all routes using this module get the secure, DB-checking version automatically.
 */

export interface AuthenticatedUser {
  id: string;
  email?: string;
  phone?: string;
  userType: string;
}

export interface AuthenticatedRequest extends NextRequest {
  user: AuthenticatedUser;
}

/**
 * Middleware to protect API routes requiring authentication.
 * SECURITY: Delegates to lib/middleware.ts requireAuth which performs full DB validation
 * (user existence check, suspension check) — not just JWT verification.
 * 
 * Usage: export const GET = requireAuth(async (request: AuthenticatedRequest) => { ... });
 */
export function requireAuth<T extends any[]>(
  handler: (request: AuthenticatedRequest, ...args: T) => Promise<NextResponse>,
) {
  // Delegate to the secure version from lib/middleware.ts
  // Cast is needed because the secure version has a slightly different internal type,
  // but both attach a .user property with id, email, userType.
  return requireAuthSecure(handler as any) as unknown as (
    request: NextRequest,
    ...args: T
  ) => Promise<NextResponse>;
}

/**
 * Middleware to protect routes for specific user types
 * Usage: export const GET = requireRole(['vendor', 'admin'])(async (request: AuthenticatedRequest) => { ... });
 */
export function requireRole(allowedRoles: string[]) {
  return function <T extends any[]>(
    handler: (
      request: AuthenticatedRequest,
      ...args: T
    ) => Promise<NextResponse>,
  ) {
    return requireAuth(async (request: AuthenticatedRequest, ...args: T) => {
      if (!allowedRoles.includes(request.user.userType)) {
        return NextResponse.json(
          { error: "Insufficient permissions" },
          { status: 403 },
        );
      }

      return await handler(request, ...args);
    });
  };
}
