import { connectDB } from "@/lib/mongodb";
import mongoose from "mongoose";
import { serverLogger as logger } from "@/lib/logger";

/**
 * Escape special regex characters to prevent ReDoS attacks
 */
function escapeRegex(string: string): string {
  return string.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Simple in-memory cache for search results
 * In production, use Redis or similar
 */
const searchCache = new Map<string, { data: any; timestamp: number }>();
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes

/**
 * Generate cache key from filters
 */
function generateCacheKey(filters: any): string {
  return JSON.stringify({
    lat: filters.latitude?.toFixed(3),
    lng: filters.longitude?.toFixed(3),
    radius: filters.radius,
    city: filters.city,
    state: filters.state,
    service: filters.serviceCategory,
    serviceType: filters.serviceType,
    rating: filters.rating,
    query: filters.searchQuery,
    sort: `${filters.sortBy}_${filters.sortOrder}`,
  });
}

/**
 * Get cached results if available and not expired
 */
function getCachedResults(cacheKey: string): any | null {
  const cached = searchCache.get(cacheKey);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
    return cached.data;
  }
  if (cached) {
    searchCache.delete(cacheKey);
  }
  return null;
}

/**
 * Store results in cache
 */
function cacheResults(cacheKey: string, data: any): void {
  // Limit cache size to prevent memory issues
  if (searchCache.size > 100) {
    const firstKey = searchCache.keys().next().value;
    if (firstKey) {
      searchCache.delete(firstKey);
    }
  }
  searchCache.set(cacheKey, { data, timestamp: Date.now() });
}

export interface GeoLocation {
  latitude: number;
  longitude: number;
}

export interface SearchFilters {
  latitude?: number;
  longitude?: number;
  radius?: number; // in kilometers
  city?: string;
  state?: string;
  zipCode?: string;
  serviceCategory?: string;
  serviceType?: "home" | "in_store" | "all"; // Filter by vendor service type
  priceRange?: {
    min?: number;
    max?: number;
  };
  rating?: number; // minimum rating
  availability?: {
    date?: string;
    timeSlots?: string[];
  };
  sortBy?: "distance" | "rating" | "price" | "popularity";
  sortOrder?: "asc" | "desc";
  searchQuery?: string; // Text search for salon name or location
}

export interface SalonWithDistance {
  _id: string;
  businessName: string;
  description: string;
  address: {
    street: string;
    city: string;
    state: string;
    zipCode: string;
    coordinates: {
      latitude: number;
      longitude: number;
    };
  };
  services: any[];
  rating: number;
  reviewCount: number;
  priceRange: string;
  distance: number; // in kilometers
  isVerified: boolean;
  isOpen: boolean;
  nextAvailableSlot?: Date;
}

