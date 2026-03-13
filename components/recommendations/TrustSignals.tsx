"use client";

import React, { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import {
  TrendingUp,
  Users,
  Star,
  Clock,
  Shield,
  Zap,
  CheckCircle2,
  Calendar,
} from "lucide-react";

// ─── Trust & Urgency Signals ────────────────────────────────────────────────────
// Displays REAL trust signals on vendor/salon pages.
// All data comes from actual bookings — no fake urgency.
// ────────────────────────────────────────────────────────────────────────────────

interface TrustSignalsData {
  bookingsToday: number;
  bookingsThisWeek: number;
  repeatCustomerRate: number;
  avgRating: number;
  totalReviews: number;
  responseTimeMinutes: number;
  memberSince: Date;
  isHighDemand: boolean;
}

interface TrustSignalsProps {
  vendorId: string;
  compact?: boolean; // For inline display in cards
}

export function TrustSignals({ vendorId, compact = false }: TrustSignalsProps) {
  const [data, setData] = useState<TrustSignalsData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch(`/api/vendors/${vendorId}/trust-signals`);
        const json = await res.json();
        if (json.success) {
          setData(json.data);
        }
      } catch {
        // Silently fail
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [vendorId]);

  if (loading || !data) return null;

  if (compact) {
    return <CompactSignals data={data} />;
  }

  return <FullSignals data={data} />;
}

// ── Compact View (for listing cards) ────────────────────────────────────────────

function CompactSignals({ data }: { data: TrustSignalsData }) {
  const signals: React.ReactNode[] = [];

  if (data.bookingsToday > 0) {
    signals.push(
      <Badge
        key="today"
        variant="secondary"
        className="bg-blue-50 text-blue-700 border-blue-100 text-xs"
      >
        <Calendar className="h-3 w-3 mr-0.5" />
        {data.bookingsToday} booked today
      </Badge>,
    );
  }

  if (data.isHighDemand) {
    signals.push(
      <Badge
        key="demand"
        variant="secondary"
        className="bg-red-50 text-red-700 border-red-100 text-xs"
      >
        <TrendingUp className="h-3 w-3 mr-0.5" />
        High demand
      </Badge>,
    );
  }

  if (data.repeatCustomerRate > 0.3) {
    signals.push(
      <Badge
        key="repeat"
        variant="secondary"
        className="bg-green-50 text-green-700 border-green-100 text-xs"
      >
        <Users className="h-3 w-3 mr-0.5" />
        {Math.round(data.repeatCustomerRate * 100)}% return
      </Badge>,
    );
  }

  if (signals.length === 0) return null;

  return <div className="flex flex-wrap gap-1">{signals}</div>;
}

// ── Full View (for salon detail page) ───────────────────────────────────────────

function FullSignals({ data }: { data: TrustSignalsData }) {
  const memberMonths = Math.floor(
    (Date.now() - new Date(data.memberSince).getTime()) / (1000 * 60 * 60 * 24 * 30),
  );

  return (
    <div className="bg-gradient-to-r from-slate-50 to-slate-50/50 dark:from-slate-900/50 dark:to-slate-900/30 rounded-xl p-4 space-y-3 border">
      <h3 className="text-sm font-semibold text-foreground flex items-center gap-1.5">
        <Shield className="h-4 w-4 text-green-600" />
        Trust Signals
      </h3>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {/* Rating */}
        {data.avgRating > 0 && (
          <SignalItem
            icon={<Star className="h-4 w-4 text-amber-500 fill-amber-400" />}
            label="Rating"
            value={`${data.avgRating.toFixed(1)}`}
            detail={`${data.totalReviews} reviews`}
          />
        )}

        {/* Bookings today */}
        {data.bookingsToday > 0 && (
          <SignalItem
            icon={<Calendar className="h-4 w-4 text-blue-500" />}
            label="Today"
            value={`${data.bookingsToday}`}
            detail="booked today"
            highlight={data.bookingsToday >= 5}
          />
        )}

        {/* This week */}
        {data.bookingsThisWeek > 0 && (
          <SignalItem
            icon={<TrendingUp className="h-4 w-4 text-orange-500" />}
            label="This week"
            value={`${data.bookingsThisWeek}`}
            detail="bookings"
            highlight={data.isHighDemand}
          />
        )}

        {/* Repeat rate */}
        {data.repeatCustomerRate > 0 && (
          <SignalItem
            icon={<Users className="h-4 w-4 text-green-500" />}
            label="Return rate"
            value={`${Math.round(data.repeatCustomerRate * 100)}%`}
            detail="customers return"
          />
        )}

        {/* Response time */}
        {data.responseTimeMinutes > 0 && data.responseTimeMinutes < 1440 && (
          <SignalItem
            icon={<Clock className="h-4 w-4 text-indigo-500" />}
            label="Response"
            value={
              data.responseTimeMinutes < 60
                ? `${Math.round(data.responseTimeMinutes)}min`
                : `${Math.round(data.responseTimeMinutes / 60)}hr`
            }
            detail="avg response"
          />
        )}

        {/* Member since */}
        {memberMonths > 1 && (
          <SignalItem
            icon={<CheckCircle2 className="h-4 w-4 text-teal-500" />}
            label="Member"
            value={memberMonths > 12 ? `${Math.floor(memberMonths / 12)}yr` : `${memberMonths}mo`}
            detail="on platform"
          />
        )}
      </div>

      {/* High demand banner */}
      {data.isHighDemand && (
        <div className="flex items-center gap-2 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-700 rounded-lg p-2 text-xs text-amber-800 dark:text-amber-200">
          <Zap className="h-3.5 w-3.5 flex-shrink-0" />
          <span>
            <span className="font-semibold">High demand</span> — {data.bookingsThisWeek} bookings
            this week. Book early to secure your slot.
          </span>
        </div>
      )}
    </div>
  );
}

// ── Signal Item ─────────────────────────────────────────────────────────────────

function SignalItem({
  icon,
  label,
  value,
  detail,
  highlight,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  detail: string;
  highlight?: boolean;
}) {
  return (
    <div
      className={`flex items-start gap-2 p-2 rounded-lg ${
        highlight ? "bg-amber-50/50 dark:bg-amber-900/10" : ""
      }`}
    >
      <div className="mt-0.5">{icon}</div>
      <div>
        <div className="text-base font-bold text-foreground">{value}</div>
        <div className="text-xs text-muted-foreground">{detail}</div>
      </div>
    </div>
  );
}

export default TrustSignals;
