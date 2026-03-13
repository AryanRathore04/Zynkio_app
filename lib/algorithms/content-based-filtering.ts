/**
 * ═══════════════════════════════════════════════════════════════════════════════
 * CONTENT-BASED FILTERING ENGINE
 * ═══════════════════════════════════════════════════════════════════════════════
 *
 * Recommends vendors/services based on attribute similarity to items the user
 * has previously engaged with. Computes cosine similarity across feature vectors
 * including: category, price range, rating, location, service type.
 *
 * Comparable to: Amazon's "Customers who viewed this also viewed"
 * ═══════════════════════════════════════════════════════════════════════════════
 */

import { connectDB } from "@/lib/mongodb";
import { serverLogger as logger } from "@/lib/logger";
import mongoose from "mongoose";

// ─── Types ──────────────────────────────────────────────────────────────────────

export interface FeatureVector {
  categories: Record<string, number>;   // category → affinity score (0–1)
  priceRange: { min: number; max: number; avg: number };
  ratingPreference: number;             // 0–5 preferred rating
  locationAffinity: Record<string, number>; // city → affinity
  serviceTypePreference: Record<string, number>; // home/in_store/both → affinity
  durationPreference: { min: number; max: number; avg: number };
}

export interface SimilarityResult {
  vendorId: string;
  businessName: string;
  similarityScore: number;  // 0–1
  matchedFeatures: string[];
  profileImage?: string;
  rating: number;
  reviewCount: number;
  city?: string;
  services: Array<{
    id: string;
    name: string;
    price: number;
    category: string;
  }>;
  priceRange: { min: number; max: number };
}

// ─── Content-Based Filtering Engine ─────────────────────────────────────────────

export class ContentBasedFilter {
  /**
   * Build a user's feature vector from their behavioral history
   */
  static async buildUserFeatureVector(userId: string): Promise<FeatureVector> {
    try {
      await connectDB();
      const UserActivity = (await import("@/models/UserActivity")).default;
      const Booking = (await import("@/models/Booking")).default;
      const Service = (await import("@/models/Service")).default;

      // Gather signals from activity and bookings
      const [activities, bookings] = await Promise.all([
        UserActivity.find({
          userId,
          activityType: { $in: ['store_view', 'service_view', 'booking_created', 'booking_completed', 'favorite_added'] },
        })
          .sort({ createdAt: -1 })
          .limit(200)
          .lean(),
        Booking.find({
          customerId: userId,
          status: { $in: ['completed', 'confirmed'] },
        })
          .sort({ datetime: -1 })
          .limit(100)
          .lean(),
      ]);

      // Collect service IDs from bookings
      const bookedServiceIds = bookings.map((b: any) => b.serviceId).filter(Boolean);
      const bookedServices = bookedServiceIds.length > 0
        ? await Service.find({ _id: { $in: bookedServiceIds } }).select('category price duration').lean()
        : [];

      // Category affinity (weight: booking > favorite > view)
      const categoryScores: Record<string, number> = {};
      const locationScores: Record<string, number> = {};
      const serviceTypeScores: Record<string, number> = {};
      const prices: number[] = [];
      const durations: number[] = [];
      const ratings: number[] = [];

      // From bookings (highest weight = 3)
      for (const service of bookedServices) {
        const cat = (service as any).category?.toLowerCase();
        if (cat) categoryScores[cat] = (categoryScores[cat] || 0) + 3;
        if ((service as any).price) prices.push((service as any).price);
        if ((service as any).duration) durations.push((service as any).duration);
      }

      // From activities
      for (const activity of activities) {
        const act = activity as any;
        const weight = act.activityType === 'booking_completed' ? 3
          : act.activityType === 'booking_created' ? 2.5
          : act.activityType === 'favorite_added' ? 2
          : act.activityType === 'service_view' ? 1
          : 0.5;

        // Category from service data
        if (act.serviceData?.category) {
          const cat = act.serviceData.category.toLowerCase();
          categoryScores[cat] = (categoryScores[cat] || 0) + weight;
        }

        // Location
        if (act.location?.city) {
          const city = act.location.city.toLowerCase();
          locationScores[city] = (locationScores[city] || 0) + weight;
        }

        // Service type
        if (act.serviceData?.serviceType) {
          const st = act.serviceData.serviceType;
          serviceTypeScores[st] = (serviceTypeScores[st] || 0) + weight;
        }

        // Price and rating
        if (act.serviceData?.price) prices.push(act.serviceData.price);
      }

      // Normalize category scores to 0-1
      const maxCatScore = Math.max(...Object.values(categoryScores), 1);
      const normalizedCategories: Record<string, number> = {};
      for (const [cat, score] of Object.entries(categoryScores)) {
        normalizedCategories[cat] = Math.round((score / maxCatScore) * 100) / 100;
      }

      // Normalize location scores
      const maxLocScore = Math.max(...Object.values(locationScores), 1);
      const normalizedLocations: Record<string, number> = {};
      for (const [loc, score] of Object.entries(locationScores)) {
        normalizedLocations[loc] = Math.round((score / maxLocScore) * 100) / 100;
      }

      // Normalize service type scores
      const maxStScore = Math.max(...Object.values(serviceTypeScores), 1);
      const normalizedServiceTypes: Record<string, number> = {};
      for (const [st, score] of Object.entries(serviceTypeScores)) {
        normalizedServiceTypes[st] = Math.round((score / maxStScore) * 100) / 100;
      }

      return {
        categories: normalizedCategories,
        priceRange: {
          min: prices.length ? Math.min(...prices) : 0,
          max: prices.length ? Math.max(...prices) : 10000,
          avg: prices.length ? prices.reduce((a, b) => a + b, 0) / prices.length : 500,
        },
        ratingPreference: ratings.length
          ? ratings.reduce((a, b) => a + b, 0) / ratings.length
          : 4.0,
        locationAffinity: normalizedLocations,
        serviceTypePreference: normalizedServiceTypes,
        durationPreference: {
          min: durations.length ? Math.min(...durations) : 15,
          max: durations.length ? Math.max(...durations) : 120,
          avg: durations.length ? durations.reduce((a, b) => a + b, 0) / durations.length : 60,
        },
      };
    } catch (error) {
      logger.error("Error building user feature vector", { error, userId });
      return {
        categories: {},
        priceRange: { min: 0, max: 10000, avg: 500 },
        ratingPreference: 4.0,
        locationAffinity: {},
        serviceTypePreference: {},
        durationPreference: { min: 15, max: 120, avg: 60 },
      };
    }
  }

