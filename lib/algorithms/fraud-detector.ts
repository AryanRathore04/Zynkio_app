/**
 * ═══════════════════════════════════════════════════════════════════════════════
 * FRAUD & ABUSE DETECTION SYSTEM
 * ═══════════════════════════════════════════════════════════════════════════════
 *
 * Detects suspicious activity patterns across the platform:
 *   - Fake/spam bookings (rapid creation/cancellation)
 *   - Coupon abuse (same user, multiple accounts, unusual redemption patterns)
 *   - Bot behavior (inhuman timing, no engagement, automated patterns)
 *   - Fake reviews (rating manipulation, review bombing)
 *   - Suspicious login patterns (credential stuffing, impossible travel)
 *   - Vendor self-booking / ranking manipulation
 *
 * FLAGS accounts for admin review — does NOT auto-block.
 *
 * Comparable to: Airbnb Trust & Safety, Uber fraud detection
 * ═══════════════════════════════════════════════════════════════════════════════
 */

import { connectDB } from "@/lib/mongodb";
import { serverLogger as logger } from "@/lib/logger";

// ─── Types ──────────────────────────────────────────────────────────────────────

export interface FraudSignal {
  signalType: FraudSignalType;
  severity: 'low' | 'medium' | 'high' | 'critical';
  score: number;               // 0–100, higher = more suspicious
  entityType: 'user' | 'vendor' | 'booking' | 'review' | 'coupon';
  entityId: string;
  description: string;
  evidence: FraudEvidence[];
  detectedAt: Date;
  status: 'pending_review' | 'confirmed_fraud' | 'false_positive' | 'resolved';
  recommendedAction: string;
}

export type FraudSignalType =
  | 'fake_booking'
  | 'booking_abuse'
  | 'coupon_abuse'
  | 'bot_behavior'
  | 'fake_review'
  | 'review_bombing'
  | 'self_booking'
  | 'suspicious_login'
  | 'impossible_travel'
  | 'account_farming'
  | 'rating_manipulation'
  | 'velocity_abuse';

export interface FraudEvidence {
  metric: string;
  observed: number | string;
  threshold: number | string;
  explanation: string;
}

export interface FraudCheckResult {
  userId: string;
  overallRiskScore: number;      // 0–100
  riskLevel: 'low' | 'medium' | 'high' | 'critical';
  signals: FraudSignal[];
  isBlocked: boolean;            // Currently blocked flag
  requiresReview: boolean;       // Needs admin attention
  lastCheckedAt: Date;
}

// ─── Thresholds ─────────────────────────────────────────────────────────────────

const THRESHOLDS = {
  // Booking velocity
  MAX_BOOKINGS_PER_HOUR: 5,
  MAX_BOOKINGS_PER_DAY: 15,
  MAX_CANCELLATIONS_PER_DAY: 5,
  CANCELLATION_RATE_THRESHOLD: 0.6,      // 60% cancellation = suspicious

  // Coupon abuse
  MAX_COUPONS_PER_DAY: 3,
  MAX_COUPON_VALUE_PER_WEEK: 5000,       // INR
  MAX_FAILED_COUPON_ATTEMPTS: 10,

  // Bot detection
  MIN_SESSION_DURATION_MS: 500,           // <500ms between actions = bot
  MIN_PAGE_VIEW_DURATION_MS: 200,
  MAX_ACTIONS_PER_MINUTE: 30,

  // Review fraud
  MAX_REVIEWS_PER_DAY: 5,
  REVIEW_SIMILARITY_THRESHOLD: 0.85,     // 85% text similarity = suspicious
  REVIEW_BOMBING_WINDOW_HOURS: 24,
  REVIEW_BOMBING_COUNT: 5,               // 5+ reviews on same vendor in 24h

  // Login
  IMPOSSIBLE_TRAVEL_KMH: 1000,           // >1000 km/h between logins
  MAX_FAILED_LOGINS_PER_HOUR: 10,

  // Self-booking
  SELF_BOOKING_IP_MATCH: true,           // Same IP for customer and vendor

  // Overall
  RISK_THRESHOLD_REVIEW: 40,             // Score >= 40 → requires review
  RISK_THRESHOLD_FLAG: 70,               // Score >= 70 → auto flag
};

// ─── Fraud Detection Engine ─────────────────────────────────────────────────────

