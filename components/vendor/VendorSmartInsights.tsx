"use client";

import React, { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  TrendingUp,
  Users,
  DollarSign,
  Clock,
  Target,
  Lightbulb,
  Star,
  BarChart3,
  ArrowUpRight,
  ArrowDownRight,
  Megaphone,
  Zap,
} from "lucide-react";

// ─── Vendor Smart Insights Dashboard ────────────────────────────────────────────
// Shows actionable insights, patterns, and growth suggestions.
// ────────────────────────────────────────────────────────────────────────────────

interface VendorInsights {
  repeatCustomerPercent: number;
  conversionRate: number;
  bestPerformingService: { name: string; bookings: number; revenue: number } | null;
  customerPatterns: {
    peakDay: string;
    peakHour: number;
    avgSpend: number;
    topCategory: string;
  };
  suggestedPromotions: string[];
  growthTips: string[];
}

export function VendorSmartInsights() {
  const [insights, setInsights] = useState<VendorInsights | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch("/api/vendor/insights");
        const data = await res.json();
        if (data.success) {
          setInsights(data.data);
        }
      } catch {
        // Silent fail
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  if (loading) {
    return (
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {[1, 2, 3].map((i) => (
          <Card key={i} className="animate-pulse">
            <CardContent className="p-6">
              <div className="h-4 bg-muted rounded w-1/2 mb-3" />
              <div className="h-8 bg-muted rounded w-1/3" />
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  if (!insights) return null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-2">
        <Lightbulb className="h-5 w-5 text-amber-500" />
        <h2 className="text-lg font-bold">Smart Insights</h2>
        <Badge variant="secondary" className="text-xs">
          AI-Powered
        </Badge>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {/* Repeat Customer Rate */}
        <Card className="border-l-4 border-l-green-500">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground font-medium uppercase">
                  Repeat Customers
                </p>
                <p className="text-2xl font-bold mt-1">
                  {insights.repeatCustomerPercent}%
                </p>
              </div>
              <div
                className={`p-2 rounded-lg ${
                  insights.repeatCustomerPercent >= 30
                    ? "bg-green-100 text-green-600"
                    : "bg-orange-100 text-orange-600"
                }`}
              >
                <Users className="h-5 w-5" />
              </div>
            </div>
            <p className="text-xs text-muted-foreground mt-2">
              {insights.repeatCustomerPercent >= 30
                ? "Great retention!"
                : "Room for improvement"}
            </p>
          </CardContent>
        </Card>

        {/* Conversion Rate */}
        <Card className="border-l-4 border-l-blue-500">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground font-medium uppercase">
                  Conversion Rate
                </p>
                <p className="text-2xl font-bold mt-1">
                  {insights.conversionRate}%
                </p>
              </div>
              <div
                className={`p-2 rounded-lg ${
                  insights.conversionRate >= 70
                    ? "bg-green-100 text-green-600"
                    : "bg-orange-100 text-orange-600"
                }`}
              >
                <Target className="h-5 w-5" />
              </div>
            </div>
            <p className="text-xs text-muted-foreground mt-2">
              Bookings completed / total
            </p>
          </CardContent>
        </Card>

        {/* Average Spend */}
        <Card className="border-l-4 border-l-purple-500">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground font-medium uppercase">
                  Avg Customer Spend
                </p>
                <p className="text-2xl font-bold mt-1">
                  ₹{insights.customerPatterns.avgSpend}
                </p>
              </div>
              <div className="p-2 rounded-lg bg-purple-100 text-purple-600">
                <DollarSign className="h-5 w-5" />
              </div>
            </div>
            <p className="text-xs text-muted-foreground mt-2">
              Per booking average
            </p>
          </CardContent>
        </Card>

        {/* Best Service */}
        {insights.bestPerformingService && (
          <Card className="border-l-4 border-l-amber-500">
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-muted-foreground font-medium uppercase">
                    Top Service
                  </p>
                  <p className="text-lg font-bold mt-1 line-clamp-1">
                    {insights.bestPerformingService.name}
                  </p>
                </div>
                <div className="p-2 rounded-lg bg-amber-100 text-amber-600">
                  <Star className="h-5 w-5" />
                </div>
              </div>
              <p className="text-xs text-muted-foreground mt-2">
                {insights.bestPerformingService.bookings} bookings · ₹
                {Math.round(insights.bestPerformingService.revenue)} revenue
              </p>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Customer Patterns */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-blue-500" />
            Customer Behavior Patterns
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="text-center p-3 bg-muted/30 rounded-lg">
              <p className="text-xs text-muted-foreground mb-1">Peak Day</p>
              <p className="font-bold text-lg">{insights.customerPatterns.peakDay}</p>
            </div>
            <div className="text-center p-3 bg-muted/30 rounded-lg">
              <p className="text-xs text-muted-foreground mb-1">Peak Hour</p>
              <p className="font-bold text-lg">
                {insights.customerPatterns.peakHour}:00
              </p>
            </div>
            <div className="text-center p-3 bg-muted/30 rounded-lg">
              <p className="text-xs text-muted-foreground mb-1">Avg Spend</p>
              <p className="font-bold text-lg">₹{insights.customerPatterns.avgSpend}</p>
            </div>
            <div className="text-center p-3 bg-muted/30 rounded-lg">
              <p className="text-xs text-muted-foreground mb-1">Top Category</p>
              <p className="font-bold text-sm line-clamp-1">
                {insights.customerPatterns.topCategory}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Suggested Promotions & Growth Tips */}
      <div className="grid gap-4 md:grid-cols-2">
        {/* Promotions */}
        {insights.suggestedPromotions.length > 0 && (
          <Card className="border-amber-200 dark:border-amber-800">
            <CardHeader className="pb-2">
              <CardTitle className="text-base flex items-center gap-2">
                <Megaphone className="h-4 w-4 text-amber-500" />
                Suggested Promotions
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2">
                {insights.suggestedPromotions.map((promo, i) => (
                  <li
                    key={i}
                    className="flex items-start gap-2 text-sm p-2 bg-amber-50 dark:bg-amber-900/20 rounded-lg"
                  >
                    <Zap className="h-4 w-4 text-amber-500 flex-shrink-0 mt-0.5" />
                    <span>{promo}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        )}

        {/* Growth Tips */}
        {insights.growthTips.length > 0 && (
          <Card className="border-green-200 dark:border-green-800">
            <CardHeader className="pb-2">
              <CardTitle className="text-base flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-green-500" />
                Growth Tips
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2">
                {insights.growthTips.map((tip, i) => (
                  <li
                    key={i}
                    className="flex items-start gap-2 text-sm p-2 bg-green-50 dark:bg-green-900/20 rounded-lg"
                  >
                    <Lightbulb className="h-4 w-4 text-green-500 flex-shrink-0 mt-0.5" />
                    <span>{tip}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}

export default VendorSmartInsights;
