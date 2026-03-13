import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { verifyAuth } from "@/lib/middleware";
import { NotificationService } from "@/lib/notification-service";
import { serverLogger as logger } from "@/lib/logger";
import Notification from "@/models/Notification";
import mongoose from "mongoose";

/**
 * Diagnostic endpoint to test notification system
 * POST /api/notifications/test
 */
export async function POST(request: NextRequest) {
  try {
    console.log("🧪 [NOTIFICATION TEST] Diagnostic endpoint called");

    const user = await verifyAuth(request);

    if (!user) {
      console.log("🔴 [NOTIFICATION TEST] Authentication failed");
      return NextResponse.json(
        { success: false, error: "Authentication required" },
        { status: 401 },
      );
    }

    console.log("🟢 [NOTIFICATION TEST] User authenticated:", {
      userId: user.id,
      email: user.email,
      userType: user.userType,
    });

    await connectDB();

    // Create a test notification
    console.log("🧪 [NOTIFICATION TEST] Creating test notification...");

    const testNotification = await NotificationService.createNotification(
      {
        recipientId: user.id,
        type: "system_announcement",
        title: "Test Notification",
        message: `This is a test notification created at ${new Date().toISOString()} to verify the notification system is working correctly.`,
        channels: ["in_app"],
        data: {
          testId: `test_${Date.now()}`,
          createdBy: "diagnostic-endpoint",
        },
      },
      false, // Don't send immediately, just create
    );

    console.log("✅ [NOTIFICATION TEST] Test notification created:", {
      notificationId: testNotification._id.toString(),
      recipientId: testNotification.recipientId,
      type: testNotification.type,
      status: testNotification.status,
    });

    // Count user's notifications
    const totalNotifications = await Notification.countDocuments({
      recipientId: user.id,
    });

    const unreadNotifications = await Notification.countDocuments({
      recipientId: user.id,
      status: { $ne: "read" },
    });

    // Get recent notifications
    const recentNotifications = await Notification.find({
      recipientId: user.id,
    })
      .sort({ createdAt: -1 })
      .limit(5)
      .lean<any>();

    console.log("📊 [NOTIFICATION TEST] User notification stats:", {
      userId: user.id,
      totalNotifications,
      unreadNotifications,
      recentCount: recentNotifications.length,
    });

    // Test database connectivity
    const dbState = mongoose.connection.readyState;
    const dbStateText =
      ["disconnected", "connected", "connecting", "disconnecting"][dbState] ||
      "unknown";

    console.log("💾 [NOTIFICATION TEST] Database state:", dbStateText);

    logger.info("Notification system test completed", {
      userId: user.id,
      testNotificationId: testNotification._id,
      totalNotifications,
      unreadNotifications,
    });

    return NextResponse.json({
      success: true,
      message: "Notification system test completed successfully",
      data: {
        testNotification: {
          id: testNotification._id.toString(),
          title: testNotification.title,
          message: testNotification.message,
          status: testNotification.status,
          createdAt: testNotification.createdAt,
        },
        userStats: {
          userId: user.id,
          email: user.email,
          totalNotifications,
          unreadNotifications,
          recentNotifications: recentNotifications.map((n: any) => ({
            id: n._id.toString(),
            type: n.type,
            title: n.title,
            status: n.status,
            createdAt: n.createdAt,
          })),
        },
        systemStatus: {
          databaseState: dbStateText,
          databaseConnected: dbState === 1,
          timestamp: new Date().toISOString(),
        },
      },
    });
  } catch (error) {
    console.error("🔴 [NOTIFICATION TEST] Test failed:", {
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
    });

    logger.error("Notification system test failed", {
      error: error instanceof Error ? error.message : String(error),
    });

    return NextResponse.json(
      {
        success: false,
        error: "Notification system test failed",
        ...(process.env.NODE_ENV !== "production" && { details: error instanceof Error ? error.message : String(error) }),
      },
      { status: 500 },
    );
  }
}

/**
 * Get diagnostic information about the notification system
 * GET /api/notifications/test
 */
export async function GET(request: NextRequest) {
  try {
    const user = await verifyAuth(request);

    if (!user) {
      return NextResponse.json(
        { success: false, error: "Authentication required" },
        { status: 401 },
      );
    }

    await connectDB();

    const totalNotifications = await Notification.countDocuments({
      recipientId: user.id,
    });

    const unreadNotifications = await Notification.countDocuments({
      recipientId: user.id,
      status: { $ne: "read" },
    });

    const notificationsByStatus = await Notification.aggregate([
      { $match: { recipientId: user.id } },
      { $group: { _id: "$status", count: { $sum: 1 } } },
    ]);

    const notificationsByType = await Notification.aggregate([
      { $match: { recipientId: user.id } },
      { $group: { _id: "$type", count: { $sum: 1 } } },
    ]);

    return NextResponse.json({
      success: true,
      data: {
        userId: user.id,
        totalNotifications,
        unreadNotifications,
        byStatus: notificationsByStatus,
        byType: notificationsByType,
        timestamp: new Date().toISOString(),
      },
    });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        error: "Failed to get diagnostic information",
        ...(process.env.NODE_ENV !== "production" && { details: error instanceof Error ? error.message : String(error) }),
      },
      { status: 500 },
    );
  }
}
