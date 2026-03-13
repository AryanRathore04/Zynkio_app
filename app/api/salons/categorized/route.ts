import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { serverLogger as logger } from "@/lib/logger";
import { withRateLimit } from "@/lib/middleware";

/**
 * Production-Level API for fetching categorized salons
 * Returns salons grouped by location, rating, and service type
 */
async function getCategorizedSalonsHandler(request: NextRequest) {
  try {
    await connectDB();

    const Vendor = (await import("@/models/Vendor")).default;

    // Get query parameters
    const searchParams = request.nextUrl.searchParams;
    const limit = Math.min(parseInt(searchParams.get("limit") || "50"), 100);
    const includeCategories = searchParams.get("categories") !== "false";

    // Fetch approved salons with optimized query
    const salons = await Vendor.find({ status: "approved" })
      .select(
        "businessName businessType businessAddress rating totalBookings profileImage description",
      )
      .sort({ rating: -1, totalBookings: -1 })
      .limit(limit)
      .lean();

    // Transform salons to frontend format
    const transformedSalons = salons.map((salon: any) => ({
      id: salon._id.toString(),
      name: salon.businessName,
      image:
        salon.profileImage ||
        "https://images.unsplash.com/photo-1560066984-138dadb4c035?w=400&h=400&fit=crop",
      rating: salon.rating || 4.5,
      reviewCount: salon.totalBookings || 0,
      location: salon.businessAddress?.city
        ? `${salon.businessAddress.city}${
            salon.businessAddress.state
              ? ", " + salon.businessAddress.state
              : ""
          }`
        : "Location",
      city: salon.businessAddress?.city || "",
      state: salon.businessAddress?.state || "",
      services: [salon.businessType || "Beauty & Wellness"],
      serviceType: salon.businessType?.toLowerCase() || "beauty & wellness",
      priceRange: "₹₹₹",
      isOpen: true,
    }));

    let response: any = {
      success: true,
      data: {
        salons: transformedSalons,
        total: transformedSalons.length,
      },
    };

    // Add categorization if requested
    if (includeCategories) {
      // Categorize by location
      const byLocation: { [key: string]: any[] } = {};
      transformedSalons.forEach((salon) => {
        if (salon.city) {
          if (!byLocation[salon.city]) {
            byLocation[salon.city] = [];
          }
          byLocation[salon.city].push(salon);
        }
      });

      // Categorize by rating
      const topRated = transformedSalons
        .filter((salon) => salon.rating >= 4.5)
        .slice(0, 12);

      const trending = transformedSalons
        .filter((salon) => salon.reviewCount >= 10)
        .sort((a, b) => b.reviewCount - a.reviewCount)
        .slice(0, 12);

      // Categorize by service type
      const byService: { [key: string]: any[] } = {};
      transformedSalons.forEach((salon) => {
        const serviceType = salon.serviceType;
        if (!byService[serviceType]) {
          byService[serviceType] = [];
        }
        byService[serviceType].push(salon);
      });

      response.data.categories = {
        byLocation,
        byRating: {
          topRated,
          trending,
        },
        byService,
      };

      // Add metadata for each location
      response.data.locationMetadata = Object.keys(byLocation).map((city) => ({
        city,
        count: byLocation[city].length,
        avgRating: (
          byLocation[city].reduce((sum, s) => sum + s.rating, 0) /
          byLocation[city].length
        ).toFixed(1),
      }));

      // Add metadata for services
      response.data.serviceMetadata = Object.keys(byService).map((service) => ({
        service,
        count: byService[service].length,
        avgRating: (
          byService[service].reduce((sum, s) => sum + s.rating, 0) /
          byService[service].length
        ).toFixed(1),
      }));
    }

    // Return with cache headers for better performance
    return NextResponse.json(response, {
      headers: {
        "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
      },
    });
  } catch (error) {
    logger.error("Error fetching categorized salons", { error });
    return NextResponse.json(
      {
        success: false,
        error: "Failed to fetch salons",
        ...(process.env.NODE_ENV !== ("production" as string) && { message: error instanceof Error ? error.message : "Unknown error" }),
        code: "FETCH_ERROR",
        timestamp: new Date().toISOString(),
      },
      { status: 500 },
    );
  }
}

// Apply rate limiting: 60 requests per 15 minutes per IP
export const GET = withRateLimit(getCategorizedSalonsHandler, 900000, 60);
