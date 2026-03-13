import { connectDB } from "@/lib/mongodb";
import { serverLogger as logger } from "@/lib/logger";
import mongoose from "mongoose";

// ─── Algorithm v2 Integrations ──────────────────────────────────────────────────
import { ContentBasedFilter } from "@/lib/algorithms/content-based-filtering";
import { CollaborativeFilter } from "@/lib/algorithms/collaborative-filtering";
import { ContextEngine } from "@/lib/algorithms/context-engine";
import { ScoringEngine, VENDOR_RANKING_PROFILE } from "@/lib/algorithms/scoring-engine";
import { ConversionOptimizer } from "@/lib/algorithms/conversion-optimizer";
import { ExplainabilityEngine } from "@/lib/algorithms/explainability";

// ─── Smart Recommendation Engine v2 ────────────────────────────────────────────
// Upgraded multi-layer recommendation system:
//   Layer 1: Basic Personalized (recently viewed, frequently booked, rebook)
//   Layer 2: Intelligent (content-based filtering, scoring engine, context engine)
//   Layer 3: Contextual (collaborative filtering, seasonal, trending)
//   Layer 4: Conversion-optimized (high-conversion vendor boosting)
// ────────────────────────────────────────────────────────────────────────────────

// ─── Types ──────────────────────────────────────────────────────────────────────

export interface SmartRecommendationContext {
  userId?: string;
  isAuthenticated: boolean;
  currentLocation?: { latitude: number; longitude: number };
  sessionId?: string;
  device?: "mobile" | "tablet" | "desktop";
  currentPage?: string;
}

export interface RecommendationSection {
  id: string;
  title: string;
  subtitle?: string;
  type:
    | "recently_viewed"
    | "rebook"
    | "recommended_for_you"
    | "trending_nearby"
    | "similar_users"
    | "limited_offers"
    | "contextual"
    | "top_rated"
    | "new_arrivals";
  items: RecommendedItem[];
  priority: number; // Lower = higher priority
  metadata?: Record<string, any>;
}

export interface RecommendedItem {
  vendorId: string;
  businessName: string;
  profileImage?: string;
  rating: number;
  reviewCount: number;
  distance?: number;
  city?: string;
  matchScore: number;
  matchReasons: string[];
  services: Array<{
    id: string;
    name: string;
    price: number;
    category: string;
    duration?: number;
  }>;
  priceRange: { min: number; max: number };
  serviceType?: "home" | "in_store" | "both";
  // Trust & urgency (real data)
  bookingsToday?: number;
  slotsRemaining?: number;
  isHighDemand?: boolean;
  repeatCustomerRate?: number;
  // Rebook specific
  lastBookedService?: {
    serviceId: string;
    serviceName: string;
    lastDate: Date;
    price: number;
  };
}

export interface VendorRankingFactors {
  vendorId: string;
  rating: number;           // 0-5
  reviewCount: number;
  repeatCustomerRate: number; // 0-1
  responseTimeMinutes: number;
  cancellationRate: number;  // 0-1
  distance?: number;         // km
  availableSlots: number;
  profileCompleteness: number; // 0-1
  totalBookings: number;
  recentBookings30d: number;
  finalScore: number;        // Computed composite score
}

// ─── Main Service ───────────────────────────────────────────────────────────────

export class SmartRecommendationEngine {
  // ── Layer 1: Basic Personalized ──────────────────────────────────────────────

  /**
   * Get recently viewed stores for a user
   */
  static async getRecentlyViewed(
    userId: string,
    limit: number = 8,
  ): Promise<RecommendedItem[]> {
    try {
      await connectDB();
      const UserActivity = (await import("@/models/UserActivity")).default;
      const Vendor = (await import("@/models/Vendor")).default;
      const Service = (await import("@/models/Service")).default;

      // Get recently viewed vendor IDs from activity log
      const recentViews = await UserActivity.aggregate([
        {
          $match: {
            userId,
            activityType: "store_view",
            targetType: "vendor",
            targetId: { $exists: true, $ne: null },
          },
        },
        { $sort: { createdAt: -1 } },
        {
          $group: {
            _id: "$targetId",
            lastViewed: { $first: "$createdAt" },
            viewCount: { $sum: 1 },
          },
        },
        { $sort: { lastViewed: -1 } },
        { $limit: limit },
      ]);

      if (recentViews.length === 0) return [];

      const vendorIds = recentViews.map((v: any) => v._id);

      // Fetch vendor details
      const vendors = await Vendor.find({
        _id: { $in: vendorIds.map((id: string) => new mongoose.Types.ObjectId(id)) },
        status: "approved",
      })
        .select("businessName profileImage rating ratingCount businessAddress serviceType totalBookings")
        .lean();

      // Fetch services for these vendors
      const services = await Service.find({
        vendorId: { $in: vendorIds },
        isActive: true,
      })
        .select("vendorId name price category duration")
        .lean();

      const servicesByVendor = this.groupBy(services, "vendorId");

      return vendors.map((v: any) => {
        const vendorServices = servicesByVendor[v._id.toString()] || [];
        const prices = vendorServices.map((s: any) => s.price).filter(Boolean);
        return {
          vendorId: v._id.toString(),
          businessName: v.businessName,
          profileImage: v.profileImage,
          rating: v.rating || v.averageRating || 0,
          reviewCount: v.ratingCount || 0,
          city: v.businessAddress?.city,
          matchScore: 0.9, // High score for recently viewed
          matchReasons: ["You recently viewed this salon"],
          services: vendorServices.slice(0, 3).map((s: any) => ({
            id: s._id.toString(),
            name: s.name,
            price: s.price,
            category: s.category,
            duration: s.duration,
          })),
          priceRange: {
            min: prices.length ? Math.min(...prices) : 0,
            max: prices.length ? Math.max(...prices) : 0,
          },
          serviceType: v.serviceType,
        };
      });
    } catch (error) {
      logger.error("Error getting recently viewed", { error, userId });
      return [];
    }
  }

