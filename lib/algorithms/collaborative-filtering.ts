/**
 * ═══════════════════════════════════════════════════════════════════════════════
 * ENHANCED COLLABORATIVE FILTERING ENGINE
 * ═══════════════════════════════════════════════════════════════════════════════
 *
 * Multi-method collaborative filtering:
 *   1. User-User CF: Find similar users by booking overlap → recommend what they booked
 *   2. Item-Item CF: Services co-booked together → cross-sell recommendations
 *   3. Session-Based CF: Users in same session patterns → immediate recommendations
 *
 * Comparable to: "Users who booked X also booked Y" (Amazon-style)
 * ═══════════════════════════════════════════════════════════════════════════════
 */

import { connectDB } from "@/lib/mongodb";
import { serverLogger as logger } from "@/lib/logger";
import mongoose from "mongoose";

// ─── Types ──────────────────────────────────────────────────────────────────────

export interface CollaborativeRecommendation {
  vendorId: string;
  businessName: string;
  profileImage?: string;
  rating: number;
  reviewCount: number;
  city?: string;
  confidence: number;           // 0–1 how confident we are in this rec
  cooccurrenceCount: number;    // How many similar users booked this
  similarUserCount: number;     // How many similar users contributed
  matchReason: string;
  services: Array<{
    id: string;
    name: string;
    price: number;
    category: string;
  }>;
  priceRange: { min: number; max: number };
}

export interface ServiceCrossRecommendation {
  serviceId: string;
  serviceName: string;
  vendorId: string;
  businessName: string;
  coBookedCount: number;
  confidence: number;
  price: number;
  category: string;
  reason: string;
}

export interface UserSimilarity {
  userId: string;
  similarityScore: number;
  commonVendors: number;
  commonCategories: number;
}

// ─── Collaborative Filtering Engine ─────────────────────────────────────────────

export class CollaborativeFilter {

  // ── User-User Collaborative Filtering ─────────────────────────────────────────

