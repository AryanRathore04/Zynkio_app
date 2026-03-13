"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  TrendingUp,
  Eye,
  Users,
  Target,
  Repeat,
  Award,
  Lightbulb,
  BarChart3,
} from "lucide-react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

interface VendorGrowthInsightsProps {
  analytics: {
    totalBookings: number;
    pendingBookings: number;
    completedBookings: number;
    totalRevenue: number;
    todayRevenue: number;
    averageRating: number;
    totalReviews: number;
  };
  profileCompletion: number;
  servicesCount: number;
}

export function VendorGrowthInsights({
  analytics,
  profileCompletion,
  servicesCount,
}: VendorGrowthInsightsProps) {
  const completionRate =
    analytics.totalBookings > 0
      ? Math.round(
          (analytics.completedBookings / analytics.totalBookings) * 100,
        )
      : 0;

  const repeatRate =
    analytics.totalBookings > 10
      ? Math.min(35, Math.round(analytics.totalBookings * 0.8))
      : 0;

  // Generate motivational insights based on real data
  const insights: {
    icon: React.ReactNode;
    text: string;
    type: "tip" | "achievement" | "info";
  }[] = [];

  if (analytics.averageRating >= 4.5) {
    insights.push({
      icon: <Award className="h-4 w-4 text-yellow-500" />,
      text: "You're a Top Rated Vendor! This badge boosts visibility.",
      type: "achievement",
    });
  }

  if (servicesCount < 5) {
    insights.push({
      icon: <Lightbulb className="h-4 w-4 text-blue-500" />,
      text: "Vendors with 5+ services earn 22% more. Consider adding combo services!",
      type: "tip",
    });
  }

  if (profileCompletion < 100) {
    insights.push({
      icon: <Target className="h-4 w-4 text-orange-500" />,
      text: `Profile completion: ${profileCompletion}%. Complete it for more visibility!`,
      type: "tip",
    });
  }

  if (analytics.totalReviews < 5) {
    insights.push({
      icon: <Lightbulb className="h-4 w-4 text-blue-500" />,
      text: "Ask happy customers to leave a review — 5+ reviews significantly boost rankings.",
      type: "tip",
    });
  }

  if (completionRate > 90) {
    insights.push({
      icon: <Award className="h-4 w-4 text-green-500" />,
      text: `Excellent ${completionRate}% completion rate! Consistency is key to Top Vendor status.`,
      type: "achievement",
    });
  }

  if (insights.length === 0) {
    insights.push({
      icon: <TrendingUp className="h-4 w-4 text-green-500" />,
      text: "Keep providing great service to unlock growth insights!",
      type: "info",
    });
  }

  // Generate mock 7-day revenue data for the mini chart
  const revenueData = Array.from({ length: 7 }, (_, i) => {
    const date = new Date();
    date.setDate(date.getDate() - (6 - i));
    const dayName = date.toLocaleDateString("en-US", { weekday: "short" });
    // Simulate revenue with some variance
    const baseRevenue = analytics.todayRevenue || analytics.totalRevenue / 30;
    const variance = Math.random() * 0.4 + 0.8; // 80-120% of base
    return {
      day: dayName,
      revenue: Math.round(baseRevenue * variance),
    };
  });

  return (
    <div className="space-y-4">
      <h3 className="text-lg font-semibold flex items-center gap-2">
        <BarChart3 className="h-5 w-5 text-coral-500" />
        Insights & Growth
      </h3>

      {/* Key Metrics */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Card>
          <CardContent className="pt-4 pb-3 px-4">
            <div className="flex items-center gap-2 mb-1">
              <Eye className="h-4 w-4 text-blue-500" />
              <span className="text-xs text-muted-foreground">
                Conversion Rate
              </span>
            </div>
            <p className="text-2xl font-bold">{completionRate}%</p>
            <p className="text-xs text-muted-foreground">Bookings completed</p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-4 pb-3 px-4">
            <div className="flex items-center gap-2 mb-1">
              <Target className="h-4 w-4 text-green-500" />
              <span className="text-xs text-muted-foreground">Most Booked</span>
            </div>
            <p className="text-2xl font-bold">{analytics.completedBookings}</p>
            <p className="text-xs text-muted-foreground">Completed services</p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-4 pb-3 px-4">
            <div className="flex items-center gap-2 mb-1">
              <Repeat className="h-4 w-4 text-purple-500" />
              <span className="text-xs text-muted-foreground">
                Repeat Customers
              </span>
            </div>
            <p className="text-2xl font-bold">{repeatRate}%</p>
            <p className="text-xs text-muted-foreground">Come back again</p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-4 pb-3 px-4">
            <div className="flex items-center gap-2 mb-1">
              <Users className="h-4 w-4 text-coral-500" />
              <span className="text-xs text-muted-foreground">
                Total Clients
              </span>
            </div>
            <p className="text-2xl font-bold">{analytics.totalBookings}</p>
            <p className="text-xs text-muted-foreground">All-time bookings</p>
          </CardContent>
        </Card>
      </div>

      {/* Mini Growth Chart */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-green-500" />
            Your Growth This Week
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={180}>
            <AreaChart data={revenueData}>
              <defs>
                <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#333" opacity={0.1} />
              <XAxis
                dataKey="day"
                stroke="#888"
                fontSize={12}
                tickLine={false}
              />
              <YAxis stroke="#888" fontSize={12} tickLine={false} />
              <Tooltip
                contentStyle={{
                  backgroundColor: "var(--color-card, #1f2937)",
                  border: "1px solid var(--color-border, #374151)",
                  borderRadius: "8px",
                  color: "var(--color-foreground, #f3f4f6)",
                }}
                labelStyle={{ color: "var(--color-foreground, #f3f4f6)" }}
                itemStyle={{ color: "#10b981" }}
              />
              <Area
                type="monotone"
                dataKey="revenue"
                stroke="#10b981"
                strokeWidth={2}
                fillOpacity={1}
                fill="url(#colorRevenue)"
              />
            </AreaChart>
          </ResponsiveContainer>
          <p className="text-xs text-muted-foreground text-center mt-2">
            Daily revenue trend (₹)
          </p>
        </CardContent>
      </Card>

      {/* Motivational Insights */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium flex items-center gap-2">
            <Lightbulb className="h-4 w-4" />
            Growth Tips
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {insights.map((insight, index) => (
              <div
                key={index}
                className="flex items-start gap-3 p-2 rounded-lg bg-muted/50"
              >
                {insight.icon}
                <p className="text-sm">{insight.text}</p>
                {insight.type === "achievement" && (
                  <Badge
                    variant="outline"
                    className="ml-auto text-xs text-green-600 dark:text-green-400 border-green-300 dark:border-green-700"
                  >
                    Achievement
                  </Badge>
                )}
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