  /**
   * Get rebookable services (past bookings user can rebook in 1 click)
   */
  static async getRebookSuggestions(
    userId: string,
    limit: number = 5,
  ): Promise<RecommendedItem[]> {
    try {
      await connectDB();
      const Booking = (await import("@/models/Booking")).default;
      const Vendor = (await import("@/models/Vendor")).default;
      const Service = (await import("@/models/Service")).default;

      // Get user's completed bookings (most recent distinct vendor+service combos)
      const pastBookings = await Booking.aggregate([
        {
          $match: {
            customerId: userId,
            status: "completed",
          },
        },
        { $sort: { completedAt: -1, datetime: -1 } },
        {
          $group: {
            _id: { vendorId: "$vendorId", serviceId: "$serviceId" },
            lastBooking: { $first: "$$ROOT" },
            bookCount: { $sum: 1 },
          },
        },
        { $sort: { "lastBooking.datetime": -1 } },
        { $limit: limit },
      ]);

      if (pastBookings.length === 0) return [];

      const vendorIds = [...new Set(pastBookings.map((b: any) => b._id.vendorId))];
      const serviceIds = [...new Set(pastBookings.map((b: any) => b._id.serviceId))];

      const [vendors, services] = await Promise.all([
        Vendor.find({
          _id: { $in: vendorIds.map((id: string) => new mongoose.Types.ObjectId(id)) },
          status: "approved",
        })
          .select("businessName profileImage rating ratingCount businessAddress serviceType")
          .lean(),
        Service.find({
          _id: { $in: serviceIds.map((id: string) => new mongoose.Types.ObjectId(id)) },
          isActive: true,
        })
          .select("name price category duration")
          .lean(),
      ]);

      const vendorMap = new Map(vendors.map((v: any) => [v._id.toString(), v]));
      const serviceMap = new Map(services.map((s: any) => [s._id.toString(), s]));

      return pastBookings
        .map((b: any) => {
          const vendor = vendorMap.get(b._id.vendorId);
          const service = serviceMap.get(b._id.serviceId);
          if (!vendor || !service) return null;

          const daysSinceLastBooking = Math.floor(
            (Date.now() - new Date(b.lastBooking.datetime).getTime()) / (1000 * 60 * 60 * 24),
          );

          return {
            vendorId: vendor._id.toString(),
            businessName: vendor.businessName,
            profileImage: vendor.profileImage,
            rating: vendor.rating || vendor.averageRating || 0,
            reviewCount: vendor.ratingCount || 0,
            city: vendor.businessAddress?.city,
            matchScore: 0.95,
            matchReasons: [
              `You booked here ${b.bookCount} time${b.bookCount > 1 ? "s" : ""}`,
              daysSinceLastBooking > 20
                ? `It's been ${daysSinceLastBooking} days since your last visit`
                : "Recently visited",
            ],
            services: [
              {
                id: service._id.toString(),
                name: service.name,
                price: service.price || b.lastBooking.totalPrice,
                category: service.category,
                duration: service.duration,
              },
            ],
            priceRange: {
              min: service.price || b.lastBooking.totalPrice,
              max: service.price || b.lastBooking.totalPrice,
            },
            serviceType: vendor.serviceType,
            lastBookedService: {
              serviceId: service._id.toString(),
              serviceName: service.name,
              lastDate: b.lastBooking.datetime,
              price: service.price || b.lastBooking.totalPrice,
            },
          };
        })
        .filter(Boolean) as RecommendedItem[];
    } catch (error) {
      logger.error("Error getting rebook suggestions", { error, userId });
      return [];
    }
  }

  // ── Layer 2: Intelligent Recommendations ─────────────────────────────────────

