import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { verifyAuth } from "@/lib/middleware";
import { NotificationService } from "@/lib/notification-service";
import { serverLogger as logger } from "@/lib/logger";
import { AppError } from "@/lib/errors";

// POST /api/notifications/seen - Mark all notifications as seen
export async function POST(request: NextRequest) {
  try {
    const user = await verifyAuth(request);

    if (!user) {
      return NextResponse.json(
        { success: false, error: "Authentication required" },
        { status: 401 },
      );
    }

    await connectDB();
    const result = await NotificationService.markAllAsSeen(user.id);

    logger.info("Notifications marked as seen", {
      userId: user.id,
      count: result.modifiedCount,
    });

    return NextResponse.json({
      success: true,
      data: result,
      message: "Notifications marked as seen successfully",
    });
  } catch (error) {
    logger.error("Error marking notifications as seen", {
      error: error instanceof Error ? error.message : String(error),
    });

    if (error instanceof AppError) {
      return NextResponse.json(
        { success: false, error: error.message },
        { status: error.statusCode },
      );
    }

    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 },
    );
  }
}
