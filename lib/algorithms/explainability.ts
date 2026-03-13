/**
 * ═══════════════════════════════════════════════════════════════════════════════
 * ALGORITHM EXPLAINABILITY LAYER
 * ═══════════════════════════════════════════════════════════════════════════════
 *
 * Makes all algorithm decisions transparent and auditable. Provides human-
 * readable explanations for:
 *   - Why a vendor ranks at position X
 *   - Why a recommendation was made
 *   - What factors contributed to a score
 *   - Fraud detection reasoning
 *   - Price suggestion rationale
 *
 * Audiences:
 *   - Admin: Full algorithmic transparency for monitoring & governance
 *   - Vendor: "Here's why you rank where you do" insights
 *   - Customer: "Why we recommended this" (lightweight)
 *
 * Comparable to: Amazon "Why was I recommended this?", Google Ads Quality Score
 * ═══════════════════════════════════════════════════════════════════════════════
 */

import { serverLogger as logger } from "@/lib/logger";
import type { ScoringResult, ScoringFactor } from "./scoring-engine";
import type { ConversionPrediction } from "./conversion-optimizer";
import type { FraudCheckResult, FraudSignal } from "./fraud-detector";
import type { PricingSuggestion } from "./pricing-intelligence";

// ─── Types ──────────────────────────────────────────────────────────────────────

export interface AlgorithmExplanation {
  entityId: string;
  entityType: 'vendor' | 'customer' | 'booking' | 'search';
  algorithm: string;
  version: string;
  timestamp: Date;
  summary: string;                   // One-line human-readable summary
  details: ExplanationDetail[];      // Factor-by-factor breakdown
  visualData?: {
    factorChart: Array<{ name: string; value: number; maxValue: number }>;
    comparisonData?: { entityScore: number; averageScore: number; topScore: number };
  };
  audience: 'admin' | 'vendor' | 'customer';
}

export interface ExplanationDetail {
  factor: string;
  value: string;
  impact: 'strong_positive' | 'positive' | 'neutral' | 'negative' | 'strong_negative';
  contribution: number;            // How much this factor contributed to final score (0-1)
  explanation: string;             // Human-readable explanation
  improvementTip?: string;         // How to improve this factor (for vendor audience)
}

export interface RankingExplanation {
  vendorId: string;
  rank: number;
  totalVendors: number;
  overallScore: number;
  percentile: number;
  strengths: string[];
  weaknesses: string[];
  recommendations: string[];
  factorBreakdown: ExplanationDetail[];
}

export interface RecommendationExplanation {
  vendorId: string;
  userId: string;
  algorithm: string;
  reason: string;                  // "Because you booked similar services"
  signals: Array<{
    type: 'booking_history' | 'category_preference' | 'location' | 'trending' | 'collaborative' | 'similar_users';
    description: string;
    strength: number;
  }>;
}

// ─── Explainability Engine ──────────────────────────────────────────────────────

export class ExplainabilityEngine {
  /**
   * Explain a vendor's ranking score (for vendor dashboard)
   */
  static explainVendorRanking(
    vendorId: string,
    scoringResult: ScoringResult,
    context?: {
      totalVendors?: number;
      averageScore?: number;
      topScore?: number;
    }
  ): RankingExplanation {
    const details = scoringResult.factors.map((factor: ScoringFactor) => {
      const contribution = factor.weight * factor.normalizedValue;
      let impact: ExplanationDetail['impact'];
      if (factor.normalizedValue >= 0.8) impact = 'strong_positive';
      else if (factor.normalizedValue >= 0.6) impact = 'positive';
      else if (factor.normalizedValue >= 0.4) impact = 'neutral';
      else if (factor.normalizedValue >= 0.2) impact = 'negative';
      else impact = 'strong_negative';

      return {
        factor: factor.name,
        value: `${Math.round(factor.normalizedValue * 100)}%`,
        impact,
        contribution: Math.round(contribution * 100) / 100,
        explanation: this.generateFactorExplanation(factor.name, factor.normalizedValue),
        improvementTip: this.generateImprovementTip(factor.name, factor.normalizedValue),
      };
    });

    // Sort by contribution (highest first)
    details.sort((a: ExplanationDetail, b: ExplanationDetail) => b.contribution - a.contribution);

    const strengths = details
      .filter((d: ExplanationDetail) => d.impact === 'strong_positive' || d.impact === 'positive')
      .map((d: ExplanationDetail) => d.explanation);

    const weaknesses = details
      .filter((d: ExplanationDetail) => d.impact === 'negative' || d.impact === 'strong_negative')
      .map((d: ExplanationDetail) => d.explanation);

    const recommendations = details
      .filter((d: ExplanationDetail) => d.improvementTip && (d.impact === 'negative' || d.impact === 'strong_negative' || d.impact === 'neutral'))
      .map((d: ExplanationDetail) => d.improvementTip!)
      .slice(0, 3); // Top 3 actionable recommendations

    // Calculate rank/percentile
    const totalVendors = context?.totalVendors || 100;
    const avgScore = context?.averageScore || 0.5;
    const percentile = scoringResult.finalScore >= avgScore
      ? 50 + (scoringResult.finalScore - avgScore) / (1 - avgScore) * 50
      : (scoringResult.finalScore / avgScore) * 50;

    return {
      vendorId,
      rank: 0, // Caller fills this based on actual ranking
      totalVendors,
      overallScore: Math.round(scoringResult.finalScore * 100) / 100,
      percentile: Math.round(Math.min(99, Math.max(1, percentile))),
      strengths,
      weaknesses,
      recommendations,
      factorBreakdown: details,
    };
  }

