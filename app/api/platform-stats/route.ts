import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import Customer from "@/models/Customer";
import Vendor from "@/models/Vendor";
import Review from "@/models/Review";
import { serverLogger as logger } from "@/lib/logger";

/**
 * GET /api/platform-stats
 * Fetch platform-wide statistics for the About page
 * Returns: total customers, total vendors, total cities, average rating
 */
export async function GET() {
  try {
    await connectDB();

    // Fetch total customers
    const totalCustomers = await Customer.countDocuments({
      status: { $ne: "suspended" }, // Exclude suspended users
    });

    // Fetch total vendors
    const totalVendors = await Vendor.countDocuments({
      status: { $in: ["approved", "active"] }, // Only count approved/active vendors
    });

    // Fetch unique cities from vendor business addresses
    const citiesAggregation = await Vendor.aggregate([
      {
        $match: {
          status: { $in: ["approved", "active"] },
          "businessAddress.city": { $exists: true, $ne: null },
        },
      },
      {
        $match: {
          "businessAddress.city": { $ne: "" },
        },
      },
      {
        $group: {
          _id: "$businessAddress.city",
        },
      },
      {
        $count: "totalCities",
      },
    ]);

    const totalCities =
      citiesAggregation.length > 0 ? citiesAggregation[0].totalCities : 0;

    // Calculate average rating across all published reviews
    const ratingAggregation = await Review.aggregate([
      {
        $match: {
          status: "published",
        },
      },
      {
        $group: {
          _id: null,
          averageRating: { $avg: "$rating" },
        },
      },
    ]);

    const averageRating =
      ratingAggregation.length > 0
        ? Number(ratingAggregation[0].averageRating.toFixed(1))
        : 0;

    return NextResponse.json(
      {
        totalCustomers,
        totalVendors,
        totalCities,
        averageRating,
        lastUpdated: new Date().toISOString(),
      },
      {
        status: 200,
        headers: {
          "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=7200", // Cache for 1 hour
        },
      },
    );
  } catch (error: any) {
    logger.error("Error fetching platform statistics", {
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
    });

    return NextResponse.json(
      {
        error: "Failed to fetch platform statistics",
        ...(process.env.NODE_ENV !== "production" && { message: error.message || "Internal server error" }),
      },
      { status: 500 },
    );
  }
}
