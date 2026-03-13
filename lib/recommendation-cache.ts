/**
 * In-memory LRU cache with TTL for recommendation engine queries.
 * Prevents redundant MongoDB queries for frequently-accessed data.
 *
 * For production at scale, swap this with Redis/Vercel KV.
 * The interface is the same — just change the storage backend.
 */

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
  accessedAt: number;
}

class RecommendationCache {
  private cache = new Map<string, CacheEntry<unknown>>();
  private maxSize: number;
  private defaultTTL: number; // milliseconds

  constructor(maxSize = 500, defaultTTLSeconds = 300) {
    this.maxSize = maxSize;
    this.defaultTTL = defaultTTLSeconds * 1000;
  }

  /**
   * Get a cached value. Returns undefined if not found or expired.
   */
  get<T>(key: string): T | undefined {
    const entry = this.cache.get(key);
    if (!entry) return undefined;

    if (Date.now() > entry.expiresAt) {
      this.cache.delete(key);
      return undefined;
    }

    // Update access time for LRU
    entry.accessedAt = Date.now();
    return entry.value as T;
  }

  /**
   * Set a cached value with optional custom TTL.
   */
  set<T>(key: string, value: T, ttlSeconds?: number): void {
    // Sweep expired entries when approaching capacity (amortized cleanup)
    if (this.cache.size >= this.maxSize * 0.8) {
      this.sweepExpired();
    }

    // Evict if still at capacity after sweep
    if (this.cache.size >= this.maxSize) {
      this.evictLRU();
    }

    const ttl = ttlSeconds ? ttlSeconds * 1000 : this.defaultTTL;
    this.cache.set(key, {
      value,
      expiresAt: Date.now() + ttl,
      accessedAt: Date.now(),
    });
  }

  /**
   * Get or set pattern — fetch from cache, or compute and store.
   */
  async getOrSet<T>(
    key: string,
    fetcher: () => Promise<T>,
    ttlSeconds?: number
  ): Promise<T> {
    const cached = this.get<T>(key);
    if (cached !== undefined) return cached;

    const value = await fetcher();
    this.set(key, value, ttlSeconds);
    return value;
  }

  /**
   * Invalidate a specific key.
   */
  invalidate(key: string): void {
    this.cache.delete(key);
  }

  /**
   * Invalidate all keys matching a prefix.
   */
  invalidatePrefix(prefix: string): void {
    for (const key of this.cache.keys()) {
      if (key.startsWith(prefix)) {
        this.cache.delete(key);
      }
    }
  }

  /**
   * Clear all cached data.
   */
  clear(): void {
    this.cache.clear();
  }

  /**
   * Get cache stats for monitoring.
   */
  stats() {
    let expired = 0;
    const now = Date.now();
    for (const entry of this.cache.values()) {
      if (now > entry.expiresAt) expired++;
    }
    return {
      size: this.cache.size,
      maxSize: this.maxSize,
      expired,
      active: this.cache.size - expired,
    };
  }

  private evictLRU(): void {
    let oldestKey: string | null = null;
    let oldestTime = Infinity;

    for (const [key, entry] of this.cache.entries()) {
      // First evict expired entries
      if (Date.now() > entry.expiresAt) {
        this.cache.delete(key);
        return;
      }
      if (entry.accessedAt < oldestTime) {
        oldestTime = entry.accessedAt;
        oldestKey = key;
      }
    }

    if (oldestKey) {
      this.cache.delete(oldestKey);
    }
  }

  /**
   * Remove all expired entries from the cache (amortized cleanup).
   */
  private sweepExpired(): void {
    const now = Date.now();
    for (const [key, entry] of this.cache.entries()) {
      if (now > entry.expiresAt) {
        this.cache.delete(key);
      }
    }
  }
}

// Cache key generators with consistent formatting
export const CacheKeys = {
  homeFeed: (userId: string) => `feed:${userId}`,
  homeFeedAnon: (lat: number, lng: number) =>
    `feed:anon:${lat.toFixed(2)}:${lng.toFixed(2)}`,
  trustSignals: (vendorId: string) => `trust:${vendorId}`,
  vendorInsights: (vendorId: string) => `insights:${vendorId}`,
  trendingNearby: (lat: number, lng: number) =>
    `trending:${lat.toFixed(1)}:${lng.toFixed(1)}`,
  userProfile: (userId: string) => `profile:${userId}`,
  reEngagement: (userId: string) => `reengage:${userId}`,
} as const;

// Cache TTL presets (in seconds)
export const CacheTTL = {
  FEED: 120,           // 2 minutes — feed updates frequently
  TRUST_SIGNALS: 60,   // 1 minute — booking counts change fast
  VENDOR_INSIGHTS: 300, // 5 minutes — analytics update less frequently
  TRENDING: 180,       // 3 minutes — trending changes moderately
  USER_PROFILE: 600,   // 10 minutes — preference profile is rebuilt less often
  RE_ENGAGEMENT: 3600, // 1 hour — this data rarely changes
} as const;

// Singleton instance used across the recommendation engine
export const recommendationCache = new RecommendationCache(500, 300);

export default RecommendationCache;