  /**
   * Build a vendor's feature vector from their services and profile
   */
  static buildVendorFeatureVector(vendor: any, services: any[]): FeatureVector {
    const categories: Record<string, number> = {};
    const prices: number[] = [];
    const durations: number[] = [];

    for (const s of services) {
      const cat = s.category?.toLowerCase();
      if (cat) categories[cat] = (categories[cat] || 0) + 1;
      if (s.price) prices.push(s.price);
      if (s.duration) durations.push(s.duration);
    }

    // Normalize categories
    const maxCat = Math.max(...Object.values(categories), 1);
    for (const cat of Object.keys(categories)) {
      categories[cat] = categories[cat] / maxCat;
    }

    const locationAffinity: Record<string, number> = {};
    if (vendor.businessAddress?.city) {
      locationAffinity[vendor.businessAddress.city.toLowerCase()] = 1.0;
    }

    const serviceTypePreference: Record<string, number> = {};
    if (vendor.serviceType) {
      serviceTypePreference[vendor.serviceType] = 1.0;
    }

    return {
      categories,
      priceRange: {
        min: prices.length ? Math.min(...prices) : 0,
        max: prices.length ? Math.max(...prices) : 0,
        avg: prices.length ? prices.reduce((a, b) => a + b, 0) / prices.length : 0,
      },
      ratingPreference: vendor.rating || vendor.averageRating || 0,
      locationAffinity,
      serviceTypePreference,
      durationPreference: {
        min: durations.length ? Math.min(...durations) : 0,
        max: durations.length ? Math.max(...durations) : 0,
        avg: durations.length ? durations.reduce((a, b) => a + b, 0) / durations.length : 0,
      },
    };
  }

