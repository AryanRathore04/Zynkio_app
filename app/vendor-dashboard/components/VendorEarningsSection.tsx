"use client";

import { useState, useEffect, useCallback } from "react";
import { format } from "date-fns";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Wallet,
  TrendingUp,
  Clock,
  CheckCircle,
  ChevronLeft,
  ChevronRight,
  Loader2,
  IndianRupee,
  Settings,
  Download,
  CalendarClock,
} from "lucide-react";
import Link from "next/link";

interface PayoutItem {
  _id: string;
  bookingId: string;
  amount: number;
  vendorPayout: number;
  platformCommission: number;
  method: string;
  payoutType: "manual" | "razorpay_auto";
  reference?: string;
  processedAt: string;
  razorpayStatus?: string;
  razorpayUtr?: string;
  booking?: {
    datetime: string;
    serviceName: string;
    servicePrice: number;
  };
}

interface EarningsSummary {
  totalPayouts: number;
  totalEarnings: number;
  totalBookingAmount: number;
  totalCommission: number;
  pendingPayouts: number;
  pendingAmount: number;
}

export function VendorEarningsSection() {
  const [payouts, setPayouts] = useState<PayoutItem[]>([]);
  const [summary, setSummary] = useState<EarningsSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const fetchPayouts = useCallback(async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem("accessToken");
      const response = await fetch(
        `/api/vendor/payouts/history?page=${page}&limit=10`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      );

      if (response.ok) {
        const data = await response.json();
        setPayouts(data.payouts || []);
        setSummary(data.summary || null);
        setTotalPages(data.pagination?.totalPages || 1);
      }
    } catch (error) {
      console.error("Failed to fetch payout history:", error);
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    fetchPayouts();
  }, [fetchPayouts]);

  // CSV export
  const downloadCSV = () => {
    if (payouts.length === 0) return;
    const headers = [
      "Date",
      "Service",
      "Booking Amount (₹)",
      "Your Payout (₹)",
      "Commission (₹)",
      "Method",
      "Type",
      "Status",
      "UTR",
    ];
    const rows = payouts.map((p) => [
      p.processedAt ? format(new Date(p.processedAt), "yyyy-MM-dd") : "",
      p.booking?.serviceName || "Booking",
      p.amount,
      p.vendorPayout,
      p.platformCommission,
      p.method,
      p.payoutType === "razorpay_auto" ? "Auto" : "Manual",
      p.razorpayStatus || "completed",
      p.razorpayUtr || "",
    ]);
    const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `payouts_${format(new Date(), "yyyy-MM-dd")}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  // Expected next payout date (next Monday after today)
  const getNextPayoutDate = () => {
    const now = new Date();
    const day = now.getDay(); // 0=Sun, 1=Mon, ...
    const daysUntilMonday = day === 0 ? 1 : day === 1 ? 7 : 8 - day;
    const next = new Date(now);
    next.setDate(now.getDate() + daysUntilMonday);
    return format(next, "EEE, MMM dd");
  };

  if (loading && !summary) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Earnings</h2>
          <p className="text-muted-foreground">
            Track your payouts and earnings from bookings
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={downloadCSV}
            disabled={payouts.length === 0}
          >
            <Download className="mr-2 h-4 w-4" />
            Export CSV
          </Button>
          <Link href="/vendor-dashboard/payouts">
            <Button variant="outline" size="sm">
              <Settings className="mr-2 h-4 w-4" />
              Bank Settings
            </Button>
          </Link>
        </div>
      </div>

      {/* Summary Cards */}
      {summary && (
        <div className="grid gap-4 md:grid-cols-5">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">
                Total Earnings
              </CardTitle>
              <IndianRupee className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600 dark:text-green-400">
                ₹{summary.totalEarnings.toLocaleString()}
              </div>
              <p className="text-xs text-muted-foreground">
                from {summary.totalPayouts} payouts
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">
                Total Bookings
              </CardTitle>
              <TrendingUp className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                ₹{summary.totalBookingAmount.toLocaleString()}
              </div>
              <p className="text-xs text-muted-foreground">
                gross booking value
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">
                Commission (incl. GST)
              </CardTitle>
              <Wallet className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-muted-foreground">
                ₹{summary.totalCommission.toLocaleString()}
              </div>
              <p className="text-xs text-muted-foreground">
                {summary.totalBookingAmount > 0
                  ? `${((summary.totalCommission / summary.totalBookingAmount) * 100).toFixed(1)}% effective rate`
                  : "no bookings yet"}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">
                Pending Payouts
              </CardTitle>
              <Clock className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-orange-500">
                {summary.pendingPayouts}
              </div>
              <p className="text-xs text-muted-foreground">
                ≈ ₹{summary.pendingAmount.toLocaleString()} awaiting payout
              </p>
            </CardContent>
          </Card>

          <Card className="border-primary/30">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Next Payout</CardTitle>
              <CalendarClock className="h-4 w-4 text-primary" />
            </CardHeader>
            <CardContent>
              <div className="text-lg font-bold text-primary">
                {getNextPayoutDate()}
              </div>
              <p className="text-xs text-muted-foreground">
                payouts processed weekly
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Payout History */}
      <Card>
        <CardHeader>
          <CardTitle>Payout History</CardTitle>
          <CardDescription>
            Detailed record of all completed payouts to your account
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin" />
            </div>
          ) : payouts.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <Wallet className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p className="text-lg font-medium">No payouts yet</p>
              <p className="text-sm mt-1">
                Payouts will appear here once your bookings are completed and
                processed.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {payouts.map((payout) => (
                <div
                  key={payout._id}
                  className="flex items-center justify-between p-4 rounded-lg border hover:bg-accent/50 transition-colors"
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-medium truncate">
                        {payout.booking?.serviceName || "Booking"}
                      </span>
                      {payout.payoutType === "razorpay_auto" ? (
                        <Badge
                          variant="secondary"
                          className="bg-purple-50 dark:bg-purple-900/30 text-purple-700 dark:text-purple-300 text-xs"
                        >
                          Auto
                        </Badge>
                      ) : (
                        <Badge
                          variant="secondary"
                          className="bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 text-xs"
                        >
                          Manual
                        </Badge>
                      )}
                      {payout.razorpayStatus && (
                        <Badge
                          variant={
                            payout.razorpayStatus === "processed"
                              ? "default"
                              : "secondary"
                          }
                          className="text-xs"
                        >
                          {payout.razorpayStatus}
                        </Badge>
                      )}
                    </div>
                    <div className="flex items-center gap-3 text-sm text-muted-foreground">
                      <span>
                        {payout.processedAt
                          ? format(new Date(payout.processedAt), "MMM dd, yyyy")
                          : "N/A"}
                      </span>
                      <span>via {payout.method}</span>
                      {payout.razorpayUtr && (
                        <span className="text-xs">
                          UTR: {payout.razorpayUtr}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="text-right ml-4">
                    <div className="font-bold text-green-600 dark:text-green-400">
                      +₹{payout.vendorPayout.toLocaleString()}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      of ₹{payout.amount.toLocaleString()}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-2 mt-6">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <span className="text-sm text-muted-foreground">
                Page {page} of {totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
