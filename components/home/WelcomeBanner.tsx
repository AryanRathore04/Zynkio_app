"use client";

import { useAuth } from "@/hooks/useAuth";
import { useState, useEffect } from "react";

interface WelcomeBannerProps {
  salonCount: number;
}

export function WelcomeBanner({ salonCount }: WelcomeBannerProps) {
  const { user, loading } = useAuth();
  const [mounted, setMounted] = useState(false);
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Don't render anything until mounted or if not authenticated
  if (!mounted || loading || !user) return null;

  return (
    <div
      className="relative bg-background/95 dark:bg-background/95 backdrop-blur-sm border border-border dark:border-border rounded-xl p-4 mb-4 shadow-lg w-full max-w-xl"
      role="status"
      aria-live="polite"
    >
      <div className="flex items-start gap-4">
        <div className="flex-1">
          <p className="text-foreground font-semibold text-lg">
            Welcome back, {user.firstName || "there"}! 👋
          </p>
          <p className="text-muted-foreground text-sm mt-1">
            Continue your beauty journey - we have {salonCount} amazing salons
            waiting for you
          </p>
        </div>
      </div>
    </div>
  );
}