  /**
   * Compute cosine similarity between two feature vectors
   */
  static computeSimilarity(userVector: FeatureVector, vendorVector: FeatureVector): {
    score: number;
    matchedFeatures: string[];
  } {
    let totalScore = 0;
    let totalWeight = 0;
    const matchedFeatures: string[] = [];

    // 1. Category similarity (35% weight)
    const categorySim = this.cosineSimilarityMaps(userVector.categories, vendorVector.categories);
    totalScore += categorySim * 0.35;
    totalWeight += 0.35;
    if (categorySim > 0.3) {
      const overlapping = Object.keys(userVector.categories)
        .filter((c) => vendorVector.categories[c] > 0);
      if (overlapping.length > 0) {
        matchedFeatures.push(`Offers your preferred: ${overlapping.slice(0, 2).join(', ')}`);
      }
    }

    // 2. Price similarity (25% weight)
    const priceSim = this.priceRangeSimilarity(userVector.priceRange, vendorVector.priceRange);
    totalScore += priceSim * 0.25;
    totalWeight += 0.25;
    if (priceSim > 0.5) {
      matchedFeatures.push('Matches your budget range');
    }

    // 3. Rating similarity (15% weight)
    const ratingDiff = Math.abs(userVector.ratingPreference - vendorVector.ratingPreference);
    const ratingSim = Math.max(0, 1 - ratingDiff / 5);
    totalScore += ratingSim * 0.15;
    totalWeight += 0.15;
    if (vendorVector.ratingPreference >= 4.0) {
      matchedFeatures.push(`Highly rated (${vendorVector.ratingPreference.toFixed(1)}★)`);
    }

    // 4. Location similarity (15% weight)
    const locationSim = this.cosineSimilarityMaps(userVector.locationAffinity, vendorVector.locationAffinity);
    totalScore += locationSim * 0.15;
    totalWeight += 0.15;
    if (locationSim > 0.5) {
      matchedFeatures.push('In your preferred area');
    }

    // 5. Service type similarity (10% weight)
    const stSim = this.cosineSimilarityMaps(userVector.serviceTypePreference, vendorVector.serviceTypePreference);
    totalScore += stSim * 0.10;
    totalWeight += 0.10;

    const finalScore = totalWeight > 0 ? totalScore / totalWeight : 0;

    return {
      score: Math.round(finalScore * 1000) / 1000,
      matchedFeatures,
    };
  }

  /**
   * Get content-based recommendations for a user
   */
  static async getRecommendations(
    userId: string,
    options: {
      limit?: number;
      excludeVendorIds?: string[];
      location?: { latitude: number; longitude: number };
      maxDistanceKm?: number;
    } = {},
  ): Promise<SimilarityResult[]> {
    const { limit = 10, excludeVendorIds = [], maxDistanceKm = 50 } = options;

    try {
      await connectDB();
      const Vendor = (await import("@/models/Vendor")).default;
      const Service = (await import("@/models/Service")).default;

      // Build user feature vector
      const userVector = await this.buildUserFeatureVector(userId);

      // If user has no history, return empty
      if (Object.keys(userVector.categories).length === 0) {
        return [];
      }

      // Get candidate vendors
      const vendorQuery: any = { status: 'approved' };
      if (excludeVendorIds.length > 0) {
        vendorQuery._id = {
          $nin: excludeVendorIds.map((id) => {
            try { return new mongoose.Types.ObjectId(id); }
            catch { return id; }
          }),
        };
      }

      const vendors = await Vendor.find(vendorQuery)
        .select('businessName profileImage rating ratingCount businessAddress serviceType averageRating totalBookings')
        .limit(100)
        .lean();

      if (vendors.length === 0) return [];

      const vendorIds = vendors.map((v: any) => v._id.toString());
      const services = await Service.find({
        vendorId: { $in: vendorIds },
        isActive: true,
      })
        .select('vendorId name price category duration')
        .lean();

      // Group services by vendor
      const servicesByVendor: Record<string, any[]> = {};
      for (const s of services) {
        const vid = (s as any).vendorId?.toString();
        if (vid) {
          if (!servicesByVendor[vid]) servicesByVendor[vid] = [];
          servicesByVendor[vid].push(s);
        }
      }

      // Score each vendor
      const results: SimilarityResult[] = [];
      for (const vendor of vendors) {
        const vid = (vendor as any)._id.toString();
        const vendorServices = servicesByVendor[vid] || [];
        if (vendorServices.length === 0) continue;

        const vendorVector = this.buildVendorFeatureVector(vendor, vendorServices);
        const { score, matchedFeatures } = this.computeSimilarity(userVector, vendorVector);

        if (score < 0.15) continue; // Skip very low similarity

        const prices = vendorServices.map((s: any) => s.price).filter(Boolean);

        results.push({
          vendorId: vid,
          businessName: (vendor as any).businessName,
          similarityScore: score,
          matchedFeatures: matchedFeatures.length > 0 ? matchedFeatures : ['Similar to your interests'],
          profileImage: (vendor as any).profileImage,
          rating: (vendor as any).rating || (vendor as any).averageRating || 0,
          reviewCount: (vendor as any).ratingCount || 0,
          city: (vendor as any).businessAddress?.city,
          services: vendorServices.slice(0, 3).map((s: any) => ({
            id: s._id.toString(),
            name: s.name,
            price: s.price,
            category: s.category,
          })),
          priceRange: {
            min: prices.length ? Math.min(...prices) : 0,
            max: prices.length ? Math.max(...prices) : 0,
          },
        });
      }

      return results
        .sort((a, b) => b.similarityScore - a.similarityScore)
        .slice(0, limit);
    } catch (error) {
      logger.error("Error getting content-based recommendations", { error, userId });
      return [];
    }
  }

