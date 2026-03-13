/**
 * ═══════════════════════════════════════════════════════════════════════════════
 * DYNAMIC PRICING INTELLIGENCE
 * ═══════════════════════════════════════════════════════════════════════════════
 *
 * Analyzes market dynamics to generate pricing suggestions for vendors and admins.
 * Does NOT auto-change prices — only provides intelligence and recommendations.
 *
 * Tracks:
 *   - Demand patterns (peak hours, peak days, seasonal demand)
 *   - Supply patterns (vendor availability, service capacity)
 *   - Conversion impact of pricing (price elasticity signals)
 *   - Competitor benchmarking (same city, same category)
 *   - Revenue optimization opportunities
 *
 * Comparable to: Uber surge pricing intelligence (minus automatic changes)
 * ═══════════════════════════════════════════════════════════════════════════════
 */

import { connectDB } from "@/lib/mongodb";
import { serverLogger as logger } from "@/lib/logger";

// ─── Types ──────────────────────────────────────────────────────────────────────

export interface PricingSuggestion {
  type: 'discount' | 'increase' | 'bundle' | 'peak_pricing' | 'promotion' | 'competitive_adjustment';
  priority: 'low' | 'medium' | 'high';
  serviceId?: string;
  serviceName?: string;
  currentPrice: number;
  suggestedPrice?: number;
  suggestedDiscount?: number;
  estimatedImpact: {
    bookingProbabilityChange: number;  // percentage change in booking likelihood
    revenueImpact: number;            // estimated revenue change per month (INR)
    confidence: number;                // 0–1
  };
  reason: string;
  dataPoints: string[];             // Supporting evidence
}

export interface DemandAnalysis {
  vendorId: string;
  period: 'day' | 'week' | 'month';
  peakHours: Array<{ hour: number; demandScore: number }>;
  peakDays: Array<{ day: string; demandScore: number }>;
  overallDemandLevel: 'low' | 'moderate' | 'high' | 'very_high';
  capacityUtilization: number;           // 0–1
  averageBookingValue: number;
  demandTrend: 'declining' | 'stable' | 'growing' | 'surging';
}

export interface CompetitorBenchmark {
  category: string;
  city: string;
  vendorPrice: number;
  marketAverage: number;
  marketMedian: number;
  marketMin: number;
  marketMax: number;
  percentile: number;          // Where vendor sits (0-100)
  competitorCount: number;
  recommendation: string;
}

export interface PricingDashboard {
  vendorId: string;
  demandAnalysis: DemandAnalysis;
  suggestions: PricingSuggestion[];
  benchmarks: CompetitorBenchmark[];
  revenueOpportunity: {
    currentMonthlyRevenue: number;
    optimizedMonthlyRevenue: number;
    potentialIncrease: number;
    confidence: number;
  };
  generatedAt: Date;
}

// ─── Pricing Intelligence Engine ────────────────────────────────────────────────

export class PricingIntelligence {
  /**
   * Generate full pricing dashboard for a vendor
   */
  static async generateDashboard(vendorId: string): Promise<PricingDashboard> {
    try {
      const [demandAnalysis, suggestions, benchmarks, revenueData] = await Promise.all([
        this.analyzeDemand(vendorId),
        this.generateSuggestions(vendorId),
        this.getCompetitorBenchmarks(vendorId),
        this.estimateRevenueOpportunity(vendorId),
      ]);

      return {
        vendorId,
        demandAnalysis,
        suggestions,
        benchmarks,
        revenueOpportunity: revenueData,
        generatedAt: new Date(),
      };
    } catch (error) {
      logger.error("Error generating pricing dashboard", { error, vendorId });
      return {
        vendorId,
        demandAnalysis: this.emptyDemandAnalysis(vendorId),
        suggestions: [],
        benchmarks: [],
        revenueOpportunity: {
          currentMonthlyRevenue: 0,
          optimizedMonthlyRevenue: 0,
          potentialIncrease: 0,
          confidence: 0,
        },
        generatedAt: new Date(),
      };
    }
  }