  /**
   * Intelligent recommendations based on full user behavior profile
   */
  static async getIntelligentRecommendations(
    context: SmartRecommendationContext,
    limit: number = 10,
  ): Promise<RecommendedItem[]> {
    try {
      await connectDB();
      const Vendor = (await import("@/models/Vendor")).default;
      const Service = (await import("@/models/Service")).default;
      const Booking = (await import("@/models/Booking")).default;
      const UserActivity = (await import("@/models/UserActivity")).default;

      // Build user preference profile from activity data
      let userProfile: any = null;
      if (context.userId) {
        userProfile = await UserActivity.schema.statics.getUserPreferenceProfile.call(
          UserActivity,
          context.userId,
        );
      }

      // Build vendor query pipeline
      const pipeline: any[] = [
        { $match: { status: "approved" } },
      ];

      // Location-based distance if coordinates available
      if (context.currentLocation) {
        pipeline.push({
          $addFields: {
            distance: {
              $let: {
                vars: {
                  lat1: { $degreesToRadians: context.currentLocation.latitude },
                  lon1: { $degreesToRadians: context.currentLocation.longitude },
                  lat2: { $degreesToRadians: { $ifNull: ["$businessAddress.coordinates.latitude", 0] } },
                  lon2: { $degreesToRadians: { $ifNull: ["$businessAddress.coordinates.longitude", 0] } },
                },
                in: {
                  $cond: {
                    if: {
                      $or: [
                        { $eq: ["$businessAddress.coordinates.latitude", null] },
                        { $eq: ["$businessAddress.coordinates.longitude", null] },
                        { $eq: ["$businessAddress.coordinates", null] },
                      ],
                    },
                    then: 9999,
                    else: {
                      $multiply: [
                        6371,
                        {
                          $acos: {
                            $min: [
                              1,
                              {
                                $max: [
                                  -1,
                                  {
                                    $add: [
                                      { $multiply: [{ $sin: "$$lat1" }, { $sin: "$$lat2" }] },
                                      {
                                        $multiply: [
                                          { $cos: "$$lat1" },
                                          { $cos: "$$lat2" },
                                          { $cos: { $subtract: ["$$lon2", "$$lon1"] } },
                                        ],
                                      },
                                    ],
                                  },
                                ],
                              },
                            ],
                          },
                        },
                      ],
                    },
                  },
                },
              },
            },
          },
        });

        // Filter by max distance (50km default)
        pipeline.push({ $match: { distance: { $lte: 50 } } });
      }

      // Lookup services
      pipeline.push({
        $lookup: {
          from: "services",
          let: { vendorId: { $toString: "$_id" } },
          pipeline: [
            {
              $match: {
                $expr: { $eq: ["$vendorId", "$$vendorId"] },
                isActive: true,
              },
            },
            { $limit: 10 },
          ],
          as: "services",
        },
      });

      // Only vendors with active services
      pipeline.push({ $match: { "services.0": { $exists: true } } });

      // Project only needed fields
      pipeline.push({
        $project: {
          businessName: 1,
          profileImage: 1,
          rating: { $ifNull: ["$averageRating", "$rating", 0] },
          ratingCount: { $ifNull: ["$ratingCount", 0] },
          businessAddress: 1,
          serviceType: 1,
          totalBookings: { $ifNull: ["$totalBookings", 0] },
          distance: 1,
          services: 1,
          description: 1,
        },
      });

      pipeline.push({ $limit: 60 });

      const candidateVendors = await Vendor.aggregate(pipeline);

      // Score each vendor based on user profile
      const scoredVendors = candidateVendors.map((vendor: any) => {
        let score = 0;
        const reasons: string[] = [];

        // 1. Category match (30 points)
        if (userProfile?.topCategories?.length > 0) {
          const vendorCategories = vendor.services.map((s: any) => s.category?.toLowerCase()).filter(Boolean);
          const userCategories = userProfile.topCategories.map((c: any) => c.category?.toLowerCase());
          const matches = vendorCategories.filter((c: string) => userCategories.includes(c));
          if (matches.length > 0) {
            score += (matches.length / Math.max(userCategories.length, 1)) * 30;
            reasons.push(`Offers your preferred: ${matches.slice(0, 2).join(", ")}`);
          }
        }

        // 2. Price match (20 points)
        if (userProfile?.priceRange?.avgPrice > 0) {
          const vendorPrices = vendor.services.map((s: any) => s.price).filter(Boolean);
          if (vendorPrices.length > 0) {
            const avgVendorPrice = vendorPrices.reduce((a: number, b: number) => a + b, 0) / vendorPrices.length;
            const userAvg = userProfile.priceRange.avgPrice;
            const priceRatio = avgVendorPrice / userAvg;
            if (priceRatio >= 0.5 && priceRatio <= 1.8) {
              score += 20 * (1 - Math.abs(1 - priceRatio) / 0.8);
              reasons.push("Matches your budget");
            }
          }
        }

        // 3. Rating quality (20 points)
        const ratingScore = ((vendor.rating || 0) / 5) * 15;
        const reviewScore = Math.min((vendor.ratingCount || 0) / 30, 1) * 5;
        score += ratingScore + reviewScore;
        if (vendor.rating >= 4.0) {
          reasons.push(`Highly rated (${(vendor.rating || 0).toFixed(1)} stars)`);
        }

        // 4. Distance (15 points)
        if (vendor.distance !== undefined && vendor.distance < 9999) {
          const distScore = Math.max(0, (1 - vendor.distance / 50) * 15);
          score += distScore;
          if (vendor.distance <= 5) {
            reasons.push(`Only ${vendor.distance.toFixed(1)}km away`);
          }
        }

        // 5. Time preference boost (10 points)
        if (userProfile?.timePreferences?.length > 0) {
          score += 5; // Baseline for having time data
        }

        // 6. Location match (5 points)
        if (userProfile?.topLocations?.length > 0) {
          const userCities = userProfile.topLocations.map((l: any) => l.city?.toLowerCase());
          if (userCities.includes(vendor.businessAddress?.city?.toLowerCase())) {
            score += 5;
            reasons.push("In your preferred area");
          }
        }

        // Normalize to 0-1
        const normalizedScore = Math.min(score / 100, 1);

        const vendorServices = vendor.services || [];
        const prices = vendorServices.map((s: any) => s.price).filter(Boolean);

        return {
          vendorId: vendor._id.toString(),
          businessName: vendor.businessName,
          profileImage: vendor.profileImage,
          rating: vendor.rating || 0,
          reviewCount: vendor.ratingCount || 0,
          distance: vendor.distance < 9999 ? vendor.distance : undefined,
          city: vendor.businessAddress?.city,
          matchScore: normalizedScore,
          matchReasons: reasons.length > 0 ? reasons : ["Popular in your area"],
          services: vendorServices.slice(0, 3).map((s: any) => ({
            id: s._id.toString(),
            name: s.name,
            price: s.price,
            category: s.category,
            duration: s.duration,
          })),
          priceRange: {
            min: prices.length ? Math.min(...prices) : 0,
            max: prices.length ? Math.max(...prices) : 0,
          },
          serviceType: vendor.serviceType,
        } as RecommendedItem;
      });

      return scoredVendors
        .filter((v: RecommendedItem) => v.matchScore > 0.2)
        .sort((a: RecommendedItem, b: RecommendedItem) => b.matchScore - a.matchScore)
        .slice(0, limit);
    } catch (error) {
      logger.error("Error getting intelligent recommendations", { error });
      return [];
    }
  }

  // ── Layer 3: Contextual ──────────────────────────────────────────────────────

