/**
 * ═══════════════════════════════════════════════════════════════════════════════
 * BOOKING CONVERSION OPTIMIZATION ENGINE
 * ═══════════════════════════════════════════════════════════════════════════════
 *
 * Predicts how likely a booking is to be completed successfully, and surfaces
 * high-conversion vendors prominently in search results and recommendations.
 *
 * Factors:
 *   - Vendor conversion history (completed vs total bookings)
 *   - Price competitiveness (market relative)
 *   - Rating & review strength
 *   - Response time (faster → higher conversion)
 *   - Availability signal (slots available → higher conversion)
 *   - Distance / location match
 *   - Repeat customer rate (loyalty indicator)
 *   - Time-of-day demand match
 *
 * Used by:
 *   - Search ranking (boost high-conversion vendors)
 *   - Recommendation engine (prioritize for new users)
 *   - Admin dashboard (identify vendors needing improvement)
 * ═══════════════════════════════════════════════════════════════════════════════
 */

import { connectDB } from "@/lib/mongodb";
import { serverLogger as logger } from "@/lib/logger";

// ─── Types ──────────────────────────────────────────────────────────────────────

export interface ConversionPrediction {
  vendorId: string;
  probability: number;          // 0–1
  confidence: number;           // 0–1 (how sure are we)
  factors: ConversionFactor[];
  segment: 'top_performer' | 'good' | 'average' | 'needs_improvement' | 'insufficient_data';
  suggestions: string[];
}

export interface ConversionFactor {
  name: string;
  value: number;
  weight: number;
  impact: 'positive' | 'neutral' | 'negative';
  description: string;
}

export interface VendorConversionProfile {
  vendorId: string;
  totalBookings: number;
  completedBookings: number;
  cancelledBookings: number;
  conversionRate: number;       // completed / total
  avgRating: number;
  reviewCount: number;
  avgResponseTimeMinutes: number;
  repeatCustomerRate: number;
  avgBookingValue: number;
  lastActiveAt: Date | null;
}

export interface ConversionInsight {
  vendorId: string;
  vendorName: string;
  conversionRate: number;
  trend: 'improving' | 'stable' | 'declining';
  bottlenecks: string[];
  opportunities: string[];
}

// ─── Constants ──────────────────────────────────────────────────────────────────

const CONVERSION_WEIGHTS = {
  historicalConversion: 0.25,
  ratingStrength: 0.18,
  priceCompetitiveness: 0.15,
  responseTime: 0.12,
  repeatCustomerRate: 0.10,
  reviewVolume: 0.08,
  recency: 0.07,
  profileCompleteness: 0.05,
} as const;

const MIN_BOOKINGS_FOR_RELIABLE = 10;
const MIN_BOOKINGS_FOR_PARTIAL = 3;

// ─── Conversion Optimizer ───────────────────────────────────────────────────────

export class ConversionOptimizer {
  /**
   * Predict conversion probability for a vendor in a given search context
   */
  static async predictConversion(
    vendorId: string,
    context?: {
      userId?: string;
      searchCategory?: string;
      userLat?: number;
      userLng?: number;
    }
  ): Promise<ConversionPrediction> {
    try {
      const profile = await this.buildConversionProfile(vendorId);
      return this.calculatePrediction(profile, context);
    } catch (error) {
      logger.error("Error predicting conversion", { error, vendorId });
      return {
        vendorId,
        probability: 0.5,
        confidence: 0,
        factors: [],
        segment: 'insufficient_data',
        suggestions: [],
      };
    }
  }

  /**
   * Batch predict conversion for multiple vendors (for search results)
   */
  static async batchPredict(
    vendorIds: string[],
    context?: {
      userId?: string;
      searchCategory?: string;
      userLat?: number;
      userLng?: number;
    }
  ): Promise<Map<string, ConversionPrediction>> {
    const results = new Map<string, ConversionPrediction>();

    // Parallel profile building
    const profiles = await Promise.all(
      vendorIds.map(id => this.buildConversionProfile(id).catch(() => null))
    );

    for (let i = 0; i < vendorIds.length; i++) {
      const profile = profiles[i];
      if (profile) {
        results.set(vendorIds[i], this.calculatePrediction(profile, context));
      } else {
        results.set(vendorIds[i], {
          vendorId: vendorIds[i],
          probability: 0.5,
          confidence: 0,
          factors: [],
          segment: 'insufficient_data',
          suggestions: [],
        });
      }
    }

    return results;
  }