  /**
   * Explain why a vendor was recommended to a user (for customer UI)
   */
  static explainRecommendation(
    vendorId: string,
    userId: string,
    algorithmUsed: string,
    signals: {
      fromBookingHistory?: boolean;
      fromCategory?: string;
      fromLocation?: boolean;
      fromTrending?: boolean;
      fromCollaborative?: boolean;
      fromSimilarUsers?: boolean;
      fromSameSession?: boolean;
      score?: number;
    }
  ): RecommendationExplanation {
    const explanationSignals: RecommendationExplanation['signals'] = [];
    const reasons: string[] = [];

    if (signals.fromBookingHistory) {
      explanationSignals.push({
        type: 'booking_history',
        description: 'Based on your previous bookings',
        strength: 0.9,
      });
      reasons.push('your past bookings');
    }

    if (signals.fromCategory) {
      explanationSignals.push({
        type: 'category_preference',
        description: `You've shown interest in ${signals.fromCategory} services`,
        strength: 0.7,
      });
      reasons.push(`your interest in ${signals.fromCategory}`);
    }

    if (signals.fromLocation) {
      explanationSignals.push({
        type: 'location',
        description: 'Close to your location',
        strength: 0.6,
      });
      reasons.push('proximity to your location');
    }

    if (signals.fromTrending) {
      explanationSignals.push({
        type: 'trending',
        description: 'Trending in your area',
        strength: 0.5,
      });
      reasons.push('popularity in your area');
    }

    if (signals.fromCollaborative) {
      explanationSignals.push({
        type: 'collaborative',
        description: 'Customers who booked similar services also liked this',
        strength: 0.8,
      });
      reasons.push('what similar customers liked');
    }

    if (signals.fromSimilarUsers) {
      explanationSignals.push({
        type: 'similar_users',
        description: 'Popular with users who have similar tastes',
        strength: 0.75,
      });
      reasons.push('preferences of similar users');
    }

    // Build human-readable reason
    let reason: string;
    if (reasons.length === 0) {
      reason = 'Recommended based on overall quality and relevance';
    } else if (reasons.length === 1) {
      reason = `Recommended based on ${reasons[0]}`;
    } else {
      const last = reasons.pop();
      reason = `Recommended based on ${reasons.join(', ')} and ${last}`;
    }

    return {
      vendorId,
      userId,
      algorithm: algorithmUsed,
      reason,
      signals: explanationSignals.sort((a, b) => b.strength - a.strength),
    };
  }

  /**
   * Explain conversion prediction (for admin/vendor)
   */
  static explainConversionPrediction(prediction: ConversionPrediction): AlgorithmExplanation {
    const details: ExplanationDetail[] = prediction.factors.map(factor => ({
      factor: factor.name,
      value: `${factor.value}${typeof factor.value === 'number' && factor.value <= 1 ? '%' : ''}`,
      impact: factor.impact === 'positive' ? 'positive' : factor.impact === 'negative' ? 'negative' : 'neutral',
      contribution: factor.weight,
      explanation: factor.description,
      improvementTip: factor.impact === 'negative'
        ? prediction.suggestions.find(s =>
            s.toLowerCase().includes(factor.name.toLowerCase().split(' ')[0])
          ) || undefined
        : undefined,
    }));

    const segmentDescriptions: Record<string, string> = {
      top_performer: 'This vendor is a top performer with excellent conversion rates',
      good: 'This vendor has good conversion metrics with room for improvement',
      average: 'This vendor has average conversion — targeted improvements recommended',
      needs_improvement: 'This vendor needs attention — conversion rate is below expectations',
      insufficient_data: 'Not enough data to reliably assess conversion performance',
    };

    return {
      entityId: prediction.vendorId,
      entityType: 'vendor',
      algorithm: 'ConversionOptimizer',
      version: '2.0.0',
      timestamp: new Date(),
      summary: segmentDescriptions[prediction.segment] || 'Conversion analysis complete',
      details,
      visualData: {
        factorChart: prediction.factors.map(f => ({
          name: f.name,
          value: typeof f.value === 'number' ? f.value : 0,
          maxValue: 1,
        })),
      },
      audience: 'vendor',
    };
  }

