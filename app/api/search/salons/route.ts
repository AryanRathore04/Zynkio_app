import { NextRequest, NextResponse } from "next/server";
import { GeolocationService } from "@/lib/geolocation-service";
import { serverLogger as logger } from "@/lib/logger";
import { withRateLimit } from "@/lib/middleware";

/**
 * Production-level search validation schema
 */
interface SearchParams {
  latitude?: number;
  longitude?: number;
  radius?: number;
  city?: string;
  state?: string;
  zipCode?: string;
  serviceCategory?: string;
  serviceType?: "home" | "in_store" | "all";
  priceRange?: { min?: number; max?: number };
  rating?: number;
  sortBy?: "distance" | "rating" | "price" | "popularity";
  sortOrder?: "asc" | "desc";
  page?: number;
  limit?: number;
  searchQuery?: string;
}

/**
 * Validate and sanitize search parameters
 */
function validateSearchParams(body: any): {
  valid: boolean;
  params?: SearchParams;
  error?: string;
} {
  try {
    const params: SearchParams = {};

    // Validate coordinates
    if (body.latitude !== undefined) {
      const lat = parseFloat(body.latitude);
      if (isNaN(lat) || lat < -90 || lat > 90) {
        return { valid: false, error: "Invalid latitude" };
      }
      params.latitude = lat;
    }

    if (body.longitude !== undefined) {
      const lng = parseFloat(body.longitude);
      if (isNaN(lng) || lng < -180 || lng > 180) {
        return { valid: false, error: "Invalid longitude" };
      }
      params.longitude = lng;
    }

    // Validate radius
    if (body.radius !== undefined) {
      const radius = parseFloat(body.radius);
      if (isNaN(radius) || radius < 0 || radius > 500) {
        return { valid: false, error: "Invalid radius (max 500km)" };
      }
      params.radius = radius;
    }

    // Sanitize string inputs
    if (body.city) {
      params.city = String(body.city).trim().slice(0, 100);
    }
    if (body.state) {
      params.state = String(body.state).trim().slice(0, 100);
    }
    if (body.zipCode) {
      params.zipCode = String(body.zipCode).trim().slice(0, 20);
    }
    if (body.searchQuery) {
      params.searchQuery = String(body.searchQuery).trim().slice(0, 200);
    }

    // Validate service category
    const validCategories = [
      "hair",
      "spa",
      "facial",
      "nails",
      "makeup",
      "waxing",
      "massage",
      "beauty",
      "wellness",
    ];
    if (body.serviceCategory) {
      const category = String(body.serviceCategory).toLowerCase().trim();
      if (validCategories.includes(category)) {
        params.serviceCategory = category;
      }
    }

    // Validate service type filter
    const validServiceTypes = ["home", "in_store", "all"];
    if (body.serviceType) {
      const st = String(body.serviceType).toLowerCase().trim();
      if (validServiceTypes.includes(st)) {
        params.serviceType = st as "home" | "in_store" | "all";
      }
    }

    // Validate price range
    if (body.priceRange) {
      params.priceRange = {};
      if (body.priceRange.min !== undefined) {
        const min = parseFloat(body.priceRange.min);
        if (!isNaN(min) && min >= 0) {
          params.priceRange.min = min;
        }
      }
      if (body.priceRange.max !== undefined) {
        const max = parseFloat(body.priceRange.max);
        if (!isNaN(max) && max >= 0) {
          params.priceRange.max = max;
        }
      }
    }

    // Validate rating
    if (body.rating !== undefined) {
      const rating = parseFloat(body.rating);
      if (!isNaN(rating) && rating >= 0 && rating <= 5) {
        params.rating = rating;
      }
    }

    // Validate sort parameters
    const validSortBy = ["distance", "rating", "price", "popularity"];
    if (body.sortBy && validSortBy.includes(body.sortBy)) {
      params.sortBy = body.sortBy;
    }

    const validSortOrder = ["asc", "desc"];
    if (body.sortOrder && validSortOrder.includes(body.sortOrder)) {
      params.sortOrder = body.sortOrder;
    }

    // Validate pagination
    if (body.page !== undefined) {
      const page = parseInt(body.page);
      if (!isNaN(page) && page > 0) {
        params.page = page;
      }
    }

    if (body.limit !== undefined) {
      const limit = parseInt(body.limit);
      if (!isNaN(limit) && limit > 0) {
        params.limit = limit;
      }
    }

    return { valid: true, params };
  } catch (error) {
    return { valid: false, error: "Invalid request parameters" };
  }
}

async function searchSalonsHandler(request: NextRequest) {
  try {
    const body = await request.json();

    // Validate input parameters
    const validation = validateSearchParams(body);
    if (!validation.valid) {
      return NextResponse.json(
        {
          success: false,
          error: "Validation failed",
          message: validation.error,
          code: "VALIDATION_ERROR",
          timestamp: new Date().toISOString(),
        },
        { status: 400 },
      );
    }

    const params = validation.params!;

    // Apply defaults
    const {
      page = 1,
      limit = 20,
      sortBy = "rating",
      sortOrder = "desc",
      ...filters
    } = params;

    // Validate and limit pagination
    const MAX_LIMIT = 100;
    const validatedPage = Math.max(1, page);
    const validatedLimit = Math.min(MAX_LIMIT, Math.max(1, limit));

    // Log filters for debugging
    logger.info("Search salons called with filters", { filters });

    // Search with validated parameters
    const results = await GeolocationService.searchSalons({
      ...filters,
      sortBy,
      sortOrder,
    });

    // Paginate results
    const startIndex = (validatedPage - 1) * validatedLimit;
    const endIndex = startIndex + validatedLimit;
    const paginatedSalons = results.salons.slice(startIndex, endIndex);

    // Add performance metrics for monitoring
    const responseData = {
      success: true,
      data: {
        salons: paginatedSalons,
        total: results.total,
        page: validatedPage,
        limit: validatedLimit,
        totalPages: Math.ceil(results.total / validatedLimit),
        hasNext: endIndex < results.total,
        hasPrev: validatedPage > 1,
      },
      meta: {
        timestamp: new Date().toISOString(),
        filters: {
          searchQuery: params.searchQuery || null,
          location: params.city || params.state || null,
          serviceCategory: params.serviceCategory || null,
          rating: params.rating || null,
          priceRange: params.priceRange || null,
        },
      },
    };

    return NextResponse.json(responseData);
  } catch (error) {
    logger.error("Error in salon search API", {
      error,
      ...(process.env.NODE_ENV !== "production" && { message: error instanceof Error ? error.message : "Unknown error" }),
    });

    return NextResponse.json(
      {
        success: false,
        error: "Failed to search salons",
        ...(process.env.NODE_ENV !== "production" && { message: error instanceof Error ? error.message : "Unknown error" }),
        code: "SEARCH_ERROR",
        timestamp: new Date().toISOString(),
      },
      { status: 500 },
    );
  }
}

// Apply rate limiting: 30 requests per 15 minutes per IP
export const POST = withRateLimit(searchSalonsHandler, 900000, 30);