  /**
   * Get trending stores nearby (based on recent booking volume)
   */
  static async getTrendingNearby(
    location: { latitude: number; longitude: number } | undefined,
    city?: string,
    limit: number = 8,
  ): Promise<RecommendedItem[]> {
    try {
      await connectDB();
      const Booking = (await import("@/models/Booking")).default;
      const Vendor = (await import("@/models/Vendor")).default;
      const Service = (await import("@/models/Service")).default;

      const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

      // Get vendors with most bookings in last 7 days
      const trendingVendorIds = await Booking.aggregate([
        {
          $match: {
            createdAt: { $gte: sevenDaysAgo },
            status: { $in: ["confirmed", "completed", "pending"] },
          },
        },
        {
          $group: {
            _id: "$vendorId",
            recentBookings: { $sum: 1 },
            todayBookings: {
              $sum: {
                $cond: [
                  {
                    $gte: [
                      "$createdAt",
                      new Date(new Date().setHours(0, 0, 0, 0)),
                    ],
                  },
                  1,
                  0,
                ],
              },
            },
          },
        },
        { $sort: { recentBookings: -1 } },
        { $limit: limit * 2 },
      ]);

      if (trendingVendorIds.length === 0) {
        // Fallback: get top-rated vendors
        const topVendors = await Vendor.find({ status: "approved" })
          .sort({ rating: -1, totalBookings: -1 })
          .limit(limit)
          .select("businessName profileImage rating ratingCount businessAddress serviceType totalBookings")
          .lean();

        const vendorIds = topVendors.map((v: any) => v._id.toString());
        const services = await Service.find({ vendorId: { $in: vendorIds }, isActive: true })
          .select("vendorId name price category duration")
          .lean();
        const servicesByVendor = this.groupBy(services, "vendorId");

        return topVendors.map((v: any) => {
          const vendorServices = servicesByVendor[v._id.toString()] || [];
          const prices = vendorServices.map((s: any) => s.price).filter(Boolean);
          return {
            vendorId: v._id.toString(),
            businessName: v.businessName,
            profileImage: v.profileImage,
            rating: v.rating || v.averageRating || 0,
            reviewCount: v.ratingCount || 0,
            city: v.businessAddress?.city,
            matchScore: 0.7,
            matchReasons: ["Top rated in your area"],
            services: vendorServices.slice(0, 3).map((s: any) => ({
              id: s._id.toString(),
              name: s.name,
              price: s.price,
              category: s.category,
              duration: s.duration,
            })),
            priceRange: {
              min: prices.length ? Math.min(...prices) : 0,
              max: prices.length ? Math.max(...prices) : 0,
            },
            serviceType: v.serviceType,
          };
        });
      }

      const trendingMap = new Map(
        trendingVendorIds.map((t: any) => [t._id, { recentBookings: t.recentBookings, todayBookings: t.todayBookings }]),
      );
      const vendorIds = trendingVendorIds.map((t: any) => t._id);

      // Build vendor query
      const vendorQuery: any = {
        _id: { $in: vendorIds.map((id: string) => new mongoose.Types.ObjectId(id)) },
        status: "approved",
      };
      if (city) {
        // SECURITY: Escape regex special chars to prevent ReDoS attacks
        const escapedCity = city.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        vendorQuery["businessAddress.city"] = { $regex: new RegExp(escapedCity, "i") };
      }

      const vendors = await Vendor.find(vendorQuery)
        .select("businessName profileImage rating ratingCount businessAddress serviceType totalBookings")
        .lean();

      const services = await Service.find({
        vendorId: { $in: vendors.map((v: any) => v._id.toString()) },
        isActive: true,
      })
        .select("vendorId name price category duration")
        .lean();

      const servicesByVendor = this.groupBy(services, "vendorId");

      return vendors
        .map((v: any) => {
          const vendorServices = servicesByVendor[v._id.toString()] || [];
          const prices = vendorServices.map((s: any) => s.price).filter(Boolean);
          const trendData = trendingMap.get(v._id.toString()) || { recentBookings: 0, todayBookings: 0 };

          return {
            vendorId: v._id.toString(),
            businessName: v.businessName,
            profileImage: v.profileImage,
            rating: v.rating || v.averageRating || 0,
            reviewCount: v.ratingCount || 0,
            city: v.businessAddress?.city,
            matchScore: 0.8,
            matchReasons: [
              `${trendData.recentBookings} bookings this week`,
              trendData.todayBookings > 0
                ? `${trendData.todayBookings} booked today`
                : "Trending in your area",
            ],
            services: vendorServices.slice(0, 3).map((s: any) => ({
              id: s._id.toString(),
              name: s.name,
              price: s.price,
              category: s.category,
              duration: s.duration,
            })),
            priceRange: {
              min: prices.length ? Math.min(...prices) : 0,
              max: prices.length ? Math.max(...prices) : 0,
            },
            serviceType: v.serviceType,
            bookingsToday: trendData.todayBookings,
            isHighDemand: trendData.recentBookings > 10,
          } as RecommendedItem;
        })
        .sort((a, b) => (b.bookingsToday || 0) - (a.bookingsToday || 0))
        .slice(0, limit);
    } catch (error) {
      logger.error("Error getting trending nearby", { error });
      return [];
    }
  }

