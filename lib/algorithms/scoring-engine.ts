/**
 * ═══════════════════════════════════════════════════════════════════════════════
 * UNIFIED SCORING ENGINE
 * ═══════════════════════════════════════════════════════════════════════════════
 *
 * Central scoring framework for all ranking, recommendation, and optimization
 * algorithms. Provides configurable weighted-factor scoring with normalization,
 * decay functions, and factor explainability.
 *
 * Used by: Vendor Ranking, Search Ranking, Conversion Optimizer, Recommendations
 * ═══════════════════════════════════════════════════════════════════════════════
 */

// ─── Types ──────────────────────────────────────────────────────────────────────

export interface ScoringFactor {
  name: string;
  weight: number;          // 0–1, all weights in a profile must sum to 1
  rawValue: number;        // Original value before normalization
  normalizedValue: number; // 0–1 after normalization
  weightedScore: number;   // weight × normalizedValue
  explanation: string;     // Human-readable explanation for admin
}

export interface ScoringResult {
  entityId: string;
  entityType: 'vendor' | 'service' | 'booking' | 'user';
  finalScore: number;          // 0–100
  confidence: number;          // 0–1 how confident we are in this score
  factors: ScoringFactor[];
  topReasons: string[];        // Top 3 human-readable reasons
  penalties: ScoringPenalty[];
  boosts: ScoringBoost[];
  computedAt: Date;
  algorithmVersion: string;
}

export interface ScoringPenalty {
  reason: string;
  amount: number;       // Points deducted
  severity: 'low' | 'medium' | 'high';
}

export interface ScoringBoost {
  reason: string;
  amount: number;       // Points added
  type: 'contextual' | 'promotional' | 'quality' | 'personalization';
}

export interface ScoringProfile {
  name: string;
  version: string;
  factors: ScoringFactorConfig[];
  penalties: PenaltyConfig[];
  boosts: BoostConfig[];
}

export interface ScoringFactorConfig {
  name: string;
  weight: number;
  normalization: NormalizationType;
  normParams?: Record<string, number>;
  decayFunction?: DecayFunction;
}

export type NormalizationType =
  | 'linear'        // (value - min) / (max - min)
  | 'logarithmic'   // log(value + 1) / log(max + 1)
  | 'sigmoid'       // 1 / (1 + e^(-k*(value - midpoint)))
  | 'step'          // threshold-based
  | 'inverse'       // 1 - normalized (for penalties like cancellation rate)
  | 'capped_linear' // linear with cap at maxValue
  | 'exponential';  // exponential growth/decay

export interface DecayFunction {
  type: 'time' | 'distance' | 'count';
  halfLife: number;     // Half-life in relevant unit (days, km, etc.)
  minValue: number;     // Floor value after full decay
}

export interface PenaltyConfig {
  name: string;
  condition: (rawValues: Record<string, number>) => boolean;
  amount: number;
  severity: 'low' | 'medium' | 'high';
  reason: string;
}

export interface BoostConfig {
  name: string;
  condition: (rawValues: Record<string, number>, context?: any) => boolean;
  amount: number;
  type: ScoringBoost['type'];
  reason: string;
}

// ─── Normalization Functions ────────────────────────────────────────────────────

export function normalize(
  value: number,
  type: NormalizationType,
  params: Record<string, number> = {},
): number {
  const { min = 0, max = 100, midpoint = 50, k = 0.1, cap = 100 } = params;

  switch (type) {
    case 'linear':
      if (max === min) return 0.5;
      return Math.max(0, Math.min(1, (value - min) / (max - min)));

    case 'logarithmic':
      if (value <= 0) return 0;
      const logMax = Math.log10((max || 100) + 1);
      return Math.min(1, Math.log10(value + 1) / logMax);

    case 'sigmoid':
      return 1 / (1 + Math.exp(-k * (value - midpoint)));

    case 'step':
      // Returns 0, 0.25, 0.5, 0.75, or 1 based on quartile thresholds
      const range = max - min;
      const pos = (value - min) / range;
      if (pos <= 0.25) return 0.25;
      if (pos <= 0.5) return 0.5;
      if (pos <= 0.75) return 0.75;
      return 1.0;

    case 'inverse':
      if (max === min) return 0.5;
      return Math.max(0, Math.min(1, 1 - (value - min) / (max - min)));

    case 'capped_linear':
      return Math.min(1, Math.max(0, value / cap));

    case 'exponential':
      // Exponential decay: e^(-value/halfLife)
      const halfLife = params.halfLife || 30;
      return Math.exp(-value / halfLife);

    default:
      return Math.max(0, Math.min(1, value / 100));
  }
}

