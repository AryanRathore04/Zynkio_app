/**
 * Admin Live Events - Server-Sent Events (SSE) Endpoint
 *
 * ❌ DEPRECATED: SSE has been replaced with stable polling
 * This endpoint is disabled to prevent reconnect loops.
 *
 * Use /api/admin/live-updates for polling-based updates instead.
 *
 * Endpoint: GET /api/admin/live-events (DISABLED)
 */

import { NextRequest } from "next/server";
import { verifyAccessToken } from "@/lib/auth";
import { serverLogger as logger } from "@/lib/logger";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * SSE Connection Handler - DISABLED
 */
export async function GET(request: NextRequest) {
  try {
    // ============================================================
    // AUTHENTICATION
    // ============================================================

    const searchParams = request.nextUrl.searchParams;
    const tokenFromQuery = searchParams.get("token");
    const authHeader = request.headers.get("Authorization");

    let token: string | null = null;

    if (tokenFromQuery) {
      token = tokenFromQuery;
    } else if (authHeader) {
      token = authHeader.replace("Bearer ", "");
    }

    if (!token) {
      logger.warn("[AdminSSE] Connection attempt without authorization");
      return new Response("Unauthorized", { status: 401 });
    }

    const decoded = verifyAccessToken(token);

    if (!decoded) {
      logger.warn("[AdminSSE] Invalid or expired token");
      return new Response("Unauthorized", { status: 401 });
    }

    if (decoded.userType !== "admin") {
      logger.warn("[AdminSSE] Non-admin user attempted to connect", {
        userId: decoded.id,
        userType: decoded.userType,
      });
      return new Response("Forbidden", { status: 403 });
    }

    // ============================================================
    // SSE DISABLED - Return informative message
    // ============================================================

    logger.info("[AdminSSE] SSE endpoint called but is disabled", {
      adminId: decoded.id,
      adminEmail: decoded.email,
    });

    return new Response(
      JSON.stringify({
        error: "SSE endpoint has been deprecated",
        message:
          "Real-time updates are now handled via polling. Use /api/admin/live-updates instead.",
        pollingInterval: 30000,
      }),
      {
        status: 410, // Gone
        headers: {
          "Content-Type": "application/json",
        },
      },
    );
  } catch (error: any) {
    logger.error("[AdminSSE] Error in deprecated endpoint", {
      error: error.message,
      stack: error.stack,
    });

    return new Response("Internal Server Error", { status: 500 });
  }
}