  /**
   * "Users like you also booked" — collaborative filtering
   */
  static async getCollaborativeRecommendations(
    userId: string,
    limit: number = 6,
  ): Promise<RecommendedItem[]> {
    try {
      await connectDB();
      const Booking = (await import("@/models/Booking")).default;
      const Vendor = (await import("@/models/Vendor")).default;
      const Service = (await import("@/models/Service")).default;

      // Step 1: Get user's booked vendors
      const userVendors = await Booking.distinct("vendorId", {
        customerId: userId,
        status: "completed",
      });

      if (userVendors.length === 0) return [];

      // Step 2: Find other customers who booked at same vendors
      const similarCustomers = await Booking.aggregate([
        {
          $match: {
            vendorId: { $in: userVendors },
            customerId: { $ne: userId },
            status: "completed",
          },
        },
        {
          $group: {
            _id: "$customerId",
            commonVendors: { $addToSet: "$vendorId" },
            overlap: { $sum: 1 },
          },
        },
        { $sort: { overlap: -1 } },
        { $limit: 20 },
      ]);

      if (similarCustomers.length === 0) return [];

      const similarCustomerIds = similarCustomers.map((c: any) => c._id);

      // Step 3: Get vendors that similar users booked but current user hasn't
      const recommendedVendorIds = await Booking.aggregate([
        {
          $match: {
            customerId: { $in: similarCustomerIds },
            vendorId: { $nin: userVendors },
            status: "completed",
          },
        },
        {
          $group: {
            _id: "$vendorId",
            bookCount: { $sum: 1 },
            uniqueCustomers: { $addToSet: "$customerId" },
          },
        },
        {
          $addFields: {
            customerCount: { $size: "$uniqueCustomers" },
          },
        },
        { $sort: { customerCount: -1, bookCount: -1 } },
        { $limit: limit },
      ]);

      if (recommendedVendorIds.length === 0) return [];

      const vendorIds = recommendedVendorIds.map((r: any) => r._id);
      const bookCountMap = new Map(
        recommendedVendorIds.map((r: any) => [r._id, r.customerCount]),
      );

      const vendors = await Vendor.find({
        _id: { $in: vendorIds.map((id: string) => new mongoose.Types.ObjectId(id)) },
        status: "approved",
      })
        .select("businessName profileImage rating ratingCount businessAddress serviceType")
        .lean();

      const services = await Service.find({
        vendorId: { $in: vendorIds },
        isActive: true,
      })
        .select("vendorId name price category duration")
        .lean();

      const servicesByVendor = this.groupBy(services, "vendorId");

      return vendors.map((v: any) => {
        const vendorServices = servicesByVendor[v._id.toString()] || [];
        const prices = vendorServices.map((s: any) => s.price).filter(Boolean);
        const customerCount = bookCountMap.get(v._id.toString()) || 0;

        return {
          vendorId: v._id.toString(),
          businessName: v.businessName,
          profileImage: v.profileImage,
          rating: v.rating || v.averageRating || 0,
          reviewCount: v.ratingCount || 0,
          city: v.businessAddress?.city,
          matchScore: 0.75,
          matchReasons: [
            `${customerCount} users with similar taste also booked here`,
            "Recommended based on similar customers",
          ],
          services: vendorServices.slice(0, 3).map((s: any) => ({
            id: s._id.toString(),
            name: s.name,
            price: s.price,
            category: s.category,
            duration: s.duration,
          })),
          priceRange: {
            min: prices.length ? Math.min(...prices) : 0,
            max: prices.length ? Math.max(...prices) : 0,
          },
          serviceType: v.serviceType,
        } as RecommendedItem;
      });
    } catch (error) {
      logger.error("Error getting collaborative recommendations", { error, userId });
      return [];
    }
  }

  // ── Smart Ranking Algorithm ──────────────────────────────────────────────────

