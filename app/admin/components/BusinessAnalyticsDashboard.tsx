"use client";

import React, { useState, useEffect } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import {
  TrendingUp,
  TrendingDown,
  Users,
  Activity,
  Clock,
  MapPin,
  Search,
  Star,
  CheckCircle,
  AlertCircle,
  BarChart3,
} from "lucide-react";
import { toast } from "@/hooks/use-toast";
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from "recharts";

/**
 * Business & Demand Analytics Dashboard
 *
 * Dark-themed comprehensive analytics view for admin dashboard.
 * Displays all business metrics with proper data visualization.
 */

interface BusinessAnalyticsData {
  customerBehavior: any;
  funnel: any;
  demandTiming: any;
  cityDemand: any[];
  searchAnalytics: any;
  quality: any;
  vendorPerformance: any;
  dateRange: {
    start: string | null;
    end: string | null;
  };
  generatedAt: string;
}

const COLORS = {
  primary: "#3b82f6",
  success: "#10b981",
  warning: "#f59e0b",
  danger: "#ef4444",
  purple: "#8b5cf6",
  pink: "#ec4899",
};

const CHART_COLORS = [
  COLORS.primary,
  COLORS.success,
  COLORS.warning,
  COLORS.danger,
  COLORS.purple,
  COLORS.pink,
];

