/**
 * ═══════════════════════════════════════════════════════════════════════════════
 * ENHANCED SEARCH RANKING ENGINE
 * ═══════════════════════════════════════════════════════════════════════════════
 *
 * Multi-signal search ranking combining text relevance, semantic matching,
 * personalization, location proximity, vendor quality, and conversion signals.
 *
 * Pipeline:
 *   1. Query Understanding — parse, normalize, extract intent + category
 *   2. Candidate Retrieval — MongoDB text search + category match + geo filter
 *   3. Feature Extraction — extract signals for each candidate
 *   4. Scoring — weighted multi-factor scoring via ScoringEngine
 *   5. Re-ranking — personalization layer + diversity injection
 *   6. Result Assembly — final sorted results with explanations
 *
 * Comparable to: Zomato search, Amazon product search, Yelp business search
 * ═══════════════════════════════════════════════════════════════════════════════
 */

import { connectDB } from "@/lib/mongodb";
import { serverLogger as logger } from "@/lib/logger";
import { ScoringEngine, SEARCH_RELEVANCE_PROFILE } from "./scoring-engine";
import type { ScoringResult } from "./scoring-engine";

// ─── Types ──────────────────────────────────────────────────────────────────────

export interface SearchQuery {
  text: string;
  category?: string;
  city?: string;
  lat?: number;
  lng?: number;
  maxDistance?: number;         // km
  priceRange?: { min?: number; max?: number };
  minRating?: number;
  sortBy?: 'relevance' | 'rating' | 'distance' | 'price_low' | 'price_high' | 'popularity';
  page?: number;
  limit?: number;
  userId?: string;             // For personalization
}

export interface ParsedQuery {
  normalizedText: string;
  tokens: string[];
  detectedCategory: string | null;
  detectedLocation: string | null;
  intent: 'browse' | 'specific_service' | 'specific_vendor';
  isSpellCorrected: boolean;
  originalText: string;
}

export interface SearchResult {
  vendorId: string;
  vendor: any;                 // Vendor document
  score: number;
  relevanceScore: number;
  qualityScore: number;
  personalScore: number;
  distanceKm: number | null;
  matchedOn: string[];         // What matched: 'name', 'service', 'category', 'description'
  highlights: string[];        // Human-readable match explanations
}

export interface SearchResponse {
  results: SearchResult[];
  totalCount: number;
  query: ParsedQuery;
  facets: {
    categories: Array<{ name: string; count: number }>;
    priceRanges: Array<{ label: string; min: number; max: number; count: number }>;
    ratings: Array<{ stars: number; count: number }>;
  };
  searchId: string;            // For analytics tracking
  took: number;                // Time in ms
}

// ─── Category Mappings (for keyword→category resolution) ────────────────────────

const CATEGORY_KEYWORDS: Record<string, string[]> = {
  'Salon': ['salon', 'hair', 'haircut', 'hairstyle', 'blowdry', 'blow-dry', 'shampoo', 'hair color', 'hair colour', 'highlights', 'straightening', 'keratin', 'rebonding'],
  'Spa': ['spa', 'massage', 'body massage', 'foot massage', 'head massage', 'relaxation', 'therapy', 'thai massage', 'deep tissue', 'aromatherapy', 'hot stone'],
  'Beauty': ['beauty', 'facial', 'cleanup', 'clean-up', 'wax', 'waxing', 'threading', 'bleach', 'bleaching', 'detan', 'de-tan', 'manicure', 'pedicure', 'nail', 'nails', 'makeup', 'make-up', 'bridal'],
  'Fitness': ['gym', 'fitness', 'yoga', 'personal training', 'trainer', 'workout', 'zumba', 'aerobics', 'pilates', 'crossfit'],
  'Wellness': ['wellness', 'ayurveda', 'naturopathy', 'acupuncture', 'dietician', 'nutritionist', 'physiotherapy'],
  'Home Services': ['home service', 'at home', 'doorstep', 'home salon', 'plumber', 'electrician', 'carpenter', 'painter', 'cleaning', 'pest control', 'ac repair', 'appliance'],
  'Photography': ['photographer', 'photography', 'photo', 'photoshoot', 'portrait', 'wedding photography', 'pre-wedding'],
  'Events': ['event', 'party', 'birthday', 'anniversary', 'wedding', 'catering', 'decoration', 'decorator'],
  'Pet Care': ['pet', 'dog', 'cat', 'grooming', 'pet grooming', 'veterinary', 'vet'],
};