/**
 * Apply time-decay to a score based on age in days
 */
export function applyTimeDecay(
  score: number,
  ageInDays: number,
  halfLife: number = 30,
  minValue: number = 0.1,
): number {
  const decay = Math.pow(0.5, ageInDays / halfLife);
  return Math.max(minValue, score * decay);
}

/**
 * Apply distance-decay to a score
 */
export function applyDistanceDecay(
  score: number,
  distanceKm: number,
  halfLife: number = 10,
  minValue: number = 0.05,
): number {
  const decay = Math.pow(0.5, distanceKm / halfLife);
  return Math.max(minValue, score * decay);
}

// ─── Scoring Engine ─────────────────────────────────────────────────────────────

export class ScoringEngine {
  private static readonly ALGORITHM_VERSION = '2.0.0';

  /**
   * Compute a full scoring result for an entity using a scoring profile.
   */
  static computeScore(
    entityId: string,
    entityType: ScoringResult['entityType'],
    rawValues: Record<string, number>,
    profile: ScoringProfile,
    context?: Record<string, any>,
  ): ScoringResult {
    // Validate weights sum to ~1
    const totalWeight = profile.factors.reduce((sum, f) => sum + f.weight, 0);
    if (Math.abs(totalWeight - 1) > 0.01) {
      throw new Error(
        `Scoring profile "${profile.name}" weights sum to ${totalWeight}, expected 1.0`,
      );
    }

    // Compute each factor
    const factors: ScoringFactor[] = profile.factors.map((config) => {
      const rawValue = rawValues[config.name] ?? 0;

      // Normalize the value
      let normalizedValue = normalize(rawValue, config.normalization, config.normParams);

      // Apply decay if configured
      if (config.decayFunction) {
        const decayInput = rawValues[`${config.name}_decay_input`] ?? 0;
        normalizedValue = applyTimeDecay(
          normalizedValue,
          decayInput,
          config.decayFunction.halfLife,
          config.decayFunction.minValue,
        );
      }

      const weightedScore = config.weight * normalizedValue;

      return {
        name: config.name,
        weight: config.weight,
        rawValue,
        normalizedValue: Math.round(normalizedValue * 1000) / 1000,
        weightedScore: Math.round(weightedScore * 1000) / 1000,
        explanation: this.generateFactorExplanation(config.name, rawValue, normalizedValue, config.weight),
      };
    });

    // Base score (0-100 scale)
    let baseScore = factors.reduce((sum, f) => sum + f.weightedScore, 0) * 100;

    // Apply penalties
    const penalties: ScoringPenalty[] = [];
    for (const penaltyConfig of profile.penalties) {
      if (penaltyConfig.condition(rawValues)) {
        penalties.push({
          reason: penaltyConfig.reason,
          amount: penaltyConfig.amount,
          severity: penaltyConfig.severity,
        });
        baseScore -= penaltyConfig.amount;
      }
    }

    // Apply boosts
    const boosts: ScoringBoost[] = [];
    for (const boostConfig of profile.boosts) {
      if (boostConfig.condition(rawValues, context)) {
        boosts.push({
          reason: boostConfig.reason,
          amount: boostConfig.amount,
          type: boostConfig.type,
        });
        baseScore += boostConfig.amount;
      }
    }

    // Clamp final score to 0-100
    const finalScore = Math.round(Math.max(0, Math.min(100, baseScore)) * 100) / 100;

    // Calculate confidence based on data completeness
    const nonZeroFactors = factors.filter((f) => f.rawValue !== 0).length;
    const confidence = Math.round((nonZeroFactors / factors.length) * 100) / 100;

    // Generate top reasons
    const topReasons = factors
      .filter((f) => f.normalizedValue > 0.5)
      .sort((a, b) => b.weightedScore - a.weightedScore)
      .slice(0, 3)
      .map((f) => f.explanation);

    return {
      entityId,
      entityType,
      finalScore,
      confidence,
      factors,
      topReasons,
      penalties,
      boosts,
      computedAt: new Date(),
      algorithmVersion: this.ALGORITHM_VERSION,
    };
  }

  /**
   * Batch-score multiple entities and return sorted results
   */
  static batchScore(
    entities: Array<{ id: string; type: ScoringResult['entityType']; values: Record<string, number> }>,
    profile: ScoringProfile,
    context?: Record<string, any>,
  ): ScoringResult[] {
    return entities
      .map((entity) => this.computeScore(entity.id, entity.type, entity.values, profile, context))
      .sort((a, b) => b.finalScore - a.finalScore);
  }

