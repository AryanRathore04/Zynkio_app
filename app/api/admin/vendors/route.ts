import { NextRequest, NextResponse } from "next/server";
import { requirePermission } from "@/lib/middleware";
import { PERMISSIONS } from "@/lib/permissions";
import { connectDB } from "@/lib/mongodb";
import Vendor from "@/models/Vendor";
import Service from "@/models/Service";
import Booking from "@/models/Booking";
import Review from "@/models/Review";
import { serverLogger as logger } from "@/lib/logger";

export const dynamic = "force-dynamic";

/**
 * GET /api/admin/vendors
 * List all vendors with full profile, services, bookings, reviews summary
 */
async function getVendorsHandler(request: NextRequest) {
  try {
    await connectDB();

    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search");
    const status = searchParams.get("status");
    const page = parseInt(searchParams.get("page") || "1");
    const limit = Math.min(parseInt(searchParams.get("limit") || "50"), 100);
    const skip = (page - 1) * limit;

    // Build query
    const query: Record<string, unknown> = {};
    if (status && status !== "all") {
      query.status = status;
    }
    if (search) {
      const searchRegex = { $regex: search, $options: "i" };
      query.$or = [
        { firstName: searchRegex },
        { lastName: searchRegex },
        { businessName: searchRegex },
        { email: searchRegex },
        { phone: searchRegex },
        { vendorId: searchRegex },
        { "businessAddress.city": searchRegex },
      ];
    }

    const [vendors, total] = await Promise.all([
      Vendor.find(query)
        .select(
          "-password -refreshToken -passwordResetToken -passwordResetExpires -googleId -facebookId",
        )
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Vendor.countDocuments(query),
    ]);

    // Get vendor IDs for aggregating related data
    const vendorIds = vendors.map((v: any) => v._id.toString());

    // Fetch service counts, booking counts, review stats, and revenue in parallel
    const [serviceCounts, bookingStats, reviewStats] = await Promise.all([
      Service.aggregate([
        { $match: { vendorId: { $in: vendorIds } } },
        { $group: { _id: "$vendorId", count: { $sum: 1 }, activeCount: { $sum: { $cond: ["$isActive", 1, 0] } } } },
      ]),
      Booking.aggregate([
        { $match: { vendorId: { $in: vendorIds } } },
        {
          $group: {
            _id: "$vendorId",
            totalBookings: { $sum: 1 },
            totalRevenue: { $sum: "$totalPrice" },
            completedBookings: { $sum: { $cond: [{ $eq: ["$status", "completed"] }, 1, 0] } },
          },
        },
      ]),
      Review.aggregate([
        { $match: { vendorId: { $in: vendorIds }, status: "active" } },
        { $group: { _id: "$vendorId", totalReviews: { $sum: 1 }, avgRating: { $avg: "$rating" } } },
      ]),
    ]);

    // Build lookup maps
    const serviceMap = new Map(serviceCounts.map((s: any) => [s._id, s]));
    const bookingMap = new Map(bookingStats.map((b: any) => [b._id, b]));
    const reviewMap = new Map(reviewStats.map((r: any) => [r._id, r]));

    // Enrich vendors with aggregated data
    const enrichedVendors = vendors.map((vendor: any) => {
      const vid = vendor._id.toString();
      const svc = serviceMap.get(vid);
      const bkng = bookingMap.get(vid);
      const rvw = reviewMap.get(vid);

      return {
        ...vendor,
        _id: vid,
        servicesSummary: {
          total: svc?.count || 0,
          active: svc?.activeCount || 0,
        },
        bookingsSummary: {
          total: bkng?.totalBookings || 0,
          completed: bkng?.completedBookings || 0,
          revenue: bkng?.totalRevenue || 0,
        },
        reviewsSummary: {
          total: rvw?.totalReviews || 0,
          avgRating: rvw?.avgRating ? Math.round(rvw.avgRating * 10) / 10 : 0,
        },
      };
    });

    logger.info("Admin fetched vendor list", {
      adminId: (request as any).user?.id,
      total,
      page,
      limit,
    });

    return NextResponse.json({
      success: true,
      vendors: enrichedVendors,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    logger.error("Error fetching vendors for admin", { error });
    return NextResponse.json(
      { success: false, error: "Failed to fetch vendors" },
      { status: 500 },
    );
  }
}

export const GET = requirePermission(PERMISSIONS.MANAGE_USERS, getVendorsHandler);
