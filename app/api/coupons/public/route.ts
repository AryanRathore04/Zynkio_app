import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { serverLogger as logger } from "@/lib/logger";

export const dynamic = "force-dynamic";

// GET /api/coupons/public - Get active public coupons for display
export async function GET(request: NextRequest) {
  try {
    await connectDB();
    const Coupon = (await import("@/models/Coupon")).default;

    const now = new Date();

    // Get active platform-wide coupons (no vendor restriction)
    const coupons = await Coupon.find({
      isActive: true,
      startDate: { $lte: now },
      endDate: { $gte: now },
      $and: [
        {
          $or: [{ vendorId: { $exists: false } }, { vendorId: null }],
        },
        {
          $or: [
            { maxUses: { $exists: false } },
            { $expr: { $lt: ["$currentUses", "$maxUses"] } },
          ],
        },
      ],
    })
      .select(
        "code title description backgroundImage type value minimumAmount endDate serviceCategories",
      )
      .limit(10)
      .sort({ createdAt: -1 })
      .lean();

    logger.info("Public coupons fetched successfully", {
      count: coupons.length,
    });

    return NextResponse.json({
      success: true,
      coupons,
    });
  } catch (error) {
    logger.error("Fetch public coupons error:", { error });
    return NextResponse.json(
      { error: "Failed to fetch coupons" },
      { status: 500 },
    );
  }
}
