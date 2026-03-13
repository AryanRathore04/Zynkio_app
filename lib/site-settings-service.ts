/**
 * Site Settings Service
 *
 * Provides client-side access to platform settings from the admin dashboard.
 * Settings are cached in localStorage with a TTL to reduce API calls.
 */

export interface SiteSettings {
  platformName: string;
  supportEmail: string;
  maintenanceMode: boolean;
  allowNewVendors: boolean;
  razorpayEnabled: boolean;
  minBookingAmount: number;
  commissionRate: number; // Platform commission percentage (e.g. 20 means 20%)
}

const DEFAULT_SETTINGS: SiteSettings = {
  platformName: "Zynkio",
  supportEmail: "support@zynkio.com",
  maintenanceMode: false,
  allowNewVendors: true,
  razorpayEnabled: true,
  minBookingAmount: 100,
  commissionRate: 20,
};

const CACHE_KEY = "site_settings_cache";
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes

interface CachedSettings {
  settings: SiteSettings;
  timestamp: number;
}

/**
 * Get cached settings from localStorage if available and not expired
 */
function getCachedSettings(): SiteSettings | null {
  if (typeof window === "undefined") return null;

  try {
    const cached = localStorage.getItem(CACHE_KEY);
    if (!cached) return null;

    const { settings, timestamp }: CachedSettings = JSON.parse(cached);
    const isExpired = Date.now() - timestamp > CACHE_TTL;

    if (isExpired) {
      localStorage.removeItem(CACHE_KEY);
      return null;
    }

    return settings;
  } catch (error) {
    console.error("[SiteSettings] Error reading cache:", error);
    return null;
  }
}

/**
 * Cache settings in localStorage
 */
function cacheSettings(settings: SiteSettings): void {
  if (typeof window === "undefined") return;

  try {
    const cached: CachedSettings = {
      settings,
      timestamp: Date.now(),
    };
    localStorage.setItem(CACHE_KEY, JSON.stringify(cached));
  } catch (error) {
    console.error("[SiteSettings] Error writing cache:", error);
  }
}

/**
 * Fetch site settings from the API
 */
export async function fetchSiteSettings(): Promise<SiteSettings> {
  // Check cache first
  const cached = getCachedSettings();
  if (cached) {
    console.log("[SiteSettings] Using cached settings");
    return cached;
  }

  try {
    console.log("[SiteSettings] Fetching from API");
    const response = await fetch("/api/site-settings");

    if (!response.ok) {
      console.warn("[SiteSettings] API error, using defaults");
      return DEFAULT_SETTINGS;
    }

    const data = await response.json();
    const raw = data.settings || DEFAULT_SETTINGS;

    // Normalize legacy "CityScroll" brand name returned from API
    const settings: SiteSettings = {
      ...raw,
      platformName:
        !raw.platformName || raw.platformName === "CityScroll" || raw.platformName === "cityscroll"
          ? "Zynkio"
          : raw.platformName,
    };

    // Cache the fetched settings
    cacheSettings(settings);

    return settings;
  } catch (error) {
    console.error("[SiteSettings] Fetch error:", error);
    return DEFAULT_SETTINGS;
  }
}

/**
 * Clear cached settings (useful after admin updates settings)
 */
export function clearSettingsCache(): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem(CACHE_KEY);
  console.log("[SiteSettings] Cache cleared");
}

/**
 * Get settings synchronously from cache or return defaults
 */
export function getSiteSettingsSync(): SiteSettings {
  return getCachedSettings() || DEFAULT_SETTINGS;
}