export class GeolocationService {
  /**
   * Calculate distance between two coordinates using Haversine formula
   */
  static calculateDistance(
    lat1: number,
    lon1: number,
    lat2: number,
    lon2: number,
  ): number {
    const R = 6371; // Earth's radius in kilometers
    const dLat = this.toRadians(lat2 - lat1);
    const dLon = this.toRadians(lon2 - lon1);

    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(this.toRadians(lat1)) *
        Math.cos(this.toRadians(lat2)) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);

    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c; // Distance in kilometers
  }

  private static toRadians(degrees: number): number {
    return degrees * (Math.PI / 180);
  }

  /**
   * Get user's current location using browser geolocation API
   */
  static async getCurrentLocation(): Promise<GeoLocation> {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        reject(new Error("Geolocation is not supported by this browser"));
        return;
      }

      navigator.geolocation.getCurrentPosition(
        (position) => {
          resolve({
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
          });
        },
        (error) => {
          reject(new Error(`Geolocation error: ${error.message}`));
        },
        {
          enableHighAccuracy: true,
          timeout: 10000,
          maximumAge: 300000, // 5 minutes
        },
      );
    });
  }

  /**
   * Geocode address to coordinates using Nominatim (OpenStreetMap)
   */
  static async geocodeAddress(address: string): Promise<GeoLocation> {
    try {
      const nominatimUrl = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(
        address,
      )}&limit=1&countrycodes=in`;

      const response = await fetch(nominatimUrl, {
        headers: {
          "User-Agent": "Zynkio-Salon-Booking-App/1.0",
          Accept: "application/json",
        },
        signal: AbortSignal.timeout(5000),
      });

      if (response.ok) {
        const data = await response.json();
        if (data && data.length > 0) {
          return {
            latitude: parseFloat(data[0].lat),
            longitude: parseFloat(data[0].lon),
          };
        }
      }

      // Fallback: known Indian city coordinates for offline resilience
      const fallbackCoordinates: Record<string, GeoLocation> = {
        mumbai: { latitude: 19.076, longitude: 72.8777 },
        delhi: { latitude: 28.7041, longitude: 77.1025 },
        bangalore: { latitude: 12.9716, longitude: 77.5946 },
        bengaluru: { latitude: 12.9716, longitude: 77.5946 },
        hyderabad: { latitude: 17.385, longitude: 78.4867 },
        chennai: { latitude: 13.0827, longitude: 80.2707 },
        kolkata: { latitude: 22.5726, longitude: 88.3639 },
        pune: { latitude: 18.5204, longitude: 73.8567 },
        ahmedabad: { latitude: 23.0225, longitude: 72.5714 },
        jaipur: { latitude: 26.9124, longitude: 75.7873 },
        indore: { latitude: 22.7196, longitude: 75.8577 },
      };

      const addressLower = address.toLowerCase();
      const city = Object.keys(fallbackCoordinates).find((c) =>
        addressLower.includes(c),
      );

      if (city) {
        logger.warn("Nominatim geocode failed, using fallback for city", { city, address });
        return fallbackCoordinates[city];
      }

      // Last resort: center of India (Bhopal, Madhya Pradesh)
      logger.warn("Geocoding failed completely, using India center", { address });
      return { latitude: 23.2599, longitude: 77.4126 };
    } catch (error) {
      logger.error("Error geocoding address", { error, address });
      throw new Error("Failed to geocode address");
    }
  }

  /**
   * Search salons with geolocation and filters
   */
  static async searchSalons(filters: SearchFilters): Promise<{
    salons: SalonWithDistance[];
    total: number;
    page: number;
    limit: number;
  }> {
    try {
      // Check cache first
      const cacheKey = generateCacheKey(filters);
      const cachedResults = getCachedResults(cacheKey);
      if (cachedResults) {
        logger.info("Returning cached search results", { cacheKey });
        return cachedResults;
      }

      await connectDB();

      // Dynamic import of Vendor model (using the new separated model structure)
      const Vendor = (await import("../models/Vendor")).default;

      const {
        latitude,
        longitude,
        radius = 50, // default 50km radius
        city,
        state,
        zipCode,
        serviceCategory,
        serviceType,
        priceRange,
        rating = 0,
        sortBy = "distance",
        sortOrder = "asc",
        searchQuery, // New parameter for text search
      } = filters;

      // Log incoming search parameters for debugging
      logger.info("Search salons called with filters", {
        searchQuery,
        city,
        state,
        latitude,
        longitude,
        radius,
        serviceCategory,
        hasLocation: !!(latitude && longitude),
      });

      // Build aggregation pipeline
      const pipeline: any[] = [];

      // Match approved vendors only
      const matchStage: any = {
        status: "approved",
      };

      // Filter by service type (home, in_store, both)
      // Logic: "home" → vendors with serviceType "home" or "both"
      //        "in_store" → vendors with serviceType "in_store" or "both"
      //        "all" or undefined → no filter
      if (serviceType && serviceType !== "all") {
        matchStage.serviceType = { $in: [serviceType, "both"] };
      }

      // NOTE: We do NOT apply text search here because we also want to
      // search inside the vendor's services. The services lookup happens
      // later in the pipeline, so text search is applied after the lookup
      // to allow matching on `services.name` and `services.category`.

      pipeline.push({ $match: matchStage });

      logger.info("Salon search pipeline match stage", {
        matchStage: pipeline[0],
      });

      // Add location-based distance calculation if coordinates provided
      // When searchQuery is present, calculate distance but DON'T filter by it
      // (we want to find the salon by name regardless of distance)
      if (latitude && longitude) {
        pipeline.push({
          $addFields: {
            distance: {
              $let: {
                vars: {
                  lat1: { $degreesToRadians: latitude },
                  lon1: { $degreesToRadians: longitude },
                  lat2: {
                    $degreesToRadians: "$businessAddress.coordinates.latitude",
                  },
                  lon2: {
                    $degreesToRadians: "$businessAddress.coordinates.longitude",
                  },
                },
                in: {
                  $multiply: [
                    6371, // Earth's radius in km
                    {
                      $acos: {
                        $add: [
                          {
                            $multiply: [{ $sin: "$$lat1" }, { $sin: "$$lat2" }],
                          },
                          {
                            $multiply: [
                              { $cos: "$$lat1" },
                              { $cos: "$$lat2" },
                              { $cos: { $subtract: ["$$lon2", "$$lon1"] } },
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
        });

        // Only apply radius filter when NOT searching by name
        // When searching by name, we want all matches regardless of distance
        if (!searchQuery) {
          pipeline.push({
            $match: {
              distance: { $lte: radius },
            },
          });

          logger.info("Applied distance filter", {
            radius,
            searchQueryPresent: false,
          });
        } else {
          logger.info("Skipped distance filter (searching by name)", {
            searchQuery,
          });
        }
      }

      // Smart location matching: area → city → state fallback with street parsing
      // This allows flexible matching for queries like "Suraj Nagar", "Indore", or "Madhya Pradesh"
      // ALWAYS apply city filter when a city is explicitly provided — even with a searchQuery.
      // This ensures "salon in Mumbai" only returns Mumbai results, not vendors in other cities.
      if (city || state || zipCode) {
        const locationOrConditions: any[] = [];

        if (city) {
          const cityRegex = new RegExp(escapeRegex(city), "i");

          // Priority 1: Match in area field (if exists)
          locationOrConditions.push({ "businessAddress.area": cityRegex });

          // Priority 2: Match in street field (for cases like "37, Suraj Nagar, Indore")
          // This handles salons that don't have separate 'area' field but include it in street
          locationOrConditions.push({ "businessAddress.street": cityRegex });

          // Priority 3: Match in city field
          locationOrConditions.push({ "businessAddress.city": cityRegex });

          // Priority 4: Match in state (if user typed state name)
          locationOrConditions.push({ "businessAddress.state": cityRegex });
        }

        if (state) {
          const stateRegex = new RegExp(escapeRegex(state), "i");
          locationOrConditions.push({ "businessAddress.state": stateRegex });
        }

        if (zipCode) {
          locationOrConditions.push({ "businessAddress.zipCode": zipCode });
        }

        if (locationOrConditions.length > 0) {
          pipeline.push({ $match: { $or: locationOrConditions } });
          logger.info("Applied city/location filter", {
            city,
            state,
            zipCode,
            searchQueryPresent: !!searchQuery,
          });
        }
      }

      // Convert _id to string for service lookup
      pipeline.push({
        $addFields: {
          vendorIdString: { $toString: "$_id" },
        },
      });

      // Lookup services using string comparison
      pipeline.push({
        $lookup: {
          from: "services",
          localField: "vendorIdString",
          foreignField: "vendorId",
          as: "services",
        },
      });

      // Debug: Count vendors before search filter
      if (searchQuery) {
        logger.info("Vendors before search query filter", {
          pipelineStages: pipeline.length,
        });
      }

      // If a searchQuery is provided, apply a tokenized/partial match across
      // vendor fields and the joined services. We limit tokens to avoid
      // excessive regex work and escape tokens to prevent ReDoS.
      if (searchQuery) {
        const tokens = String(searchQuery)
          .split(/\s+/)
          .filter(Boolean)
          .slice(0, 5); // limit to 5 tokens

        const orConditions: any[] = [];
        tokens.forEach((tok) => {
          const r = new RegExp(escapeRegex(tok), "i");
          orConditions.push({ businessName: r });
          orConditions.push({ "businessAddress.city": r });
          orConditions.push({ "businessAddress.state": r });
          orConditions.push({ description: r });
          orConditions.push({ "services.name": r });
          orConditions.push({ "services.category": r });
        });

        // also include a full-phrase match to prefer exact phrases
        const fullRegex = new RegExp(escapeRegex(String(searchQuery)), "i");
        orConditions.push({ businessName: fullRegex });
        orConditions.push({ description: fullRegex });
        orConditions.push({ "services.name": fullRegex });

        pipeline.push({ $match: { $or: orConditions } });

        logger.info("Applied search query filter", {
          searchQuery,
          tokens,
          conditionCount: orConditions.length,
        });
      }

      // Filter by service category if specified
      if (serviceCategory) {
        pipeline.push({
          $match: {
            "services.category": serviceCategory,
          },
        });
      }

      // Filter by price range
      if (priceRange?.min !== undefined || priceRange?.max !== undefined) {
        const priceMatch: any = {};
        if (priceRange.min !== undefined) {
          priceMatch["services.price"] = { $gte: priceRange.min };
        }
        if (priceRange.max !== undefined) {
          priceMatch["services.price"] = {
            ...priceMatch["services.price"],
            $lte: priceRange.max,
          };
        }
        pipeline.push({ $match: priceMatch });
      }

      // Calculate average rating (mock calculation)
      pipeline.push({
        $addFields: {
          // Prefer aggregated averageRating if available, otherwise keep vendor's stored `rating`
          rating: { $ifNull: ["$averageRating", "$rating"] },
          // Prefer totalReviews if present and > 0, otherwise fall back to vendor's totalBookings
          reviewCount: {
            $cond: {
              if: { $gt: ["$totalReviews", 0] },
              then: "$totalReviews",
              else: "$totalBookings",
            },
          },
          priceRange: {
            $cond: {
              if: { $gt: [{ $size: "$services" }, 0] },
              then: {
                $switch: {
                  branches: [
                    {
                      case: { $lte: [{ $avg: "$services.price" }, 50] },
                      then: "₹",
                    },
                    {
                      case: { $lte: [{ $avg: "$services.price" }, 100] },
                      then: "₹₹",
                    },
                    {
                      case: { $lte: [{ $avg: "$services.price" }, 200] },
                      then: "₹₹₹",
                    },
                  ],
                  default: "₹₹₹₹",
                },
              },
              else: "₹₹",
            },
          },
        },
      });

      // Filter by minimum rating
      if (rating > 0) {
        pipeline.push({
          $match: {
            rating: { $gte: rating },
          },
        });
      }

      // Add verification status
      pipeline.push({
        $lookup: {
          from: "vendorverifications",
          localField: "_id",
          foreignField: "vendorId",
          as: "verification",
        },
      });

      pipeline.push({
        $addFields: {
          isVerified: {
            $cond: {
              if: { $gt: [{ $size: "$verification" }, 0] },
              then: {
                $eq: [
                  { $arrayElemAt: ["$verification.status", 0] },
                  "approved",
                ],
              },
              else: false,
            },
          },
        },
      });

      // Project final fields
      pipeline.push({
        $project: {
          businessName: 1,
          businessType: 1,
          serviceType: 1,
          description: 1,
          businessAddress: 1,
          services: 1,
          rating: 1,
          reviewCount: 1,
          priceRange: 1,
          distance: { $ifNull: ["$distance", 0] },
          isVerified: 1,
          isOpen: { $literal: true }, // Mock - would calculate based on business hours
          nextAvailableSlot: { $literal: null }, // Mock - would calculate from bookings
          profileImage: 1, // Featured thumbnail for home page display
          images: 1, // Gallery images for detail page
        },
      });

      // Sort results
      const sortOptions: any = {};
      switch (sortBy) {
        case "distance":
          sortOptions.distance = sortOrder === "desc" ? -1 : 1;
          break;
        case "rating":
          sortOptions.rating = sortOrder === "desc" ? -1 : 1;
          break;
        case "price":
          sortOptions["services.price"] = sortOrder === "desc" ? -1 : 1;
          break;
        case "popularity":
          sortOptions.reviewCount = -1;
          break;
        default:
          sortOptions.distance = 1;
      }

      pipeline.push({ $sort: sortOptions });

      // Execute aggregation
      const salons = await Vendor.aggregate(pipeline);

      logger.info("Salon search results", {
        totalFound: salons.length,
        sampleSalon: salons[0]
          ? {
              id: salons[0]._id,
              name: salons[0].businessName,
              city: salons[0].businessAddress?.city,
            }
          : null,
      });

      const results = {
        salons: salons.map((salon: any) => ({
          ...salon,
          _id: salon._id.toString(),
        })),
        total: salons.length,
        page: 1,
        limit: salons.length,
      };

      // Cache the results
      cacheResults(cacheKey, results);

      return results;
    } catch (error) {
      logger.error("Error searching salons", { error, filters });
      throw error;
    }
  }

  /**
   * Get nearby salons based on user location
   */
  static async getNearbyCustomers(
    vendorId: string,
    radius: number = 10,
  ): Promise<{
    customers: any[];
    totalInArea: number;
  }> {
    try {
      await connectDB();

      const Vendor = (await import("../models/Vendor")).default;
      const Booking = (await import("../models/Booking")).default;

      // Get vendor's location
      const vendor = await Vendor.findById(vendorId);
      if (!vendor || !vendor.businessAddress?.coordinates) {
        throw new Error("Vendor location not found");
      }

      const { latitude, longitude } = vendor.businessAddress.coordinates;

      // Find customers who have made bookings and are within radius
      const customers = await Booking.aggregate([
        {
          $match: {
            vendorId: new mongoose.Types.ObjectId(vendorId),
            status: "completed",
          },
        },
        {
          $lookup: {
            from: "users",
            localField: "customerId",
            foreignField: "_id",
            as: "customer",
          },
        },
        { $unwind: "$customer" },
        {
          $match: {
            "customer.location.coordinates": { $exists: true },
          },
        },
        {
          $addFields: {
            distance: {
              $let: {
                vars: {
                  lat1: { $degreesToRadians: latitude },
                  lon1: { $degreesToRadians: longitude },
                  lat2: {
                    $degreesToRadians:
                      "$customer.location.coordinates.latitude",
                  },
                  lon2: {
                    $degreesToRadians:
                      "$customer.location.coordinates.longitude",
                  },
                },
                in: {
                  $multiply: [
                    6371,
                    {
                      $acos: {
                        $add: [
                          {
                            $multiply: [{ $sin: "$$lat1" }, { $sin: "$$lat2" }],
                          },
                          {
                            $multiply: [
                              { $cos: "$$lat1" },
                              { $cos: "$$lat2" },
                              { $cos: { $subtract: ["$$lon2", "$$lon1"] } },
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
        {
          $match: {
            distance: { $lte: radius },
          },
        },
        {
          $group: {
            _id: "$customerId",
            customer: { $first: "$customer" },
            distance: { $first: "$distance" },
            bookingCount: { $sum: 1 },
            lastBooking: { $max: "$scheduledDate" },
          },
        },
        { $sort: { distance: 1 } },
      ]);

      return {
        customers: customers.map((c: any) => ({
          ...c.customer,
          distance: c.distance,
          bookingCount: c.bookingCount,
          lastBooking: c.lastBooking,
        })),
        totalInArea: customers.length,
      };
    } catch (error) {
      logger.error("Error getting nearby customers", {
        error,
        vendorId,
        radius,
      });
      throw error;
    }
  }

  /**
   * Get popular areas for business expansion analysis
   */
  static async getPopularAreas(serviceCategory?: string): Promise<{
    cities: Array<{
      city: string;
      state: string;
      bookingCount: number;
      revenue: number;
      vendorCount: number;
      averageRating: number;
      coordinates?: GeoLocation;
    }>;
  }> {
    try {
      await connectDB();

      const Booking = (await import("../models/Booking")).default;
      const Vendor = (await import("../models/Vendor")).default;

      // First try with completed bookings
      let matchFilter: any = {
        status: "completed",
      };

      if (serviceCategory) {
        matchFilter["service.category"] = serviceCategory;
      }

      let areas = await Booking.aggregate([
        { $match: matchFilter },
        {
          $lookup: {
            from: "vendors",
            localField: "vendorId",
            foreignField: "_id",
            as: "vendor",
          },
        },
        { $unwind: { path: "$vendor", preserveNullAndEmptyArrays: true } },
        {
          $group: {
            _id: {
              city: "$vendor.businessAddress.city",
              state: "$vendor.businessAddress.state",
            },
            bookingCount: { $sum: 1 },
            revenue: { $sum: "$totalPrice" },
            vendors: { $addToSet: "$vendorId" },
            ratings: { $push: "$rating" },
          },
        },
        {
          $addFields: {
            vendorCount: { $size: "$vendors" },
            averageRating: { $avg: "$ratings" },
          },
        },
        {
          $project: {
            city: "$_id.city",
            state: "$_id.state",
            bookingCount: 1,
            revenue: 1,
            vendorCount: 1,
            averageRating: { $round: ["$averageRating", 1] },
          },
        },
        {
          $match: {
            city: { $ne: null, $exists: true },
          },
        },
        { $sort: { revenue: -1 } },
        { $limit: 20 },
      ]);

      // If no completed bookings found, try with ALL bookings
      if (areas.length === 0) {
        logger.info("No completed bookings found, trying all bookings");
        
        areas = await Booking.aggregate([
          { $match: {} }, // Match all bookings
          {
            $lookup: {
              from: "vendors",
              localField: "vendorId",
              foreignField: "_id",
              as: "vendor",
            },
          },
          { $unwind: { path: "$vendor", preserveNullAndEmptyArrays: true } },
          {
            $group: {
              _id: {
                city: "$vendor.businessAddress.city",
                state: "$vendor.businessAddress.state",
              },
              bookingCount: { $sum: 1 },
              revenue: { $sum: "$totalPrice" },
              vendors: { $addToSet: "$vendorId" },
              ratings: { $push: "$rating" },
            },
          },
          {
            $addFields: {
              vendorCount: { $size: "$vendors" },
              averageRating: { $avg: "$ratings" },
            },
          },
          {
            $project: {
              city: "$_id.city",
              state: "$_id.state",
              bookingCount: 1,
              revenue: 1,
              vendorCount: 1,
              averageRating: { $round: ["$averageRating", 1] },
            },
          },
          {
            $match: {
              city: { $ne: null, $exists: true },
            },
          },
          { $sort: { revenue: -1 } },
          { $limit: 20 },
        ]);
      }

      // If still no data, generate from vendor locations
      if (areas.length === 0) {
        logger.info("No bookings found, generating data from vendor locations");
        
        const vendors = await Vendor.find({ status: "approved" })
          .select("businessAddress.city businessAddress.state")
          .limit(20);

        // Group vendors by city
        const cityMap = new Map();
        vendors.forEach((vendor: any) => {
          const city = vendor.businessAddress?.city;
          const state = vendor.businessAddress?.state;
          if (city && state) {
            const key = `${city},${state}`;
            if (!cityMap.has(key)) {
              cityMap.set(key, { city, state, vendorCount: 0 });
            }
            cityMap.get(key).vendorCount++;
          }
        });

        areas = Array.from(cityMap.values()).map((area: any) => ({
          city: area.city,
          state: area.state,
          bookingCount: 0,
          revenue: 0,
          vendorCount: area.vendorCount,
          averageRating: 0,
        }));
      }

      return {
        cities: areas
          .filter((area: any) => area.city)
          .map((area: any) => ({
            city: area.city,
            state: area.state,
            bookingCount: area.bookingCount || 0,
            revenue: area.revenue || 0,
            vendorCount: area.vendorCount || 0,
            averageRating: area.averageRating || 0,
          })),
      };
    } catch (error) {
      logger.error("Error getting popular areas", { error, serviceCategory });
      throw error;
    }
  }
}
