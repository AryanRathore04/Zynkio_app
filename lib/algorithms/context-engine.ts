/**
 * ═══════════════════════════════════════════════════════════════════════════════
 * CONTEXT-AWARE RECOMMENDATION ENGINE
 * ═══════════════════════════════════════════════════════════════════════════════
 *
 * Uses contextual signals to enhance recommendations:
 *   - Time of day (morning → haircuts, evening → spa)
 *   - Day of week (weekend → relaxation, weekday → quick services)
 *   - Seasonal trends (summer → skin care, winter → massage)
 *   - Location context
 *   - User engagement level
 *   - Booking frequency patterns
 *
 * Comparable to: Zomato's time-based restaurant suggestions
 * ═══════════════════════════════════════════════════════════════════════════════
 */

import { connectDB } from "@/lib/mongodb";
import { serverLogger as logger } from "@/lib/logger";

// ─── Types ──────────────────────────────────────────────────────────────────────

export interface ContextSignals {
  timeOfDay: 'morning' | 'afternoon' | 'evening' | 'night';
  dayOfWeek: number;         // 0 = Sunday, 6 = Saturday
  isWeekend: boolean;
  season: 'spring' | 'summer' | 'monsoon' | 'autumn' | 'winter';
  monthOfYear: number;       // 0-11
  hourOfDay: number;         // 0-23
  location?: {
    latitude: number;
    longitude: number;
    city?: string;
  };
  device: 'mobile' | 'tablet' | 'desktop';
  isHoliday?: boolean;
  userEngagement: 'new' | 'casual' | 'regular' | 'power_user';
}

export interface ContextBoost {
  category: string;
  boostFactor: number;      // 1.0 = no boost, 1.5 = 50% boost
  reason: string;
}

export interface SeasonalTrend {
  category: string;
  trendScore: number;        // 0–1
  weekOverWeekGrowth: number; // percentage
  reason: string;
}

export interface TimeBasedSuggestion {
  suggestedCategories: string[];
  suggestedPriceRange: { min: number; max: number };
  suggestedServiceDuration: { min: number; max: number };
  urgencyLevel: 'low' | 'medium' | 'high';
  personalMessage: string;
}

// ─── Category-Context Mapping ───────────────────────────────────────────────────

/**
 * Maps time contexts to category affinity boosts.
 * Based on typical Indian salon/service booking patterns.
 */
const TIME_CATEGORY_MAP: Record<string, Record<string, number>> = {
  morning: {
    haircut: 1.4,
    'hair styling': 1.3,
    shaving: 1.5,
    'beard trim': 1.4,
    facial: 1.2,
    'hair color': 1.2,
    makeup: 1.3,
    threading: 1.2,
  },
  afternoon: {
    spa: 1.3,
    massage: 1.3,
    facial: 1.4,
    'skin care': 1.3,
    'hair treatment': 1.2,
    manicure: 1.3,
    pedicure: 1.3,
    waxing: 1.2,
  },
  evening: {
    spa: 1.5,
    massage: 1.5,
    'hair styling': 1.4,
    makeup: 1.5,
    'party makeup': 1.6,
    'bridal makeup': 1.3,
    'nail art': 1.3,
    'body treatment': 1.4,
  },
  night: {
    'home service': 1.4,
    spa: 1.2,
    massage: 1.3,
    'relaxation': 1.3,
  },
};

const WEEKEND_BOOSTS: Record<string, number> = {
  spa: 1.4,
  massage: 1.4,
  'bridal makeup': 1.3,
  'party makeup': 1.5,
  'hair styling': 1.3,
  'nail art': 1.3,
  'body treatment': 1.3,
  facial: 1.2,
  'skin care': 1.2,
  'hair color': 1.2,
};

const WEEKDAY_BOOSTS: Record<string, number> = {
  haircut: 1.3,
  'beard trim': 1.3,
  shaving: 1.3,
  threading: 1.2,
  waxing: 1.2,
  'quick service': 1.4,
};

