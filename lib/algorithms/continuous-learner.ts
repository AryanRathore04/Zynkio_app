/**
 * ═══════════════════════════════════════════════════════════════════════════════
 * CONTINUOUS LEARNING SYSTEM
 * ═══════════════════════════════════════════════════════════════════════════════
 *
 * Periodically recomputes user preference profiles, vendor scores, and model
 * parameters based on new behavioral data. Keeps all algorithm models fresh
 * without requiring manual intervention.
 *
 * Learning Loops:
 *   1. User Profile Refresh — Recompute preference vectors from recent activity
 *   2. Vendor Score Refresh — Recompute ranking scores from recent performance
 *   3. Algorithm Feedback — Track recommendation CTR, conversion, to tune weights
 *   4. Trend Detection — Identify emerging categories, seasonal shifts
 *
 * Designed to run as:
 *   - Cron job (every 6 hours for profiles, daily for vendor scores)
 *   - On-demand via admin API
 *   - Triggered by significant events (many new bookings)
 *
 * Comparable to: Netflix recommendation model retraining, Spotify Discover Weekly refresh
 * ═══════════════════════════════════════════════════════════════════════════════
 */

import { connectDB } from "@/lib/mongodb";
import { serverLogger as logger } from "@/lib/logger";

// ─── Types ──────────────────────────────────────────────────────────────────────

export interface LearningJob {
  id: string;
  type: 'user_profiles' | 'vendor_scores' | 'trend_detection' | 'feedback_analysis' | 'full_refresh';
  status: 'pending' | 'running' | 'completed' | 'failed';
  startedAt?: Date;
  completedAt?: Date;
  stats: {
    processed: number;
    updated: number;
    errors: number;
    duration?: number;
  };
  error?: string;
}

export interface UserProfileUpdate {
  userId: string;
  categoryPreferences: Record<string, number>;  // category → affinity score (0-1)
  pricePreference: { min: number; max: number; avg: number };
  locationPreference: { lat: number; lng: number; radius: number } | null;
  activeHours: number[];
  activeDays: number[];
  bookingFrequency: 'rare' | 'occasional' | 'regular' | 'frequent';
  lastUpdated: Date;
}

export interface VendorScoreUpdate {
  vendorId: string;
  qualityScore: number;           // 0-1
  reliabilityScore: number;       // 0-1
  popularityScore: number;        // 0-1
  conversionScore: number;        // 0-1
  compositeScore: number;         // 0-1 weighted combination
  trend: 'improving' | 'stable' | 'declining';
  lastUpdated: Date;
}

export interface TrendInsight {
  type: 'category_growth' | 'seasonal_shift' | 'emerging_service' | 'demand_spike';
  category: string;
  metric: string;
  currentValue: number;
  previousValue: number;
  changePercent: number;
  period: string;
  detectedAt: Date;
}

export interface FeedbackMetrics {
  algorithm: string;
  period: string;
  impressions: number;
  clicks: number;
  conversions: number;
  ctr: number;
  conversionRate: number;
  ndcg?: number;                  // Normalized Discounted Cumulative Gain
}

// ─── Continuous Learning Engine ────────────────────────────────────────────────

export class ContinuousLearner {
  /**
   * Run full learning cycle (all jobs)
   */
  static async runFullRefresh(): Promise<LearningJob> {
    const jobId = `learn_${Date.now()}`;
    const job: LearningJob = {
      id: jobId,
      type: 'full_refresh',
      status: 'running',
      startedAt: new Date(),
      stats: { processed: 0, updated: 0, errors: 0 },
    };

    try {
      logger.info("Starting full learning refresh", { jobId });

      // Run sequentially to avoid overloading DB
      const profileJob = await this.refreshUserProfiles();
      const vendorJob = await this.refreshVendorScores();
      const trendJob = await this.detectTrends();

      job.stats = {
        processed: profileJob.stats.processed + vendorJob.stats.processed + trendJob.stats.processed,
        updated: profileJob.stats.updated + vendorJob.stats.updated + trendJob.stats.updated,
        errors: profileJob.stats.errors + vendorJob.stats.errors + trendJob.stats.errors,
      };

      job.status = 'completed';
      job.completedAt = new Date();
      job.stats.duration = job.completedAt.getTime() - (job.startedAt?.getTime() || 0);

      logger.info("Full learning refresh completed", {
        jobId,
        processed: job.stats.processed,
        updated: job.stats.updated,
        duration: job.stats.duration,
      });

      return job;
    } catch (error) {
      job.status = 'failed';
      job.error = error instanceof Error ? error.message : String(error);
      job.completedAt = new Date();
      logger.error("Full learning refresh failed", { jobId, error });
      return job;
    }
  }

