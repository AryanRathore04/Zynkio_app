/**
 * Enhanced Search API
 * 
 * GET — Perform enhanced search with multi-signal ranking
 * 
 * Public endpoint (personalization added for authenticated users).
 */

import { NextRequest, NextResponse } from "next/server";
import { SearchRankingEngine } from "@/lib/algorithms/search-ranking";
import { verifyAuth } from "@/lib/middleware";
import { serverLogger as logger } from "@/lib/logger";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    
    const text = searchParams.get("q") || searchParams.get("query") || "";
    if (!text && !searchParams.get("category")) {
      return NextResponse.json(
        { error: "Search query or category required" },
        { status: 400 },
      );
    }

    // Optional auth for personalization
    let userId: string | undefined;
    try {
      const user = await verifyAuth(request);
      if (user) userId = user.id;
    } catch {
      // Not authenticated — proceed without personalization
    }

    const result = await SearchRankingEngine.search({
      text,
      category: searchParams.get("category") || undefined,
      city: searchParams.get("city") || undefined,
      lat: searchParams.has("lat") ? parseFloat(searchParams.get("lat")!) : undefined,
      lng: searchParams.has("lng") ? parseFloat(searchParams.get("lng")!) : undefined,
      maxDistance: searchParams.has("maxDistance") ? parseFloat(searchParams.get("maxDistance")!) : undefined,
      priceRange: searchParams.has("minPrice") || searchParams.has("maxPrice")
        ? {
            min: searchParams.has("minPrice") ? parseInt(searchParams.get("minPrice")!) : undefined,
            max: searchParams.has("maxPrice") ? parseInt(searchParams.get("maxPrice")!) : undefined,
          }
        : undefined,
      minRating: searchParams.has("minRating") ? parseFloat(searchParams.get("minRating")!) : undefined,
      sortBy: (searchParams.get("sortBy") as any) || 'relevance',
      page: parseInt(searchParams.get("page") || "1"),
      limit: parseInt(searchParams.get("limit") || "20"),
      userId,
    });

    // Strip large vendor documents for response — return only essential fields
    const lightResults = result.results.map(r => ({
      vendorId: r.vendorId,
      businessName: r.vendor.businessName,
      category: r.vendor.category,
      rating: r.vendor.rating || r.vendor.averageRating,
      ratingCount: r.vendor.ratingCount || r.vendor.totalReviews,
      profileImage: r.vendor.profileImage,
      city: r.vendor.businessAddress?.city,
      startingPrice: r.vendor.startingPrice || r.vendor.services?.[0]?.price,
      score: Math.round(r.score * 100) / 100,
      relevanceScore: Math.round(r.relevanceScore * 100) / 100,
      distanceKm: r.distanceKm ? Math.round(r.distanceKm * 10) / 10 : null,
      matchedOn: r.matchedOn,
      highlights: r.highlights,
    }));

    return NextResponse.json({
      success: true,
      data: {
        results: lightResults,
        totalCount: result.totalCount,
        query: result.query,
        facets: result.facets,
        searchId: result.searchId,
        took: result.took,
      },
    });
  } catch (error) {
    logger.error("Enhanced search error", { error });
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
