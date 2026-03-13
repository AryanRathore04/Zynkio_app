"use client";

import React, { useEffect, useState, useMemo } from "react";
import Link from "next/link";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Sparkles,
  Clock,
  Gift,
  Calendar,
  ChevronRight,
  PartyPopper,
  Sun,
  Moon,
  Sunset,
  CloudSun,
} from "lucide-react";

// ─── Smart Welcome Banner ───────────────────────────────────────────────────────
// Dynamic greeting with contextual re-engagement messages.
// Changes based on: time of day, user history, days since last booking.
// ────────────────────────────────────────────────────────────────────────────────

interface SmartWelcomeBannerProps {
  salonCount: number;
}

interface ReEngagementData {
  daysSinceLastBooking: number | null;
  lastServiceName: string | null;
  lastVendorName: string | null;
  lastVendorId: string | null;
  isBirthdayMonth: boolean;
  totalBookings: number;
}

export function SmartWelcomeBanner({ salonCount }: SmartWelcomeBannerProps) {
  const { user, loading } = useAuth();
  const [mounted, setMounted] = useState(false);
  const [reEngagement, setReEngagement] = useState<ReEngagementData | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Load re-engagement data
  useEffect(() => {
    if (!user) return;
    async function loadData() {
      try {
        const res = await fetch("/api/user/re-engagement");
        const data = await res.json();
        if (data.success) {
          setReEngagement(data.data);
        }
      } catch {
        // Silent fail
      }
    }
    loadData();
  }, [user]);

  // Time-based greeting
  const greeting = useMemo(() => {
    const hour = new Date().getHours();
    if (hour < 12)
      return {
        text: "Good morning",
        icon: <Sun className="h-5 w-5 text-amber-400" />,
      };
    if (hour < 17)
      return {
        text: "Good afternoon",
        icon: <CloudSun className="h-5 w-5 text-orange-400" />,
      };
    if (hour < 21)
      return {
        text: "Good evening",
        icon: <Sunset className="h-5 w-5 text-pink-400" />,
      };
    return {
      text: "Good night",
      icon: <Moon className="h-5 w-5 text-indigo-400" />,
    };
  }, []);

  if (!mounted || loading || !user) return null;

  const firstName = user.firstName || "there";

  // Build contextual message
  let contextMessage: React.ReactNode = null;
  let ctaButton: React.ReactNode = null;

  if (reEngagement?.isBirthdayMonth) {
    // Birthday month offer
    contextMessage = (
      <div className="flex items-center gap-2 mt-2">
        <PartyPopper className="h-4 w-4 text-pink-500 flex-shrink-0" />
        <span className="text-sm text-pink-700 dark:text-pink-300 font-medium">
          Happy birthday month! Check out special offers for you
        </span>
      </div>
    );
    ctaButton = (
      <Link href="/offers">
        <Button size="sm" className="bg-pink-600 hover:bg-pink-700 text-white">
          <Gift className="h-3.5 w-3.5 mr-1" />
          Birthday Offers
        </Button>
      </Link>
    );
  } else if (reEngagement && reEngagement.daysSinceLastBooking !== null && reEngagement.daysSinceLastBooking > 25) {
    // Re-engagement nudge
    const message =
      reEngagement.daysSinceLastBooking > 60
        ? "We miss you! It's been a while since your last visit."
        : reEngagement.lastServiceName
          ? `It's been ${reEngagement.daysSinceLastBooking} days since your ${reEngagement.lastServiceName}.`
          : `It's been ${reEngagement.daysSinceLastBooking} days since your last booking.`;

    contextMessage = (
      <div className="flex items-center gap-2 mt-2">
        <Clock className="h-4 w-4 text-orange-500 flex-shrink-0" />
        <span className="text-sm text-orange-700 dark:text-orange-300 font-medium">
          {message}
        </span>
      </div>
    );

    if (reEngagement.lastVendorId) {
      ctaButton = (
        <Link href={`/salon/${reEngagement.lastVendorId}`}>
          <Button size="sm" variant="default">
            <Calendar className="h-3.5 w-3.5 mr-1" />
            Book Again
          </Button>
        </Link>
      );
    }
  } else if (reEngagement && reEngagement.totalBookings === 0) {
    // New user motivation
    contextMessage = (
      <div className="flex items-center gap-2 mt-2">
        <Sparkles className="h-4 w-4 text-purple-500 flex-shrink-0" />
        <span className="text-sm text-purple-700 dark:text-purple-300">
          {salonCount} salons are ready to serve you. Find your perfect match!
        </span>
      </div>
    );
    ctaButton = (
      <Link href="/salons">
        <Button size="sm" variant="default">
          Explore Salons
          <ChevronRight className="h-3.5 w-3.5 ml-1" />
        </Button>
      </Link>
    );
  }

  return (
    <div
      className="relative bg-background/95 dark:bg-background/95 backdrop-blur-sm border border-border dark:border-border rounded-xl p-4 mb-4 shadow-lg w-full max-w-xl"
      role="status"
      aria-live="polite"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1">
          <div className="flex items-center gap-2">
            {greeting.icon}
            <p className="text-foreground font-semibold text-lg">
              {greeting.text}, {firstName}!
            </p>
          </div>

          {/* Loyalty badge */}
          {reEngagement && reEngagement.totalBookings >= 5 && (
            <Badge
              variant="secondary"
              className="mt-1.5 bg-amber-50 text-amber-700 border-amber-200 text-xs"
            >
              <Sparkles className="h-3 w-3 mr-0.5" />
              {reEngagement.totalBookings >= 20
                ? "Gold Member"
                : reEngagement.totalBookings >= 10
                  ? "Silver Member"
                  : "Loyal Customer"}
            </Badge>
          )}

          {contextMessage}
        </div>

        {ctaButton && <div className="flex-shrink-0 mt-1">{ctaButton}</div>}
      </div>
    </div>
  );
}

export default SmartWelcomeBanner;