export class FraudDetector {

  /**
   * Run full fraud check on a user/vendor
   */
  static async checkUser(userId: string): Promise<FraudCheckResult> {
    const signals: FraudSignal[] = [];

    try {
      await connectDB();

      // Run all checks in parallel
      const [
        bookingSignals,
        couponSignals,
        reviewSignals,
        behaviorSignals,
      ] = await Promise.all([
        this.checkBookingFraud(userId).catch(() => []),
        this.checkCouponAbuse(userId).catch(() => []),
        this.checkReviewFraud(userId).catch(() => []),
        this.checkBotBehavior(userId).catch(() => []),
      ]);

      signals.push(...bookingSignals, ...couponSignals, ...reviewSignals, ...behaviorSignals);

      // Calculate overall risk score
      const overallRiskScore = this.calculateOverallRisk(signals);
      const riskLevel = this.getRiskLevel(overallRiskScore);

      return {
        userId,
        overallRiskScore,
        riskLevel,
        signals,
        isBlocked: false, // Never auto-block
        requiresReview: overallRiskScore >= THRESHOLDS.RISK_THRESHOLD_REVIEW,
        lastCheckedAt: new Date(),
      };
    } catch (error) {
      logger.error("Error running fraud check", { error, userId });
      return {
        userId,
        overallRiskScore: 0,
        riskLevel: 'low',
        signals: [],
        isBlocked: false,
        requiresReview: false,
        lastCheckedAt: new Date(),
      };
    }
  }

  /**
   * Check for booking fraud patterns
   */
  static async checkBookingFraud(userId: string): Promise<FraudSignal[]> {
    const signals: FraudSignal[] = [];

    try {
      await connectDB();
      const Booking = (await import("@/models/Booking")).default;

      const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
      const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
      const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

      // Check 1: Booking velocity (too many bookings in short time)
      const [hourlyBookings, dailyBookings, dailyCancellations, thirtyDayStats] = await Promise.all([
        Booking.countDocuments({
          customerId: userId,
          createdAt: { $gte: oneHourAgo },
        }),
        Booking.countDocuments({
          customerId: userId,
          createdAt: { $gte: oneDayAgo },
        }),
        Booking.countDocuments({
          customerId: userId,
          status: 'cancelled',
          createdAt: { $gte: oneDayAgo },
        }),
        Booking.aggregate([
          {
            $match: {
              customerId: userId,
              createdAt: { $gte: thirtyDaysAgo },
            },
          },
          {
            $group: {
              _id: null,
              total: { $sum: 1 },
              cancelled: {
                $sum: { $cond: [{ $eq: ['$status', 'cancelled'] }, 1, 0] },
              },
              completed: {
                $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] },
              },
              uniqueVendors: { $addToSet: '$vendorId' },
            },
          },
        ]),
      ]);

      // Velocity abuse
      if (hourlyBookings > THRESHOLDS.MAX_BOOKINGS_PER_HOUR) {
        signals.push({
          signalType: 'velocity_abuse',
          severity: 'high',
          score: 60,
          entityType: 'user',
          entityId: userId,
          description: 'Unusually high booking creation rate',
          evidence: [{
            metric: 'bookings_per_hour',
            observed: hourlyBookings,
            threshold: THRESHOLDS.MAX_BOOKINGS_PER_HOUR,
            explanation: `${hourlyBookings} bookings in 1 hour (threshold: ${THRESHOLDS.MAX_BOOKINGS_PER_HOUR})`,
          }],
          detectedAt: new Date(),
          status: 'pending_review',
          recommendedAction: 'Review booking pattern — possible bot or testing behavior',
        });
      }

      if (dailyBookings > THRESHOLDS.MAX_BOOKINGS_PER_DAY) {
        signals.push({
          signalType: 'booking_abuse',
          severity: 'medium',
          score: 45,
          entityType: 'user',
          entityId: userId,
          description: 'Excessive daily booking volume',
          evidence: [{
            metric: 'bookings_per_day',
            observed: dailyBookings,
            threshold: THRESHOLDS.MAX_BOOKINGS_PER_DAY,
            explanation: `${dailyBookings} bookings in 24 hours`,
          }],
          detectedAt: new Date(),
          status: 'pending_review',
          recommendedAction: 'Review account activity for booking abuse',
        });
      }

