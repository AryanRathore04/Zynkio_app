import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { NotificationService } from "@/lib/notification-service";
import { serverLogger as logger } from "@/lib/logger";

/**
 * GET /api/cron/process-notifications
 *
 * Called by Vercel cron every 15 minutes to:
 * 1. Process any pending (deferred/scheduled) notifications
 * 2. Retry failed notifications that haven't exceeded maxRetries
 *
 * Protected by CRON_SECRET_KEY in the Authorization header.
 */
export async function GET(request: NextRequest) {
  try {
    const authHeader = request.headers.get("authorization");
    const cronKey = authHeader?.replace("Bearer ", "");
    if (cronKey !== process.env.CRON_SECRET_KEY) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    await connectDB();

    // 1. Process pending notifications (deferred or scheduled)
    const pendingResult =
      await NotificationService.processPendingNotifications();

    // 2. Retry failed notifications that haven't hit maxRetries
    const retryResult = await NotificationService.retryFailedNotifications();

    logger.info("[CronProcessNotifications] Completed", {
      pendingProcessed: pendingResult.processed,
      retriesAttempted: retryResult.attempted,
      retriesSucceeded: retryResult.succeeded,
    });

    return NextResponse.json({
      success: true,
      data: {
        pending: pendingResult,
        retries: retryResult,
      },
      message: `Processed ${pendingResult.processed} pending, retried ${retryResult.attempted} failed`,
    });
  } catch (error) {
    logger.error("[CronProcessNotifications] Failed", {
      error: error instanceof Error ? error.message : String(error),
    });

    return NextResponse.json(
      { success: false, error: "Processing failed" },
      { status: 500 },
    );
  }
}