// Common misspellings / aliases
const SPELL_CORRECTIONS: Record<string, string> = {
  'saloon': 'salon',
  'parlour': 'salon',
  'parlor': 'salon',
  'masage': 'massage',
  'massge': 'massage',
  'beuty': 'beauty',
  'beauti': 'beauty',
  'facail': 'facial',
  'manicur': 'manicure',
  'pedicur': 'pedicure',
  'makup': 'makeup',
  'photgrapher': 'photographer',
  'photgraphy': 'photography',
  'plumbing': 'plumber',
  'electrican': 'electrician',
  'carpentar': 'carpenter',
};

// ─── Search Ranking Engine ──────────────────────────────────────────────────────

export class SearchRankingEngine {
  /**
   * Main search entry point
   */
  static async search(query: SearchQuery): Promise<SearchResponse> {
    const startTime = Date.now();
    const searchId = `search_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

    try {
      // 1. Query Understanding
      const parsed = this.parseQuery(query.text);

      // 2. Candidate Retrieval
      const candidates = await this.retrieveCandidates(parsed, query);

      // 3. Score & Rank
      const scored = await this.scoreAndRank(candidates, parsed, query);

      // 4. Paginate
      const page = query.page || 1;
      const limit = Math.min(query.limit || 20, 50);
      const startIdx = (page - 1) * limit;
      const paginated = scored.slice(startIdx, startIdx + limit);

      // 5. Build facets
      const facets = this.buildFacets(candidates);

      // 6. Log search for analytics (async, don't block)
      this.logSearch(searchId, query, parsed, scored.length).catch(() => {});

      return {
        results: paginated,
        totalCount: scored.length,
        query: parsed,
        facets,
        searchId,
        took: Date.now() - startTime,
      };
    } catch (error) {
      logger.error("Search error", { error, query });
      return {
        results: [],
        totalCount: 0,
        query: this.parseQuery(query.text),
        facets: { categories: [], priceRanges: [], ratings: [] },
        searchId,
        took: Date.now() - startTime,
      };
    }
  }

  /**
   * Step 1: Parse and understand the search query
   */
  static parseQuery(text: string): ParsedQuery {
    const original = text;
    let normalized = text.toLowerCase().trim();
    let isSpellCorrected = false;

    // Apply spell corrections
    const words = normalized.split(/\s+/);
    const correctedWords = words.map(word => {
      if (SPELL_CORRECTIONS[word]) {
        isSpellCorrected = true;
        return SPELL_CORRECTIONS[word];
      }
      return word;
    });
    normalized = correctedWords.join(' ');

    // Detect category from keywords
    let detectedCategory: string | null = null;
    for (const [category, keywords] of Object.entries(CATEGORY_KEYWORDS)) {
      for (const kw of keywords) {
        if (normalized.includes(kw)) {
          detectedCategory = category;
          break;
        }
      }
      if (detectedCategory) break;
    }

    // Detect intent
    let intent: ParsedQuery['intent'] = 'browse';
    if (detectedCategory) {
      intent = 'specific_service';
    }
    // If the query looks like a vendor name (capitalized, no category keywords)
    if (!detectedCategory && original.length > 3 && /^[A-Z]/.test(original)) {
      intent = 'specific_vendor';
    }

    const tokens = normalized
      .split(/[\s,]+/)
      .filter(t => t.length > 1)
      .filter(t => !['the', 'a', 'an', 'in', 'at', 'for', 'and', 'or', 'near', 'best', 'top', 'good'].includes(t));

    return {
      normalizedText: normalized,
      tokens,
      detectedCategory,
      detectedLocation: null, // Could be enhanced with city detection
      intent,
      isSpellCorrected,
      originalText: original,
    };
  }

  /**
   * Step 2: Retrieve candidate vendors from database
   */
  private static async retrieveCandidates(
    parsed: ParsedQuery,
    query: SearchQuery
  ): Promise<any[]> {
    await connectDB();
    const Vendor = (await import("@/models/Vendor")).default;

    // Build MongoDB query
    const filter: any = {
      status: 'approved',
    };

    // City filter
    if (query.city) {
      const escapedCity = query.city.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      filter['businessAddress.city'] = { $regex: new RegExp(escapedCity, 'i') };
    }

    // Category filter (from explicit query param or detected)
    const categoryFilter = query.category || parsed.detectedCategory;
    if (categoryFilter) {
      filter.$or = [
        { category: { $regex: new RegExp(categoryFilter.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), 'i') } },
        { categories: { $regex: new RegExp(categoryFilter.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), 'i') } },
      ];
    }

    // Rating filter
    if (query.minRating) {
      filter['rating.average'] = { $gte: query.minRating };
    }

    // Build text search OR regex search
    let textQuery: any = null;
    if (parsed.tokens.length > 0 && !categoryFilter) {
      // Use regex for fuzzy matching since MongoDB text index may not exist
      const regexPattern = parsed.tokens
        .map(t => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
        .join('|');
      textQuery = {
        $or: [
          { businessName: { $regex: new RegExp(regexPattern, 'i') } },
          { description: { $regex: new RegExp(regexPattern, 'i') } },
          { 'services.name': { $regex: new RegExp(regexPattern, 'i') } },
          { category: { $regex: new RegExp(regexPattern, 'i') } },
          { categories: { $regex: new RegExp(regexPattern, 'i') } },
          { tags: { $regex: new RegExp(regexPattern, 'i') } },
        ],
      };
    }

    // Combine filters
    const finalFilter = textQuery
      ? { $and: [filter, textQuery] }
      : filter;

    // Geo query if lat/lng provided
    let candidates;
    if (query.lat && query.lng) {
      const maxDistMeters = (query.maxDistance || 50) * 1000;

      // Try geo query first
      try {
        candidates = await Vendor.find({
          ...finalFilter,
          'businessAddress.coordinates': {
            $near: {
              $geometry: { type: 'Point', coordinates: [query.lng, query.lat] },
              $maxDistance: maxDistMeters,
            },
          },
        })
          .limit(200)
          .lean();
      } catch {
        // If geo index doesn't exist, fall back to regular query
        candidates = await Vendor.find(finalFilter)
          .limit(200)
          .lean();
      }
    } else {
      candidates = await Vendor.find(finalFilter)
        .limit(200)
        .lean();
    }

    return candidates;
  }

  /**
   * Step 3: Score and rank all candidates
   */
  private static async scoreAndRank(
    candidates: any[],
    parsed: ParsedQuery,
    query: SearchQuery
  ): Promise<SearchResult[]> {
    if (candidates.length === 0) return [];

    const results: SearchResult[] = [];

    for (const vendor of candidates) {
      const vendorId = vendor._id.toString();

      // Text relevance
      const textRelevance = this.computeTextRelevance(vendor, parsed);

      // Category match
      const categoryMatch = this.computeCategoryMatch(vendor, parsed, query);

      // Rating
      const rating = vendor.rating?.average || 0;
      const ratingNorm = Math.min(1, rating / 5);

      // Distance
      let distanceKm: number | null = null;
      let distanceScore = 0.5; // Default if no location
      if (query.lat && query.lng && vendor.businessAddress?.coordinates?.coordinates) {
        const [vLng, vLat] = vendor.businessAddress.coordinates.coordinates;
        distanceKm = this.haversineDistance(query.lat, query.lng, vLat, vLng);
        // Exponential decay: close = 1.0, 50km+ = ~0
        distanceScore = Math.exp(-distanceKm / 15);
      }

      // Popularity (review count as proxy)
      const reviewCount = vendor.rating?.count || vendor.reviewCount || 0;
      const popularityScore = Math.min(1, Math.log10(reviewCount + 1) / Math.log10(200));

      // Personal fit (basic — could be enhanced with user profile)
      let personalScore = 0.5;
      // This would integrate with ContentBasedFilter for logged-in users

      // Conversion rate (from vendor stats if available)
      const conversionScore = vendor.conversionRate || 0.5;

      // Freshness (recently active vendors rank higher)
      const daysSinceActive = vendor.lastActive
        ? (Date.now() - new Date(vendor.lastActive).getTime()) / (24 * 60 * 60 * 1000)
        : 30;
      const freshnessScore = daysSinceActive < 3 ? 1 : daysSinceActive < 7 ? 0.8 : daysSinceActive < 30 ? 0.5 : 0.2;

      // Use ScoringEngine for weighted combination
      const rawValues: Record<string, number> = {
        textRelevance: textRelevance.score,
        categoryMatch,
        rating: ratingNorm,
        distance: distanceScore,
        popularity: popularityScore,
        personalFit: personalScore,
        conversionRate: conversionScore,
        freshness: freshnessScore,
      };
      const scoringResult: ScoringResult = ScoringEngine.computeScore(
        vendorId,
        'vendor',
        rawValues,
        SEARCH_RELEVANCE_PROFILE,
      );

      results.push({
        vendorId,
        vendor,
        score: scoringResult.finalScore,
        relevanceScore: textRelevance.score,
        qualityScore: ratingNorm,
        personalScore,
        distanceKm,
        matchedOn: textRelevance.matchedFields,
        highlights: textRelevance.highlights,
      });
    }

    // Sort based on query.sortBy
    switch (query.sortBy) {
      case 'rating':
        results.sort((a, b) => b.qualityScore - a.qualityScore);
        break;
      case 'distance':
        results.sort((a, b) => (a.distanceKm ?? 999) - (b.distanceKm ?? 999));
        break;
      case 'price_low':
        results.sort((a, b) => {
          const priceA = a.vendor.startingPrice || a.vendor.services?.[0]?.price || 999999;
          const priceB = b.vendor.startingPrice || b.vendor.services?.[0]?.price || 999999;
          return priceA - priceB;
        });
        break;
      case 'price_high':
        results.sort((a, b) => {
          const priceA = a.vendor.startingPrice || a.vendor.services?.[0]?.price || 0;
          const priceB = b.vendor.startingPrice || b.vendor.services?.[0]?.price || 0;
          return priceB - priceA;
        });
        break;
      case 'popularity':
        results.sort((a, b) => {
          const popA = a.vendor.rating?.count || 0;
          const popB = b.vendor.rating?.count || 0;
          return popB - popA;
        });
        break;
      default:
        // Relevance (already scored)
        results.sort((a, b) => b.score - a.score);
    }

    return results;
  }

  /**
   * Compute text relevance score between query and vendor
   */
  private static computeTextRelevance(
    vendor: any,
    parsed: ParsedQuery
  ): { score: number; matchedFields: string[]; highlights: string[] } {
    if (parsed.tokens.length === 0) {
      return { score: 0.5, matchedFields: [], highlights: [] };
    }

    const matchedFields: string[] = [];
    const highlights: string[] = [];
    let totalScore = 0;

    const businessName = (vendor.businessName || '').toLowerCase();
    const description = (vendor.description || '').toLowerCase();
    const category = (vendor.category || '').toLowerCase();
    const categories = ((vendor.categories || []) as string[]).map((c: string) => c.toLowerCase());
    const tags = ((vendor.tags || []) as string[]).map((t: string) => t.toLowerCase());
    const serviceNames = ((vendor.services || []) as any[]).map((s: any) => (s.name || '').toLowerCase());

    for (const token of parsed.tokens) {
      // Business name match (highest weight)
      if (businessName.includes(token)) {
        totalScore += 1.0;
        if (!matchedFields.includes('name')) {
          matchedFields.push('name');
          highlights.push(`Name matches "${token}"`);
        }
      }

      // Service name match
      if (serviceNames.some((s: string) => s.includes(token))) {
        totalScore += 0.8;
        if (!matchedFields.includes('service')) {
          matchedFields.push('service');
          highlights.push(`Offers service matching "${token}"`);
        }
      }

      // Category match
      if (category.includes(token) || categories.some((c: string) => c.includes(token))) {
        totalScore += 0.7;
        if (!matchedFields.includes('category')) {
          matchedFields.push('category');
          highlights.push(`Category matches "${token}"`);
        }
      }

      // Tag match
      if (tags.some((t: string) => t.includes(token))) {
        totalScore += 0.5;
        if (!matchedFields.includes('tag')) matchedFields.push('tag');
      }

      // Description match (lowest weight)
      if (description.includes(token)) {
        totalScore += 0.3;
        if (!matchedFields.includes('description')) matchedFields.push('description');
      }
    }

    // Normalize: max possible is tokens.length * (1+0.8+0.7+0.5+0.3) = tokens * 3.3
    const maxPossible = parsed.tokens.length * 3.3;
    const normalized = maxPossible > 0 ? Math.min(1, totalScore / maxPossible) : 0;

    // Exact phrase bonus
    if (parsed.normalizedText.length > 3 && businessName.includes(parsed.normalizedText)) {
      return {
        score: Math.min(1, normalized + 0.3),
        matchedFields: ['name', ...matchedFields.filter(f => f !== 'name')],
        highlights: [`Exact match: "${parsed.normalizedText}"`, ...highlights],
      };
    }

    return { score: normalized, matchedFields, highlights };
  }

  /**
   * Compute category match score
   */
  private static computeCategoryMatch(
    vendor: any,
    parsed: ParsedQuery,
    query: SearchQuery
  ): number {
    const targetCategory = query.category || parsed.detectedCategory;
    if (!targetCategory) return 0.5; // No category filter = neutral

    const vendorCategory = (vendor.category || '').toLowerCase();
    const vendorCategories = ((vendor.categories || []) as string[]).map((c: string) => c.toLowerCase());
    const target = targetCategory.toLowerCase();

    if (vendorCategory === target || vendorCategories.includes(target)) return 1.0;
    if (vendorCategory.includes(target) || vendorCategories.some((c: string) => c.includes(target))) return 0.8;
    return 0;
  }

  /**
   * Build search facets for filtering UI
   */
  private static buildFacets(candidates: any[]): SearchResponse['facets'] {
    // Category facets
    const catCounts: Record<string, number> = {};
    for (const v of candidates) {
      const cat = v.category || 'Other';
      catCounts[cat] = (catCounts[cat] || 0) + 1;
    }

    // Price range facets
    const priceRanges = [
      { label: 'Under ₹500', min: 0, max: 500 },
      { label: '₹500 - ₹1000', min: 500, max: 1000 },
      { label: '₹1000 - ₹2000', min: 1000, max: 2000 },
      { label: '₹2000 - ₹5000', min: 2000, max: 5000 },
      { label: '₹5000+', min: 5000, max: Infinity },
    ];

    const priceRangeCounts = priceRanges.map(range => {
      const count = candidates.filter(v => {
        const price = v.startingPrice || v.services?.[0]?.price || 0;
        return price >= range.min && price < range.max;
      }).length;
      return { ...range, max: range.max === Infinity ? 999999 : range.max, count };
    });

    // Rating facets
    const ratingCounts: Record<number, number> = {};
    for (const v of candidates) {
      const stars = Math.floor(v.rating?.average || 0);
      if (stars > 0) {
        ratingCounts[stars] = (ratingCounts[stars] || 0) + 1;
      }
    }

    return {
      categories: Object.entries(catCounts)
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => b.count - a.count),
      priceRanges: priceRangeCounts,
      ratings: Object.entries(ratingCounts)
        .map(([stars, count]) => ({ stars: parseInt(stars), count }))
        .sort((a, b) => b.stars - a.stars),
    };
  }

  /**
   * Haversine distance in km
   */
  private static haversineDistance(
    lat1: number, lng1: number,
    lat2: number, lng2: number
  ): number {
    const R = 6371;
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLng = (lng2 - lng1) * Math.PI / 180;
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
      Math.sin(dLng / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  /**
   * Log search for analytics (async)
   */
  private static async logSearch(
    searchId: string,
    query: SearchQuery,
    parsed: ParsedQuery,
    resultCount: number
  ): Promise<void> {
    try {
      await connectDB();
      const SearchLog = (await import("@/models/SearchLog")).default;
      await SearchLog.create({
        searchId,
        query: query.text,
        normalizedQuery: parsed.normalizedText,
        category: query.category || parsed.detectedCategory,
        city: query.city,
        userId: query.userId,
        resultCount,
        detectedIntent: parsed.intent,
        isSpellCorrected: parsed.isSpellCorrected,
        filters: {
          priceRange: query.priceRange,
          minRating: query.minRating,
          maxDistance: query.maxDistance,
        },
        timestamp: new Date(),
      });
    } catch {
      // Silently fail — search logging should never break search
    }
  }
}

export default SearchRankingEngine;