  /**
   * Find vendors similar to a given vendor (for "Similar salons" section)
   */
  static async getSimilarVendors(
    vendorId: string,
    limit: number = 6,
  ): Promise<SimilarityResult[]> {
    try {
      await connectDB();
      const Vendor = (await import("@/models/Vendor")).default;
      const Service = (await import("@/models/Service")).default;

      // Get the target vendor and its services
      const targetVendor = await Vendor.findById(vendorId)
        .select('businessName profileImage rating ratingCount businessAddress serviceType averageRating')
        .lean();
      if (!targetVendor) return [];

      const targetServices = await Service.find({ vendorId, isActive: true })
        .select('name price category duration')
        .lean();

      const targetVector = this.buildVendorFeatureVector(targetVendor, targetServices);

      // Get candidate vendors (same city preferred)
      const city = (targetVendor as any).businessAddress?.city;
      const query: any = {
        status: 'approved',
        _id: { $ne: new mongoose.Types.ObjectId(vendorId) },
      };
      if (city) {
        const escapedCity = city.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        query['businessAddress.city'] = { $regex: new RegExp(escapedCity, 'i') };
      }

      const candidates = await Vendor.find(query)
        .select('businessName profileImage rating ratingCount businessAddress serviceType averageRating')
        .limit(50)
        .lean();

      const candidateIds = candidates.map((v: any) => v._id.toString());
      const allServices = await Service.find({
        vendorId: { $in: candidateIds },
        isActive: true,
      })
        .select('vendorId name price category duration')
        .lean();

      const servicesByVendor: Record<string, any[]> = {};
      for (const s of allServices) {
        const vid = (s as any).vendorId?.toString();
        if (vid) {
          if (!servicesByVendor[vid]) servicesByVendor[vid] = [];
          servicesByVendor[vid].push(s);
        }
      }

      const results: SimilarityResult[] = [];
      for (const candidate of candidates) {
        const vid = (candidate as any)._id.toString();
        const vendorServices = servicesByVendor[vid] || [];
        if (vendorServices.length === 0) continue;

        const candidateVector = this.buildVendorFeatureVector(candidate, vendorServices);
        const { score, matchedFeatures } = this.computeSimilarity(targetVector, candidateVector);

        if (score < 0.2) continue;

        const prices = vendorServices.map((s: any) => s.price).filter(Boolean);
        results.push({
          vendorId: vid,
          businessName: (candidate as any).businessName,
          similarityScore: score,
          matchedFeatures,
          profileImage: (candidate as any).profileImage,
          rating: (candidate as any).rating || (candidate as any).averageRating || 0,
          reviewCount: (candidate as any).ratingCount || 0,
          city: (candidate as any).businessAddress?.city,
          services: vendorServices.slice(0, 3).map((s: any) => ({
            id: s._id.toString(),
            name: s.name,
            price: s.price,
            category: s.category,
          })),
          priceRange: {
            min: prices.length ? Math.min(...prices) : 0,
            max: prices.length ? Math.max(...prices) : 0,
          },
        });
      }

      return results
        .sort((a, b) => b.similarityScore - a.similarityScore)
        .slice(0, limit);
    } catch (error) {
      logger.error("Error getting similar vendors", { error, vendorId });
      return [];
    }
  }

  // ─── Helpers ────────────────────────────────────────────────────────────────

  /**
   * Cosine similarity between two sparse maps
   */
  private static cosineSimilarityMaps(
    a: Record<string, number>,
    b: Record<string, number>,
  ): number {
    const allKeys = new Set([...Object.keys(a), ...Object.keys(b)]);
    if (allKeys.size === 0) return 0;

    let dotProduct = 0;
    let normA = 0;
    let normB = 0;

    for (const key of allKeys) {
      const va = a[key] || 0;
      const vb = b[key] || 0;
      dotProduct += va * vb;
      normA += va * va;
      normB += vb * vb;
    }

    const denominator = Math.sqrt(normA) * Math.sqrt(normB);
    return denominator === 0 ? 0 : dotProduct / denominator;
  }

  /**
   * Price range similarity using overlap ratio
   */
  private static priceRangeSimilarity(
    userRange: { min: number; max: number; avg: number },
    vendorRange: { min: number; max: number; avg: number },
  ): number {
    if (userRange.avg === 0 || vendorRange.avg === 0) return 0.5;

    // Use average price ratio for similarity
    const ratio = vendorRange.avg / userRange.avg;
    // Best fit when ratio ~ 1, acceptable up to 2x
    if (ratio >= 0.5 && ratio <= 2.0) {
      return 1 - Math.abs(1 - ratio);
    }
    return Math.max(0, 0.5 - Math.abs(1 - ratio) * 0.25);
  }
}

export default ContentBasedFilter;