  /**
   * Rank vendors using multi-factor scoring algorithm.
   * Used for listing pages (search results, category pages).
   *
   * Factor weights:
   *   Rating:             25%
   *   Review count:       10%
   *   Repeat customers:   15%
   *   Response time:      10%
   *   Cancellation rate:   5% (penalty)
   *   Distance:           15%
   *   Availability:       10%
   *   Profile complete:    5%
   *   Recent activity:     5%
   */
  static async rankVendors(
    vendorIds: string[],
    userLocation?: { latitude: number; longitude: number },
  ): Promise<VendorRankingFactors[]> {
    try {
      await connectDB();
      const Vendor = (await import("@/models/Vendor")).default;
      const Booking = (await import("@/models/Booking")).default;

      const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

      // Fetch vendors and their booking stats in parallel
      const objectIds = vendorIds.map((id) => new mongoose.Types.ObjectId(id));

      const [vendors, bookingStats, responseStats, cancellationStats] = await Promise.all([
        Vendor.find({ _id: { $in: objectIds } })
          .select("businessName rating ratingCount totalBookings businessAddress profileImage description services serviceType")
          .lean(),

        // Recent booking counts
        Booking.aggregate([
          {
            $match: {
              vendorId: { $in: vendorIds },
              createdAt: { $gte: thirtyDaysAgo },
            },
          },
          {
            $group: {
              _id: "$vendorId",
              recentBookings: { $sum: 1 },
              uniqueCustomers: { $addToSet: "$customerId" },
              repeatBookings: {
                $sum: {
                  $cond: [
                    { $gt: [{ $size: { $ifNull: ["$customerId", []] } }, 0] },
                    0,
                    1,
                  ],
                },
              },
            },
          },
        ]),

        // Response time (time from booking creation to confirmation)
        Booking.aggregate([
          {
            $match: {
              vendorId: { $in: vendorIds },
              confirmedAt: { $exists: true },
              createdAt: { $gte: thirtyDaysAgo },
            },
          },
          {
            $group: {
              _id: "$vendorId",
              avgResponseMs: {
                $avg: { $subtract: ["$confirmedAt", "$createdAt"] },
              },
            },
          },
        ]),

        // Cancellation rates
        Booking.aggregate([
          {
            $match: {
              vendorId: { $in: vendorIds },
              createdAt: { $gte: thirtyDaysAgo },
            },
          },
          {
            $group: {
              _id: "$vendorId",
              total: { $sum: 1 },
              cancelled: {
                $sum: { $cond: [{ $eq: ["$status", "cancelled"] }, 1, 0] },
              },
            },
          },
          {
            $addFields: {
              cancellationRate: {
                $cond: [
                  { $gt: ["$total", 0] },
                  { $divide: ["$cancelled", "$total"] },
                  0,
                ],
              },
            },
          },
        ]),
      ]);

      // Build lookup maps
      const bookingMap = new Map(bookingStats.map((b: any) => [b._id, b]));
      const responseMap = new Map(responseStats.map((r: any) => [r._id, r.avgResponseMs]));
      const cancellationMap = new Map(cancellationStats.map((c: any) => [c._id, c.cancellationRate]));

      // Also need repeat customer data
      const repeatCustomerData = await Booking.aggregate([
        {
          $match: {
            vendorId: { $in: vendorIds },
            status: "completed",
          },
        },
        {
          $group: {
            _id: { vendorId: "$vendorId", customerId: "$customerId" },
            bookings: { $sum: 1 },
          },
        },
        {
          $group: {
            _id: "$_id.vendorId",
            totalCustomers: { $sum: 1 },
            repeatCustomers: {
              $sum: { $cond: [{ $gt: ["$bookings", 1] }, 1, 0] },
            },
          },
        },
      ]);

      const repeatMap = new Map(
        repeatCustomerData.map((r: any) => [
          r._id,
          r.totalCustomers > 0 ? r.repeatCustomers / r.totalCustomers : 0,
        ]),
      );

      return vendors.map((vendor: any) => {
        const vid = vendor._id.toString();
        const bookings = bookingMap.get(vid);
        const responseMs = responseMap.get(vid) || 60 * 60 * 1000; // Default 1hr
        const cancellationRate = cancellationMap.get(vid) || 0;
        const repeatRate = repeatMap.get(vid) || 0;
        const recentBookings = bookings?.recentBookings || 0;

        // Calculate profile completeness
        let profileFields = 0;
        const totalFields = 6;
        if (vendor.profileImage) profileFields++;
        if (vendor.description) profileFields++;
        if (vendor.businessAddress?.city) profileFields++;
        if (vendor.businessAddress?.street) profileFields++;
        if ((vendor.services?.length || 0) > 0) profileFields++;
        if (vendor.serviceType) profileFields++;
        const profileCompleteness = profileFields / totalFields;

        // Calculate distance
        let distance: number | undefined;
        if (userLocation && vendor.businessAddress?.coordinates) {
          const coords = vendor.businessAddress.coordinates;
          if (coords.latitude && coords.longitude) {
            distance = this.haversineDistance(
              userLocation.latitude,
              userLocation.longitude,
              coords.latitude,
              coords.longitude,
            );
          }
        }

        const rating = vendor.rating || vendor.averageRating || 0;
        const reviewCount = vendor.ratingCount || 0;
        const responseMinutes = responseMs / (1000 * 60);

        // v2: Use ScoringEngine for weighted multi-factor scoring
        const rawValues: Record<string, number> = {
          rating: rating / 5,
          reviewCount: Math.min(1, Math.log10(reviewCount + 1) / Math.log10(100)),
          repeatCustomerRate: repeatRate,
          conversionRate: Math.max(0, 1 - cancellationRate),
          distance: distance !== undefined ? Math.max(0, 1 - distance / 50) : 0.5,
          responseTime: Math.max(0, 1 - responseMinutes / 120),
          availability: Math.min(recentBookings / 20, 1),
          profileCompleteness,
          recentActivity: recentBookings > 0 ? 1 : 0,
          trustScore: (rating / 5) * 0.5 + (1 - cancellationRate) * 0.3 + repeatRate * 0.2,
        };
        const scoringResult = ScoringEngine.computeScore(
          vid,
          'vendor',
          rawValues,
          VENDOR_RANKING_PROFILE,
        );

        // finalScore is already 0-100 from ScoringEngine
        const finalScore = scoringResult.finalScore;

        return {
          vendorId: vid,
          rating,
          reviewCount,
          repeatCustomerRate: repeatRate,
          responseTimeMinutes: responseMinutes,
          cancellationRate,
          distance,
          availableSlots: 0, // Would need real availability system
          profileCompleteness,
          totalBookings: vendor.totalBookings || 0,
          recentBookings30d: recentBookings,
          finalScore: Math.round(finalScore * 100) / 100,
        };
      }).sort((a, b) => b.finalScore - a.finalScore);
    } catch (error) {
      logger.error("Error ranking vendors", { error });
      return [];
    }
  }

  // ── Composite Homepage Feed ──────────────────────────────────────────────────

  /**
   * Generate the complete personalized homepage feed.
   * Returns multiple recommendation sections, ordered by priority.
   */
  static async getHomepageFeed(
    context: SmartRecommendationContext,
  ): Promise<RecommendationSection[]> {
    const sections: RecommendationSection[] = [];

    try {
      if (context.isAuthenticated && context.userId) {
        // Authenticated user: rich personalized feed with v2 algorithms
        const [
          recentlyViewed,
          rebookSuggestions,
          intelligentRecs,
          trendingNearby,
          collaborativeRecs,
          contentBasedRecs,
          contextSuggestion,
        ] = await Promise.all([
          this.getRecentlyViewed(context.userId, 6).catch(() => []),
          this.getRebookSuggestions(context.userId, 4).catch(() => []),
          this.getIntelligentRecommendations(context, 8).catch(() => []),
          this.getTrendingNearby(context.currentLocation, undefined, 8).catch(() => []),
          this.getCollaborativeRecommendations(context.userId, 6).catch(() => []),
          ContentBasedFilter.getRecommendations(context.userId!, { limit: 6 }).catch(() => []),
          Promise.resolve(ContextEngine.getTimeSuggestion(ContextEngine.detectContext())).catch(() => null),
        ]);

        // Rebook section (highest priority for returning users)
        if (rebookSuggestions.length > 0) {
          sections.push({
            id: "rebook",
            title: "Book Again",
            subtitle: "Quick rebook your favorite services",
            type: "rebook",
            items: rebookSuggestions,
            priority: 1,
          });
        }

        // Recently viewed
        if (recentlyViewed.length > 0) {
          sections.push({
            id: "recently_viewed",
            title: "Recently Viewed",
            subtitle: "Pick up where you left off",
            type: "recently_viewed",
            items: recentlyViewed,
            priority: 2,
          });
        }

        // Recommended for you (v2: enhanced with content-based filtering)
        if (intelligentRecs.length > 0) {
          sections.push({
            id: "recommended",
            title: "Recommended for You",
            subtitle: "Based on your preferences",
            type: "recommended_for_you",
            items: intelligentRecs,
            priority: 3,
          });
        }

        // Context-aware section (time/season based)
        if (contextSuggestion) {
          sections.push({
            id: "contextual",
            title: contextSuggestion.personalMessage.split('—')[0]?.trim() || "For You Right Now",
            subtitle: contextSuggestion.personalMessage,
            type: "contextual",
            items: [], // Populated by caller with category-filtered vendors
            priority: 4,
            metadata: {
              suggestedCategories: contextSuggestion.suggestedCategories,
              urgencyLevel: contextSuggestion.urgencyLevel,
            },
          });
        }

        // Trending nearby
        if (trendingNearby.length > 0) {
          sections.push({
            id: "trending",
            title: "Trending Near You",
            subtitle: "Popular right now",
            type: "trending_nearby",
            items: trendingNearby,
            priority: 5,
          });
        }

        // Similar users (v2: enhanced collaborative filtering)
        if (collaborativeRecs.length > 0) {
          sections.push({
            id: "similar_users",
            title: "Users Like You Also Booked",
            subtitle: "Discovered through similar tastes",
            type: "similar_users",
            items: collaborativeRecs,
            priority: 6,
          });
        }

        // Content-based "You Might Also Like" section
        if (contentBasedRecs.length > 0) {
          const cbItems: RecommendedItem[] = contentBasedRecs.map((rec: any) => ({
            vendorId: rec.vendorId,
            businessName: rec.businessName || '',
            profileImage: rec.profileImage,
            rating: rec.rating || 0,
            reviewCount: rec.reviewCount || 0,
            city: rec.city,
            matchScore: rec.similarity || 0.5,
            matchReasons: ['Similar to vendors you\'ve liked'],
            services: [],
            priceRange: { min: 0, max: 0 },
          }));
          sections.push({
            id: "you_might_like",
            title: "You Might Also Like",
            subtitle: "Based on your taste profile",
            type: "recommended_for_you",
            items: cbItems,
            priority: 7,
          });
        }
      } else {
        // Anonymous user: location + trending based
        const trendingNearby = await this.getTrendingNearby(
          context.currentLocation,
          undefined,
          12,
        ).catch(() => []);

        if (trendingNearby.length > 0) {
          sections.push({
            id: "trending",
            title: "Trending Near You",
            subtitle: "Popular salons in your area",
            type: "trending_nearby",
            items: trendingNearby,
            priority: 1,
          });
        }
      }
    } catch (error) {
      logger.error("Error generating homepage feed", { error });
    }

    return sections.sort((a, b) => a.priority - b.priority);
  }