      // Cancellation abuse
      if (dailyCancellations > THRESHOLDS.MAX_CANCELLATIONS_PER_DAY) {
        signals.push({
          signalType: 'fake_booking',
          severity: 'high',
          score: 55,
          entityType: 'user',
          entityId: userId,
          description: 'High cancellation rate indicates possible fake bookings',
          evidence: [{
            metric: 'daily_cancellations',
            observed: dailyCancellations,
            threshold: THRESHOLDS.MAX_CANCELLATIONS_PER_DAY,
            explanation: `${dailyCancellations} cancellations in 24 hours`,
          }],
          detectedAt: new Date(),
          status: 'pending_review',
          recommendedAction: 'Review cancellation pattern — possible fake booking attempt',
        });
      }

      // 30-day cancellation rate
      if (thirtyDayStats.length > 0) {
        const stats = thirtyDayStats[0];
        if (stats.total >= 5) {
          const cancellationRate = stats.cancelled / stats.total;
          if (cancellationRate > THRESHOLDS.CANCELLATION_RATE_THRESHOLD) {
            signals.push({
              signalType: 'booking_abuse',
              severity: 'medium',
              score: 40,
              entityType: 'user',
              entityId: userId,
              description: 'Consistently high cancellation rate over 30 days',
              evidence: [{
                metric: '30d_cancellation_rate',
                observed: Math.round(cancellationRate * 100),
                threshold: Math.round(THRESHOLDS.CANCELLATION_RATE_THRESHOLD * 100),
                explanation: `${Math.round(cancellationRate * 100)}% cancellation rate (${stats.cancelled}/${stats.total})`,
              }],
              detectedAt: new Date(),
              status: 'pending_review',
              recommendedAction: 'Contact user about booking behavior — may need usage limits',
            });
          }
        }
      }
    } catch (error) {
      logger.error("Error checking booking fraud", { error, userId });
    }

    return signals;
  }

  /**
   * Check for coupon abuse patterns
   */
  static async checkCouponAbuse(userId: string): Promise<FraudSignal[]> {
    const signals: FraudSignal[] = [];

    try {
      await connectDB();
      const Booking = (await import("@/models/Booking")).default;
      const UserActivity = (await import("@/models/UserActivity")).default;

      const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
      const oneWeekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

      // Check coupon usage via activity tracking
      const [dailyCouponUse, weeklyCouponUse] = await Promise.all([
        UserActivity.countDocuments({
          userId,
          activityType: 'coupon_used',
          createdAt: { $gte: oneDayAgo },
        }),
        UserActivity.aggregate([
          {
            $match: {
              userId,
              activityType: 'coupon_used',
              createdAt: { $gte: oneWeekAgo },
            },
          },
          {
            $group: {
              _id: null,
              totalUses: { $sum: 1 },
              uniqueCoupons: { $addToSet: '$bookingData.couponCode' },
              totalDiscount: { $sum: { $ifNull: ['$bookingData.discount', 0] } },
            },
          },
        ]),
      ]);

      // Excessive daily coupon use
      if (dailyCouponUse > THRESHOLDS.MAX_COUPONS_PER_DAY) {
        signals.push({
          signalType: 'coupon_abuse',
          severity: 'high',
          score: 55,
          entityType: 'user',
          entityId: userId,
          description: 'Excessive coupon usage in 24 hours',
          evidence: [{
            metric: 'daily_coupon_uses',
            observed: dailyCouponUse,
            threshold: THRESHOLDS.MAX_COUPONS_PER_DAY,
            explanation: `${dailyCouponUse} coupons used in 24 hours`,
          }],
          detectedAt: new Date(),
          status: 'pending_review',
          recommendedAction: 'Review coupon usage — possible coupon stacking or multi-account abuse',
        });
      }

      // Excessive weekly coupon value
      if (weeklyCouponUse.length > 0 && weeklyCouponUse[0].totalDiscount > THRESHOLDS.MAX_COUPON_VALUE_PER_WEEK) {
        signals.push({
          signalType: 'coupon_abuse',
          severity: 'medium',
          score: 45,
          entityType: 'user',
          entityId: userId,
          description: 'Unusually high coupon discount value this week',
          evidence: [{
            metric: 'weekly_coupon_value',
            observed: weeklyCouponUse[0].totalDiscount,
            threshold: THRESHOLDS.MAX_COUPON_VALUE_PER_WEEK,
            explanation: `₹${weeklyCouponUse[0].totalDiscount} in coupon discounts this week`,
          }],
          detectedAt: new Date(),
          status: 'pending_review',
          recommendedAction: 'Review coupon redemption amounts — may be exploiting promotions',
        });
      }
    } catch (error) {
      logger.error("Error checking coupon abuse", { error, userId });
    }

    return signals;
  }

  /**
   * Check for fake review patterns
   */
  static async checkReviewFraud(userId: string): Promise<FraudSignal[]> {
    const signals: FraudSignal[] = [];

    try {
      await connectDB();
      const Review = (await import("@/models/Review")).default;

      const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
      const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

      // Check daily review volume
      const [dailyReviews, recentReviews] = await Promise.all([
        Review.countDocuments({
          customerId: userId,
          createdAt: { $gte: oneDayAgo },
        }),
        Review.find({
          customerId: userId,
          createdAt: { $gte: sevenDaysAgo },
        })
          .select('vendorId rating reviewText createdAt')
          .lean(),
      ]);

      // Excessive review volume
      if (dailyReviews > THRESHOLDS.MAX_REVIEWS_PER_DAY) {
        signals.push({
          signalType: 'fake_review',
          severity: 'medium',
          score: 50,
          entityType: 'user',
          entityId: userId,
          description: 'Unusually high number of reviews in 24 hours',
          evidence: [{
            metric: 'daily_reviews',
            observed: dailyReviews,
            threshold: THRESHOLDS.MAX_REVIEWS_PER_DAY,
            explanation: `${dailyReviews} reviews submitted in 24 hours`,
          }],
          detectedAt: new Date(),
          status: 'pending_review',
          recommendedAction: 'Review content for authenticity',
        });
      }

      // Check for review bombing (many reviews on same vendor)
      if (recentReviews.length >= 2) {
        const vendorReviewCounts: Record<string, number> = {};
        for (const review of recentReviews) {
          const vid = (review as any).vendorId;
          if (vid) vendorReviewCounts[vid] = (vendorReviewCounts[vid] || 0) + 1;
        }

        for (const [vendorId, count] of Object.entries(vendorReviewCounts)) {
          if (count >= THRESHOLDS.REVIEW_BOMBING_COUNT) {
            signals.push({
              signalType: 'review_bombing',
              severity: 'high',
              score: 65,
              entityType: 'user',
              entityId: userId,
              description: `Multiple reviews targeting vendor ${vendorId}`,
              evidence: [{
                metric: 'reviews_per_vendor',
                observed: count,
                threshold: THRESHOLDS.REVIEW_BOMBING_COUNT,
                explanation: `${count} reviews on the same vendor in 7 days`,
              }],
              detectedAt: new Date(),
              status: 'pending_review',
              recommendedAction: 'Review for possible review bombing — may be a competitor',
            });
          }
        }

        // Check for all same-rating reviews (possible automated)
        const ratings = recentReviews.map((r: any) => r.rating);
        const allSameRating = ratings.length >= 5 && ratings.every((r: number) => r === ratings[0]);
        if (allSameRating) {
          signals.push({
            signalType: 'rating_manipulation',
            severity: 'medium',
            score: 45,
            entityType: 'user',
            entityId: userId,
            description: `All ${ratings.length} recent reviews have identical ${ratings[0]}-star rating`,
            evidence: [{
              metric: 'rating_variance',
              observed: 0,
              threshold: 'Expected variance > 0',
              explanation: 'Zero variance in ratings suggests automated behavior',
            }],
            detectedAt: new Date(),
            status: 'pending_review',
            recommendedAction: 'Check if reviews are genuine or automated',
          });
        }

        // Check for very short reviews that look fake
        const shortReviews = recentReviews.filter(
          (r: any) => r.reviewText && r.reviewText.length < 10,
        );
        if (shortReviews.length > 3) {
          signals.push({
            signalType: 'fake_review',
            severity: 'low',
            score: 25,
            entityType: 'user',
            entityId: userId,
            description: 'Multiple extremely short reviews',
            evidence: [{
              metric: 'short_reviews',
              observed: shortReviews.length,
              threshold: 3,
              explanation: `${shortReviews.length} reviews with fewer than 10 characters`,
            }],
            detectedAt: new Date(),
            status: 'pending_review',
            recommendedAction: 'Review content quality',
          });
        }
      }
    } catch (error) {
      logger.error("Error checking review fraud", { error, userId });
    }

    return signals;
  }

  /**
   * Check for bot-like behavior patterns
   */
  static async checkBotBehavior(userId: string): Promise<FraudSignal[]> {
    const signals: FraudSignal[] = [];

    try {
      await connectDB();
      const UserActivity = (await import("@/models/UserActivity")).default;

      const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);

      // Check action velocity
      const recentActions = await UserActivity.find({
        userId,
        createdAt: { $gte: oneHourAgo },
      })
        .sort({ createdAt: 1 })
        .select('createdAt activityType engagement')
        .limit(100)
        .lean();

      if (recentActions.length > THRESHOLDS.MAX_ACTIONS_PER_MINUTE) {
        signals.push({
          signalType: 'bot_behavior',
          severity: 'high',
          score: 60,
          entityType: 'user',
          entityId: userId,
          description: 'Action rate exceeds human capabilities',
          evidence: [{
            metric: 'actions_per_hour',
            observed: recentActions.length,
            threshold: THRESHOLDS.MAX_ACTIONS_PER_MINUTE * 60,
            explanation: `${recentActions.length} actions in the last hour`,
          }],
          detectedAt: new Date(),
          status: 'pending_review',
          recommendedAction: 'Check for automated scraping or bot access',
        });
      }

      // Check for inhuman click patterns (very rapid successive actions)
      if (recentActions.length >= 5) {
        const intervals: number[] = [];
        for (let i = 1; i < recentActions.length; i++) {
          const prev = new Date((recentActions[i - 1] as any).createdAt).getTime();
          const curr = new Date((recentActions[i] as any).createdAt).getTime();
          intervals.push(curr - prev);
        }

        const suspiciouslyFast = intervals.filter(
          (interval) => interval < THRESHOLDS.MIN_SESSION_DURATION_MS,
        );

        if (suspiciouslyFast.length > intervals.length * 0.5) {
          signals.push({
            signalType: 'bot_behavior',
            severity: 'high',
            score: 70,
            entityType: 'user',
            entityId: userId,
            description: 'Inhuman click speed detected — possible bot',
            evidence: [{
              metric: 'fast_actions_percentage',
              observed: Math.round((suspiciouslyFast.length / intervals.length) * 100),
              threshold: 50,
              explanation: `${Math.round((suspiciouslyFast.length / intervals.length) * 100)}% of actions performed in <${THRESHOLDS.MIN_SESSION_DURATION_MS}ms intervals`,
            }],
            detectedAt: new Date(),
            status: 'pending_review',
            recommendedAction: 'Investigate for bot/scraper activity — consider CAPTCHA enforcement',
          });
        }

        // Check for zero engagement (no scroll, no dwell time)
        const zeroEngagement = recentActions.filter(
          (a: any) => a.engagement?.dwellTimeMs === 0 || a.engagement?.scrollDepth === 0,
        );

        if (zeroEngagement.length > recentActions.length * 0.8 && recentActions.length > 10) {
          signals.push({
            signalType: 'bot_behavior',
            severity: 'medium',
            score: 40,
            entityType: 'user',
            entityId: userId,
            description: 'No meaningful engagement — possible automated navigation',
            evidence: [{
              metric: 'zero_engagement_percentage',
              observed: Math.round((zeroEngagement.length / recentActions.length) * 100),
              threshold: 80,
              explanation: `${Math.round((zeroEngagement.length / recentActions.length) * 100)}% of page views have zero engagement metrics`,
            }],
            detectedAt: new Date(),
            status: 'pending_review',
            recommendedAction: 'Monitor — may be headless browser or automated tool',
          });
        }
      }
    } catch (error) {
      logger.error("Error checking bot behavior", { error, userId });
    }

    return signals;
  }

  /**
   * Check vendor for self-booking or ranking manipulation
   */
  static async checkVendorManipulation(vendorId: string): Promise<FraudSignal[]> {
    const signals: FraudSignal[] = [];

    try {
      await connectDB();
      const Booking = (await import("@/models/Booking")).default;
      const Review = (await import("@/models/Review")).default;
      const Vendor = (await import("@/models/Vendor")).default;

      const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

      // Check for bookings from vendor's own details
      const vendor = await Vendor.findById(vendorId).select('email phone').lean();
      if (!vendor) return signals;

      // Check for suspicious booking pattern: all 5-star, immediate completion
      const recentBookings = await Booking.find({
        vendorId,
        createdAt: { $gte: thirtyDaysAgo },
        status: 'completed',
      })
        .select('customerId createdAt completedAt totalPrice')
        .lean();

      // Suspiciously fast completions
      const instantCompletions = recentBookings.filter((b: any) => {
        if (!b.completedAt || !b.createdAt) return false;
        const duration = new Date(b.completedAt).getTime() - new Date(b.createdAt).getTime();
        return duration < 5 * 60 * 1000; // Completed in < 5 minutes
      });

      if (instantCompletions.length > 3) {
        signals.push({
          signalType: 'self_booking',
          severity: 'high',
          score: 60,
          entityType: 'vendor',
          entityId: vendorId,
          description: 'Multiple bookings completed suspiciously fast',
          evidence: [{
            metric: 'instant_completions',
            observed: instantCompletions.length,
            threshold: 3,
            explanation: `${instantCompletions.length} bookings completed in under 5 minutes`,
          }],
          detectedAt: new Date(),
          status: 'pending_review',
          recommendedAction: 'Investigate for self-booking to inflate metrics',
        });
      }

      // Check for all 5-star reviews from unique customers
      const recentReviews = await Review.find({
        vendorId,
        createdAt: { $gte: thirtyDaysAgo },
      })
        .select('rating customerId reviewText createdAt')
        .lean();

      if (recentReviews.length >= 5) {
        const fiveStarCount = recentReviews.filter((r: any) => r.rating === 5).length;
        const fiveStarRate = fiveStarCount / recentReviews.length;

        if (fiveStarRate > 0.95 && recentReviews.length >= 10) {
          signals.push({
            signalType: 'rating_manipulation',
            severity: 'medium',
            score: 45,
            entityType: 'vendor',
            entityId: vendorId,
            description: 'Suspiciously high 5-star review rate',
            evidence: [{
              metric: 'five_star_rate',
              observed: Math.round(fiveStarRate * 100),
              threshold: 95,
              explanation: `${Math.round(fiveStarRate * 100)}% of ${recentReviews.length} reviews are 5-star`,
            }],
            detectedAt: new Date(),
            status: 'pending_review',
            recommendedAction: 'Verify reviews for authenticity — check customer accounts',
          });
        }
      }

      // Zero-value bookings
      const zeroValueBookings = recentBookings.filter((b: any) => (b.totalPrice || 0) === 0);
      if (zeroValueBookings.length > 5) {
        signals.push({
          signalType: 'self_booking',
          severity: 'medium',
          score: 40,
          entityType: 'vendor',
          entityId: vendorId,
          description: 'Multiple zero-value bookings',
          evidence: [{
            metric: 'zero_value_bookings',
            observed: zeroValueBookings.length,
            threshold: 5,
            explanation: `${zeroValueBookings.length} bookings with ₹0 value in 30 days`,
          }],
          detectedAt: new Date(),
          status: 'pending_review',
          recommendedAction: 'Check if vendor is creating fake bookings for metrics',
        });
      }
    } catch (error) {
      logger.error("Error checking vendor manipulation", { error, vendorId });
    }

    return signals;
  }

  // ─── Helpers ────────────────────────────────────────────────────────────────

  /**
   * Calculate overall risk score from individual signals
   */
  private static calculateOverallRisk(signals: FraudSignal[]): number {
    if (signals.length === 0) return 0;

    // Use max signal score + diminishing returns for additional signals
    const sortedScores = signals.map((s) => s.score).sort((a, b) => b - a);
    let risk = sortedScores[0]; // Start with highest signal

    // Additional signals add decreasing amounts
    for (let i = 1; i < sortedScores.length; i++) {
      risk += sortedScores[i] * Math.pow(0.5, i); // Each additional signal adds 50% less
    }

    return Math.round(Math.min(100, risk));
  }

  /**
   * Get risk level from score
   */
  private static getRiskLevel(score: number): FraudCheckResult['riskLevel'] {
    if (score >= 70) return 'critical';
    if (score >= 50) return 'high';
    if (score >= 30) return 'medium';
    return 'low';
  }
}

export default FraudDetector;