export function BusinessAnalyticsDashboard() {
  const [data, setData] = useState<BusinessAnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [dateRange, setDateRange] = useState<{
    start: string;
    end: string;
  } | null>(null);

  useEffect(() => {
    loadAnalytics();
  }, [dateRange]);

  const loadAnalytics = async () => {
    try {
      setError(null);
      setLoading(true);
      const token = localStorage.getItem("accessToken");

      if (!token) {
        setError("Please login to view analytics");
        setLoading(false);
        return;
      }

      const url = new URL(
        "/api/admin/analytics/business",
        window.location.origin,
      );
      url.searchParams.set("metric", "all");

      if (dateRange) {
        url.searchParams.set("startDate", dateRange.start);
        url.searchParams.set("endDate", dateRange.end);
      }

      const response = await fetch(url.toString(), {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!response.ok) {
        throw new Error("Failed to load analytics");
      }

      const result = await response.json();

      if (!result.success) {
        throw new Error(result.error || "Failed to load analytics");
      }

      setData(result);
    } catch (err: any) {
      console.error("Error loading business analytics:", err);
      setError(err.message);
      toast({
        title: "Error",
        description: "Failed to load business analytics",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12 bg-background">
        <div className="text-muted-foreground">
          Loading business analytics...
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="flex items-center justify-center py-12 bg-background">
        <div className="text-red-400">
          {error || "Failed to load analytics"}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 bg-background p-6 rounded-lg">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-foreground">
            Business & Demand Analytics
          </h2>
          <p className="text-muted-foreground text-sm mt-1">
            Comprehensive insights into platform performance
          </p>
        </div>
        <Badge
          variant="outline"
          className="text-muted-foreground border-border"
        >
          Last updated: {new Date(data.generatedAt).toLocaleString()}
        </Badge>
      </div>

      {/* Customer Behavior Section */}
      <div className="space-y-4">
        <h3 className="text-xl font-semibold text-foreground flex items-center gap-2">
          <Users className="h-5 w-5 text-blue-400" />
          Customer Behavior
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <MetricCard
            title="Repeat Customers"
            value={`${data.customerBehavior.repeatCustomersPercentage}%`}
            subtitle={`${data.customerBehavior.repeatCustomersCount} customers`}
            icon={<Users className="h-4 w-4" />}
            trend="neutral"
          />
          <MetricCard
            title="30-Day Retention"
            value={`${data.customerBehavior.retentionRate30Days}%`}
            subtitle="Retention rate"
            icon={<Activity className="h-4 w-4" />}
            trend={
              data.customerBehavior.retentionRate30Days > 50 ? "up" : "down"
            }
          />
          <MetricCard
            title="Avg Bookings/Customer"
            value={data.customerBehavior.avgBookingsPerCustomer.toFixed(1)}
            subtitle="Engagement metric"
            icon={<BarChart3 className="h-4 w-4" />}
            trend="neutral"
          />
          <MetricCard
            title="Customer LTV"
            value={`₹${data.customerBehavior.customerLifetimeValue.toFixed(0)}`}
            subtitle="Lifetime value"
            icon={<TrendingUp className="h-4 w-4" />}
            trend="up"
          />
        </div>

        <Card className="bg-card border-border">
          <CardHeader>
            <CardTitle className="text-foreground">Retention Cohorts</CardTitle>
            <CardDescription className="text-muted-foreground">
              Customer retention over time
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              <RetentionBar
                label="30 Days"
                value={data.customerBehavior.retentionRate30Days}
              />
              <RetentionBar
                label="60 Days"
                value={data.customerBehavior.retentionRate60Days}
              />
              <RetentionBar
                label="90 Days"
                value={data.customerBehavior.retentionRate90Days}
              />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Funnel Analysis Section */}
      <div className="space-y-4">
        <h3 className="text-xl font-semibold text-foreground flex items-center gap-2">
          <Activity className="h-5 w-5 text-green-400" />
          Booking Funnel
        </h3>

        <Card className="bg-card border-border">
          <CardHeader>
            <CardTitle className="text-foreground">Conversion Funnel</CardTitle>
            <CardDescription className="text-muted-foreground">
              Track user journey from booking to completion
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <FunnelStage
                label="Pending Bookings"
                count={data.funnel.pendingBookings}
                percentage={100}
                color="bg-blue-500"
              />
              <FunnelStage
                label="Paid Bookings"
                count={data.funnel.paidBookings}
                percentage={
                  (data.funnel.paidBookings /
                    (data.funnel.pendingBookings +
                      data.funnel.paidBookings +
                      data.funnel.completedBookings)) *
                  100
                }
                color="bg-green-500"
                dropoff={data.funnel.bookToPayDropoff}
              />
              <FunnelStage
                label="Completed Bookings"
                count={data.funnel.completedBookings}
                percentage={
                  (data.funnel.completedBookings /
                    (data.funnel.pendingBookings +
                      data.funnel.paidBookings +
                      data.funnel.completedBookings)) *
                  100
                }
                color="bg-purple-500"
                dropoff={data.funnel.payToCompleteDropoff}
              />
              <FunnelStage
                label="Cancelled"
                count={data.funnel.cancelledBookings}
                percentage={
                  (data.funnel.cancelledBookings /
                    (data.funnel.pendingBookings +
                      data.funnel.paidBookings +
                      data.funnel.completedBookings +
                      data.funnel.cancelledBookings)) *
                  100
                }
                color="bg-red-500"
              />
            </div>

            <div className="mt-6 p-4 bg-muted rounded-lg">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">
                  Overall Conversion Rate
                </span>
                <span className="text-2xl font-bold text-green-400">
                  {data.funnel.overallConversionRate.toFixed(1)}%
                </span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Demand Timing Section */}
      <div className="space-y-4">
        <h3 className="text-xl font-semibold text-foreground flex items-center gap-2">
          <Clock className="h-5 w-5 text-yellow-400" />
          Demand & Timing
        </h3>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Hourly Distribution */}
          <Card className="bg-card border-border">
            <CardHeader>
              <CardTitle className="text-foreground">
                Peak Booking Hours
              </CardTitle>
              <CardDescription className="text-muted-foreground">
                Booking distribution by hour of day
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={250}>
                <BarChart
                  data={data.demandTiming.hourlyDistribution.map(
                    (count: number, hour: number) => ({
                      hour: `${hour}:00`,
                      bookings: count,
                    }),
                  )}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                  <XAxis dataKey="hour" stroke="#9ca3af" fontSize={12} />
                  <YAxis stroke="#9ca3af" fontSize={12} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#1f2937",
                      border: "1px solid #374151",
                      borderRadius: "6px",
                      color: "#fff",
                    }}
                  />
                  <Bar
                    dataKey="bookings"
                    fill={COLORS.primary}
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>

              <div className="mt-4 space-y-2">
                <p className="text-sm font-medium text-muted-foreground">
                  Peak Hours:
                </p>
                <div className="flex gap-2 flex-wrap">
                  {data.demandTiming.peakHours.map((hour: any) => (
                    <Badge
                      key={hour.hour}
                      variant="secondary"
                      className="bg-blue-900 text-blue-200"
                    >
                      {hour.displayLabel} ({hour.bookingCount})
                    </Badge>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Daily Distribution */}
          <Card className="bg-card border-border">
            <CardHeader>
              <CardTitle className="text-foreground">
                Peak Booking Days
              </CardTitle>
              <CardDescription className="text-muted-foreground">
                Booking distribution by day of week
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={250}>
                <BarChart
                  data={[
                    "Sunday",
                    "Monday",
                    "Tuesday",
                    "Wednesday",
                    "Thursday",
                    "Friday",
                    "Saturday",
                  ].map((day, index) => ({
                    day,
                    bookings: data.demandTiming.dailyDistribution[index],
                  }))}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                  <XAxis dataKey="day" stroke="#9ca3af" fontSize={12} />
                  <YAxis stroke="#9ca3af" fontSize={12} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#1f2937",
                      border: "1px solid #374151",
                      borderRadius: "6px",
                      color: "#fff",
                    }}
                  />
                  <Bar
                    dataKey="bookings"
                    fill={COLORS.success}
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>

              <div className="mt-4 space-y-2">
                <p className="text-sm font-medium text-muted-foreground">
                  Peak Days:
                </p>
                <div className="flex gap-2 flex-wrap">
                  {data.demandTiming.peakDays.map((day: any) => (
                    <Badge
                      key={day.day}
                      variant="secondary"
                      className="bg-green-900 text-green-200"
                    >
                      {day.day} ({day.bookingCount})
                    </Badge>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* City Demand Section */}
      <div className="space-y-4">
        <h3 className="text-xl font-semibold text-foreground flex items-center gap-2">
          <MapPin className="h-5 w-5 text-pink-400" />
          City-wise Demand
        </h3>

        <Card className="bg-card border-border">
          <CardHeader>
            <CardTitle className="text-foreground">
              Top Cities by Bookings
            </CardTitle>
            <CardDescription className="text-muted-foreground">
              Real demand based on customer bookings
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow className="border-border hover:bg-muted">
                  <TableHead className="text-muted-foreground">City</TableHead>
                  <TableHead className="text-muted-foreground">
                    Bookings
                  </TableHead>
                  <TableHead className="text-muted-foreground">
                    Revenue
                  </TableHead>
                  <TableHead className="text-muted-foreground">
                    Vendors
                  </TableHead>
                  <TableHead className="text-muted-foreground">
                    Avg Rating
                  </TableHead>
                  <TableHead className="text-muted-foreground">
                    Avg Value
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.cityDemand
                  .slice(0, 10)
                  .map((city: any, index: number) => (
                    <TableRow
                      key={`${city.city}-${city.state}`}
                      className="border-border hover:bg-muted"
                    >
                      <TableCell className="font-medium text-foreground">
                        <div>
                          <div>{city.city}</div>
                          <div className="text-xs text-muted-foreground">
                            {city.state}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {city.bookingCount.toLocaleString()}
                      </TableCell>
                      <TableCell className="text-green-400 font-medium">
                        ₹{(city.revenue / 100000).toFixed(1)}L
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {city.vendorCount}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1">
                          <Star className="h-3 w-3 text-yellow-400 fill-yellow-400" />
                          <span className="text-muted-foreground">
                            {city.avgRating.toFixed(1)}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        ₹{city.avgBookingValue.toFixed(0)}
                      </TableCell>
                    </TableRow>
                  ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>

      {/* Vendor Performance Section */}
      <div className="space-y-4">
        <h3 className="text-xl font-semibold text-foreground flex items-center gap-2">
          <CheckCircle className="h-5 w-5 text-purple-400" />
          Vendor Performance
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <MetricCard
            title="Avg Response Time"
            value={`${data.vendorPerformance.avgResponseTimeMinutes.toFixed(
              0,
            )} min`}
            subtitle="Time to confirm"
            icon={<Clock className="h-4 w-4" />}
            trend="neutral"
          />
          <MetricCard
            title="Acceptance Rate"
            value={`${data.vendorPerformance.acceptanceRate.toFixed(1)}%`}
            subtitle="Bookings accepted"
            icon={<CheckCircle className="h-4 w-4" />}
            trend={data.vendorPerformance.acceptanceRate > 80 ? "up" : "down"}
          />
          <MetricCard
            title="Cancellation Rate"
            value={`${data.vendorPerformance.cancellationRate.toFixed(1)}%`}
            subtitle="Vendor cancellations"
            icon={<AlertCircle className="h-4 w-4" />}
            trend={data.vendorPerformance.cancellationRate < 10 ? "up" : "down"}
          />
          <MetricCard
            title="Total Bookings"
            value={data.vendorPerformance.totalVendorBookings.toLocaleString()}
            subtitle="Platform-wide"
            icon={<Activity className="h-4 w-4" />}
            trend="neutral"
          />
        </div>
      </div>

      {/* Quality Metrics Section */}
      <div className="space-y-4">
        <h3 className="text-xl font-semibold text-foreground flex items-center gap-2">
          <Star className="h-5 w-5 text-yellow-400" />
          Quality & Reviews
        </h3>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <MetricCard
            title="Overall Rating"
            value={data.quality.overallAverageRating.toFixed(2)}
            subtitle={`${data.quality.totalReviews} reviews`}
            icon={<Star className="h-4 w-4" />}
            trend="up"
            large
          />
          <Card className="bg-card border-border">
            <CardHeader>
              <CardTitle className="text-foreground text-sm">
                Review Trends
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {data.quality.ratingByService
                  .slice(0, 5)
                  .map((service: any) => (
                    <div
                      key={service.service}
                      className="flex items-center justify-between"
                    >
                      <span className="text-sm text-muted-foreground">
                        {service.service}
                      </span>
                      <div className="flex items-center gap-2">
                        <Star className="h-3 w-3 text-yellow-400 fill-yellow-400" />
                        <span className="text-sm font-medium text-foreground">
                          {service.avgRating}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          ({service.reviewCount})
                        </span>
                      </div>
                    </div>
                  ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

// Helper Components

interface MetricCardProps {
  title: string;
  value: string;
  subtitle: string;
  icon: React.ReactNode;
  trend: "up" | "down" | "neutral";
  large?: boolean;
}

function MetricCard({
  title,
  value,
  subtitle,
  icon,
  trend,
  large = false,
}: MetricCardProps) {
  const trendIcon =
    trend === "up" ? (
      <TrendingUp className="h-4 w-4 text-green-400" />
    ) : trend === "down" ? (
      <TrendingDown className="h-4 w-4 text-red-400" />
    ) : null;

  return (
    <Card className="bg-card border-border">
      <CardContent className="p-6">
        <div className="flex items-center justify-between mb-2">
          <div className="p-2 rounded-lg bg-muted">{icon}</div>
          {trendIcon}
        </div>
        <div
          className={`text-2xl font-bold text-foreground ${large ? "text-4xl" : ""}`}
        >
          {value}
        </div>
        <div className="text-xs text-muted-foreground mt-1">{title}</div>
        <div className="text-xs text-muted-foreground mt-0.5">{subtitle}</div>
      </CardContent>
    </Card>
  );
}

function RetentionBar({ label, value }: { label: string; value: number }) {
  const percentage = Math.min(100, Math.max(0, value));
  const color =
    percentage >= 70
      ? "bg-green-500"
      : percentage >= 40
        ? "bg-yellow-500"
        : "bg-red-500";

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-sm">
        <span className="text-muted-foreground">{label}</span>
        <span className="text-foreground font-medium">
          {percentage.toFixed(1)}%
        </span>
      </div>
      <div className="w-full bg-muted rounded-full h-2">
        <div
          className={`${color} h-2 rounded-full transition-all duration-500`}
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  );
}

function FunnelStage({
  label,
  count,
  percentage,
  color,
  dropoff,
}: {
  label: string;
  count: number;
  percentage: number;
  color: string;
  dropoff?: number;
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-sm">
        <span className="text-muted-foreground">{label}</span>
        <div className="flex items-center gap-3">
          <span className="text-foreground font-medium">
            {count.toLocaleString()} ({percentage.toFixed(1)}%)
          </span>
          {dropoff !== undefined && dropoff > 0 && (
            <Badge variant="destructive" className="text-xs">
              -{dropoff.toFixed(1)}% drop-off
            </Badge>
          )}
        </div>
      </div>
      <div className="w-full bg-muted rounded-full h-3">
        <div
          className={`${color} h-3 rounded-full transition-all duration-500`}
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  );
}