  /**
   * Explain fraud detection result (for admin only)
   */
  static explainFraudCheck(result: FraudCheckResult): AlgorithmExplanation {
    const details: ExplanationDetail[] = result.signals.map((signal: FraudSignal) => ({
      factor: signal.signalType.replace(/_/g, ' ').replace(/\b\w/g, (c: string) => c.toUpperCase()),
      value: `${signal.severity} severity`,
      impact: signal.severity === 'high' ? 'strong_negative' as const
        : signal.severity === 'medium' ? 'negative' as const
        : 'neutral' as const,
      contribution: signal.score / 100,
      explanation: signal.description,
    }));

    let summary: string;
    if (result.overallRiskScore >= 70) {
      summary = `HIGH RISK (${result.overallRiskScore}%) — ${result.signals.length} fraud signals detected. Manual review recommended.`;
    } else if (result.overallRiskScore >= 40) {
      summary = `MODERATE RISK (${result.overallRiskScore}%) — ${result.signals.length} signals detected. Monitor closely.`;
    } else {
      summary = `LOW RISK (${result.overallRiskScore}%) — No significant fraud indicators.`;
    }

    return {
      entityId: result.userId,
      entityType: 'customer',
      algorithm: 'FraudDetector',
      version: '2.0.0',
      timestamp: new Date(),
      summary,
      details,
      visualData: {
        factorChart: result.signals.map((s: FraudSignal) => ({
          name: s.signalType,
          value: s.score / 100,
          maxValue: 1,
        })),
      },
      audience: 'admin',
    };
  }

  /**
   * Explain pricing suggestion (for vendor)
   */
  static explainPricingSuggestion(suggestion: PricingSuggestion): AlgorithmExplanation {
    const details: ExplanationDetail[] = [];

    // Price detail
    if (suggestion.suggestedPrice) {
      const change = suggestion.suggestedPrice - suggestion.currentPrice;
      details.push({
        factor: 'Suggested Price Change',
        value: `₹${suggestion.currentPrice} → ₹${suggestion.suggestedPrice} (${change > 0 ? '+' : ''}₹${change})`,
        impact: suggestion.type === 'increase' ? 'positive' : 'neutral',
        contribution: 0.5,
        explanation: suggestion.reason,
      });
    }

    // Impact detail
    details.push({
      factor: 'Estimated Booking Impact',
      value: `${suggestion.estimatedImpact.bookingProbabilityChange > 0 ? '+' : ''}${suggestion.estimatedImpact.bookingProbabilityChange}%`,
      impact: suggestion.estimatedImpact.bookingProbabilityChange > 0 ? 'positive' : 'negative',
      contribution: 0.3,
      explanation: `Expected ${Math.abs(suggestion.estimatedImpact.bookingProbabilityChange)}% ${suggestion.estimatedImpact.bookingProbabilityChange > 0 ? 'increase' : 'decrease'} in bookings`,
    });

    // Revenue impact
    details.push({
      factor: 'Revenue Impact',
      value: `₹${Math.abs(suggestion.estimatedImpact.revenueImpact)}/month`,
      impact: suggestion.estimatedImpact.revenueImpact > 0 ? 'positive' : 'negative',
      contribution: 0.2,
      explanation: `Estimated ${suggestion.estimatedImpact.revenueImpact > 0 ? 'increase' : 'decrease'} of ₹${Math.abs(suggestion.estimatedImpact.revenueImpact)} per month`,
    });

    // Data points
    for (const dp of suggestion.dataPoints) {
      details.push({
        factor: 'Supporting Data',
        value: dp,
        impact: 'neutral',
        contribution: 0,
        explanation: dp,
      });
    }

    return {
      entityId: suggestion.serviceId || 'overall',
      entityType: 'vendor',
      algorithm: 'PricingIntelligence',
      version: '2.0.0',
      timestamp: new Date(),
      summary: `${suggestion.type.toUpperCase()}: ${suggestion.reason}`,
      details,
      audience: 'vendor',
    };
  }

