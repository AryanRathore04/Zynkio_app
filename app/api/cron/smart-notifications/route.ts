import { NextRequest, NextResponse } from "next/server";
import { SmartNotificationService } from "@/lib/smart-notification-service";
import { serverLogger as logger } from "@/lib/logger";
import { timingSafeEqual } from "crypto";

// Constant-time string comparison to prevent timing attacks
function safeCompare(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  try {
    return timingSafeEqual(Buffer.from(a), Buffer.from(b));
  } catch {
    return false;
  }
}

// ─── Smart Notifications Cron ───────────────────────────────────────────────────
// Generates re-engagement and demand notifications.
// Deploy as Vercel cron or call via external scheduler.
// Security: requires CRON_SECRET header.
// ────────────────────────────────────────────────────────────────────────────────

export async function GET(request: NextRequest) {
  try {
    // Verify cron secret — always required for security
    const authHeader = request.headers.get("authorization") || "";
    const cronSecret = process.env.CRON_SECRET;

    if (!cronSecret || !safeCompare(authHeader, `Bearer ${cronSecret}`)) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 },
      );
    }

    const type = request.nextUrl.searchParams.get("type") || "all";

    const results: Record<string, number> = {};

    if (type === "all" || type === "re-engagement") {
      results.reEngagement = await SmartNotificationService.generateReEngagementNotifications();
    }

    if (type === "all" || type === "demand") {
      results.demandAlerts = await SmartNotificationService.generateDemandAlerts();
    }

    logger.info("Smart notification cron completed", results);

    return NextResponse.json({
      success: true,
      results,
      generatedAt: new Date().toISOString(),
    });
  } catch (error) {
    logger.error("Smart notification cron failed", { error });
    return NextResponse.json(
      { success: false, error: "Cron job failed" },
      { status: 500 },
    );
  }
}