/**
 * Season-category mapping for Indian climate
 */
const SEASON_CATEGORY_MAP: Record<string, Record<string, number>> = {
  summer: {
    'skin care': 1.4,
    facial: 1.3,
    'hair treatment': 1.3,
    'de-tan': 1.5,
    'sun protection': 1.4,
    pedicure: 1.2,
    'body treatment': 1.2,
  },
  monsoon: {
    'hair treatment': 1.4,
    'anti-frizz': 1.5,
    'hair spa': 1.4,
    facial: 1.2,
    'skin care': 1.3,
    manicure: 1.2,
  },
  winter: {
    massage: 1.4,
    spa: 1.4,
    'body massage': 1.5,
    'oil massage': 1.4,
    'hot oil treatment': 1.5,
    facial: 1.3,
    'body wrap': 1.3,
  },
  spring: {
    'hair color': 1.3,
    'hair styling': 1.3,
    makeup: 1.3,
    'bridal makeup': 1.4,
    facial: 1.2,
    'skin care': 1.2,
  },
  autumn: {
    'hair treatment': 1.2,
    facial: 1.3,
    'hair color': 1.2,
    spa: 1.2,
  },
};

// ─── Context Engine ─────────────────────────────────────────────────────────────

export class ContextEngine {
  /**
   * Detect current context signals from the environment
   */
  static detectContext(
    location?: { latitude: number; longitude: number; city?: string },
    device: 'mobile' | 'tablet' | 'desktop' = 'mobile',
    userEngagement: 'new' | 'casual' | 'regular' | 'power_user' = 'casual',
  ): ContextSignals {
    const now = new Date();
    // Use IST (UTC+5:30) for Indian market
    const istOffset = 5.5 * 60 * 60 * 1000;
    const istNow = new Date(now.getTime() + istOffset);

    const hour = istNow.getUTCHours();
    const day = istNow.getUTCDay();
    const month = istNow.getUTCMonth();

    return {
      timeOfDay: this.getTimeOfDay(hour),
      dayOfWeek: day,
      isWeekend: day === 0 || day === 6,
      season: this.getSeason(month),
      monthOfYear: month,
      hourOfDay: hour,
      location,
      device,
      isHoliday: false, // Could be enhanced with a holiday calendar
      userEngagement,
    };
  }

  /**
   * Get context-based category boosts for recommendations
   */
  static getContextBoosts(context: ContextSignals): ContextBoost[] {
    const boosts: ContextBoost[] = [];

    // Time-of-day boosts
    const timeBoosts = TIME_CATEGORY_MAP[context.timeOfDay] || {};
    for (const [category, factor] of Object.entries(timeBoosts)) {
      boosts.push({
        category,
        boostFactor: factor,
        reason: `Popular during ${context.timeOfDay}`,
      });
    }

    // Weekend/weekday boosts
    const dayBoosts = context.isWeekend ? WEEKEND_BOOSTS : WEEKDAY_BOOSTS;
    for (const [category, factor] of Object.entries(dayBoosts)) {
      const existing = boosts.find((b) => b.category === category);
      if (existing) {
        existing.boostFactor *= factor;
        existing.reason += context.isWeekend
          ? ' • Weekend favorite'
          : ' • Quick weekday option';
      } else {
        boosts.push({
          category,
          boostFactor: factor,
          reason: context.isWeekend
            ? 'Popular on weekends'
            : 'Quick weekday service',
        });
      }
    }

    // Seasonal boosts
    const seasonBoosts = SEASON_CATEGORY_MAP[context.season] || {};
    for (const [category, factor] of Object.entries(seasonBoosts)) {
      const existing = boosts.find((b) => b.category === category);
      if (existing) {
        existing.boostFactor *= factor;
        existing.reason += ` • ${context.season} trending`;
      } else {
        boosts.push({
          category,
          boostFactor: factor,
          reason: `Trending this ${context.season}`,
        });
      }
    }

    // Clamp boost factors
    return boosts.map((b) => ({
      ...b,
      boostFactor: Math.min(b.boostFactor, 2.5), // Cap at 2.5x
    }));
  }

