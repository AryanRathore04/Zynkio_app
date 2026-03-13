import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { serverLogger as logger } from "@/lib/logger";

export const dynamic = "force-dynamic";

// GET /api/coupons/vendor/[vendorId] - Get active coupons for a specific vendor (public + vendor-specific)
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ vendorId: string }> },
) {
  try {
    const { vendorId } = await params;

    await connectDB();
    const Coupon = (await import("@/models/Coupon")).default;

    const now = new Date();

    // Get active coupons for this vendor:
    // 1. Vendor-specific coupons (vendorId matches)
    // 2. Global/admin coupons (vendorId is null)
    const coupons = await Coupon.find({
      isActive: true,
      startDate: { $lte: now },
      endDate: { $gte: now },
      $and: [
        {
          $or: [
            { vendorId: vendorId },
            { vendorId: { $exists: false } },
            { vendorId: null },
          ],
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
        "code title description backgroundImage category type value minimumAmount maximumDiscount endDate serviceCategories currentUses maxUses",
      )
      .sort({ createdAt: -1 })
      .lean();

    logger.info("Vendor-specific coupons fetched successfully", {
      vendorId,
      count: coupons.length,
    });

    return NextResponse.json({
      success: true,
      coupons,
    });
  } catch (error) {
    logger.error("Fetch vendor coupons error:", { error });
    return NextResponse.json(
      { error: "Failed to fetch coupons" },
      { status: 500 },
    );
  }
}
