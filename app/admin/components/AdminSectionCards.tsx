"use client";

import { TrendingDownIcon, TrendingUpIcon } from "lucide-react";
import { Badge } from "@/app/components/ui/badge";
import {
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/app/components/ui/card";
import {
  UrgencyBadge,
  getCountBasedUrgency,
  type UrgencyLevel,
} from "./UrgencyBadge";
import { OnlineVendorCount } from "./OnlineVendorIndicator";
import type { LiveStatsSnapshot } from "@/types/admin-events";

interface DashboardStats {
  totalUsers: { value: string; change: string; trend: string };
  monthlyBookings: { value: string; change: string; trend: string };
  revenue: { value: string; change: string; trend: string; rawValue: number };
  todayRevenue?: { value: string; rawValue: number };
  activeVendors: { value: string; change: string; trend: string };
}

interface AdminSectionCardsProps {
  stats: DashboardStats | null;
  liveStats?: LiveStatsSnapshot | null;
  loading: boolean;
}

// Helper functions to determine urgency levels for each card
function getRevenueUrgency(
  liveStats: LiveStatsSnapshot | null | undefined,
  trend: string,
): { urgency: UrgencyLevel; message: string; count?: number } {
  if (!liveStats) return { urgency: "none", message: "" };

  // Critical: Revenue down + failed payouts
  if (trend === "down" && liveStats.failedPayouts > 0) {
    return {
      urgency: "critical",
      message: "Failed payouts",
      count: liveStats.failedPayouts,
    };
  }

  // High: Revenue trending down
  if (trend === "down") {
    return { urgency: "high", message: "Revenue declining" };
  }

  // Medium: Manual payouts required
  if (liveStats.manualPayoutsRequired > 0) {
    return {
      urgency: "medium",
      message: "Manual payouts",
      count: liveStats.manualPayoutsRequired,
    };
  }

  return { urgency: "none", message: "" };
}

function getUsersUrgency(liveStats: LiveStatsSnapshot | null | undefined): {
  urgency: UrgencyLevel;
  message: string;
  count?: number;
} {
  if (!liveStats) return { urgency: "none", message: "" };

  // No critical urgency for users typically
  return { urgency: "none", message: "" };
}

function getBookingsUrgency(
  liveStats: LiveStatsSnapshot | null | undefined,
  trend: string,
): { urgency: UrgencyLevel; message: string; count?: number } {
  if (!liveStats) return { urgency: "none", message: "" };

  // High: Bookings declining
  if (trend === "down") {
    return { urgency: "high", message: "Bookings declining" };
  }

  // Low: Many bookings today (informational)
  if (liveStats.bookingsToday > 20) {
    return {
      urgency: "low",
      message: "High activity",
    };
  }

  return { urgency: "none", message: "" };
}

function getVendorsUrgency(liveStats: LiveStatsSnapshot | null | undefined): {
  urgency: UrgencyLevel;
  message: string;
  count?: number;
} {
  if (!liveStats) return { urgency: "none", message: "" };

  const urgency = getCountBasedUrgency(liveStats.pendingVendorApprovals, {
    low: 3,
    medium: 5,
    high: 8,
    critical: 12,
  });

  if (urgency === "none") return { urgency: "none", message: "" };

  return {
    urgency,
    message: "Pending approvals",
    count: liveStats.pendingVendorApprovals,
  };
}

export function AdminSectionCards({
  stats,
  liveStats,
  loading,
}: AdminSectionCardsProps) {
  if (loading) {
    return (
      <div className="*:data-[slot=card]:shadow-xs @xl/main:grid-cols-2 @5xl/main:grid-cols-5 grid grid-cols-1 gap-4 px-4 *:data-[slot=card]:bg-gradient-to-t *:data-[slot=card]:from-primary/5 *:data-[slot=card]:to-card dark:*:data-[slot=card]:bg-card lg:px-6">
        {Array.from({ length: 5 }).map((_, i) => (
          <Card key={i} className="@container/card animate-pulse">
            <CardHeader className="relative">
              <div className="h-4 w-20 bg-muted rounded"></div>
              <div className="h-8 w-32 bg-muted rounded mt-2"></div>
            </CardHeader>
            <CardFooter className="flex-col items-start gap-1">
              <div className="h-4 w-full bg-muted rounded"></div>
            </CardFooter>
          </Card>
        ))}
      </div>
    );
  }

  if (!stats) {
    return null;
  }

  // Calculate urgency for each card
  const revenueUrgency = getRevenueUrgency(liveStats, stats.revenue.trend);
  const usersUrgency = getUsersUrgency(liveStats);
  const bookingsUrgency = getBookingsUrgency(
    liveStats,
    stats.monthlyBookings.trend,
  );
  const vendorsUrgency = getVendorsUrgency(liveStats);

  return (
    <div className="*:data-[slot=card]:shadow-xs @xl/main:grid-cols-2 @5xl/main:grid-cols-5 grid grid-cols-1 gap-4 px-4 *:data-[slot=card]:bg-gradient-to-t *:data-[slot=card]:from-primary/5 *:data-[slot=card]:to-card dark:*:data-[slot=card]:bg-card lg:px-6">
      {/* Today's Revenue Card */}
      <Card className="@container/card border-l-4 border-green-500 bg-green-50 dark:bg-green-950/20">
        <CardHeader className="relative">
          <CardDescription>Today&apos;s Revenue</CardDescription>
          <CardTitle className="@[250px]/card:text-3xl text-2xl font-semibold tabular-nums">
            {stats.todayRevenue?.value || "₹0"}
          </CardTitle>
        </CardHeader>
        <CardFooter className="flex-col items-start gap-1 text-sm">
          <div className="line-clamp-1 flex gap-2 font-medium">
            Completed bookings only
          </div>
          <div className="text-muted-foreground">Revenue earned today</div>
        </CardFooter>
      </Card>

      <Card
        className={`@container/card transition-all ${
          revenueUrgency.urgency === "critical"
            ? "border-l-4 border-red-500 bg-red-50 dark:bg-red-950/20"
            : revenueUrgency.urgency === "high"
              ? "border-l-4 border-orange-500 bg-orange-50 dark:bg-orange-950/20"
              : ""
        }`}
      >
        <CardHeader className="relative">
          <CardDescription>Total Revenue</CardDescription>
          <CardTitle className="@[250px]/card:text-3xl text-2xl font-semibold tabular-nums">
            {stats.revenue.value}
          </CardTitle>
          <div className="absolute right-4 top-4 flex flex-col gap-1 items-end">
            <Badge variant="outline" className="flex gap-1 rounded-lg text-xs">
              {stats.revenue.trend === "up" ? (
                <TrendingUpIcon className="size-3" />
              ) : (
                <TrendingDownIcon className="size-3" />
              )}
              {stats.revenue.change}
            </Badge>
            <UrgencyBadge
              urgency={revenueUrgency.urgency}
              count={revenueUrgency.count}
              message={revenueUrgency.message}
            />
          </div>
        </CardHeader>
        <CardFooter className="flex-col items-start gap-1 text-sm">
          <div className="line-clamp-1 flex gap-2 font-medium">
            {stats.revenue.trend === "up" ? "Trending up" : "Trending down"}{" "}
            this month{" "}
            {stats.revenue.trend === "up" ? (
              <TrendingUpIcon className="size-4" />
            ) : (
              <TrendingDownIcon className="size-4" />
            )}
          </div>
          <div className="text-muted-foreground">
            Platform revenue performance
          </div>
        </CardFooter>
      </Card>

      <Card className="@container/card">
        <CardHeader className="relative">
          <CardDescription>Total Users</CardDescription>
          <CardTitle className="@[250px]/card:text-3xl text-2xl font-semibold tabular-nums">
            {stats.totalUsers.value}
          </CardTitle>
          <div className="absolute right-4 top-4 flex flex-col gap-1 items-end">
            <Badge variant="outline" className="flex gap-1 rounded-lg text-xs">
              {stats.totalUsers.trend === "up" ? (
                <TrendingUpIcon className="size-3" />
              ) : (
                <TrendingDownIcon className="size-3" />
              )}
              {stats.totalUsers.change}
            </Badge>
            <UrgencyBadge
              urgency={usersUrgency.urgency}
              count={usersUrgency.count}
              message={usersUrgency.message}
            />
          </div>
        </CardHeader>
        <CardFooter className="flex-col items-start gap-1 text-sm">
          <div className="line-clamp-1 flex gap-2 font-medium">
            {stats.totalUsers.trend === "up"
              ? "Growing user base"
              : "User growth slowing"}{" "}
            {stats.totalUsers.trend === "up" ? (
              <TrendingUpIcon className="size-4" />
            ) : (
              <TrendingDownIcon className="size-4" />
            )}
          </div>
          <div className="text-muted-foreground">Total registered users</div>
        </CardFooter>
      </Card>

      <Card
        className={`@container/card transition-all ${
          bookingsUrgency.urgency === "high"
            ? "border-l-4 border-orange-500 bg-orange-50 dark:bg-orange-950/20"
            : ""
        }`}
      >
        <CardHeader className="relative">
          <CardDescription>Monthly Bookings</CardDescription>
          <CardTitle className="@[250px]/card:text-3xl text-2xl font-semibold tabular-nums">
            {stats.monthlyBookings.value}
          </CardTitle>
          <div className="absolute right-4 top-4 flex flex-col gap-1 items-end">
            <Badge variant="outline" className="flex gap-1 rounded-lg text-xs">
              {stats.monthlyBookings.trend === "up" ? (
                <TrendingUpIcon className="size-3" />
              ) : (
                <TrendingDownIcon className="size-3" />
              )}
              {stats.monthlyBookings.change}
            </Badge>
            <UrgencyBadge
              urgency={bookingsUrgency.urgency}
              count={bookingsUrgency.count}
              message={bookingsUrgency.message}
            />
          </div>
        </CardHeader>
        <CardFooter className="flex-col items-start gap-1 text-sm">
          <div className="line-clamp-1 flex gap-2 font-medium">
            {stats.monthlyBookings.trend === "up"
              ? "Strong performance"
              : "Needs attention"}{" "}
            {stats.monthlyBookings.trend === "up" ? (
              <TrendingUpIcon className="size-4" />
            ) : (
              <TrendingDownIcon className="size-4" />
            )}
          </div>
          <div className="text-muted-foreground">Bookings this month</div>
        </CardFooter>
      </Card>

      <Card
        className={`@container/card transition-all ${
          vendorsUrgency.urgency === "critical"
            ? "border-l-4 border-red-500 bg-red-50 dark:bg-red-950/20"
            : vendorsUrgency.urgency === "high"
              ? "border-l-4 border-orange-500 bg-orange-50 dark:bg-orange-950/20"
              : vendorsUrgency.urgency === "medium"
                ? "border-l-4 border-yellow-500 bg-yellow-50 dark:bg-yellow-950/20"
                : ""
        }`}
      >
        <CardHeader className="relative">
          <CardDescription>Active Vendors</CardDescription>
          <CardTitle className="@[250px]/card:text-3xl text-2xl font-semibold tabular-nums">
            {stats.activeVendors.value}
          </CardTitle>
          <div className="absolute right-4 top-4 flex flex-col gap-1 items-end">
            <Badge variant="outline" className="flex gap-1 rounded-lg text-xs">
              {stats.activeVendors.trend === "up" ? (
                <TrendingUpIcon className="size-3" />
              ) : (
                <TrendingDownIcon className="size-3" />
              )}
              {stats.activeVendors.change}
            </Badge>
            <UrgencyBadge
              urgency={vendorsUrgency.urgency}
              count={vendorsUrgency.count}
              message={vendorsUrgency.message}
            />
          </div>
        </CardHeader>
        <CardFooter className="flex-col items-start gap-1 text-sm">
          <div className="line-clamp-1 flex gap-2 font-medium">
            {stats.activeVendors.trend === "up"
              ? "Growing network"
              : "Network stable"}{" "}
            {stats.activeVendors.trend === "up" ? (
              <TrendingUpIcon className="size-4" />
            ) : (
              <TrendingDownIcon className="size-4" />
            )}
          </div>
          <div className="text-muted-foreground">Active service providers</div>
          {liveStats && (
            <div className="mt-2 pt-2 border-t w-full">
              <OnlineVendorCount onlineCount={liveStats.activeVendorsOnline} />
            </div>
          )}
        </CardFooter>
      </Card>
    </div>
  );
}