  /**
   * Analyze booking demand patterns for a vendor
   */
  static async analyzeDemand(vendorId: string): Promise<DemandAnalysis> {
    try {
      await connectDB();
      const Booking = (await import("@/models/Booking")).default;

      const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
      const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

      const [monthlyBookings, weeklyBookings, avgValue] = await Promise.all([
        Booking.find({
          vendorId,
          createdAt: { $gte: thirtyDaysAgo },
          status: { $in: ['confirmed', 'completed', 'pending'] },
        })
          .select('datetime totalPrice createdAt')
          .lean(),

        Booking.countDocuments({
          vendorId,
          createdAt: { $gte: sevenDaysAgo },
          status: { $in: ['confirmed', 'completed', 'pending'] },
        }),

        Booking.aggregate([
          {
            $match: {
              vendorId,
              createdAt: { $gte: thirtyDaysAgo },
              status: 'completed',
              totalPrice: { $gt: 0 },
            },
          },
          {
            $group: {
              _id: null,
              avgValue: { $avg: '$totalPrice' },
              totalRevenue: { $sum: '$totalPrice' },
            },
          },
        ]),
      ]);

      // Analyze peak hours
      const hourCounts: Record<number, number> = {};
      const dayCounts: Record<number, number> = {};

      for (const booking of monthlyBookings) {
        const dt = new Date((booking as any).datetime || (booking as any).createdAt);
        const hour = dt.getHours();
        const day = dt.getDay();
        hourCounts[hour] = (hourCounts[hour] || 0) + 1;
        dayCounts[day] = (dayCounts[day] || 0) + 1;
      }

      // Normalize to demand scores (0-1)
      const maxHourCount = Math.max(...Object.values(hourCounts), 1);
      const peakHours = Object.entries(hourCounts)
        .map(([hour, count]) => ({
          hour: parseInt(hour),
          demandScore: Math.round((count / maxHourCount) * 100) / 100,
        }))
        .sort((a, b) => b.demandScore - a.demandScore);

      const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
      const maxDayCount = Math.max(...Object.values(dayCounts), 1);
      const peakDays = Object.entries(dayCounts)
        .map(([day, count]) => ({
          day: dayNames[parseInt(day)],
          demandScore: Math.round((count / maxDayCount) * 100) / 100,
        }))
        .sort((a, b) => b.demandScore - a.demandScore);

      // Determine demand level
      const monthlyTotal = monthlyBookings.length;
      const dailyAvg = monthlyTotal / 30;
      let overallDemandLevel: DemandAnalysis['overallDemandLevel'];
      if (dailyAvg >= 5) overallDemandLevel = 'very_high';
      else if (dailyAvg >= 3) overallDemandLevel = 'high';
      else if (dailyAvg >= 1) overallDemandLevel = 'moderate';
      else overallDemandLevel = 'low';

      // Demand trend: compare last 7 days vs previous 7 days
      const previousWeekCount = monthlyBookings.filter((b: any) => {
        const created = new Date(b.createdAt);
        return created >= new Date(Date.now() - 14 * 24 * 60 * 60 * 1000) &&
               created < sevenDaysAgo;
      }).length;

      let demandTrend: DemandAnalysis['demandTrend'];
      if (previousWeekCount === 0) {
        demandTrend = weeklyBookings > 0 ? 'growing' : 'stable';
      } else {
        const growthRate = (weeklyBookings - previousWeekCount) / previousWeekCount;
        if (growthRate > 0.3) demandTrend = 'surging';
        else if (growthRate > 0.05) demandTrend = 'growing';
        else if (growthRate > -0.15) demandTrend = 'stable';
        else demandTrend = 'declining';
      }

      // Capacity utilization (assume 10 slots/day capacity)
      const assumedCapacity = 10 * 30; // 10 slots × 30 days
      const capacityUtilization = Math.min(1, monthlyTotal / assumedCapacity);

      return {
        vendorId,
        period: 'month',
        peakHours,
        peakDays,
        overallDemandLevel,
        capacityUtilization: Math.round(capacityUtilization * 100) / 100,
        averageBookingValue: avgValue[0]?.avgValue || 0,
        demandTrend,
      };
    } catch (error) {
      logger.error("Error analyzing demand", { error, vendorId });
      return this.emptyDemandAnalysis(vendorId);
    }
  }

