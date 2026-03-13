import { NextRequest, NextResponse } from "next/server";
import { verifyAuth, rateLimitFallback } from "@/lib/middleware";
import { connectDB } from "@/lib/mongodb";
import { serverLogger as logger } from "@/lib/logger";

// ─── User Activity Privacy API ─────────────────────────────────────────────────
// Allows users to view and delete their tracked activity data.
// GDPR/privacy compliance: users own their behavioral data.
// ────────────────────────────────────────────────────────────────────────────────

/**
 * GET /api/user/activity-data
 * Returns summary of tracked activity for the authenticated user.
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

    // Rate limit per user
    if (!rateLimitFallback(`actdata-get:${user.id}`)) {
      return NextResponse.json(
        { success: false, error: "Too many requests" },
        { status: 429 },
      );
    }

    await connectDB();
    const UserActivity = (await import("@/models/UserActivity")).default;
    const UserPreferenceProfile = (await import("@/models/UserPreferenceProfile")).default;

    const [activityCount, oldestActivity, preferenceProfile] = await Promise.all([
      UserActivity.countDocuments({ userId: user.id }),
      UserActivity.findOne({ userId: user.id }).sort({ createdAt: 1 }).select("createdAt").lean(),
      UserPreferenceProfile.findOne({ userId: user.id }).select("lastUpdated version").lean(),
    ]);

    return NextResponse.json({
      success: true,
      data: {
        totalTrackedEvents: activityCount,
        trackingSince: (oldestActivity as any)?.createdAt || null,
        hasPreferenceProfile: !!preferenceProfile,
        profileVersion: (preferenceProfile as any)?.version || 0,
        // Note: activity data auto-expires after 365 days (TTL index)
        autoExpiryDays: 365,
      },
    });
  } catch (error) {
    logger.error("Error getting activity data summary", { error });
    return NextResponse.json(
      { success: false, error: "Failed to retrieve activity data" },
      { status: 500 },
    );
  }
}

/**
 * DELETE /api/user/activity-data
 * Permanently deletes ALL tracked activity data for the authenticated user.
 * This is irreversible and will reset their recommendation profile.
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

    // Rate limit per user
    if (!rateLimitFallback(`actdata-del:${user.id}`)) {
      return NextResponse.json(
        { success: false, error: "Too many requests" },
        { status: 429 },
      );
    }

    // Require confirmation to prevent accidental/replayed deletions
    const url = new URL(request.url);
    if (url.searchParams.get("confirm") !== "true") {
      return NextResponse.json(
        { success: false, error: "Add ?confirm=true to confirm permanent deletion" },
        { status: 400 },
      );
    }

    await connectDB();
    const UserActivity = (await import("@/models/UserActivity")).default;
    const UserPreferenceProfile = (await import("@/models/UserPreferenceProfile")).default;

    const [activityResult, profileResult] = await Promise.all([
      UserActivity.deleteMany({ userId: user.id }),
      UserPreferenceProfile.deleteMany({ userId: user.id }),
    ]);

    logger.info("User activity data deleted", {
      userId: user.id,
      activitiesDeleted: activityResult.deletedCount,
      profilesDeleted: profileResult.deletedCount,
    });

    return NextResponse.json({
      success: true,
      message: "All activity data has been permanently deleted",
      deleted: {
        activities: activityResult.deletedCount,
        preferenceProfiles: profileResult.deletedCount,
      },
    });
  } catch (error) {
    logger.error("Error deleting activity data", { error });
    return NextResponse.json(
      { success: false, error: "Failed to delete activity data" },
      { status: 500 },
    );
  }
}