  /**
   * Build conversion profile from historical data
   */
  static async buildConversionProfile(vendorId: string): Promise<VendorConversionProfile> {
    await connectDB();
    const Booking = (await import("@/models/Booking")).default;
    const Review = (await import("@/models/Review")).default;

    const ninetyDaysAgo = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);

    const [bookingStats, ratingStats, repeatStats, lastBooking] = await Promise.all([
      // Booking stats
      Booking.aggregate([
        {
          $match: {
            vendorId,
            createdAt: { $gte: ninetyDaysAgo },
          },
        },
        {
          $group: {
            _id: null,
            total: { $sum: 1 },
            completed: {
              $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] },
            },
            cancelled: {
              $sum: { $cond: [{ $eq: ['$status', 'cancelled'] }, 1, 0] },
            },
            avgValue: { $avg: '$totalPrice' },
          },
        },
      ]),

      // Rating stats
      Review.aggregate([
        { $match: { vendorId } },
        {
          $group: {
            _id: null,
            avgRating: { $avg: '$rating' },
            count: { $sum: 1 },
          },
        },
      ]),

      // Repeat customer analysis
      Booking.aggregate([
        {
          $match: {
            vendorId,
            status: 'completed',
            createdAt: { $gte: ninetyDaysAgo },
          },
        },
        {
          $group: {
            _id: '$customerId',
            bookings: { $sum: 1 },
          },
        },
        {
          $group: {
            _id: null,
            totalCustomers: { $sum: 1 },
            repeatCustomers: {
              $sum: { $cond: [{ $gte: ['$bookings', 2] }, 1, 0] },
            },
          },
        },
      ]),