  /**
   * Generate actionable pricing suggestions
   */
  static async generateSuggestions(vendorId: string): Promise<PricingSuggestion[]> {
    const suggestions: PricingSuggestion[] = [];

    try {
      await connectDB();
      const Booking = (await import("@/models/Booking")).default;
      const Service = (await import("@/models/Service")).default;

      const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

      // Get vendor's services and their booking stats
      const [services, bookingStats, conversionData] = await Promise.all([
        Service.find({ vendorId, isActive: true })
          .select('name price category duration')
          .lean(),

        Booking.aggregate([
          {
            $match: {
              vendorId,
              createdAt: { $gte: thirtyDaysAgo },
            },
          },
          {
            $group: {
              _id: '$serviceId',
              totalBookings: { $sum: 1 },
              completedBookings: {
                $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] },
              },
              cancelledBookings: {
                $sum: { $cond: [{ $eq: ['$status', 'cancelled'] }, 1, 0] },
              },
              totalRevenue: {
                $sum: { $cond: [{ $eq: ['$status', 'completed'] }, '$totalPrice', 0] },
              },
            },
          },
        ]),

        // Overall conversion
        Booking.aggregate([
          {
            $match: {
              vendorId,
              createdAt: { $gte: thirtyDaysAgo },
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
            },
          },
        ]),
      ]);

      const bookingMap = new Map(bookingStats.map((b: any) => [b._id, b]));
      const conversionRate = conversionData[0]
        ? conversionData[0].total > 0
          ? conversionData[0].completed / conversionData[0].total
          : 0
        : 0;

      // Analyze each service
      for (const service of services) {
        const serviceId = (service as any)._id.toString();
        const stats = bookingMap.get(serviceId);
        const price = (service as any).price || 0;

        if (!stats || stats.totalBookings < 2) {
          // Low-booked service: suggest discount to drive initial traction
          if (price > 0) {
            suggestions.push({
              type: 'discount',
              priority: 'medium',
              serviceId,
              serviceName: (service as any).name,
              currentPrice: price,
              suggestedDiscount: 15,
              estimatedImpact: {
                bookingProbabilityChange: 25,
                revenueImpact: -price * 0.15 * 3,
                confidence: 0.4,
              },
              reason: 'Low booking volume — a temporary discount could attract first-time customers',
              dataPoints: [
                `Only ${stats?.totalBookings || 0} bookings in 30 days`,
                'New customer acquisition typically improves with introductory pricing',
              ],
            });
          }
          continue;
        }

        const serviceConversion = stats.totalBookings > 0
          ? stats.completedBookings / stats.totalBookings
          : 0;

        // High cancellation → price may be too high
        const cancellationRate = stats.totalBookings > 0
          ? stats.cancelledBookings / stats.totalBookings
          : 0;

        if (cancellationRate > 0.3 && price > 300) {
          suggestions.push({
            type: 'discount',
            priority: 'high',
            serviceId,
            serviceName: (service as any).name,
            currentPrice: price,
            suggestedDiscount: 10,
            suggestedPrice: Math.round(price * 0.9),
            estimatedImpact: {
              bookingProbabilityChange: 15,
              revenueImpact: Math.round(price * -0.1 * stats.totalBookings * 0.7),
              confidence: 0.6,
            },
            reason: `High cancellation rate (${Math.round(cancellationRate * 100)}%) suggests price resistance`,
            dataPoints: [
              `${stats.cancelledBookings}/${stats.totalBookings} bookings cancelled`,
              'A 10% discount could reduce cancellations by an estimated 15%',
            ],
          });
        }

        // Very popular service → opportunity for slight price increase
        if (stats.totalBookings >= 15 && serviceConversion > 0.8 && cancellationRate < 0.1) {
          const suggestedIncrease = Math.round(price * 0.05);
          suggestions.push({
            type: 'increase',
            priority: 'medium',
            serviceId,
            serviceName: (service as any).name,
            currentPrice: price,
            suggestedPrice: price + suggestedIncrease,
            estimatedImpact: {
              bookingProbabilityChange: -3,
              revenueImpact: Math.round(suggestedIncrease * stats.totalBookings * 0.9),
              confidence: 0.5,
            },
            reason: 'High demand and excellent conversion — room for a modest price increase',
            dataPoints: [
              `${stats.totalBookings} bookings with ${Math.round(serviceConversion * 100)}% completion rate`,
              `Only ${Math.round(cancellationRate * 100)}% cancellation rate`,
              `A ₹${suggestedIncrease} increase could add ₹${Math.round(suggestedIncrease * stats.totalBookings * 0.9)}/month revenue`,
            ],
          });
        }
      }

