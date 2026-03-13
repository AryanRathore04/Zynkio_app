import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { verifyAuth } from "@/lib/middleware";
import Notification from "@/models/Notification";
import { serverLogger as logger } from "@/lib/logger";

/**
 * POST /api/notifications/read-all — Mark all notifications as read for the user
 */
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

    // SECURITY: Only update notifications belonging to the authenticated user
    const result = await Notification.updateMany(
      {
        recipientId: user.id,
        status: { $ne: "read" },
      },
      {
        $set: {
          status: "read",
          readAt: new Date(),
          isSeen: true,
        },
      },
    );

    logger.info("All notifications marked as read", {
      userId: user.id,
      count: result.modifiedCount,
    });

    return NextResponse.json({
      success: true,
      data: { modifiedCount: result.modifiedCount },
      message: `${result.modifiedCount} notifications marked as read`,
    });
  } catch (error) {
    logger.error("Error marking all notifications as read", {
      error: error instanceof Error ? error.message : String(error),
    });
    return NextResponse.json(
      { success: false, error: "Failed to mark notifications as read" },
      { status: 500 },
    );
  }
}