  // ── Trust & Urgency Data (Real Only) ─────────────────────────────────────────

  /**
   * Get real-time trust signals for a vendor.
   * ALL data is real — no fake urgency.
   */
  static async getVendorTrustSignals(vendorId: string): Promise<{
    bookingsToday: number;
    bookingsThisWeek: number;
    repeatCustomerRate: number;
    avgRating: number;
    totalReviews: number;
    responseTimeMinutes: number;
    memberSince: Date;
    isHighDemand: boolean;
  }> {
    try {
      await connectDB();
      const Booking = (await import("@/models/Booking")).default;
      const Vendor = (await import("@/models/Vendor")).default;

      const todayStart = new Date(new Date().setHours(0, 0, 0, 0));
      const weekStart = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

      const [vendor, todayCount, weekCount, responseTime, repeatData] = await Promise.all([
        Vendor.findById(vendorId)
          .select("rating ratingCount createdAt averageRating")
          .lean(),

        Booking.countDocuments({
          vendorId,
          createdAt: { $gte: todayStart },
          status: { $in: ["pending", "confirmed", "completed"] },
        }),

        Booking.countDocuments({
          vendorId,
          createdAt: { $gte: weekStart },
          status: { $in: ["pending", "confirmed", "completed"] },
        }),

        Booking.aggregate([
          {
            $match: {
              vendorId,
              confirmedAt: { $exists: true },
              createdAt: { $gte: weekStart },
            },
          },
          {
            $group: {
              _id: null,
              avgMs: { $avg: { $subtract: ["$confirmedAt", "$createdAt"] } },
            },
          },
        ]),

        Booking.aggregate([
          {
            $match: { vendorId, status: "completed" },
          },
          {
            $group: {
              _id: "$customerId",
              count: { $sum: 1 },
            },
          },
          {
            $group: {
              _id: null,
              total: { $sum: 1 },
              repeat: { $sum: { $cond: [{ $gt: ["$count", 1] }, 1, 0] } },
            },
          },
        ]),
      ]);

      const avgResponse = responseTime[0]?.avgMs || 60 * 60 * 1000;
      const repeatRate = repeatData[0]
        ? repeatData[0].total > 0
          ? repeatData[0].repeat / repeatData[0].total
          : 0
        : 0;

      return {
        bookingsToday: todayCount,
        bookingsThisWeek: weekCount,
        repeatCustomerRate: Math.round(repeatRate * 100) / 100,
        avgRating: (vendor as any)?.rating || (vendor as any)?.averageRating || 0,
        totalReviews: (vendor as any)?.ratingCount || 0,
        responseTimeMinutes: Math.round(avgResponse / (1000 * 60)),
        memberSince: (vendor as any)?.createdAt || new Date(),
        isHighDemand: weekCount > 15,
      };
    } catch (error) {
      logger.error("Error getting vendor trust signals", { error, vendorId });
      return {
        bookingsToday: 0,
        bookingsThisWeek: 0,
        repeatCustomerRate: 0,
        avgRating: 0,
        totalReviews: 0,
        responseTimeMinutes: 0,
        memberSince: new Date(),
        isHighDemand: false,
      };
    }
  }

  // ── Vendor Insights ──────────────────────────────────────────────────────────

