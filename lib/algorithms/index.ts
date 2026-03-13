/**
 * ═══════════════════════════════════════════════════════════════════════════════
 * ALGORITHM SYSTEM v2.0.0 — BARREL EXPORT
 * ═══════════════════════════════════════════════════════════════════════════════
 *
 * Production-grade algorithm suite for marketplace ranking, recommendation,
 * search, pricing, fraud detection, and continuous learning.
 *
 * Modules:
 *   1. ScoringEngine          — Unified weighted multi-factor scoring framework
 *   2. ContentBasedFilter     — Content-based recommendation (cosine similarity)
 *   3. CollaborativeFilter    — User-User, Item-Item, Session-Based CF
 *   4. ContextEngine          — Time, day, season-aware context signals (IST)
 *   5. SearchRankingEngine    — Multi-signal search with query understanding
 *   6. PricingIntelligence    — Market benchmarking & pricing suggestions
 *   7. ConversionOptimizer    — Booking conversion prediction & vendor segmentation
 *   8. FraudDetector          — Multi-vector fraud & abuse detection
 *   9. ExplainabilityEngine   — Algorithm decision transparency & audit trail
 *  10. ContinuousLearner      — Profile recomputation & model updates
 *
 * Models:
 *   - AlgorithmScore          — Precomputed vendor/customer scores (TTL 24h)
 *   - FraudSignal             — Fraud detection flags (TTL 90d)
 *   - PricingInsight          — Pricing intelligence cache (TTL 7d)
 *
 * API Routes:
 *   - GET/POST /api/admin/algorithm-insights   — Admin algorithm dashboard
 *   - GET/POST /api/admin/fraud-detection       — Fraud detection dashboard
 *   - GET      /api/vendor/pricing-intelligence — Vendor pricing dashboard
 *   - GET      /api/vendor/conversion-insights  — Vendor conversion insights
 *   - GET      /api/search/enhanced             — Enhanced search with ranking
 * ═══════════════════════════════════════════════════════════════════════════════
 */

// ─── Core Scoring ───────────────────────────────────────────────────────────────
export {
  ScoringEngine,
  VENDOR_RANKING_PROFILE,
  SEARCH_RELEVANCE_PROFILE,
  CONVERSION_PREDICTION_PROFILE,
} from "./scoring-engine";
export type {
  ScoringFactor,
  ScoringResult,
  ScoringProfile,
  NormalizationType,
} from "./scoring-engine";

// ─── Recommendation Algorithms ──────────────────────────────────────────────────
export { ContentBasedFilter } from "./content-based-filtering";
export type { FeatureVector, SimilarityResult } from "./content-based-filtering";

export { CollaborativeFilter } from "./collaborative-filtering";
export type {
  CollaborativeRecommendation,
  ServiceCrossRecommendation,
  UserSimilarity,
} from "./collaborative-filtering";

export { ContextEngine } from "./context-engine";
export type {
  ContextSignals,
  ContextBoost,
  SeasonalTrend,
  TimeBasedSuggestion,
} from "./context-engine";

// ─── Search ─────────────────────────────────────────────────────────────────────
export { SearchRankingEngine } from "./search-ranking";
export type {
  SearchQuery,
  ParsedQuery,
  SearchResult,
  SearchResponse,
} from "./search-ranking";

// ─── Business Intelligence ──────────────────────────────────────────────────────
export { PricingIntelligence } from "./pricing-intelligence";
export type {
  PricingSuggestion,
  DemandAnalysis,
  CompetitorBenchmark,
  PricingDashboard,
} from "./pricing-intelligence";

export { ConversionOptimizer } from "./conversion-optimizer";
export type {
  ConversionPrediction,
  ConversionFactor,
  VendorConversionProfile,
  ConversionInsight,
} from "./conversion-optimizer";

// ─── Safety & Trust ─────────────────────────────────────────────────────────────
export { FraudDetector } from "./fraud-detector";
export type {
  FraudSignal,
  FraudCheckResult,
  FraudEvidence,
} from "./fraud-detector";

// ─── Transparency ───────────────────────────────────────────────────────────────
export { ExplainabilityEngine } from "./explainability";
export type {
  AlgorithmExplanation,
  ExplanationDetail,
  RankingExplanation,
  RecommendationExplanation,
} from "./explainability";

// ─── Learning ───────────────────────────────────────────────────────────────────
export { ContinuousLearner } from "./continuous-learner";
export type {
  LearningJob,
  UserProfileUpdate,
  VendorScoreUpdate,
  TrendInsight,
  FeedbackMetrics,
} from "./continuous-learner";

// ─── Version ────────────────────────────────────────────────────────────────────
export const ALGORITHM_VERSION = "2.0.0";
export const ALGORITHM_BUILD_DATE = "2025-01-01";
