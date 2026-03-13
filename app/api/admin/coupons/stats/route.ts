import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { requireAuth } from "@/lib/middleware";
import { serverLogger as logger } from "@/lib/logger";

export const dynamic = "force-dynamic";

// GET /api/admin/coupons/stats - Get coupon statistics
async function getCouponStatsHandler(request: NextRequest) {
  try {
    const currentUser = (
      request as unknown as { user?: { id: string; userType: string } }
    ).user;

    if (!currentUser || currentUser.userType !== "admin") {
      return NextResponse.json(
        { error: "Unauthorized - Admin access required" },
        { status: 403 },
      );
    }

    await connectDB();
    const Coupon = (await import("@/models/Coupon")).default;

    const now = new Date();

    // Get total coupons
    const totalCoupons = await Coupon.countDocuments();

    // Get active coupons
    const activeCoupons = await Coupon.countDocuments({
      isActive: true,
      startDate: { $lte: now },
      endDate: { $gte: now },
    });

    // Get total usage and discount
    const usageStats = await Coupon.aggregate([
      {
        $group: {
          _id: null,
          totalUsage: { $sum: "$currentUses" },
          totalDiscount: { $sum: { $sum: "$usedBy.discountAmount" } },
        },
      },
    ]);

    const stats = {
      totalCoupons,
      activeCoupons,
      totalUsage: usageStats[0]?.totalUsage || 0,
      totalDiscount: usageStats[0]?.totalDiscount || 0,
    };

    logger.info("Coupon stats fetched successfully", {
      adminId: currentUser.id,
      stats,
    });

    return NextResponse.json({
      success: true,
      stats,
    });
  } catch (error) {
    logger.error("Fetch coupon stats error:", { error });
    return NextResponse.json(
      { error: "Failed to fetch coupon stats" },
      { status: 500 },
    );
  }
}

export async function GET(request: NextRequest) {
  return requireAuth(getCouponStatsHandler)(request);
}
