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
  MapPin,
  TrendingUp,
  AlertCircle,
  Users,
  Calendar,
  DollarSign,
  Store,
  Activity,
  TrendingDown,
} from "lucide-react";
import { toast } from "@/hooks/use-toast";

interface PopularArea {
  city: string;
  state: string;
  bookingCount: number;
  revenue: number;
  vendorCount: number;
  averageRating: number;
}

interface DashboardStats {
  totalUsers: number;
  userChange: string;
  totalBookings: number;
  bookingChange: string;
  totalRevenue: number;
  revenueChange: string;
  totalVendors: number;
  activeVendors: number;
  pendingApproval?: number;
  platformCommission?: number;
  vendorPayouts?: number;
  paymentBreakdown?: {
    paid: number;
    pending: number;
    refunded: number;
    refundPending: number;
  };
}

export function AnalyticsSection() {
  const [popularAreas, setPopularAreas] = useState<PopularArea[]>([]);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadAllAnalytics();
  }, []);

  const loadAllAnalytics = async () => {
    try {
      setError(null);
      const token = localStorage.getItem("accessToken");

      if (!token) {
        setError("Please login to view analytics");
        setLoading(false);
        return;
      }

      console.warn("[AnalyticsSection] Loading analytics data...");

      const [areasResponse, statsResponse] = await Promise.all([
        fetch("/api/analytics/popular-areas", {
          headers: { Authorization: `Bearer ${token}` },
        }),
        fetch("/api/admin/dashboard-stats", {
          headers: { Authorization: `Bearer ${token}` },
        }),
      ]);

      console.warn("[AnalyticsSection] Response statuses:", {
        areas: areasResponse.status,
        stats: statsResponse.status,
      });

      if (areasResponse.status === 401 || statsResponse.status === 401) {
        setError("Session expired. Please login again.");
        toast({
          title: "Session Expired",
          description: "Please login again to view analytics",
          variant: "destructive",
        });
        setLoading(false);
        return;
      }

      if (areasResponse.ok) {
        const areasData = await areasResponse.json();
        console.warn("[AnalyticsSection] Areas count:", areasData.data?.cities?.length || 0);
        const cities = areasData.data?.cities || [];
        setPopularAreas(cities);
        console.warn("[AnalyticsSection] Set areas:", cities.length);
      }

      if (statsResponse.ok) {
        const statsData = await statsResponse.json();
        console.warn("[AnalyticsSection] Stats data loaded");
        setStats(statsData);
      }
    } catch (error) {
      console.error("[AnalyticsSection] Error loading analytics:", error);
      setError("Failed to load analytics data");
      toast({
        title: "Error",
        description: "Failed to load analytics data",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0,
    }).format(amount);
  };

  const parseChangeValue = (change: string): number => {
    return parseFloat(change.replace(/[^0-9.-]/g, ""));
  };

  if (loading) {
    return (
      <Card className="bg-card border-border">
        <CardHeader>
          <CardTitle className="text-foreground">Analytics Dashboard</CardTitle>
          <CardDescription className="text-muted-foreground">
            Loading analytics data...
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center py-12">
            <Activity className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Card className="bg-card border-border">
        <CardHeader>
          <CardTitle className="text-foreground">Analytics Dashboard</CardTitle>
          <CardDescription className="text-muted-foreground">
            Unable to load analytics data
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <AlertCircle className="h-12 w-12 text-red-500 mb-4" />
            <p className="text-lg font-medium mb-2 text-foreground">{error}</p>
            <p className="text-sm text-muted-foreground mb-4">
              Please try refreshing the page or logging in again
            </p>
            <button
              onClick={loadAllAnalytics}
              className="px-4 py-2 bg-blue-600 text-foreground rounded-md hover:bg-blue-700 transition-colors"
            >
              Retry
            </button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {stats && (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <Card className="bg-card border-border text-foreground shadow-lg hover:shadow-xl transition-shadow">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm text-muted-foreground font-medium flex items-center gap-2">
                <Users className="h-4 w-4" />
                Total Users
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">
                {stats.totalUsers.toLocaleString()}
              </div>
              <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
                {stats.userChange === "+0.0%" ||
                stats.userChange === "-0.0%" ? (
                  "No data from last month"
                ) : (
                  <>
                    {parseChangeValue(stats.userChange) >= 0 ? (
                      <TrendingUp className="h-3 w-3" />
                    ) : (
                      <TrendingDown className="h-3 w-3" />
                    )}
                    {stats.userChange} from last month
                  </>
                )}
              </p>
            </CardContent>
          </Card>
          <Card className="bg-card border-border text-foreground shadow-lg hover:shadow-xl transition-shadow">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm text-muted-foreground font-medium flex items-center gap-2">
                <Calendar className="h-4 w-4" />
                Total Bookings
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">
                {stats.totalBookings.toLocaleString()}
              </div>
              <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
                {stats.bookingChange === "+0.0%" ||
                stats.bookingChange === "-0.0%" ? (
                  "No data from last month"
                ) : (
                  <>
                    {parseChangeValue(stats.bookingChange) >= 0 ? (
                      <TrendingUp className="h-3 w-3" />
                    ) : (
                      <TrendingDown className="h-3 w-3" />
                    )}
                    {stats.bookingChange} from last month
                  </>
                )}
              </p>
            </CardContent>
          </Card>
          <Card className="bg-card border-border text-foreground shadow-lg hover:shadow-xl transition-shadow">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm text-muted-foreground font-medium flex items-center gap-2">
                <DollarSign className="h-4 w-4" />
                Total Revenue
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">
                {formatCurrency(stats.totalRevenue)}
              </div>
              <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
                {stats.revenueChange === "+0.0%" ||
                stats.revenueChange === "-0.0%" ? (
                  "No data from last month"
                ) : (
                  <>
                    {parseChangeValue(stats.revenueChange) >= 0 ? (
                      <TrendingUp className="h-3 w-3" />
                    ) : (
                      <TrendingDown className="h-3 w-3" />
                    )}
                    {stats.revenueChange} from last month
                  </>
                )}
              </p>
              {stats.platformCommission !== undefined && (
                <p className="text-xs text-muted-foreground mt-1">
                  Commission: {formatCurrency(stats.platformCommission)}
                </p>
              )}
            </CardContent>
          </Card>
          <Card className="bg-card border-border text-foreground shadow-lg hover:shadow-xl transition-shadow">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm text-muted-foreground font-medium flex items-center gap-2">
                <Store className="h-4 w-4" />
                Active Vendors
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">
                {stats.activeVendors.toLocaleString()}
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                of {stats.totalVendors.toLocaleString()} total vendors
              </p>
              {stats.pendingApproval !== undefined &&
                stats.pendingApproval > 0 && (
                  <p className="text-xs text-muted-foreground mt-1">
                    {stats.pendingApproval} pending approval
                  </p>
                )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Payment Status Breakdown */}
      {stats?.paymentBreakdown && (
        <Card className="bg-card border-border">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-foreground">
              <DollarSign className="h-5 w-5" />
              Payment Status
            </CardTitle>
            <CardDescription className="text-muted-foreground">
              Breakdown of booking payment statuses
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 md:grid-cols-4">
              <div className="flex flex-col bg-muted p-4 rounded-lg border border-border">
                <span className="text-sm text-muted-foreground">Paid</span>
                <span className="text-2xl font-bold text-green-400">
                  {stats.paymentBreakdown.paid.toLocaleString()}
                </span>
              </div>
              <div className="flex flex-col bg-muted p-4 rounded-lg border border-border">
                <span className="text-sm text-muted-foreground">Pending</span>
                <span className="text-2xl font-bold text-yellow-400">
                  {stats.paymentBreakdown.pending.toLocaleString()}
                </span>
              </div>
              <div className="flex flex-col bg-muted p-4 rounded-lg border border-border">
                <span className="text-sm text-muted-foreground">Refunded</span>
                <span className="text-2xl font-bold text-red-400">
                  {stats.paymentBreakdown.refunded.toLocaleString()}
                </span>
              </div>
              <div className="flex flex-col bg-muted p-4 rounded-lg border border-border">
                <span className="text-sm text-muted-foreground">Refund Pending</span>
                <span className="text-2xl font-bold text-orange-400">
                  {stats.paymentBreakdown.refundPending.toLocaleString()}
                </span>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      <Card className="bg-card border-border">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-foreground">
            <MapPin className="h-5 w-5" />
            Popular Cities by Revenue
          </CardTitle>
          <CardDescription className="text-muted-foreground">
            Cities ranked by actual revenue from completed transactions
          </CardDescription>
        </CardHeader>
        <CardContent>
          {popularAreas.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12">
              <AlertCircle className="h-12 w-12 text-muted-foreground mb-4" />
              <p className="text-muted-foreground">No data available</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="border-border hover:bg-muted/50">
                    <TableHead className="text-muted-foreground">Rank</TableHead>
                    <TableHead className="text-muted-foreground">City</TableHead>
                    <TableHead className="text-muted-foreground">Bookings</TableHead>
                    <TableHead className="text-muted-foreground">Revenue</TableHead>
                    <TableHead className="text-muted-foreground">Vendors</TableHead>
                    <TableHead className="text-muted-foreground">Rating</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {popularAreas.map((area, index) => (
                    <TableRow
                      key={`${area.city}-${area.state}-${index}`}
                      className="border-border hover:bg-muted/50"
                    >
                      <TableCell>
                        <Badge
                          variant={index === 0 ? "default" : "outline"}
                          className={
                            index === 0
                              ? "bg-blue-600 text-foreground"
                              : "border-border text-muted-foreground"
                          }
                        >
                          #{index + 1}
                        </Badge>
                      </TableCell>
                      <TableCell className="font-medium text-foreground">
                        <div className="flex items-center gap-2">
                          <MapPin className="h-4 w-4 text-muted-foreground" />
                          {area.city}, {area.state}
                        </div>
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {area.bookingCount.toLocaleString()}
                      </TableCell>
                      <TableCell className="font-semibold text-green-400">
                        {formatCurrency(area.revenue)}
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {area.vendorCount} vendor
                        {area.vendorCount !== 1 ? "s" : ""}
                      </TableCell>
                      <TableCell>
                        {area.averageRating > 0 ? (
                          <span className="text-yellow-400">
                            ? {area.averageRating.toFixed(1)}
                          </span>
                        ) : (
                          <span className="text-muted-foreground">N/A</span>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
