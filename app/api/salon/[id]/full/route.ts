import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { serverLogger as logger } from "@/lib/logger";
import {
  getVendorAvailabilityConfig,
  getWorkingHoursForDay,
} from "@/lib/vendor-availability";
import type { DayOfWeek } from "@/models/VendorAvailability";

interface RouteParams {
  params: Promise<{ id: string }>;
}

const DAY_NAMES: DayOfWeek[] = [
  "sunday",
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
];

/**
 * GET /api/salon/[id]/full
 * Combined endpoint that returns all data needed for the salon detail page
 * in a single request. This eliminates waterfall API calls on the client.
 *
 * Returns: vendor profile, services, reviews summary, availability/schedule
 */
export async function GET(request: NextRequest, context: RouteParams) {
  try {
    const { id: vendorId } = await context.params;

    if (!vendorId || vendorId === "undefined") {
      return NextResponse.json(
        { success: false, error: "Vendor ID required" },
        { status: 400 },
      );
    }

    await connectDB();

    const [Vendor, Service, Review] = await Promise.all([
      import("@/models/Vendor").then((m) => m.default),
      import("@/models/Service").then((m) => m.default),
      import("@/models/Review").then((m) => m.default),
    ]);

    // Fetch vendor, services, reviews, and availability config in parallel
    const [vendor, services, reviewData, vendorAvailability] =
      await Promise.all([
        Vendor.findById(vendorId)
          .select("-password -refreshToken -payoutSettings -kycVerificationId")
          .lean() as Promise<Record<string, any> | null>,

        Service.find({ vendorId, isActive: true })
          .select(
            "name description category duration price homeServiceAvailable",
          )
          .lean() as Promise<Record<string, any>[]>,

        // Reviews + stats in a single aggregation
        Review.aggregate([
          { $match: { vendorId: vendorId, status: "active" } },
          {
            $facet: {
              reviews: [
                { $sort: { createdAt: -1 } },
                { $limit: 10 },
                {
                  $lookup: {
                    from: "users",
                    localField: "customerId",
                    foreignField: "_id",
                    as: "customer",
                    pipeline: [
                      {
                        $project: {
                          firstName: 1,
                          lastName: 1,
                          profileImage: 1,
                        },
                      },
                    ],
                  },
                },
                { $unwind: { path: "$customer", preserveNullAndEmptyArrays: true } },
                {
                  $project: {
                    rating: 1,
                    reviewText: 1,
                    comment: 1,
                    createdAt: 1,
                    helpful: "$helpfulVotes",
                    customerId: {
                      firstName: "$customer.firstName",
                      lastName: "$customer.lastName",
                    },
                  },
                },
              ],
              stats: [
                {
                  $group: {
                    _id: null,
                    totalReviews: { $sum: 1 },
                    averageRating: { $avg: "$rating" },
                  },
                },
              ],
            },
          },
        ]),

        getVendorAvailabilityConfig(vendorId),
      ]);

    if (!vendor) {
      return NextResponse.json(
        { success: false, error: "Vendor not found" },
        { status: 404 },
      );
    }

    // Build weekly schedule from availability config
    const schedule: Record<string, { open: string; close: string } | null> = {};
    for (const day of DAY_NAMES) {
      const hours = getWorkingHoursForDay(vendorAvailability, day);
      schedule[day] = hours.isOpen
        ? { open: hours.startTime, close: hours.endTime }
        : null;
    }

    // Format services
    const formattedServices = services.map((s: any) => ({
      id: String(s._id),
      name: s.name,
      description: s.description,
      category: s.category,
      duration: s.duration,
      price: s.price,
      active: true,
      homeServiceAvailable: s.homeServiceAvailable || false,
    }));

    // Extract review data
    const reviewAgg = reviewData[0] || { reviews: [], stats: [] };
    const reviewStats = reviewAgg.stats[0] || {
      totalReviews: 0,
      averageRating: 0,
    };

    // Build vendor response (privacy: no email/phone for public)
    const vendorResponse = {
      _id: vendor._id.toString(),
      businessName: vendor.businessName,
      businessType: vendor.businessType,
      businessAddress: vendor.businessAddress,
      description: vendor.description,
      rating: vendor.rating,
      averageRating: vendor.averageRating,
      totalBookings: vendor.totalBookings,
      profileImage: vendor.profileImage,
      images: vendor.images || [],
      amenities: vendor.amenities || [],
      createdAt: vendor.createdAt,
    };

    const response = {
      success: true,
      data: {
        vendor: vendorResponse,
        services: formattedServices,
        reviews: {
          items: reviewAgg.reviews || [],
          stats: {
            totalReviews: reviewStats.totalReviews,
            averageRating: Math.round(reviewStats.averageRating * 10) / 10,
          },
        },
        availability: {
          schedule,
          isOpen: (() => {
            const now = new Date();
            const today = DAY_NAMES[now.getDay()];
            const todaySchedule = schedule[today];
            if (!todaySchedule) return false;
            const [openH, openM] = todaySchedule.open.split(":").map(Number);
            const [closeH, closeM] = todaySchedule.close
              .split(":")
              .map(Number);
            const currentMinutes = now.getHours() * 60 + now.getMinutes();
            return (
              currentMinutes >= openH * 60 + (openM || 0) &&
              currentMinutes < closeH * 60 + (closeM || 0)
            );
          })(),
        },
      },
    };

    logger.info("Salon full data fetched", {
      vendorId,
      servicesCount: formattedServices.length,
      reviewsCount: reviewAgg.reviews?.length || 0,
    });

    return NextResponse.json(response, {
      headers: {
        "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
      },
    });
  } catch (error) {
    logger.error("Error fetching salon full data", {
      error: error instanceof Error ? error.message : String(error),
    });

    return NextResponse.json(
      { success: false, error: "Failed to fetch salon data" },
      { status: 500 },
    );
  }
}