  /**
   * Apply context boosts to a vendor's match score
   */
  static applyContextToScore(
    baseScore: number,
    vendorCategories: string[],
    context: ContextSignals,
  ): { score: number; contextReasons: string[] } {
    const boosts = this.getContextBoosts(context);
    let totalBoost = 1.0;
    const contextReasons: string[] = [];

    for (const boost of boosts) {
      const matchingCats = vendorCategories.filter(
        (c) => c.toLowerCase().includes(boost.category.toLowerCase()) ||
               boost.category.toLowerCase().includes(c.toLowerCase()),
      );

      if (matchingCats.length > 0) {
        totalBoost *= boost.boostFactor;
        contextReasons.push(boost.reason);
      }
    }

    // User engagement boost
    if (context.userEngagement === 'power_user') {
      totalBoost *= 1.05; // Slight boost for engaged users
    }

    // Cap total boost
    totalBoost = Math.min(totalBoost, 2.0);

    return {
      score: Math.min(1.0, baseScore * totalBoost),
      contextReasons: contextReasons.slice(0, 3),
    };
  }

  /**
   * Get time-based service suggestions for the current context
   */
  static getTimeSuggestion(context: ContextSignals): TimeBasedSuggestion {
    let categories: string[];
    let priceRange: { min: number; max: number };
    let duration: { min: number; max: number };
    let urgency: 'low' | 'medium' | 'high';
    let message: string;

    switch (context.timeOfDay) {
      case 'morning':
        categories = ['haircut', 'shaving', 'beard trim', 'threading', 'facial'];
        priceRange = { min: 100, max: 800 };
        duration = { min: 15, max: 60 };
        urgency = context.isWeekend ? 'medium' : 'low';
        message = context.isWeekend
          ? '☀️ Good morning! Start your weekend with a fresh look'
          : '☀️ Quick morning grooming before your day begins';
        break;

      case 'afternoon':
        categories = ['spa', 'facial', 'manicure', 'pedicure', 'skin care', 'hair treatment'];
        priceRange = { min: 300, max: 2000 };
        duration = { min: 30, max: 90 };
        urgency = 'medium';
        message = context.isWeekend
          ? '🌤️ Perfect time for a relaxing spa session'
          : '🌤️ Take a break — treat yourself to a rejuvenating service';
        break;

      case 'evening':
        categories = ['hair styling', 'makeup', 'party makeup', 'spa', 'massage', 'nail art'];
        priceRange = { min: 500, max: 5000 };
        duration = { min: 30, max: 120 };
        urgency = 'high';
        message = context.isWeekend
          ? '🌆 Get ready for an amazing evening out!'
          : '🌆 Wind down with an evening pampering session';
        break;

      case 'night':
        categories = ['home service', 'massage', 'relaxation', 'spa'];
        priceRange = { min: 500, max: 3000 };
        duration = { min: 45, max: 90 };
        urgency = 'low';
        message = '🌙 Relax with a soothing at-home service';
        break;

      default:
        categories = ['haircut', 'facial', 'spa'];
        priceRange = { min: 200, max: 2000 };
        duration = { min: 30, max: 60 };
        urgency = 'medium';
        message = 'Discover services perfect for right now';
    }

    return {
      suggestedCategories: categories,
      suggestedPriceRange: priceRange,
      suggestedServiceDuration: duration,
      urgencyLevel: urgency,
      personalMessage: message,
    };
  }

