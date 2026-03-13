"use client";

import { useState, useEffect } from "react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import {
  Calendar,
  CalendarIcon,
  DollarSign,
  Star,
  Activity,
  BarChart3,
  XCircle,
} from "lucide-react";

interface AnalyticsOverview {
  totalBookings: number;
  completedBookings: number;
  cancelledBookings: number;
  totalRevenue: number;
  pendingRevenue: number;
  averageRating: number;
  totalReviews: number;
}

interface BookingTrend {
  date: string;
  count: number;
  revenue: number;
}

interface RevenueTrend {
  date: string;
  revenue: number;
  bookings: number;
}

interface ServicePerformance {
  serviceId: string;
  serviceName: string;
  bookings: number;
  revenue: number;
}

interface CustomerInsight {
  newCustomers: number;
  returningCustomers: number;
  peakHours: Array<{
    hour: number;
    bookings: number;
  }>;
}

interface VendorAnalytics {
  overview: AnalyticsOverview;
  bookingTrends: BookingTrend[];
  revenueTrends: RevenueTrend[];
  servicePerformance: ServicePerformance[];
  customerInsights: CustomerInsight;
}

interface AnalyticsResponse {
  success: boolean;
  data: VendorAnalytics;
  dateRange: {
    startDate: string;
    endDate: string;
  };
}

type DateRange = "today" | "7days" | "30days" | "custom";