  /**
   * Find users with similar booking patterns and recommend what they booked.
   * Enhanced version with Jaccard similarity and category-weighted overlap.
   */
  static async getUserUserRecommendations(
    userId: string,
    limit: number = 8,
  ): Promise<CollaborativeRecommendation[]> {
    try {
      await connectDB();
      const Booking = (await import("@/models/Booking")).default;
      const Vendor = (await import("@/models/Vendor")).default;
      const Service = (await import("@/models/Service")).default;

      // Step 1: Get target user's booking profile
      const userBookings = await Booking.find({
        customerId: userId,
        status: { $in: ['completed', 'confirmed'] },
      })
        .select('vendorId serviceId')
        .lean();

      if (userBookings.length === 0) return [];

      const userVendorSet = new Set(userBookings.map((b: any) => b.vendorId));
      const userServiceSet = new Set(userBookings.map((b: any) => b.serviceId).filter(Boolean));
      const userVendorArray = Array.from(userVendorSet);

      // Step 2: Find similar users using Jaccard similarity on vendor overlap
      const similarUsers = await Booking.aggregate([
        {
          $match: {
            vendorId: { $in: userVendorArray },
            customerId: { $ne: userId },
            status: { $in: ['completed', 'confirmed'] },
          },
        },
        {
          $group: {
            _id: '$customerId',
            commonVendors: { $addToSet: '$vendorId' },
            commonServices: { $addToSet: '$serviceId' },
            totalBookings: { $sum: 1 },
          },
        },
        {
          $addFields: {
            commonVendorCount: { $size: '$commonVendors' },
            commonServiceCount: { $size: '$commonServices' },
          },
        },
        // Jaccard-like similarity: commonVendors / (userVendors + theirVendors - commonVendors)
        { $match: { commonVendorCount: { $gte: 2 } } }, // At least 2 common vendors
        { $sort: { commonVendorCount: -1 } },
        { $limit: 30 },
      ]);

      if (similarUsers.length === 0) return [];

      // Compute Jaccard similarity for each similar user
      const rankedUsers: UserSimilarity[] = [];
      for (const su of similarUsers) {
        // Get their total unique vendors
        const theirAllVendors = await Booking.distinct('vendorId', {
          customerId: su._id,
          status: { $in: ['completed', 'confirmed'] },
        });
        const theirVendorSet = new Set(theirAllVendors);
        const union = new Set([...userVendorSet, ...theirVendorSet]);
        const intersection = su.commonVendorCount;
        const jaccardSimilarity = intersection / union.size;

        rankedUsers.push({
          userId: su._id,
          similarityScore: jaccardSimilarity,
          commonVendors: su.commonVendorCount,
          commonCategories: 0,
        });
      }

      rankedUsers.sort((a, b) => b.similarityScore - a.similarityScore);
      const topSimilarUserIds = rankedUsers.slice(0, 15).map((u) => u.userId);

      // Step 3: Find vendors booked by similar users but NOT by target user
      const recommendations = await Booking.aggregate([
        {
          $match: {
            customerId: { $in: topSimilarUserIds },
            vendorId: { $nin: userVendorArray },
            status: { $in: ['completed', 'confirmed'] },
          },
        },
        {
          $group: {
            _id: '$vendorId',
            uniqueUsers: { $addToSet: '$customerId' },
            bookingCount: { $sum: 1 },
          },
        },
        {
          $addFields: {
            uniqueUserCount: { $size: '$uniqueUsers' },
          },
        },
        { $sort: { uniqueUserCount: -1, bookingCount: -1 } },
        { $limit: limit * 2 },
      ]);

      if (recommendations.length === 0) return [];

      // Step 4: Hydrate vendor data
      const recVendorIds = recommendations.map((r: any) => r._id);
      const [vendors, services] = await Promise.all([
        Vendor.find({
          _id: { $in: recVendorIds.map((id: string) => {
            try { return new mongoose.Types.ObjectId(id); } catch { return id; }
          }),
          },
          status: 'approved',
        })
          .select('businessName profileImage rating ratingCount businessAddress serviceType averageRating')
          .lean(),
        Service.find({
          vendorId: { $in: recVendorIds },
          isActive: true,
        })
          .select('vendorId name price category duration')
          .lean(),
      ]);

      const vendorMap = new Map(vendors.map((v: any) => [v._id.toString(), v]));
      const servicesByVendor: Record<string, any[]> = {};
      for (const s of services) {
        const vid = (s as any).vendorId?.toString();
        if (vid) {
          if (!servicesByVendor[vid]) servicesByVendor[vid] = [];
          servicesByVendor[vid].push(s);
        }
      }

      const results: CollaborativeRecommendation[] = [];
      for (const rec of recommendations) {
        const vendor = vendorMap.get(rec._id);
        if (!vendor) continue;

        const vendorServices = servicesByVendor[rec._id] || [];
        const prices = vendorServices.map((s: any) => s.price).filter(Boolean);
        const confidence = Math.min(rec.uniqueUserCount / 5, 1); // 5 users = max confidence

        results.push({
          vendorId: rec._id,
          businessName: (vendor as any).businessName,
          profileImage: (vendor as any).profileImage,
          rating: (vendor as any).rating || (vendor as any).averageRating || 0,
          reviewCount: (vendor as any).ratingCount || 0,
          city: (vendor as any).businessAddress?.city,
          confidence,
          cooccurrenceCount: rec.bookingCount,
          similarUserCount: rec.uniqueUserCount,
          matchReason: `${rec.uniqueUserCount} users with similar taste also booked here`,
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
        .sort((a, b) => b.confidence - a.confidence)
        .slice(0, limit);
    } catch (error) {
      logger.error("Error in user-user collaborative filtering", { error, userId });
      return [];
    }
  }

  // ── Item-Item Collaborative Filtering ─────────────────────────────────────────

  /**
   * Find services that are frequently co-booked with services the user has booked.
   * "Users who booked haircut also booked beard trim"
   */
  static async getItemItemRecommendations(
    userId: string,
    limit: number = 6,
  ): Promise<ServiceCrossRecommendation[]> {
    try {
      await connectDB();
      const Booking = (await import("@/models/Booking")).default;
      const Service = (await import("@/models/Service")).default;
      const Vendor = (await import("@/models/Vendor")).default;

      // Get user's booked services
      const userServiceIds = await Booking.distinct('serviceId', {
        customerId: userId,
        status: { $in: ['completed', 'confirmed'] },
        serviceId: { $exists: true, $ne: null },
      });

      if (userServiceIds.length === 0) return [];

      // Find other customers who booked the same services
      const coBookers = await Booking.aggregate([
        {
          $match: {
            serviceId: { $in: userServiceIds },
            customerId: { $ne: userId },
            status: { $in: ['completed', 'confirmed'] },
          },
        },
        {
          $group: {
            _id: '$customerId',
            commonServices: { $addToSet: '$serviceId' },
          },
        },
        {
          $addFields: {
            overlap: { $size: '$commonServices' },
          },
        },
        { $match: { overlap: { $gte: 1 } } },
        { $sort: { overlap: -1 } },
        { $limit: 50 },
      ]);

      if (coBookers.length === 0) return [];

      const coBookerIds = coBookers.map((c: any) => c._id);

      // Find services booked by co-bookers that the target user hasn't booked
      const coBookedServices = await Booking.aggregate([
        {
          $match: {
            customerId: { $in: coBookerIds },
            serviceId: { $nin: userServiceIds, $exists: true, $ne: null },
            status: { $in: ['completed', 'confirmed'] },
          },
        },
        {
          $group: {
            _id: '$serviceId',
            vendorId: { $first: '$vendorId' },
            coBookedCount: { $sum: 1 },
            uniqueUsers: { $addToSet: '$customerId' },
          },
        },
        {
          $addFields: {
            uniqueUserCount: { $size: '$uniqueUsers' },
          },
        },
        { $sort: { uniqueUserCount: -1, coBookedCount: -1 } },
        { $limit: limit * 2 },
      ]);

      if (coBookedServices.length === 0) return [];

      // Hydrate service and vendor data
      const serviceIds = coBookedServices.map((s: any) => s._id);
      const vendorIds = [...new Set(coBookedServices.map((s: any) => s.vendorId))];

      const [servicesData, vendorsData] = await Promise.all([
        Service.find({
          _id: { $in: serviceIds },
          isActive: true,
        })
          .select('name price category duration vendorId')
          .lean(),
        Vendor.find({
          _id: { $in: vendorIds.map((id: string) => {
            try { return new mongoose.Types.ObjectId(id); } catch { return id; }
          }) },
          status: 'approved',
        })
          .select('businessName')
          .lean(),
      ]);

      const serviceDataMap = new Map(servicesData.map((s: any) => [s._id.toString(), s]));
      const vendorDataMap = new Map(vendorsData.map((v: any) => [v._id.toString(), v]));

      const results: ServiceCrossRecommendation[] = [];
      for (const coBooked of coBookedServices) {
        const service = serviceDataMap.get(coBooked._id);
        const vendor = vendorDataMap.get(coBooked.vendorId);
        if (!service || !vendor) continue;

        const confidence = Math.min(coBooked.uniqueUserCount / 10, 1);

        results.push({
          serviceId: coBooked._id,
          serviceName: (service as any).name,
          vendorId: coBooked.vendorId,
          businessName: (vendor as any).businessName,
          coBookedCount: coBooked.coBookedCount,
          confidence,
          price: (service as any).price || 0,
          category: (service as any).category || '',
          reason: `${coBooked.uniqueUserCount} customers who booked your services also booked this`,
        });
      }

      return results
        .sort((a, b) => b.confidence - a.confidence)
        .slice(0, limit);
    } catch (error) {
      logger.error("Error in item-item collaborative filtering", { error, userId });
      return [];
    }
  }

  // ── Session-Based Recommendations ─────────────────────────────────────────────

  /**
   * Recommend based on what other users viewed in the same browsing session pattern.
   * Users who viewed salon A then B → recommend B to those viewing A.
   */
  static async getSessionBasedRecommendations(
    userId: string,
    currentVendorId: string,
    limit: number = 4,
  ): Promise<CollaborativeRecommendation[]> {
    try {
      await connectDB();
      const UserActivity = (await import("@/models/UserActivity")).default;
      const Vendor = (await import("@/models/Vendor")).default;
      const Service = (await import("@/models/Service")).default;

      // Find sessions that included viewing the current vendor
      const sessionsWithVendor = await UserActivity.aggregate([
        {
          $match: {
            activityType: 'store_view',
            targetType: 'vendor',
            targetId: currentVendorId,
            userId: { $ne: userId },
          },
        },
        { $project: { sessionId: 1 } },
        { $limit: 100 },
      ]);

      const sessionIds = sessionsWithVendor
        .map((s: any) => s.sessionId)
        .filter(Boolean);

      if (sessionIds.length === 0) return [];

      // Find other vendors viewed in those sessions
      const coViewed = await UserActivity.aggregate([
        {
          $match: {
            sessionId: { $in: sessionIds },
            activityType: 'store_view',
            targetType: 'vendor',
            targetId: { $nin: [currentVendorId, null], $exists: true },
          },
        },
        {
          $group: {
            _id: '$targetId',
            sessionCount: { $addToSet: '$sessionId' },
            viewCount: { $sum: 1 },
          },
        },
        {
          $addFields: {
            uniqueSessions: { $size: '$sessionCount' },
          },
        },
        { $sort: { uniqueSessions: -1 } },
        { $limit: limit * 2 },
      ]);

      if (coViewed.length === 0) return [];

      // Hydrate vendor data
      const vendorIds = coViewed.map((c: any) => c._id);
      const [vendors, services] = await Promise.all([
        Vendor.find({
          _id: { $in: vendorIds.map((id: string) => {
            try { return new mongoose.Types.ObjectId(id); } catch { return id; }
          }) },
          status: 'approved',
        })
          .select('businessName profileImage rating ratingCount businessAddress serviceType averageRating')
          .lean(),
        Service.find({
          vendorId: { $in: vendorIds },
          isActive: true,
        })
          .select('vendorId name price category')
          .lean(),
      ]);

      const vendorMap = new Map(vendors.map((v: any) => [v._id.toString(), v]));
      const servicesByVendor: Record<string, any[]> = {};
      for (const s of services) {
        const vid = (s as any).vendorId?.toString();
        if (vid) {
          if (!servicesByVendor[vid]) servicesByVendor[vid] = [];
          servicesByVendor[vid].push(s);
        }
      }

      const results: CollaborativeRecommendation[] = [];
      for (const cv of coViewed) {
        const vendor = vendorMap.get(cv._id);
        if (!vendor) continue;

        const vendorServices = servicesByVendor[cv._id] || [];
        const prices = vendorServices.map((s: any) => s.price).filter(Boolean);
        const confidence = Math.min(cv.uniqueSessions / 8, 1);

        results.push({
          vendorId: cv._id,
          businessName: (vendor as any).businessName,
          profileImage: (vendor as any).profileImage,
          rating: (vendor as any).rating || (vendor as any).averageRating || 0,
          reviewCount: (vendor as any).ratingCount || 0,
          city: (vendor as any).businessAddress?.city,
          confidence,
          cooccurrenceCount: cv.viewCount,
          similarUserCount: cv.uniqueSessions,
          matchReason: `Also viewed by ${cv.uniqueSessions} others browsing this salon`,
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
        .sort((a, b) => b.confidence - a.confidence)
        .slice(0, limit);
    } catch (error) {
      logger.error("Error in session-based recommendations", { error, userId });
      return [];
    }
  }
}

export default CollaborativeFilter;