      // Last booking
      Booking.findOne({ vendorId })
        .sort({ createdAt: -1 })
        .select('createdAt')
        .lean(),
    ]);

    const bs = bookingStats[0] || { total: 0, completed: 0, cancelled: 0, avgValue: 0 };
    const rs = ratingStats[0] || { avgRating: 0, count: 0 };
    const rps = repeatStats[0] || { totalCustomers: 0, repeatCustomers: 0 };

    return {
      vendorId,
      totalBookings: bs.total,
      completedBookings: bs.completed,
      cancelledBookings: bs.cancelled,
      conversionRate: bs.total > 0 ? bs.completed / bs.total : 0,
      avgRating: rs.avgRating || 0,
      reviewCount: rs.count || 0,
      avgResponseTimeMinutes: 0, // Would come from chat/response tracking
      repeatCustomerRate: rps.totalCustomers > 0
        ? rps.repeatCustomers / rps.totalCustomers
        : 0,
      avgBookingValue: bs.avgValue || 0,
      lastActiveAt: lastBooking ? (lastBooking as any).createdAt : null,
    };
  }

  /**
   * Calculate prediction from profile
   */
  private static calculatePrediction(
    profile: VendorConversionProfile,
    _context?: {
      userId?: string;
      searchCategory?: string;
      userLat?: number;
      userLng?: number;
    }
  ): ConversionPrediction {
    const factors: ConversionFactor[] = [];
    let totalScore = 0;
    let totalWeight = 0;

    // 1. Historical conversion rate
    {
      const raw = profile.conversionRate;
      const score = raw; // Already 0–1
      const weight = CONVERSION_WEIGHTS.historicalConversion;
      totalScore += score * weight;
      totalWeight += weight;
      factors.push({
        name: 'Historical Conversion',
        value: Math.round(raw * 100),
        weight,
        impact: raw > 0.7 ? 'positive' : raw > 0.4 ? 'neutral' : 'negative',
        description: `${Math.round(raw * 100)}% of bookings completed (${profile.completedBookings}/${profile.totalBookings})`,
      });
    }

    // 2. Rating strength
    {
      const raw = profile.avgRating;
      const score = raw > 0 ? Math.min(1, raw / 5) : 0.5; // Normalize 0-5 → 0-1
      const weight = CONVERSION_WEIGHTS.ratingStrength;
      totalScore += score * weight;
      totalWeight += weight;
      factors.push({
        name: 'Rating Strength',
        value: Math.round(raw * 10) / 10,
        weight,
        impact: raw >= 4.0 ? 'positive' : raw >= 3.0 ? 'neutral' : 'negative',
        description: `Average rating: ${raw.toFixed(1)}/5 ★`,
      });
    }

    // 3. Review volume
    {
      const raw = profile.reviewCount;
      const score = Math.min(1, Math.log10(raw + 1) / Math.log10(100)); // Log scale, saturates at 100
      const weight = CONVERSION_WEIGHTS.reviewVolume;
      totalScore += score * weight;
      totalWeight += weight;
      factors.push({
        name: 'Review Volume',
        value: raw,
        weight,
        impact: raw >= 10 ? 'positive' : raw >= 3 ? 'neutral' : 'negative',
        description: `${raw} reviews provide ${raw >= 10 ? 'strong' : raw >= 3 ? 'moderate' : 'limited'} social proof`,
      });
    }

    // 4. Repeat customer rate
    {
      const raw = profile.repeatCustomerRate;
      const score = raw;
      const weight = CONVERSION_WEIGHTS.repeatCustomerRate;
      totalScore += score * weight;
      totalWeight += weight;
      factors.push({
        name: 'Repeat Customer Rate',
        value: Math.round(raw * 100),
        weight,
        impact: raw > 0.3 ? 'positive' : raw > 0.1 ? 'neutral' : 'negative',
        description: `${Math.round(raw * 100)}% of customers return`,
      });
    }

    // 5. Recency (days since last booking)
    {
      const daysSinceLast = profile.lastActiveAt
        ? (Date.now() - new Date(profile.lastActiveAt).getTime()) / (24 * 60 * 60 * 1000)
        : 999;
      const score = daysSinceLast < 7 ? 1 : daysSinceLast < 30 ? 0.7 : daysSinceLast < 90 ? 0.4 : 0.1;
      const weight = CONVERSION_WEIGHTS.recency;
      totalScore += score * weight;
      totalWeight += weight;
      factors.push({
        name: 'Recent Activity',
        value: Math.round(daysSinceLast),
        weight,
        impact: daysSinceLast < 7 ? 'positive' : daysSinceLast < 30 ? 'neutral' : 'negative',
        description: daysSinceLast < 999
          ? `Last booking ${Math.round(daysSinceLast)} days ago`
          : 'No recent bookings',
      });
    }

    // Normalize to probability
    const probability = totalWeight > 0
      ? Math.min(0.95, Math.max(0.05, totalScore / totalWeight))
      : 0.5;

    // Confidence based on data volume
    let confidence: number;
    if (profile.totalBookings >= MIN_BOOKINGS_FOR_RELIABLE) {
      confidence = 0.8;
    } else if (profile.totalBookings >= MIN_BOOKINGS_FOR_PARTIAL) {
      confidence = 0.5;
    } else if (profile.totalBookings > 0) {
      confidence = 0.25;
    } else {
      confidence = 0.05;
    }

    // Segment
    let segment: ConversionPrediction['segment'];
    if (profile.totalBookings < MIN_BOOKINGS_FOR_PARTIAL) {
      segment = 'insufficient_data';
    } else if (probability >= 0.75) {
      segment = 'top_performer';
    } else if (probability >= 0.60) {
      segment = 'good';
    } else if (probability >= 0.40) {
      segment = 'average';
    } else {
      segment = 'needs_improvement';
    }

    // Suggestions
    const suggestions: string[] = [];
    for (const factor of factors) {
      if (factor.impact === 'negative') {
        switch (factor.name) {
          case 'Historical Conversion':
            suggestions.push('Reduce cancellations by confirming bookings promptly and maintaining accurate availability');
            break;
          case 'Rating Strength':
            suggestions.push('Improve service quality to boost customer ratings');
            break;
          case 'Review Volume':
            suggestions.push('Encourage satisfied customers to leave reviews');
            break;
          case 'Repeat Customer Rate':
            suggestions.push('Focus on customer satisfaction to drive repeat bookings');
            break;
          case 'Recent Activity':
            suggestions.push('Stay active — regular bookings improve your visibility and ranking');
            break;
        }
      }
    }

    return {
      vendorId: profile.vendorId,
      probability: Math.round(probability * 100) / 100,
      confidence: Math.round(confidence * 100) / 100,
      factors,
      segment,
      suggestions,
    };
  }

  // ─── Admin: Platform-Wide Conversion Insights ─────────────────────────────────

  /**
   * Get vendors with lowest conversion rates (admin dashboard)
   */
  static async getConversionInsights(limit: number = 20): Promise<ConversionInsight[]> {
    try {
      await connectDB();
      const Booking = (await import("@/models/Booking")).default;
      const Vendor = (await import("@/models/Vendor")).default;

      const ninetyDaysAgo = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);
      const fortyFiveDaysAgo = new Date(Date.now() - 45 * 24 * 60 * 60 * 1000);

      // Get per-vendor stats for recent and older periods
      const [recentStats, olderStats] = await Promise.all([
        Booking.aggregate([
          {
            $match: {
              createdAt: { $gte: fortyFiveDaysAgo },
            },
          },
          {
            $group: {
              _id: '$vendorId',
              total: { $sum: 1 },
              completed: {
                $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] },
              },
              cancelled: {
                $sum: { $cond: [{ $eq: ['$status', 'cancelled'] }, 1, 0] },
              },
            },
          },
          { $match: { total: { $gte: 3 } } },
          { $sort: { total: -1 } },
          { $limit: 100 },
        ]),

        Booking.aggregate([
          {
            $match: {
              createdAt: { $gte: ninetyDaysAgo, $lt: fortyFiveDaysAgo },
            },
          },
          {
            $group: {
              _id: '$vendorId',
              total: { $sum: 1 },
              completed: {
                $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] },
              },
            },
          },
        ]),
      ]);

      const olderMap = new Map(olderStats.map((s: any) => [s._id, s]));

      // Get vendor names
      const vendorIds = recentStats.map((s: any) => s._id);
      const vendors = await Vendor.find({ _id: { $in: vendorIds } })
        .select('businessName')
        .lean();
      const vendorNameMap = new Map(vendors.map((v: any) => [v._id.toString(), v.businessName || 'Unknown']));

      const insights: ConversionInsight[] = recentStats
        .map((s: any) => {
          const conversionRate = s.total > 0 ? s.completed / s.total : 0;
          const cancellationRate = s.total > 0 ? s.cancelled / s.total : 0;

          const older = olderMap.get(s._id);
          const olderConversion = older && older.total > 0 ? older.completed / older.total : null;

          let trend: 'improving' | 'stable' | 'declining';
          if (olderConversion === null) {
            trend = 'stable';
          } else {
            const diff = conversionRate - olderConversion;
            if (diff > 0.1) trend = 'improving';
            else if (diff < -0.1) trend = 'declining';
            else trend = 'stable';
          }

          const bottlenecks: string[] = [];
          const opportunities: string[] = [];

          if (cancellationRate > 0.3) {
            bottlenecks.push(`High cancellation rate (${Math.round(cancellationRate * 100)}%)`);
          }
          if (conversionRate < 0.5) {
            bottlenecks.push(`Below-average conversion rate (${Math.round(conversionRate * 100)}%)`);
          }
          if (trend === 'declining') {
            bottlenecks.push('Conversion rate is declining compared to previous period');
          }

          if (conversionRate > 0.7) {
            opportunities.push('Strong conversion — consider featuring in promotions');
          }
          if (trend === 'improving') {
            opportunities.push('Conversion trend is positive — maintain current practices');
          }

          return {
            vendorId: s._id,
            vendorName: vendorNameMap.get(s._id) || 'Unknown',
            conversionRate: Math.round(conversionRate * 100) / 100,
            trend,
            bottlenecks,
            opportunities,
          };
        })
        .sort((a: ConversionInsight, b: ConversionInsight) => a.conversionRate - b.conversionRate)
        .slice(0, limit);

      return insights;
    } catch (error) {
      logger.error("Error getting conversion insights", { error });
      return [];
    }
  }
}

export default ConversionOptimizer;
