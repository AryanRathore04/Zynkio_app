import { NextResponse, NextRequest } from "next/server";
import { connectDB } from "@/lib/mongodb";
import TestingUser from "@/models/TestingUser";
import { verifyAuth } from "@/lib/middleware";

/**
 * GET /api/admin/testing-users/analytics — Testing user analytics for admin dashboard
 */
export async function GET(request: NextRequest) {
  try {
    const user = await verifyAuth(request);
    if (!user || user.userType !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await connectDB();

    const now = new Date();
    const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

    // Run all aggregation queries in parallel
    const [
      totalCount,
      allowedCount,
      blockedCount,
      uniqueEmails,
      last24hCount,
      last7dCount,
      last30dCount,
      highAttemptsCount,
      topPincodes,
      dailySignups,
      ipDistribution,
      deviceBreakdown,
    ] = await Promise.all([
      // Total users
      TestingUser.countDocuments(),

      // Allowed users
      TestingUser.countDocuments({ isAllowed: true, isBlocked: false }),

      // Blocked users
      TestingUser.countDocuments({ isBlocked: true }),

      // Unique emails
      TestingUser.distinct("email").then((emails) => emails.length),

      // Last 24 hours
      TestingUser.countDocuments({ createdAt: { $gte: oneDayAgo } }),

      // Last 7 days
      TestingUser.countDocuments({ createdAt: { $gte: sevenDaysAgo } }),

      // Last 30 days
      TestingUser.countDocuments({ createdAt: { $gte: thirtyDaysAgo } }),

      // High attempts (5+)
      TestingUser.countDocuments({ numberOfAttempts: { $gte: 5 } }),

      // Most common pincodes (top 10)
      TestingUser.aggregate([
        { $group: { _id: "$pincode", count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 10 },
        { $project: { pincode: "$_id", count: 1, _id: 0 } },
      ]),

      // Daily signups for last 30 days
      TestingUser.aggregate([
        { $match: { createdAt: { $gte: thirtyDaysAgo } } },
        {
          $group: {
            _id: {
              $dateToString: { format: "%Y-%m-%d", date: "$createdAt" },
            },
            count: { $sum: 1 },
            allowed: {
              $sum: { $cond: [{ $eq: ["$isAllowed", true] }, 1, 0] },
            },
            blocked: {
              $sum: { $cond: [{ $eq: ["$isBlocked", true] }, 1, 0] },
            },
          },
        },
        { $sort: { _id: 1 } },
        { $project: { date: "$_id", count: 1, allowed: 1, blocked: 1, _id: 0 } },
      ]),

      // Unique IPs
      TestingUser.aggregate([
        { $match: { ipAddress: { $ne: "" } } },
        { $group: { _id: "$ipAddress", count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 10 },
        { $project: { ip: "$_id", count: 1, _id: 0 } },
      ]),

      // Device breakdown
      TestingUser.aggregate([
        { $match: { deviceInfo: { $ne: "" } } },
        { $group: { _id: "$deviceInfo", count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 10 },
        { $project: { device: "$_id", count: 1, _id: 0 } },
      ]),
    ]);

    // Calculate conversion rate (allowed / total)
    const conversionRate =
      totalCount > 0 ? ((allowedCount / totalCount) * 100).toFixed(1) : "0";

    // Pending users (not allowed, not blocked)
    const pendingCount = totalCount - allowedCount - blockedCount;

    return NextResponse.json({
      overview: {
        totalUsers: totalCount,
        uniqueEmails,
        allowedUsers: allowedCount,
        blockedUsers: blockedCount,
        pendingUsers: pendingCount,
        highAttemptUsers: highAttemptsCount,
        conversionRate: `${conversionRate}%`,
      },
      timeframe: {
        last24Hours: last24hCount,
        last7Days: last7dCount,
        last30Days: last30dCount,
      },
      topPincodes,
      dailySignups,
      topIPs: ipDistribution,
      deviceBreakdown,
    });
  } catch (error) {
    console.error("[Admin Testing Analytics] Error:", error);
    return NextResponse.json(
      { error: "Failed to fetch analytics" },
      { status: 500 }
    );
  }
}