  /**
   * Get seasonal trending categories with growth data
   */
  static async getSeasonalTrends(
    context: ContextSignals,
  ): Promise<SeasonalTrend[]> {
    try {
      await connectDB();
      const Booking = (await import("@/models/Booking")).default;
      const Service = (await import("@/models/Service")).default;

      const thisWeek = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
      const lastWeek = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000);

      // Get this week's category counts
      const thisWeekCategories = await Booking.aggregate([
        {
          $match: {
            createdAt: { $gte: thisWeek },
            status: { $in: ['confirmed', 'completed', 'pending'] },
            serviceId: { $exists: true },
          },
        },
        {
          $lookup: {
            from: 'services',
            let: { sid: { $toObjectId: '$serviceId' } },
            pipeline: [
              { $match: { $expr: { $eq: ['$_id', '$$sid'] } } },
              { $project: { category: 1 } },
            ],
            as: 'serviceInfo',
          },
        },
        { $unwind: { path: '$serviceInfo', preserveNullAndEmptyArrays: false } },
        {
          $group: {
            _id: '$serviceInfo.category',
            count: { $sum: 1 },
          },
        },
        { $sort: { count: -1 } },
        { $limit: 15 },
      ]);

      // Get last week's category counts for comparison
      const lastWeekCategories = await Booking.aggregate([
        {
          $match: {
            createdAt: { $gte: lastWeek, $lt: thisWeek },
            status: { $in: ['confirmed', 'completed', 'pending'] },
            serviceId: { $exists: true },
          },
        },
        {
          $lookup: {
            from: 'services',
            let: { sid: { $toObjectId: '$serviceId' } },
            pipeline: [
              { $match: { $expr: { $eq: ['$_id', '$$sid'] } } },
              { $project: { category: 1 } },
            ],
            as: 'serviceInfo',
          },
        },
        { $unwind: { path: '$serviceInfo', preserveNullAndEmptyArrays: false } },
        {
          $group: {
            _id: '$serviceInfo.category',
            count: { $sum: 1 },
          },
        },
      ]);

      const lastWeekMap = new Map(
        lastWeekCategories.map((c: any) => [c._id, c.count]),
      );

      const trends: SeasonalTrend[] = thisWeekCategories
        .filter((c: any) => c._id)
        .map((c: any) => {
          const lastCount = lastWeekMap.get(c._id) || 0;
          const growth = lastCount > 0
            ? Math.round(((c.count - lastCount) / lastCount) * 100)
            : c.count > 0 ? 100 : 0;

          // Combine seasonal boost with actual trend data
          const seasonalBoost = SEASON_CATEGORY_MAP[context.season]?.[c._id.toLowerCase()] || 1.0;
          const trendScore = Math.min(1, (c.count / 20) * seasonalBoost);

          return {
            category: c._id,
            trendScore: Math.round(trendScore * 100) / 100,
            weekOverWeekGrowth: growth,
            reason: growth > 20
              ? `${growth}% growth this week`
              : growth > 0
                ? 'Steadily popular'
                : `Trending this ${context.season}`,
          };
        })
        .sort((a: SeasonalTrend, b: SeasonalTrend) => b.trendScore - a.trendScore);

      return trends;
    } catch (error) {
      logger.error("Error getting seasonal trends", { error });
      return [];
    }
  }

  // ─── Helpers ────────────────────────────────────────────────────────────────

  private static getTimeOfDay(hour: number): ContextSignals['timeOfDay'] {
    if (hour >= 5 && hour < 12) return 'morning';
    if (hour >= 12 && hour < 17) return 'afternoon';
    if (hour >= 17 && hour < 21) return 'evening';
    return 'night';
  }

  /**
   * Get Indian season from month (IST-based calendar)
   */
  private static getSeason(month: number): ContextSignals['season'] {
    // Indian seasons:
    // Summer: March-May (2-4)
    // Monsoon: June-August (5-7)
    // Autumn: September-October (8-9)
    // Winter: November-February (10-11, 0-1)
    // Spring: Late Feb-March (overlap)
    if (month >= 2 && month <= 4) return 'summer';
    if (month >= 5 && month <= 7) return 'monsoon';
    if (month >= 8 && month <= 9) return 'autumn';
    if (month >= 10 || month <= 1) return 'winter';
    return 'spring';
  }
}

export default ContextEngine;