export function VendorAnalyticsSection() {
  const [analytics, setAnalytics] = useState<VendorAnalytics | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [dateRange, setDateRange] = useState<DateRange>("30days");
  const [customStartDate, setCustomStartDate] = useState("");
  const [customEndDate, setCustomEndDate] = useState("");

  useEffect(() => {
    // Only fetch analytics automatically if not custom range
    // Custom range requires user to select dates and click Apply
    if (dateRange !== "custom") {
      fetchAnalytics();
    }
  }, [dateRange]);

  const fetchAnalytics = async () => {
    setIsLoading(true);
    setError(null);

    try {
      let url = `/api/vendor/analytics?range=${dateRange}`;

      if (dateRange === "custom") {
        if (!customStartDate || !customEndDate) {
          setError("Please select both start and end dates");
          setIsLoading(false);
          return;
        }
        url = `/api/vendor/analytics?range=custom&startDate=${customStartDate}&endDate=${customEndDate}`;
      }

      const token = localStorage.getItem("accessToken");
      if (!token) {
        throw new Error("Authentication required. Please sign in again.");
      }

      const response = await fetch(url, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || "Failed to fetch analytics");
      }

      const data: AnalyticsResponse = await response.json();
      console.warn("[VendorAnalytics] Data received, overview:", !!data.data?.overview);
      setAnalytics(data.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load analytics");
    } finally {
      setIsLoading(false);
    }
  };

  const handleCustomDateSubmit = () => {
    if (!customStartDate || !customEndDate) {
      setError("Please select both start and end dates");
      return;
    }
    
    // Validate that start date is before end date
    const start = new Date(customStartDate);
    const end = new Date(customEndDate);
    
    if (start > end) {
      setError("Start date must be before end date");
      return;
    }
    
    fetchAnalytics();
  };

  if (isLoading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="flex justify-between items-center">
          <div className="h-8 w-48 bg-muted rounded" />
          <div className="h-10 w-40 bg-muted rounded" />
        </div>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-32 bg-muted rounded-lg" />
          ))}
        </div>
        <div className="grid gap-6 md:grid-cols-2">
          {[...Array(2)].map((_, i) => (
            <div key={i} className="h-80 bg-muted rounded-lg" />
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center py-12">
        <XCircle className="h-12 w-12 text-destructive mb-4" />
        <p className="text-lg font-semibold text-foreground">
          {dateRange === "custom" && (!customStartDate || !customEndDate)
            ? "Please select date range"
            : "Failed to load analytics"}
        </p>
        <p className="text-sm text-muted-foreground mb-4">{error}</p>
        {dateRange !== "custom" && (
          <Button onClick={fetchAnalytics}>Retry</Button>
        )}
      </div>
    );
  }

  if (!analytics && dateRange === "custom") {
    return (
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h2 className="text-3xl font-bold tracking-tight text-foreground">
              Analytics Dashboard
            </h2>
            <p className="text-sm text-muted-foreground mt-1">
              Track your business performance and customer insights
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-2">
            <Select
              value={dateRange}
              onValueChange={(value) => setDateRange(value as DateRange)}
            >
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder="Select range" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="today">Today</SelectItem>
                <SelectItem value="7days">Last 7 Days</SelectItem>
                <SelectItem value="30days">Last 30 Days</SelectItem>
                <SelectItem value="custom">Custom Range</SelectItem>
              </SelectContent>
            </Select>
            {dateRange === "custom" && (
              <div className="flex flex-col sm:flex-row gap-3 p-4 bg-muted/30 dark:bg-slate-800/30 rounded-lg border">
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-medium text-muted-foreground flex items-center gap-1">
                    <CalendarIcon className="h-3 w-3" />
                    Start Date
                  </label>
                  <div className="relative">
                    <input
                      type="date"
                      value={customStartDate}
                      onChange={(e) => setCustomStartDate(e.target.value)}
                      max={new Date().toISOString().split('T')[0]}
                      className="px-3 py-2 text-sm border rounded-md bg-background text-foreground border-input hover:border-primary focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition-all w-full min-w-[150px]"
                    />
                  </div>
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-medium text-muted-foreground flex items-center gap-1">
                    <CalendarIcon className="h-3 w-3" />
                    End Date
                  </label>
                  <div className="relative">
                    <input
                      type="date"
                      value={customEndDate}
                      onChange={(e) => setCustomEndDate(e.target.value)}
                      max={new Date().toISOString().split('T')[0]}
                      min={customStartDate}
                      className="px-3 py-2 text-sm border rounded-md bg-background text-foreground border-input hover:border-primary focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition-all w-full min-w-[150px]"
                    />
                  </div>
                </div>
                <div className="flex items-end">
                  <Button
                    onClick={handleCustomDateSubmit}
                    size="sm"
                    disabled={!customStartDate || !customEndDate}
                    className="w-full sm:w-auto min-w-[100px] h-[38px]"
                  >
                    Apply Range
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
        
        {/* Message prompting user to select dates */}
        <div className="flex flex-col items-center justify-center py-24 bg-muted/30 rounded-lg border-2 border-dashed">
          <div className="text-center space-y-4">
            <div className="text-4xl">📅</div>
            <h3 className="text-xl font-semibold text-foreground">Select Date Range</h3>
            <p className="text-sm text-muted-foreground max-w-sm">
              Please select a start and end date above, then click Apply to view your analytics for the custom date range.
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (!analytics) {
    return null;
  }

  const pieData = [
    {
      name: "New Customers",
      value: analytics.customerInsights.newCustomers,
      color: "#3b82f6",
    },
    {
      name: "Returning",
      value: analytics.customerInsights.returningCustomers,
      color: "#10b981",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-3xl font-bold tracking-tight text-foreground">
            Analytics Dashboard
          </h2>
          <p className="text-sm text-muted-foreground mt-1">
            Track your business performance and customer insights
          </p>
        </div>
        <div className="flex flex-col sm:flex-row gap-2">
          <Select
            value={dateRange}
            onValueChange={(value) => setDateRange(value as DateRange)}
          >
            <SelectTrigger className="w-[180px]">
              <SelectValue placeholder="Select range" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="today">Today</SelectItem>
              <SelectItem value="7days">Last 7 Days</SelectItem>
              <SelectItem value="30days">Last 30 Days</SelectItem>
              <SelectItem value="custom">Custom Range</SelectItem>
            </SelectContent>
          </Select>
          {dateRange === "custom" && (
            <div className="flex flex-col sm:flex-row gap-3 p-4 bg-muted/30 dark:bg-slate-800/30 rounded-lg border">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-medium text-muted-foreground flex items-center gap-1">
                  <CalendarIcon className="h-3 w-3" />
                  Start Date
                </label>
                <div className="relative">
                  <input
                    type="date"
                    value={customStartDate}
                    onChange={(e) => setCustomStartDate(e.target.value)}
                    max={new Date().toISOString().split('T')[0]}
                    className="px-3 py-2 text-sm border rounded-md bg-background text-foreground border-input hover:border-primary focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition-all w-full min-w-[150px]"
                  />
                </div>
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-medium text-muted-foreground flex items-center gap-1">
                  <CalendarIcon className="h-3 w-3" />
                  End Date
                </label>
                <div className="relative">
                  <input
                    type="date"
                    value={customEndDate}
                    onChange={(e) => setCustomEndDate(e.target.value)}
                    max={new Date().toISOString().split('T')[0]}
                    min={customStartDate}
                    className="px-3 py-2 text-sm border rounded-md bg-background text-foreground border-input hover:border-primary focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition-all w-full min-w-[150px]"
                  />
                </div>
              </div>
              <div className="flex items-end">
                <Button
                  onClick={handleCustomDateSubmit}
                  size="sm"
                  disabled={!customStartDate || !customEndDate}
                  className="w-full sm:w-auto min-w-[100px] h-[38px]"
                >
                  Apply Range
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Metrics */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card className="border-l-4 border-l-blue-500 dark:bg-slate-900/50 dark:border-blue-400 bg-gradient-to-br from-blue-50/50 to-transparent dark:from-blue-950/30">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total Bookings
            </CardTitle>
            <div className="p-2 rounded-lg bg-blue-500/10 dark:bg-blue-500/20">
              <Calendar className="h-4 w-4 text-blue-500 dark:text-blue-400" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-foreground">
              {analytics.overview.totalBookings}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              <span className="text-blue-600 dark:text-blue-400 font-medium">
                {analytics.overview.completedBookings} completed
              </span>
            </p>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-green-500 dark:bg-slate-900/50 dark:border-green-400 bg-gradient-to-br from-green-50/50 to-transparent dark:from-green-950/30">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total Revenue
            </CardTitle>
            <div className="p-2 rounded-lg bg-green-500/10 dark:bg-green-500/20">
              <DollarSign className="h-4 w-4 text-green-500 dark:text-green-400" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-foreground">
              ₹{analytics.overview.totalRevenue.toLocaleString()}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              <span className="text-orange-600 dark:text-orange-400 font-medium">
                ₹{analytics.overview.pendingRevenue.toLocaleString()} pending
              </span>
            </p>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-yellow-500 dark:bg-slate-900/50 dark:border-yellow-400 bg-gradient-to-br from-yellow-50/50 to-transparent dark:from-yellow-950/30">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Average Rating
            </CardTitle>
            <div className="p-2 rounded-lg bg-yellow-500/10 dark:bg-yellow-500/20">
              <Star className="h-4 w-4 text-yellow-500 dark:text-yellow-400 fill-yellow-500 dark:fill-yellow-400" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-foreground">
              {analytics.overview.averageRating.toFixed(1)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              From {analytics.overview.totalReviews} reviews
            </p>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-purple-500 dark:bg-slate-900/50 dark:border-purple-400 bg-gradient-to-br from-purple-50/50 to-transparent dark:from-purple-950/30">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Completion Rate
            </CardTitle>
            <div className="p-2 rounded-lg bg-purple-500/10 dark:bg-purple-500/20">
              <Activity className="h-4 w-4 text-purple-500 dark:text-purple-400" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-foreground">
              {analytics.overview.totalBookings > 0
                ? Math.round(
                    (analytics.overview.completedBookings /
                      analytics.overview.totalBookings) *
                      100,
                  )
                : 0}
              %
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              <span className="text-red-600 dark:text-red-400 font-medium">
                {analytics.overview.cancelledBookings} cancelled
              </span>
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid gap-6 md:grid-cols-2">
        <Card className="dark:bg-slate-900/50">
          <CardHeader>
            <CardTitle className="text-foreground">Booking Trends</CardTitle>
            <CardDescription>Daily booking activity over time</CardDescription>
          </CardHeader>
          <CardContent>
            {analytics.bookingTrends.length > 0 ? (
              <ResponsiveContainer width="100%" height={300}>
                <AreaChart data={analytics.bookingTrends}>
                  <defs>
                    <linearGradient
                      id="colorBookings"
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.5} />
                      <stop
                        offset="95%"
                        stopColor="#3b82f6"
                        stopOpacity={0.1}
                      />
                    </linearGradient>
                  </defs>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    className="stroke-gray-200 dark:stroke-gray-700"
                  />
                  <XAxis
                    dataKey="date"
                    className="text-xs"
                    stroke="currentColor"
                    tickFormatter={(value) =>
                      new Date(value).toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                      })
                    }
                  />
                  <YAxis className="text-xs" stroke="currentColor" />
                  <Tooltip
                    content={({ active, payload, label }) => {
                      if (active && payload && payload.length) {
                        return (
                          <div className="bg-white dark:bg-slate-800 border border-gray-200 dark:border-gray-700 rounded-lg shadow-lg p-3">
                            <p className="text-sm font-semibold text-gray-900 dark:text-gray-100">
                              {new Date(label).toLocaleDateString()}
                            </p>
                            <p className="text-sm text-blue-600 dark:text-blue-400 mt-1">
                              Bookings: {payload[0].value}
                            </p>
                          </div>
                        );
                      }
                      return null;
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="count"
                    stroke="#3b82f6"
                    fillOpacity={1}
                    fill="url(#colorBookings)"
                    strokeWidth={2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <EmptyState message="No booking data available" />
            )}
          </CardContent>
        </Card>

        <Card className="dark:bg-slate-900/50">
          <CardHeader>
            <CardTitle className="text-foreground">Revenue Trends</CardTitle>
            <CardDescription>Daily revenue performance</CardDescription>
          </CardHeader>
          <CardContent>
            {analytics.revenueTrends.length > 0 ? (
              <ResponsiveContainer width="100%" height={300}>
                <LineChart data={analytics.revenueTrends}>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    className="stroke-gray-200 dark:stroke-gray-700"
                  />
                  <XAxis
                    dataKey="date"
                    className="text-xs"
                    stroke="currentColor"
                    tickFormatter={(value) =>
                      new Date(value).toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                      })
                    }
                  />
                  <YAxis className="text-xs" stroke="currentColor" />
                  <Tooltip
                    content={({ active, payload, label }) => {
                      if (active && payload && payload.length) {
                        return (
                          <div className="bg-white dark:bg-slate-800 border border-gray-200 dark:border-gray-700 rounded-lg shadow-lg p-3">
                            <p className="text-sm font-semibold text-gray-900 dark:text-gray-100">
                              {new Date(label).toLocaleDateString()}
                            </p>
                            <p className="text-sm text-green-600 dark:text-green-400 mt-1">
                              Revenue: ₹{payload[0].value?.toLocaleString()}
                            </p>
                          </div>
                        );
                      }
                      return null;
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="revenue"
                    stroke="#10b981"
                    strokeWidth={3}
                    dot={{ fill: "#10b981", r: 4 }}
                    activeDot={{ r: 6 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <EmptyState message="No revenue data available" />
            )}
          </CardContent>
        </Card>
      </div>

      {/* Service Performance */}
      <div className="grid gap-6 md:grid-cols-3">
        <Card className="md:col-span-2 dark:bg-slate-900/50">
          <CardHeader>
            <CardTitle className="text-foreground">Top Services</CardTitle>
            <CardDescription>Your best performing services</CardDescription>
          </CardHeader>
          <CardContent>
            {analytics.servicePerformance.length > 0 ? (
              <ResponsiveContainer width="100%" height={300}>
                <BarChart
                  data={analytics.servicePerformance.slice(0, 8)}
                  layout="vertical"
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    className="stroke-gray-200 dark:stroke-gray-700"
                  />
                  <XAxis
                    type="number"
                    className="text-xs"
                    stroke="currentColor"
                  />
                  <YAxis
                    dataKey="serviceName"
                    type="category"
                    width={120}
                    className="text-xs"
                    stroke="currentColor"
                  />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (active && payload && payload.length) {
                        return (
                          <div className="bg-white dark:bg-slate-800 border border-gray-200 dark:border-gray-700 rounded-lg shadow-lg p-3">
                            <p className="text-sm font-semibold text-gray-900 dark:text-gray-100">
                              {payload[0].payload.serviceName}
                            </p>
                            <p className="text-sm text-purple-600 dark:text-purple-400 mt-1">
                              Bookings: {payload[0].value}
                            </p>
                          </div>
                        );
                      }
                      return null;
                    }}
                  />
                  <Bar
                    dataKey="bookings"
                    fill="#8b5cf6"
                    radius={[0, 4, 4, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <EmptyState message="No service data available" />
            )}
          </CardContent>
        </Card>

        <Card className="dark:bg-slate-900/50">
          <CardHeader>
            <CardTitle className="text-foreground">Service Revenue</CardTitle>
            <CardDescription>Revenue breakdown by service</CardDescription>
          </CardHeader>
          <CardContent>
            {analytics.servicePerformance.length > 0 ? (
              <div className="space-y-4">
                {analytics.servicePerformance.slice(0, 5).map((service) => {
                  const total = analytics.servicePerformance.reduce(
                    (sum, s) => sum + s.revenue,
                    0,
                  );
                  const percentage = Math.round(
                    (service.revenue / total) * 100,
                  );
                  return (
                    <div key={service.serviceId} className="space-y-2">
                      <div className="flex items-center justify-between text-sm">
                        <span className="font-medium text-foreground truncate flex-1">
                          {service.serviceName}
                        </span>
                        <span className="text-muted-foreground ml-2">
                          {percentage}%
                        </span>
                      </div>
                      <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2.5">
                        <div
                          className="bg-gradient-to-r from-purple-500 via-purple-600 to-pink-500 h-2.5 rounded-full transition-all"
                          style={{ width: `${percentage}%` }}
                        />
                      </div>
                      <div className="flex justify-between text-xs text-muted-foreground">
                        <span>{service.bookings} bookings</span>
                        <span>₹{service.revenue.toLocaleString()}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <EmptyState message="No service data available" />
            )}
          </CardContent>
        </Card>
      </div>

      {/* Customer Insights */}
      <div className="grid gap-6 md:grid-cols-2">
        <Card className="dark:bg-slate-900/50">
          <CardHeader>
            <CardTitle className="text-foreground">
              Customer Breakdown
            </CardTitle>
            <CardDescription>New vs returning customers</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-center">
              <ResponsiveContainer width="100%" height={250}>
                <PieChart>
                  <Pie
                    data={pieData}
                    cx="50%"
                    cy="50%"
                    labelLine={false}
                    label={({
                      cx,
                      cy,
                      midAngle,
                      innerRadius,
                      outerRadius,
                      percent,
                      name,
                    }) => {
                      const RADIAN = Math.PI / 180;
                      const radius = outerRadius + 25;
                      const x = cx + radius * Math.cos(-midAngle * RADIAN);
                      const y = cy + radius * Math.sin(-midAngle * RADIAN);
                      return (
                        <text
                          x={x}
                          y={y}
                          fill="currentColor"
                          className="text-sm font-medium"
                          textAnchor={x > cx ? "start" : "end"}
                          dominantBaseline="central"
                        >
                          {`${name}: ${(percent * 100).toFixed(0)}%`}
                        </text>
                      );
                    }}
                    outerRadius={80}
                    fill="#8884d8"
                    dataKey="value"
                  >
                    {pieData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    content={({ active, payload }) => {
                      if (active && payload && payload.length) {
                        return (
                          <div className="bg-white dark:bg-slate-800 border border-gray-200 dark:border-gray-700 rounded-lg shadow-lg p-3">
                            <p className="text-sm font-semibold text-gray-900 dark:text-gray-100">
                              {payload[0].name}
                            </p>
                            <p className="text-sm text-gray-600 dark:text-gray-300 mt-1">
                              {payload[0].value} customers
                            </p>
                          </div>
                        );
                      }
                      return null;
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="grid grid-cols-2 gap-4 mt-4">
              <div className="text-center p-4 rounded-lg bg-blue-500/10 dark:bg-blue-500/20 border border-blue-500/20 dark:border-blue-400/30">
                <div className="text-2xl font-bold text-foreground">
                  {analytics.customerInsights.newCustomers}
                </div>
                <div className="text-sm text-muted-foreground">
                  New Customers
                </div>
              </div>
              <div className="text-center p-4 rounded-lg bg-green-500/10 dark:bg-green-500/20 border border-green-500/20 dark:border-green-400/30">
                <div className="text-2xl font-bold text-foreground">
                  {analytics.customerInsights.returningCustomers}
                </div>
                <div className="text-sm text-muted-foreground">Returning</div>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="dark:bg-slate-900/50">
          <CardHeader>
            <CardTitle className="text-foreground">
              Peak Booking Hours
            </CardTitle>
            <CardDescription>Most popular times for bookings</CardDescription>
          </CardHeader>
          <CardContent>
            {analytics.customerInsights.peakHours.length > 0 ? (
              <div className="space-y-3">
                {analytics.customerInsights.peakHours.map((peak, index) => {
                  const maxBookings = Math.max(
                    ...analytics.customerInsights.peakHours.map(
                      (p) => p.bookings,
                    ),
                  );
                  const percentage = (peak.bookings / maxBookings) * 100;
                  return (
                    <div key={peak.hour} className="space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Badge
                            variant="outline"
                            className="w-8 h-8 flex items-center justify-center"
                          >
                            #{index + 1}
                          </Badge>
                          <span className="font-medium text-foreground">
                            {peak.hour}:00 - {peak.hour + 1}:00
                          </span>
                        </div>
                        <span className="text-sm font-semibold text-muted-foreground">
                          {peak.bookings} bookings
                        </span>
                      </div>
                      <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2.5">
                        <div
                          className="bg-gradient-to-r from-blue-500 to-cyan-500 h-2.5 rounded-full transition-all"
                          style={{ width: `${percentage}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <EmptyState message="No peak hour data available" />
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function EmptyState({ message }: { message: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-12">
      <BarChart3 className="h-16 w-16 text-muted-foreground/50 mb-3" />
      <p className="text-sm font-medium text-muted-foreground">{message}</p>
      <p className="text-xs text-muted-foreground mt-1">
        Data will appear as you get more bookings
      </p>
    </div>
  );
}