  // ─── Admin: Algorithm Health Dashboard ──────────────────────────────────────

  /**
   * Get algorithm health summary (for admin dashboard)
   */
  static getAlgorithmVersion(): Record<string, { version: string; description: string; factors: number }> {
    return {
      ScoringEngine: {
        version: '2.0.0',
        description: 'Unified weighted scoring framework for all ranking algorithms',
        factors: 10,
      },
      ContentBasedFilter: {
        version: '2.0.0',
        description: 'Content-based recommendation using cosine similarity on feature vectors',
        factors: 5,
      },
      CollaborativeFilter: {
        version: '2.0.0',
        description: 'Multi-method collaborative filtering (User-User, Item-Item, Session)',
        factors: 3,
      },
      ContextEngine: {
        version: '2.0.0',
        description: 'Context-aware ranking using time, day, season signals (IST)',
        factors: 4,
      },
      SearchRankingEngine: {
        version: '2.0.0',
        description: 'Multi-signal enhanced search with query understanding and spell correction',
        factors: 8,
      },
      FraudDetector: {
        version: '2.0.0',
        description: 'Fraud & abuse detection (flags only, no auto-blocking)',
        factors: 12,
      },
      PricingIntelligence: {
        version: '2.0.0',
        description: 'Dynamic pricing suggestions and market benchmarking',
        factors: 6,
      },
      ConversionOptimizer: {
        version: '2.0.0',
        description: 'Booking conversion prediction and vendor segmentation',
        factors: 7,
      },
      ContinuousLearner: {
        version: '2.0.0',
        description: 'Continuous profile recomputation and model updates',
        factors: 4,
      },
    };
  }

  // ─── Private Helpers ────────────────────────────────────────────────────────

  private static generateFactorExplanation(factor: string, value: number): string {
    const percentage = Math.round(value * 100);
    const level = value >= 0.8 ? 'excellent' : value >= 0.6 ? 'good' : value >= 0.4 ? 'average' : value >= 0.2 ? 'below average' : 'poor';

    const explanations: Record<string, string> = {
      rating: `Customer rating is ${level} (${percentage}th percentile)`,
      reviewCount: `Review volume is ${level} — ${value >= 0.6 ? 'strong' : 'limited'} social proof`,
      repeatCustomerRate: `Repeat customer rate is ${level} — ${value >= 0.6 ? 'strong customer loyalty' : 'room to improve retention'}`,
      conversionRate: `Booking completion rate is ${level} (${percentage}%)`,
      distance: `Distance factor is ${level} — ${value >= 0.7 ? 'conveniently located' : 'consider serving wider area'}`,
      responseTime: `Response time is ${level} — ${value >= 0.7 ? 'fast responder' : 'slower than average'}`,
      availability: `Availability signal is ${level}`,
      profileCompleteness: `Profile completeness is ${level} (${percentage}%)`,
      recentActivity: `Recent activity level is ${level}`,
      trustScore: `Trust score is ${level}`,
      textRelevance: `Search text match is ${level}`,
      categoryMatch: `Category relevance is ${level}`,
      popularity: `Popularity level is ${level}`,
      personalFit: `Personalization match is ${level}`,
      freshness: `Content freshness is ${level}`,
    };

    return explanations[factor] || `${factor} score is ${level} (${percentage}%)`;
  }

  private static generateImprovementTip(factor: string, value: number): string | undefined {
    if (value >= 0.6) return undefined; // No tip needed for good scores

    const tips: Record<string, string> = {
      rating: 'Focus on service quality and customer experience to improve ratings',
      reviewCount: 'Encourage satisfied customers to leave reviews after each booking',
      repeatCustomerRate: 'Offer loyalty incentives and maintain consistency to drive repeat visits',
      conversionRate: 'Confirm bookings promptly and keep your availability calendar updated',
      distance: 'Consider expanding your service area or adding doorstep service options',
      responseTime: 'Respond to booking requests and messages within 30 minutes',
      availability: 'Keep your calendar and available slots up to date',
      profileCompleteness: 'Complete all profile fields including photos, description, and service details',
      recentActivity: 'Regular activity improves your ranking — stay engaged with the platform',
      trustScore: 'Complete KYC verification and maintain consistent quality to build trust',
    };

    return tips[factor];
  }
}

export default ExplainabilityEngine;