  /**
   * Generate human-readable explanation for a scoring factor
   */
  private static generateFactorExplanation(
    name: string,
    rawValue: number,
    normalizedValue: number,
    weight: number,
  ): string {
    const qualityLabels: Record<string, string> = {
      rating: `Rating of ${rawValue.toFixed(1)}/5`,
      reviewCount: `${rawValue} reviews received`,
      repeatCustomerRate: `${Math.round(rawValue * 100)}% repeat customers`,
      responseTime: `Average ${Math.round(rawValue)} min response time`,
      cancellationRate: `${Math.round(rawValue * 100)}% cancellation rate`,
      distance: `${rawValue.toFixed(1)}km away`,
      availability: `${rawValue} available slots`,
      profileCompleteness: `${Math.round(rawValue * 100)}% profile complete`,
      recentActivity: `${rawValue} recent bookings`,
      conversionRate: `${Math.round(rawValue * 100)}% conversion rate`,
      priceAttractiveness: `Price attractiveness score: ${rawValue.toFixed(1)}`,
      categoryMatch: `${Math.round(rawValue * 100)}% category match`,
      personalFit: `${Math.round(rawValue * 100)}% personal fit`,
      popularity: `Popularity index: ${rawValue.toFixed(1)}`,
      freshness: `${rawValue} days since last update`,
      trustScore: `Trust score: ${rawValue.toFixed(1)}/100`,
    };

    const label = qualityLabels[name] || `${name}: ${rawValue.toFixed(2)}`;
    const impact = normalizedValue >= 0.7 ? 'strong positive' :
                   normalizedValue >= 0.4 ? 'moderate' :
                   'below average';

    return `${label} (${impact} impact, ${Math.round(weight * 100)}% weight)`;
  }
}

// ─── Predefined Scoring Profiles ────────────────────────────────────────────────

/**
 * Vendor Ranking Profile — used for search results and listing pages
 */
export const VENDOR_RANKING_PROFILE: ScoringProfile = {
  name: 'vendor_ranking_v2',
  version: '2.0.0',
  factors: [
    {
      name: 'rating',
      weight: 0.22,
      normalization: 'linear',
      normParams: { min: 0, max: 5 },
    },
    {
      name: 'reviewCount',
      weight: 0.08,
      normalization: 'logarithmic',
      normParams: { max: 500 },
    },
    {
      name: 'repeatCustomerRate',
      weight: 0.15,
      normalization: 'linear',
      normParams: { min: 0, max: 1 },
    },
    {
      name: 'conversionRate',
      weight: 0.12,
      normalization: 'linear',
      normParams: { min: 0, max: 1 },
    },
    {
      name: 'distance',
      weight: 0.13,
      normalization: 'exponential',
      normParams: { halfLife: 10 },
    },
    {
      name: 'responseTime',
      weight: 0.08,
      normalization: 'inverse',
      normParams: { min: 0, max: 120 }, // 0-120 minutes
    },
    {
      name: 'availability',
      weight: 0.07,
      normalization: 'capped_linear',
      normParams: { cap: 20 },
    },
    {
      name: 'profileCompleteness',
      weight: 0.05,
      normalization: 'linear',
      normParams: { min: 0, max: 1 },
    },
    {
      name: 'recentActivity',
      weight: 0.05,
      normalization: 'logarithmic',
      normParams: { max: 50 },
    },
    {
      name: 'trustScore',
      weight: 0.05,
      normalization: 'linear',
      normParams: { min: 0, max: 100 },
    },
  ],
  penalties: [
    {
      name: 'high_cancellation',
      condition: (v) => (v.cancellationRate || 0) > 0.25,
      amount: 8,
      severity: 'high',
      reason: 'High cancellation rate (>25%)',
    },
    {
      name: 'slow_response',
      condition: (v) => (v.responseTime || 0) > 60,
      amount: 4,
      severity: 'medium',
      reason: 'Slow average response time (>60 min)',
    },
    {
      name: 'incomplete_profile',
      condition: (v) => (v.profileCompleteness || 0) < 0.4,
      amount: 3,
      severity: 'low',
      reason: 'Incomplete business profile (<40%)',
    },
    {
      name: 'no_recent_activity',
      condition: (v) => (v.recentActivity || 0) === 0 && (v.totalBookings || 0) > 0,
      amount: 5,
      severity: 'medium',
      reason: 'No recent bookings in last 30 days',
    },
  ],
  boosts: [
    {
      name: 'verified_vendor',
      condition: (v) => (v.isVerified || 0) === 1,
      amount: 3,
      type: 'quality',
      reason: 'Verified business account',
    },
    {
      name: 'high_demand',
      condition: (v) => (v.recentActivity || 0) > 20,
      amount: 2,
      type: 'quality',
      reason: 'High demand vendor (20+ bookings in 30 days)',
    },
    {
      name: 'excellent_retention',
      condition: (v) => (v.repeatCustomerRate || 0) > 0.5,
      amount: 3,
      type: 'quality',
      reason: 'Excellent customer retention (>50%)',
    },
    {
      name: 'nearby',
      condition: (v) => (v.distance || 999) < 3,
      amount: 2,
      type: 'contextual',
      reason: 'Very close to user (<3km)',
    },
  ],
};