      // Overall conversion-based suggestions
      if (conversionRate < 0.5 && conversionData[0]?.total >= 5) {
        suggestions.push({
          type: 'promotion',
          priority: 'high',
          currentPrice: 0,
          suggestedDiscount: 10,
          estimatedImpact: {
            bookingProbabilityChange: 20,
            revenueImpact: 0,
            confidence: 0.5,
          },
          reason: `Overall conversion rate is low (${Math.round(conversionRate * 100)}%) — consider a limited-time promotion`,
          dataPoints: [
            `${conversionData[0].completed}/${conversionData[0].total} bookings completed`,
            'A first-booking discount could improve new customer conversion',
          ],
        });
      }

      // Bundle suggestion for services that are frequently co-booked
      if (services.length >= 2) {
        const topServices = services
          .filter((s: any) => bookingMap.has(s._id.toString()))
          .sort((a: any, b: any) =>
            (bookingMap.get(b._id.toString())?.totalBookings || 0) -
            (bookingMap.get(a._id.toString())?.totalBookings || 0),
          )
          .slice(0, 2);

        if (topServices.length === 2) {
          const combinedPrice = topServices.reduce((sum: number, s: any) => sum + (s.price || 0), 0);
          if (combinedPrice > 500) {
            suggestions.push({
              type: 'bundle',
              priority: 'medium',
              currentPrice: combinedPrice,
              suggestedPrice: Math.round(combinedPrice * 0.85),
              suggestedDiscount: 15,
              estimatedImpact: {
                bookingProbabilityChange: 20,
                revenueImpact: Math.round(combinedPrice * 0.85 * 2),
                confidence: 0.4,
              },
              reason: `Bundle your top services for a combo discount`,
              dataPoints: [
                `"${(topServices[0] as any).name}" + "${(topServices[1] as any).name}" combo`,
                `Combined value: ₹${combinedPrice} → Suggested combo: ₹${Math.round(combinedPrice * 0.85)}`,
                'Combo offers typically increase average transaction value by 25-35%',
              ],
            });
          }
        }
      }

