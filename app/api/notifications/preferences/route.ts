import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { verifyAuth } from "@/lib/middleware";
import NotificationPreferences from "@/models/NotificationPreferences";
import { serverLogger as logger } from "@/lib/logger";

/**
 * GET /api/notifications/preferences — Get current user's notification preferences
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

    let prefs = await NotificationPreferences.findOne({ userId: user.id });

    // Return defaults if no preferences saved yet
    if (!prefs) {
      prefs = new NotificationPreferences({
        userId: user.id,
        userType: user.userType,
      });
    }

    return NextResponse.json({
      success: true,
      data: prefs,
    });
  } catch (error) {
    logger.error("Error fetching notification preferences", {
      error: error instanceof Error ? error.message : String(error),
    });
    return NextResponse.json(
      { success: false, error: "Failed to fetch preferences" },
      { status: 500 },
    );
  }
}

/**
 * PUT /api/notifications/preferences — Update notification preferences
 */
export async function PUT(request: NextRequest) {
  try {
    const user = await verifyAuth(request);
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Authentication required" },
        { status: 401 },
      );
    }

    const body = await request.json();
    const { channels, categories, timing, soundEnabled } = body;

    await connectDB();

    // Upsert: create if not exists, update if exists
    // SECURITY: Always use authenticated user's ID, ignore any userId in body
    const prefs = await NotificationPreferences.findOneAndUpdate(
      { userId: user.id },
      {
        $set: {
          userId: user.id,
          userType: user.userType,
          ...(channels && { channels }),
          ...(categories && { categories }),
          ...(timing && { timing }),
          ...(soundEnabled !== undefined && { soundEnabled }),
        },
      },
      { upsert: true, new: true, runValidators: true },
    );

    logger.info("Notification preferences updated", {
      userId: user.id,
      userType: user.userType,
    });

    return NextResponse.json({
      success: true,
      data: prefs,
      message: "Notification preferences saved successfully",
    });
  } catch (error) {
    logger.error("Error updating notification preferences", {
      error: error instanceof Error ? error.message : String(error),
    });
    return NextResponse.json(
      { success: false, error: "Failed to save preferences" },
      { status: 500 },
    );
  }
}
