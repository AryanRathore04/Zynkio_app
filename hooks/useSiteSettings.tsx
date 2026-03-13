"use client";

import {
  createContext,
  useContext,
  useState,
  useEffect,
  ReactNode,
} from "react";
import {
  fetchSiteSettings,
  SiteSettings,
  getSiteSettingsSync,
} from "@/lib/site-settings-service";

interface SiteSettingsContextType {
  settings: SiteSettings;
  loading: boolean;
  refresh: () => Promise<void>;
}

const SiteSettingsContext = createContext<SiteSettingsContextType | undefined>(
  undefined,
);

export function SiteSettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<SiteSettings>(getSiteSettingsSync());
  const [loading, setLoading] = useState(true);

  const loadSettings = async () => {
    setLoading(true);
    try {
      const fetchedSettings = await fetchSiteSettings();
      setSettings(fetchedSettings);
    } catch (error) {
      console.error("[SiteSettingsProvider] Error loading settings:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSettings();
  }, []);

  const refresh = async () => {
    await loadSettings();
  };

  return (
    <SiteSettingsContext.Provider value={{ settings, loading, refresh }}>
      {children}
    </SiteSettingsContext.Provider>
  );
}

export function useSiteSettings() {
  const context = useContext(SiteSettingsContext);
  if (context === undefined) {
    // During SSR or before provider mounts, return default values
    if (typeof window === 'undefined') {
      throw new Error(
        "useSiteSettings must be used within a SiteSettingsProvider",
      );
    }
    // On client, return defaults to prevent crash during hydration
    console.warn("[useSiteSettings] Context not available yet, using defaults");
    return {
      settings: getSiteSettingsSync(),
      loading: true,
      refresh: async () => {},
    };
  }
  return context;
}