/**
 * Search Relevance Profile — used for search results with query context
 */
export const SEARCH_RELEVANCE_PROFILE: ScoringProfile = {
  name: 'search_relevance_v2',
  version: '2.0.0',
  factors: [
    {
      name: 'textRelevance',
      weight: 0.25,
      normalization: 'linear',
      normParams: { min: 0, max: 1 },
    },
    {
      name: 'categoryMatch',
      weight: 0.15,
      normalization: 'linear',
      normParams: { min: 0, max: 1 },
    },
    {
      name: 'rating',
      weight: 0.15,
      normalization: 'linear',
      normParams: { min: 0, max: 5 },
    },
    {
      name: 'distance',
      weight: 0.15,
      normalization: 'exponential',
      normParams: { halfLife: 10 },
    },
    {
      name: 'popularity',
      weight: 0.10,
      normalization: 'logarithmic',
      normParams: { max: 200 },
    },
    {
      name: 'personalFit',
      weight: 0.10,
      normalization: 'linear',
      normParams: { min: 0, max: 1 },
    },
    {
      name: 'conversionRate',
      weight: 0.05,
      normalization: 'linear',
      normParams: { min: 0, max: 1 },
    },
    {
      name: 'freshness',
      weight: 0.05,
      normalization: 'exponential',
      normParams: { halfLife: 14 },
    },
  ],
  penalties: [
    {
      name: 'irrelevant_result',
      condition: (v) => (v.textRelevance || 0) < 0.1 && (v.categoryMatch || 0) < 0.1,
      amount: 20,
      severity: 'high',
      reason: 'Low relevance to search query',
    },
  ],
  boosts: [
    {
      name: 'exact_match',
      condition: (v) => (v.textRelevance || 0) > 0.9,
      amount: 5,
      type: 'quality',
      reason: 'Exact match for search query',
    },
    {
      name: 'user_preference_match',
      condition: (v) => (v.personalFit || 0) > 0.7,
      amount: 3,
      type: 'personalization',
      reason: 'Matches your preferences',
    },
  ],
};

/**
 * Conversion Prediction Profile — estimates booking probability
 */
export const CONVERSION_PREDICTION_PROFILE: ScoringProfile = {
  name: 'conversion_prediction_v2',
  version: '2.0.0',
  factors: [
    {
      name: 'rating',
      weight: 0.20,
      normalization: 'linear',
      normParams: { min: 0, max: 5 },
    },
    {
      name: 'priceAttractiveness',
      weight: 0.20,
      normalization: 'linear',
      normParams: { min: 0, max: 1 },
    },
    {
      name: 'distance',
      weight: 0.15,
      normalization: 'exponential',
      normParams: { halfLife: 8 },
    },
    {
      name: 'availability',
      weight: 0.15,
      normalization: 'capped_linear',
      normParams: { cap: 10 },
    },
    {
      name: 'historicalConversion',
      weight: 0.15,
      normalization: 'linear',
      normParams: { min: 0, max: 1 },
    },
    {
      name: 'reviewSentiment',
      weight: 0.10,
      normalization: 'linear',
      normParams: { min: 0, max: 1 },
    },
    {
      name: 'trustScore',
      weight: 0.05,
      normalization: 'linear',
      normParams: { min: 0, max: 100 },
    },
  ],
  penalties: [
    {
      name: 'low_rating',
      condition: (v) => (v.rating || 0) < 3,
      amount: 10,
      severity: 'high',
      reason: 'Below average rating (<3.0)',
    },
    {
      name: 'far_away',
      condition: (v) => (v.distance || 0) > 30,
      amount: 8,
      severity: 'medium',
      reason: 'Far from user location (>30km)',
    },
  ],
  boosts: [
    {
      name: 'returning_customer',
      condition: (_, ctx) => ctx?.isReturningCustomer === true,
      amount: 5,
      type: 'personalization',
      reason: 'Returning customer — higher booking likelihood',
    },
    {
      name: 'limited_availability',
      condition: (v) => (v.availability || 0) > 0 && (v.availability || 0) <= 3,
      amount: 3,
      type: 'contextual',
      reason: 'Limited slots available — urgency signal',
    },
  ],
};

export default ScoringEngine;