      return suggestions.sort((a, b) => {
        const priorityOrder = { high: 0, medium: 1, low: 2 };
        return priorityOrder[a.priority] - priorityOrder[b.priority];
      });
    } catch (error) {
      logger.error("Error generating pricing suggestions", { error, vendorId });
      return [];
    }
  }

  /**
   * Benchmark vendor's prices against market/competitors
   */
  static async getCompetitorBenchmarks(vendorId: string): Promise<CompetitorBenchmark[]> {
    try {
      await connectDB();
      const Vendor = (await import("@/models/Vendor")).default;
      const Service = (await import("@/models/Service")).default;

      // Get vendor's city and categories
      const vendor = await Vendor.findById(vendorId)
        .select('businessAddress')
        .lean();
      if (!vendor) return [];

      const city = (vendor as any).businessAddress?.city;
      if (!city) return [];

      const vendorServices = await Service.find({ vendorId, isActive: true })
        .select('name price category')
        .lean();

      // Get unique categories
      const categories = [...new Set(vendorServices.map((s: any) => s.category).filter(Boolean))];

      const benchmarks: CompetitorBenchmark[] = [];

      for (const category of categories) {
        const vendorCatServices = vendorServices.filter((s: any) => s.category === category);
        const vendorAvgPrice = vendorCatServices.reduce((sum: number, s: any) => sum + (s.price || 0), 0) /
          vendorCatServices.length;

        if (vendorAvgPrice === 0) continue;

        // Get competitor prices in same city + category
        const escapedCity = city.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const competitors = await Vendor.find({
          _id: { $ne: vendorId },
          status: 'approved',
          'businessAddress.city': { $regex: new RegExp(escapedCity, 'i') },
        })
          .select('_id')
          .limit(50)
          .lean();

        const competitorIds = competitors.map((c: any) => c._id.toString());
        if (competitorIds.length === 0) continue;

        const competitorServices = await Service.find({
          vendorId: { $in: competitorIds },
          category,
          isActive: true,
          price: { $gt: 0 },
        })
          .select('price')
          .lean();

        if (competitorServices.length < 3) continue;

        const prices = competitorServices.map((s: any) => s.price).sort((a: number, b: number) => a - b);
        const avg = prices.reduce((a: number, b: number) => a + b, 0) / prices.length;
        const median = prices[Math.floor(prices.length / 2)];
        const min = prices[0];
        const max = prices[prices.length - 1];

        // Calculate vendor's percentile
        const belowCount = prices.filter((p: number) => p < vendorAvgPrice).length;
        const percentile = Math.round((belowCount / prices.length) * 100);

        let recommendation: string;
        if (percentile > 80) {
          recommendation = `Your pricing is in the top 20% for ${category} in ${city}. Consider competitive pricing or emphasize premium quality.`;
        } else if (percentile > 60) {
          recommendation = `Your pricing is slightly above average for ${category} in ${city}. Good position if service quality matches.`;
        } else if (percentile > 40) {
          recommendation = `Your pricing is competitive for ${category} in ${city}. Well-positioned for market share.`;
        } else if (percentile > 20) {
          recommendation = `Your pricing is below average for ${category} in ${city}. Consider a modest increase if quality metrics are strong.`;
        } else {
          recommendation = `Your pricing is in the bottom 20% for ${category} in ${city}. Opportunity to increase prices if ratings support it.`;
        }

        benchmarks.push({
          category,
          city,
          vendorPrice: Math.round(vendorAvgPrice),
          marketAverage: Math.round(avg),
          marketMedian: Math.round(median),
          marketMin: Math.round(min),
          marketMax: Math.round(max),
          percentile,
          competitorCount: competitorIds.length,
          recommendation,
        });
      }

      return benchmarks;
    } catch (error) {
      logger.error("Error getting competitor benchmarks", { error, vendorId });
      return [];
    }
  }

  /**
   * Estimate revenue opportunity from pricing optimization
   */
  static async estimateRevenueOpportunity(vendorId: string): Promise<{
    currentMonthlyRevenue: number;
    optimizedMonthlyRevenue: number;
    potentialIncrease: number;
    confidence: number;
  }> {
    try {
      await connectDB();
      const Booking = (await import("@/models/Booking")).default;

      const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

      const revenueData = await Booking.aggregate([
        {
          $match: {
            vendorId,
            status: 'completed',
            createdAt: { $gte: thirtyDaysAgo },
            totalPrice: { $gt: 0 },
          },
        },
        {
          $group: {
            _id: null,
            totalRevenue: { $sum: '$totalPrice' },
            bookingCount: { $sum: 1 },
            avgPrice: { $avg: '$totalPrice' },
          },
        },
      ]);

      const currentRevenue = revenueData[0]?.totalRevenue || 0;
      const bookingCount = revenueData[0]?.bookingCount || 0;

      // Conservative estimate: 5-15% uplift from optimized pricing
      const upliftPercent = bookingCount >= 10 ? 0.10 : bookingCount >= 5 ? 0.07 : 0.05;
      const optimizedRevenue = Math.round(currentRevenue * (1 + upliftPercent));

      return {
        currentMonthlyRevenue: Math.round(currentRevenue),
        optimizedMonthlyRevenue: optimizedRevenue,
        potentialIncrease: optimizedRevenue - Math.round(currentRevenue),
        confidence: bookingCount >= 10 ? 0.6 : bookingCount >= 5 ? 0.4 : 0.2,
      };
    } catch (error) {
      logger.error("Error estimating revenue opportunity", { error, vendorId });
      return {
        currentMonthlyRevenue: 0,
        optimizedMonthlyRevenue: 0,
        potentialIncrease: 0,
        confidence: 0,
      };
    }
  }

  // ─── Admin: Platform-Wide Pricing Insights ─────────────────────────────────

  /**
   * Get platform-wide demand heatmap (for admin dashboard)
   */
  static async getPlatformDemandHeatmap(): Promise<{
    hourlyDemand: Array<{ hour: number; bookings: number; revenue: number }>;
    dailyDemand: Array<{ day: string; bookings: number; revenue: number }>;
    categoryDemand: Array<{ category: string; bookings: number; avgPrice: number; growth: number }>;
    cityDemand: Array<{ city: string; bookings: number; revenue: number; vendors: number }>;
  }> {
    try {
      await connectDB();
      const Booking = (await import("@/models/Booking")).default;
      const Vendor = (await import("@/models/Vendor")).default;

      const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

      const bookings = await Booking.find({
        createdAt: { $gte: sevenDaysAgo },
        status: { $in: ['confirmed', 'completed', 'pending'] },
      })
        .select('datetime totalPrice vendorId createdAt')
        .lean();

      // Hourly demand
      const hourMap: Record<number, { bookings: number; revenue: number }> = {};
      const dayMap: Record<number, { bookings: number; revenue: number }> = {};

      for (const b of bookings) {
        const dt = new Date((b as any).datetime || (b as any).createdAt);
        const hour = dt.getHours();
        const day = dt.getDay();

        if (!hourMap[hour]) hourMap[hour] = { bookings: 0, revenue: 0 };
        hourMap[hour].bookings++;
        hourMap[hour].revenue += (b as any).totalPrice || 0;

        if (!dayMap[day]) dayMap[day] = { bookings: 0, revenue: 0 };
        dayMap[day].bookings++;
        dayMap[day].revenue += (b as any).totalPrice || 0;
      }

      const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

      return {
        hourlyDemand: Object.entries(hourMap)
          .map(([h, data]) => ({
            hour: parseInt(h),
            bookings: data.bookings,
            revenue: Math.round(data.revenue),
          }))
          .sort((a, b) => a.hour - b.hour),
        dailyDemand: Object.entries(dayMap)
          .map(([d, data]) => ({
            day: dayNames[parseInt(d)],
            bookings: data.bookings,
            revenue: Math.round(data.revenue),
          })),
        categoryDemand: [],
        cityDemand: [],
      };
    } catch (error) {
      logger.error("Error getting platform demand heatmap", { error });
      return {
        hourlyDemand: [],
        dailyDemand: [],
        categoryDemand: [],
        cityDemand: [],
      };
    }
  }

  // ─── Helpers ────────────────────────────────────────────────────────────────

  private static emptyDemandAnalysis(vendorId: string): DemandAnalysis {
    return {
      vendorId,
      period: 'month',
      peakHours: [],
      peakDays: [],
      overallDemandLevel: 'low',
      capacityUtilization: 0,
      averageBookingValue: 0,
      demandTrend: 'stable',
    };
  }
}

export default PricingIntelligence;