  /**
   * Refresh user preference profiles from recent activity
   */
  static async refreshUserProfiles(): Promise<LearningJob> {
    const jobId = `user_profiles_${Date.now()}`;
    const job: LearningJob = {
      id: jobId,
      type: 'user_profiles',
      status: 'running',
      startedAt: new Date(),
      stats: { processed: 0, updated: 0, errors: 0 },
    };

    try {
      await connectDB();
      const UserActivity = (await import("@/models/UserActivity")).default;
      const Booking = (await import("@/models/Booking")).default;
      const UserPreferenceProfile = (await import("@/models/UserPreferenceProfile")).default;

      const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

      // Find users with recent activity
      const activeUsers = await UserActivity.distinct('userId', {
        timestamp: { $gte: thirtyDaysAgo },
      });

      logger.info(`Refreshing profiles for ${activeUsers.length} active users`, { jobId });

      // Process in batches of 50
      const batchSize = 50;
      for (let i = 0; i < activeUsers.length; i += batchSize) {
        const batch = activeUsers.slice(i, i + batchSize);

        await Promise.all(
          batch.map(async (userId: string) => {
            try {
              job.stats.processed++;

              const profile = await this.computeUserProfile(userId);
              if (!profile) return;

              // Upsert into UserPreferenceProfile
              await UserPreferenceProfile.findOneAndUpdate(
                { userId },
                {
                  $set: {
                    categoryPreferences: profile.categoryPreferences,
                    pricePreference: profile.pricePreference,
                    locationPreference: profile.locationPreference,
                    activeHours: profile.activeHours,
                    activeDays: profile.activeDays,
                    bookingFrequency: profile.bookingFrequency,
                    algorithmVersion: '2.0.0',
                    lastComputedAt: new Date(),
                  },
                },
                { upsert: true }
              );

              job.stats.updated++;
            } catch (error) {
              job.stats.errors++;
              logger.error("Error refreshing user profile", { userId, error });
            }
          })
        );
      }

      job.status = 'completed';
      job.completedAt = new Date();
      job.stats.duration = job.completedAt.getTime() - (job.startedAt?.getTime() || 0);

      logger.info("User profile refresh completed", {
        jobId,
        processed: job.stats.processed,
        updated: job.stats.updated,
        errors: job.stats.errors,
        duration: job.stats.duration,
      });

      return job;
    } catch (error) {
      job.status = 'failed';
      job.error = error instanceof Error ? error.message : String(error);
      logger.error("User profile refresh failed", { jobId, error });
      return job;
    }
  }

  /**
   * Compute a user's preference profile from activity data
   */
  private static async computeUserProfile(userId: string): Promise<UserProfileUpdate | null> {
    const UserActivity = (await import("@/models/UserActivity")).default;
    const Booking = (await import("@/models/Booking")).default;

    const ninetyDaysAgo = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);

    const [activities, bookings] = await Promise.all([
      UserActivity.find({
        userId,
        timestamp: { $gte: ninetyDaysAgo },
      })
        .select('type metadata timestamp')
        .sort({ timestamp: -1 })
        .limit(500)
        .lean(),

      Booking.find({
        customerId: userId,
        createdAt: { $gte: ninetyDaysAgo },
        status: { $in: ['completed', 'confirmed'] },
      })
        .select('service totalPrice datetime createdAt vendorId')
        .lean(),
    ]);

    if (activities.length === 0 && bookings.length === 0) return null;

    // Category preferences from activity
    const categoryScores: Record<string, number> = {};
    const activityWeights: Record<string, number> = {
      booking: 3,
      favorite: 2,
      service_view: 1,
      store_view: 0.5,
      search: 0.3,
    };

    for (const activity of activities) {
      const act = activity as any;
      const category = act.metadata?.category || act.metadata?.serviceCategory;
      if (category) {
        const weight = activityWeights[act.type] || 0.5;
        // Apply time decay (recent = more weight)
        const daysSince = (Date.now() - new Date(act.timestamp).getTime()) / (24 * 60 * 60 * 1000);
        const decay = Math.exp(-daysSince / 30); // 30-day half-life
        categoryScores[category] = (categoryScores[category] || 0) + weight * decay;
      }
    }