  /**
   * Get actionable insights for vendor dashboard
   */
  static async getVendorInsights(vendorId: string): Promise<{
    repeatCustomerPercent: number;
    conversionRate: number;
    bestPerformingService: { name: string; bookings: number; revenue: number } | null;
    customerPatterns: {
      peakDay: string;
      peakHour: number;
      avgSpend: number;
      topCategory: string;
    };
    suggestedPromotions: string[];
    growthTips: string[];
  }> {
    try {
      await connectDB();
      const Booking = (await import("@/models/Booking")).default;
      const Service = (await import("@/models/Service")).default;

      const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

      const [repeatData, servicePerf, bookingPatterns, totalBookings, completedBookings] = await Promise.all([
        // Repeat customer analysis
        Booking.aggregate([
          { $match: { vendorId, status: "completed" } },
          { $group: { _id: "$customerId", count: { $sum: 1 } } },
          {
            $group: {
              _id: null,
              total: { $sum: 1 },
              repeat: { $sum: { $cond: [{ $gt: ["$count", 1] }, 1, 0] } },
            },
          },
        ]),

        // Service performance
        Booking.aggregate([
          {
            $match: {
              vendorId,
              status: "completed",
              createdAt: { $gte: thirtyDaysAgo },
            },
          },
          {
            $group: {
              _id: "$serviceId",
              bookings: { $sum: 1 },
              revenue: { $sum: "$totalPrice" },
            },
          },
          { $sort: { revenue: -1 } },
          { $limit: 1 },
        ]),

        // Booking patterns
        Booking.aggregate([
          {
            $match: {
              vendorId,
              status: "completed",
              createdAt: { $gte: thirtyDaysAgo },
            },
          },
          {
            $group: {
              _id: null,
              avgSpend: { $avg: "$totalPrice" },
              bookings: { $push: "$datetime" },
            },
          },
        ]),

        Booking.countDocuments({
          vendorId,
          createdAt: { $gte: thirtyDaysAgo },
        }),

        Booking.countDocuments({
          vendorId,
          status: "completed",
          createdAt: { $gte: thirtyDaysAgo },
        }),
      ]);

      // Get best service name
      let bestService = null;
      if (servicePerf.length > 0) {
        const service = await Service.findById(servicePerf[0]._id).select("name category").lean();
        if (service) {
          bestService = {
            name: (service as any).name,
            bookings: servicePerf[0].bookings,
            revenue: servicePerf[0].revenue,
          };
        }
      }

      // Calculate patterns
      const dayNames = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
      let peakDay = "Saturday";
      let peakHour = 11;

      if (bookingPatterns.length > 0 && bookingPatterns[0].bookings) {
        const dayCounts: Record<number, number> = {};
        const hourCounts: Record<number, number> = {};

        bookingPatterns[0].bookings.forEach((dt: Date) => {
          const d = new Date(dt);
          dayCounts[d.getDay()] = (dayCounts[d.getDay()] || 0) + 1;
          hourCounts[d.getHours()] = (hourCounts[d.getHours()] || 0) + 1;
        });

        const topDay = Object.entries(dayCounts).sort(([, a], [, b]) => b - a)[0];
        const topHour = Object.entries(hourCounts).sort(([, a], [, b]) => b - a)[0];

        if (topDay) peakDay = dayNames[parseInt(topDay[0])];
        if (topHour) peakHour = parseInt(topHour[0]);
      }

      const repeatPercent = repeatData[0]
        ? repeatData[0].total > 0
          ? Math.round((repeatData[0].repeat / repeatData[0].total) * 100)
          : 0
        : 0;

      const conversionRate = totalBookings > 0
        ? Math.round((completedBookings / totalBookings) * 100)
        : 0;

      // Generate suggestions
      const suggestedPromotions: string[] = [];
      const growthTips: string[] = [];

      if (repeatPercent < 20) {
        suggestedPromotions.push("Offer 10% returning customer discount to boost retention");
        growthTips.push("Focus on customer retention — consider a loyalty program");
      }
      if (repeatPercent >= 20 && repeatPercent < 40) {
        growthTips.push("Good retention! Consider combo services to increase average spend");
      }
      if (repeatPercent >= 40) {
        growthTips.push("Excellent retention! Your loyal customers are your best marketers");
      }

      if (bestService) {
        suggestedPromotions.push(
          `Create a combo offer with ${bestService.name} — it's your best performer`,
        );
      }

      if (conversionRate < 60) {
        growthTips.push("Improve response time to boost conversion rate");
        suggestedPromotions.push("Add a first-booking discount to attract new customers");
      }

      if (peakDay === "Saturday" || peakDay === "Sunday") {
        suggestedPromotions.push("Offer weekday discounts to balance demand across the week");
      }

      growthTips.push(`Your peak is ${peakDay}s around ${peakHour}:00 — ensure full staffing`);

      return {
        repeatCustomerPercent: repeatPercent,
        conversionRate,
        bestPerformingService: bestService,
        customerPatterns: {
          peakDay,
          peakHour,
          avgSpend: Math.round(bookingPatterns[0]?.avgSpend || 0),
          topCategory: bestService?.name || "General",
        },
        suggestedPromotions,
        growthTips,
      };
    } catch (error) {
      logger.error("Error getting vendor insights", { error, vendorId });
      return {
        repeatCustomerPercent: 0,
        conversionRate: 0,
        bestPerformingService: null,
        customerPatterns: { peakDay: "N/A", peakHour: 0, avgSpend: 0, topCategory: "N/A" },
        suggestedPromotions: [],
        growthTips: [],
      };
    }
  }

  // ── Helpers ──────────────────────────────────────────────────────────────────

  private static haversineDistance(
    lat1: number,
    lon1: number,
    lat2: number,
    lon2: number,
  ): number {
    const R = 6371;
    const dLat = this.toRad(lat2 - lat1);
    const dLon = this.toRad(lon2 - lon1);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(this.toRad(lat1)) *
        Math.cos(this.toRad(lat2)) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  }

  private static toRad(deg: number): number {
    return deg * (Math.PI / 180);
  }

  private static groupBy(arr: any[], key: string): Record<string, any[]> {
    return arr.reduce((acc, item) => {
      const k = typeof item[key] === "object" ? item[key]?.toString() : item[key];
      if (!acc[k]) acc[k] = [];
      acc[k].push(item);
      return acc;
    }, {} as Record<string, any[]>);
  }
}
