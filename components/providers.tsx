"use client";

import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ThemeProvider } from "next-themes";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster as AppToaster } from "@/components/ui/toaster";
import { AuthProvider } from "@/hooks/useAuth";
import { UserLocationProvider } from "@/hooks/useUserLocation";
import { SiteSettingsProvider } from "@/hooks/useSiteSettings";
import { NotificationProvider } from "@/components/notifications/NotificationProvider";

// Create QueryClient with optimized settings for performance
function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        refetchOnWindowFocus: false,
        staleTime: 5 * 60 * 1000,
        gcTime: 30 * 60 * 1000,
        retry: 1,
        refetchOnReconnect: false,
      },
    },
  });
}

let browserQueryClient: QueryClient | undefined = undefined;

function getQueryClient() {
  if (typeof window === "undefined") {
    return makeQueryClient();
  } else {
    if (!browserQueryClient) browserQueryClient = makeQueryClient();
    return browserQueryClient;
  }
}

export function Providers({ children }: { children: React.ReactNode }) {
  const queryClient = getQueryClient();

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider
        attribute="class"
        defaultTheme="light"
        enableSystem={false}
        forcedTheme="light"
        disableTransitionOnChange
      >
        <SiteSettingsProvider>
          <AuthProvider>
            <NotificationProvider refreshInterval={30000} limit={20}>
            <UserLocationProvider>
              <TooltipProvider delayDuration={0} skipDelayDuration={500}>
                {children}
                <AppToaster />
              </TooltipProvider>
            </UserLocationProvider>
            </NotificationProvider>
          </AuthProvider>
        </SiteSettingsProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}
