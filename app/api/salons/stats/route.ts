import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import Vendor from "@/models/Vendor";

/**
 * GET /api/salons/stats
 * Returns statistics about cities, categories, and overall platform stats
 */
export async function GET(req: NextRequest) {
  try {
    await connectDB();

    // Get top cities with salon counts
    const cityStats = await Vendor.aggregate([
      { $match: { status: "approved" } },
      {
        $group: {
          _id: "$businessAddress.city",
          count: { $sum: 1 },
          avgRating: { $avg: "$rating" },
        },
      },
      { $sort: { count: -1 } },
      { $limit: 10 },
      {
        $project: {
          city: "$_id",
          count: 1,
          avgRating: { $round: ["$avgRating", 1] },
          _id: 0,
        },
      },
    ]);

    // Get service category counts
    const categoryStats = await Vendor.aggregate([
      { $match: { status: "approved" } },
      { $unwind: "$services" },
      {
        $group: {
          _id: { $toLower: "$services.category" },
          count: { $sum: 1 },
        },
      },
      { $sort: { count: -1 } },
      {
        $project: {
          category: "$_id",
          count: 1,
          _id: 0,
        },
      },
    ]);

    // Get overall platform stats
    const [totalVendors, totalBookings, totalCities] = await Promise.all([
      Vendor.countDocuments({ status: "approved" }),
      Vendor.aggregate([
        { $match: { status: "approved" } },
        { $group: { _id: null, total: { $sum: "$totalBookings" } } },
      ]),
      Vendor.distinct("businessAddress.city", { status: "approved" }),
    ]);

    // Get premium/featured salons count
    const premiumCount = await Vendor.countDocuments({
      status: "approved",
      rating: { $gte: 4.5 },
    });

    return NextResponse.json(
      {
        success: true,
        data: {
          cities: cityStats,
          categories: categoryStats,
          platformStats: {
            totalVendors,
            totalBookings: totalBookings[0]?.total || 0,
            totalCities: totalCities.length,
            premiumVendors: premiumCount,
          },
        },
      },
      {
        headers: {
          "Cache-Control": "public, s-maxage=600, stale-while-revalidate=1200",
        },
      },
    );
  } catch (error) {
    console.error("Error fetching salon stats:", error);
    return NextResponse.json(
      {
        success: false,
        error: "Failed to fetch statistics",
      },
      { status: 500 },
    );
  }
}