    // Normalize category scores to 0-1
    const maxCatScore = Math.max(...Object.values(categoryScores), 1);
    const categoryPreferences: Record<string, number> = {};
    for (const [cat, score] of Object.entries(categoryScores)) {
      categoryPreferences[cat] = Math.round((score / maxCatScore) * 100) / 100;
    }

    // Price preference from bookings
    const prices = bookings
      .map((b: any) => b.totalPrice)
      .filter((p: number) => p > 0);
    const pricePreference = prices.length > 0
      ? {
          min: Math.min(...prices),
          max: Math.max(...prices),
          avg: Math.round(prices.reduce((a: number, b: number) => a + b, 0) / prices.length),
        }
      : { min: 0, max: 0, avg: 0 };

    // Active hours and days
    const hourCounts: Record<number, number> = {};
    const dayCounts: Record<number, number> = {};
    for (const activity of activities) {
      const ts = new Date((activity as any).timestamp);
      const hour = ts.getHours();
      const day = ts.getDay();
      hourCounts[hour] = (hourCounts[hour] || 0) + 1;
      dayCounts[day] = (dayCounts[day] || 0) + 1;
    }

    // Top 4 active hours
    const activeHours = Object.entries(hourCounts)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 4)
      .map(([h]) => parseInt(h));

    // Top 3 active days
    const activeDays = Object.entries(dayCounts)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 3)
      .map(([d]) => parseInt(d));

    // Booking frequency
    let bookingFrequency: UserProfileUpdate['bookingFrequency'];
    const bookingsPerMonth = bookings.length / 3;
    if (bookingsPerMonth >= 4) bookingFrequency = 'frequent';
    else if (bookingsPerMonth >= 2) bookingFrequency = 'regular';
    else if (bookingsPerMonth >= 0.5) bookingFrequency = 'occasional';
    else bookingFrequency = 'rare';

    return {
      userId,
      categoryPreferences,
      pricePreference,
      locationPreference: null, // Would be set from geolocation data
      activeHours,
      activeDays,
      bookingFrequency,
      lastUpdated: new Date(),
    };
  }

  /**
   * Refresh vendor composite scores
   */
  static async refreshVendorScores(): Promise<LearningJob> {
    const jobId = `vendor_scores_${Date.now()}`;
    const job: LearningJob = {
      id: jobId,
      type: 'vendor_scores',
      status: 'running',
      startedAt: new Date(),
      stats: { processed: 0, updated: 0, errors: 0 },
    };

    try {
      await connectDB();
      const Vendor = (await import("@/models/Vendor")).default;
      const Booking = (await import("@/models/Booking")).default;
      const Review = (await import("@/models/Review")).default;

      const ninetyDaysAgo = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);
      const fortyFiveDaysAgo = new Date(Date.now() - 45 * 24 * 60 * 60 * 1000);

      // Get all active vendors
      const vendors = await Vendor.find({ status: 'approved' })
        .select('_id rating')
        .lean();

      logger.info(`Refreshing scores for ${vendors.length} vendors`, { jobId });

      // Process in batches
      const batchSize = 30;
      for (let i = 0; i < vendors.length; i += batchSize) {
        const batch = vendors.slice(i, i + batchSize);

        await Promise.all(
          batch.map(async (vendor: any) => {
            try {
              job.stats.processed++;
              const vendorId = vendor._id.toString();

              const [bookingStats, recentBookingStats, reviewStats, repeatData] = await Promise.all([
                // Full period booking stats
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
                    },
                  },
                ]),

                // Recent period (for trend comparison)
                Booking.aggregate([
                  {
                    $match: {
                      vendorId,
                      createdAt: { $gte: fortyFiveDaysAgo },
                    },
                  },
                  {
                    $group: {
                      _id: null,
                      total: { $sum: 1 },
                      completed: {
                        $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] },
                      },
                    },
                  },
                ]),

                // Review stats
                Review.aggregate([
                  {
                    $match: {
                      vendorId,
                      createdAt: { $gte: ninetyDaysAgo },
                    },
                  },
                  {
                    $group: {
                      _id: null,
                      avgRating: { $avg: '$rating' },
                      count: { $sum: 1 },
                    },
                  },
                ]),

                // Repeat customers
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
                      total: { $sum: 1 },
                      repeat: {
                        $sum: { $cond: [{ $gte: ['$bookings', 2] }, 1, 0] },
                      },
                    },
                  },
                ]),
              ]);

              const bs = bookingStats[0] || { total: 0, completed: 0 };
              const rbs = recentBookingStats[0] || { total: 0, completed: 0 };
              const rs = reviewStats[0] || { avgRating: 0, count: 0 };
              const rd = repeatData[0] || { total: 0, repeat: 0 };

              // Compute scores
              const qualityScore = Math.min(1, (rs.avgRating || vendor.rating?.average || 0) / 5);
              const reliabilityScore = bs.total > 0 ? bs.completed / bs.total : 0.5;
              const popularityScore = Math.min(1, Math.log10((bs.total || 0) + 1) / Math.log10(100));
              const conversionScore = bs.total > 0 ? bs.completed / bs.total : 0.5;

              const compositeScore =
                qualityScore * 0.30 +
                reliabilityScore * 0.25 +
                popularityScore * 0.20 +
                conversionScore * 0.15 +
                (rd.total > 0 ? rd.repeat / rd.total : 0) * 0.10;

              // Trend detection
              const oldConversion = (bs.total - rbs.total) > 0
                ? (bs.completed - rbs.completed) / (bs.total - rbs.total)
                : 0;
              const newConversion = rbs.total > 0 ? rbs.completed / rbs.total : 0;
              let trend: VendorScoreUpdate['trend'] = 'stable';
              if (rbs.total >= 3 && (bs.total - rbs.total) >= 3) {
                const diff = newConversion - oldConversion;
                if (diff > 0.1) trend = 'improving';
                else if (diff < -0.1) trend = 'declining';
              }

              // Update vendor document with computed scores
              await Vendor.findByIdAndUpdate(vendorId, {
                $set: {
                  'algorithmScores.qualityScore': Math.round(qualityScore * 100) / 100,
                  'algorithmScores.reliabilityScore': Math.round(reliabilityScore * 100) / 100,
                  'algorithmScores.popularityScore': Math.round(popularityScore * 100) / 100,
                  'algorithmScores.conversionScore': Math.round(conversionScore * 100) / 100,
                  'algorithmScores.compositeScore': Math.round(compositeScore * 100) / 100,
                  'algorithmScores.trend': trend,
                  'algorithmScores.lastComputedAt': new Date(),
                  'algorithmScores.version': '2.0.0',
                },
              });

              job.stats.updated++;
            } catch (error) {
              job.stats.errors++;
              logger.error("Error refreshing vendor score", { vendorId: (vendor as any)._id, error });
            }
          })
        );
      }

      job.status = 'completed';
      job.completedAt = new Date();
      job.stats.duration = job.completedAt.getTime() - (job.startedAt?.getTime() || 0);

      logger.info("Vendor score refresh completed", {
        jobId,
        processed: job.stats.processed,
        updated: job.stats.updated,
        errors: job.stats.errors,
        duration: job.stats.duration,
      });

      return job;
    } catch (error) {
      job.status = 'failed';
      job.error = error instanceof Error ? error.message : String(error);
      logger.error("Vendor score refresh failed", { jobId, error });
      return job;
    }
  }

  /**
   * Detect emerging trends from recent data
   */
  static async detectTrends(): Promise<LearningJob & { insights: TrendInsight[] }> {
    const jobId = `trends_${Date.now()}`;
    const job: LearningJob & { insights: TrendInsight[] } = {
      id: jobId,
      type: 'trend_detection',
      status: 'running',
      startedAt: new Date(),
      stats: { processed: 0, updated: 0, errors: 0 },
      insights: [],
    };

    try {
      await connectDB();
      const Booking = (await import("@/models/Booking")).default;
      const SearchLog = (await import("@/models/SearchLog")).default;

      const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
      const fourteenDaysAgo = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000);

      // Category growth: compare this week vs last week bookings
      const [thisWeekCats, lastWeekCats] = await Promise.all([
        Booking.aggregate([
          {
            $match: {
              createdAt: { $gte: sevenDaysAgo },
              status: { $in: ['confirmed', 'completed', 'pending'] },
            },
          },
          {
            $group: {
              _id: '$category',
              count: { $sum: 1 },
              revenue: { $sum: '$totalPrice' },
            },
          },
        ]),

        Booking.aggregate([
          {
            $match: {
              createdAt: { $gte: fourteenDaysAgo, $lt: sevenDaysAgo },
              status: { $in: ['confirmed', 'completed', 'pending'] },
            },
          },
          {
            $group: {
              _id: '$category',
              count: { $sum: 1 },
              revenue: { $sum: '$totalPrice' },
            },
          },
        ]),
      ]);

      job.stats.processed += thisWeekCats.length;

      const lastWeekMap = new Map(lastWeekCats.map((c: any) => [c._id, c]));

      for (const cat of thisWeekCats) {
        const lastWeek = lastWeekMap.get(cat._id);
        const currentCount = cat.count;
        const previousCount = lastWeek?.count || 0;

        if (previousCount > 0) {
          const changePercent = ((currentCount - previousCount) / previousCount) * 100;

          // Only flag significant changes (>30% growth or >40% decline)
          if (changePercent > 30) {
            job.insights.push({
              type: 'category_growth',
              category: cat._id || 'Unknown',
              metric: 'booking_count',
              currentValue: currentCount,
              previousValue: previousCount,
              changePercent: Math.round(changePercent),
              period: 'week_over_week',
              detectedAt: new Date(),
            });
            job.stats.updated++;
          } else if (changePercent < -40) {
            job.insights.push({
              type: 'seasonal_shift',
              category: cat._id || 'Unknown',
              metric: 'booking_count',
              currentValue: currentCount,
              previousValue: previousCount,
              changePercent: Math.round(changePercent),
              period: 'week_over_week',
              detectedAt: new Date(),
            });
            job.stats.updated++;
          }
        } else if (currentCount >= 5) {
          // New category emerging
          job.insights.push({
            type: 'emerging_service',
            category: cat._id || 'Unknown',
            metric: 'booking_count',
            currentValue: currentCount,
            previousValue: 0,
            changePercent: 100,
            period: 'week_over_week',
            detectedAt: new Date(),
          });
          job.stats.updated++;
        }
      }

      // Search trend analysis
      try {
        const searchTrends = await SearchLog.aggregate([
          {
            $match: {
              timestamp: { $gte: sevenDaysAgo },
            },
          },
          {
            $group: {
              _id: '$normalizedQuery',
              count: { $sum: 1 },
            },
          },
          { $sort: { count: -1 } },
          { $limit: 20 },
        ]);

        for (const trend of searchTrends) {
          if (trend.count >= 10 && trend._id) {
            job.insights.push({
              type: 'demand_spike',
              category: trend._id,
              metric: 'search_volume',
              currentValue: trend.count,
              previousValue: 0,
              changePercent: 0,
              period: 'last_7_days',
              detectedAt: new Date(),
            });
            job.stats.updated++;
          }
        }
      } catch {
        // SearchLog may not have all fields
      }

      job.status = 'completed';
      job.completedAt = new Date();
      job.stats.duration = job.completedAt.getTime() - (job.startedAt?.getTime() || 0);

      logger.info("Trend detection completed", {
        jobId,
        insights: job.insights.length,
        duration: job.stats.duration,
      });

      return job;
    } catch (error) {
      job.status = 'failed';
      job.error = error instanceof Error ? error.message : String(error);
      logger.error("Trend detection failed", { jobId, error });
      return job;
    }
  }

  /**
   * Compute recommendation algorithm feedback metrics
   */
  static async getAlgorithmFeedback(): Promise<FeedbackMetrics[]> {
    try {
      await connectDB();
      const UserActivity = (await import("@/models/UserActivity")).default;

      const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

      // Track recommendation→click→book funnel
      const [impressions, clicks, conversions] = await Promise.all([
        UserActivity.countDocuments({
          type: 'recommendation_impression',
          timestamp: { $gte: sevenDaysAgo },
        }),

        UserActivity.countDocuments({
          type: { $in: ['store_view', 'service_view'] },
          'metadata.source': 'recommendation',
          timestamp: { $gte: sevenDaysAgo },
        }),

        UserActivity.countDocuments({
          type: 'booking',
          'metadata.source': 'recommendation',
          timestamp: { $gte: sevenDaysAgo },
        }),
      ]);

      return [{
        algorithm: 'SmartRecommendationEngine',
        period: 'last_7_days',
        impressions,
        clicks,
        conversions,
        ctr: impressions > 0 ? Math.round((clicks / impressions) * 10000) / 10000 : 0,
        conversionRate: clicks > 0 ? Math.round((conversions / clicks) * 10000) / 10000 : 0,
      }];
    } catch (error) {
      logger.error("Error getting algorithm feedback", { error });
      return [];
    }
  }
}

export default ContinuousLearner;
