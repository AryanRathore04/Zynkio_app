import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { verifyAuth } from "@/lib/middleware";
import Notification from "@/models/Notification";
import { serverLogger as logger } from "@/lib/logger";

/**
 * DELETE /api/notifications/clear — Delete all read notifications for the user
 * Only removes notifications that have been read. Unread notifications are preserved.
 */
export async function DELETE(request: NextRequest) {
  try {
    const user = await verifyAuth(request);
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Authentication required" },
        { status: 401 },
      );
    }

    await connectDB();

    // SECURITY: Only delete notifications belonging to the authenticated user
    const result = await Notification.deleteMany({
      recipientId: user.id,
      status: "read",
    });

    logger.info("Read notifications cleared", {
      userId: user.id,
      count: result.deletedCount,
    });

    return NextResponse.json({
      success: true,
      data: { deletedCount: result.deletedCount },
      message: `${result.deletedCount} read notifications cleared`,
    });
  } catch (error) {
    logger.error("Error clearing notifications", {
      error: error instanceof Error ? error.message : String(error),
    });
    return NextResponse.json(
      { success: false, error: "Failed to clear notifications" },
      { status: 500 },
    );
  }
}
