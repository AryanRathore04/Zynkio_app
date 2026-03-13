"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Calendar,
  DollarSign,
  Download,
  TrendingUp,
  Clock,
  AlertCircle,
} from "lucide-react";
import { useState } from "react";
import { toast } from "@/hooks/use-toast";
import { useSiteSettings } from "@/hooks/useSiteSettings";

interface RevenueBreakdownProps {
  totalRevenue: number;
  todayRevenue: number;
  pendingRevenue: number;
  completedBookings: number;
  onDownloadReport?: () => void;
}

export function RevenueBreakdown({
  totalRevenue,
  todayRevenue,
  pendingRevenue,
  completedBookings,
  onDownloadReport,
}: RevenueBreakdownProps) {
  const [downloading, setDownloading] = useState(false);
  const { settings } = useSiteSettings();

  // Use commission rate from platform settings (stored as percentage, e.g. 20)
  const commissionRate = (settings.commissionRate ?? 20) / 100;
  const GST_RATE = 0.18; // 18% GST

  // NOTE: totalRevenue and todayRevenue from analytics are ALREADY NET (after commission + GST).
  // We reverse-calculate the gross for display purposes only.
  const totalDeductionRate = commissionRate * (1 + GST_RATE); // e.g. 0.20 * 1.18 = 0.236
  const grossRevenue = totalRevenue / (1 - totalDeductionRate);
  const commissionAmount = grossRevenue * commissionRate;
  const commissionGst = commissionAmount * GST_RATE;
  const totalDeduction = commissionAmount + commissionGst;
  const netPayout = totalRevenue; // Already net

  const grossTodayRevenue = todayRevenue / (1 - totalDeductionRate);
  const todayCommission = grossTodayRevenue * commissionRate;
  const todayCommissionGst = todayCommission * GST_RATE;
  const todayTotalDeduction = todayCommission + todayCommissionGst;
  const todayNet = todayRevenue; // Already net

  const commissionLabel = `Commission (${settings.commissionRate ?? 20}%)`;

  const handleDownloadReport = async () => {
    setDownloading(true);
    try {
      if (onDownloadReport) {
        onDownloadReport();
      } else {
        // Default download logic
        const response = await fetch("/api/vendor/reports/revenue", {
          headers: {
            Authorization: `Bearer ${localStorage.getItem("accessToken")}`,
          },
        });

        if (!response.ok) {
          throw new Error("Failed to generate report");
        }

        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `revenue-report-${new Date().toISOString().split("T")[0]}.pdf`;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);

        toast({
          title: "Report Downloaded",
          description: "Your revenue report has been downloaded successfully.",
        });
      }
    } catch (error) {
      toast({
        title: "Download Failed",
        description: "Failed to download revenue report. Please try again.",
        variant: "destructive",
      });
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="space-y-4 w-full">
      {/* Revenue Summary Card */}
      <Card className="bg-card border-border shadow-lg">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg font-semibold text-foreground">
              Revenue Overview
            </CardTitle>
            <Button
              size="sm"
              variant="outline"
              onClick={handleDownloadReport}
              disabled={downloading || totalRevenue === 0}
              className="border-border hover:bg-accent"
            >
              {downloading ? (
                <>
                  <Clock className="mr-2 h-4 w-4 animate-spin" />
                  Generating...
                </>
              ) : (
                <>
                  <Download className="mr-2 h-4 w-4" />
                  Download Report
                </>
              )}
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Today's Earnings */}
          <div className="bg-muted/50 rounded-lg p-4 shadow-sm border border-border">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                <Calendar className="h-4 w-4" />
                Today&apos;s Earnings
              </span>
              <Badge
                variant="default"
                className="bg-green-500 dark:bg-green-600 text-white"
              >
                Paid
              </Badge>
            </div>
            <div className="space-y-1">
              <div className="text-3xl font-bold text-green-600 dark:text-green-400">
                ₹{todayNet.toLocaleString()}
              </div>
              <div className="text-xs text-muted-foreground space-y-0.5">
                <div className="flex justify-between">
                  <span>Gross Revenue:</span>
                  <span>₹{Math.round(grossTodayRevenue).toLocaleString()}</span>
                </div>
                <div className="flex justify-between text-orange-600 dark:text-orange-400">
                  <span>{commissionLabel}:</span>
                  <span>- ₹{Math.round(todayCommission).toLocaleString()}</span>
                </div>
                <div className="flex justify-between text-orange-500 dark:text-orange-300">
                  <span>GST on Commission (18%):</span>
                  <span>- ₹{Math.round(todayCommissionGst).toLocaleString()}</span>
                </div>
                <div className="flex justify-between font-semibold text-green-600 dark:text-green-400 pt-1 border-t">
                  <span>Your Earnings:</span>
                  <span>₹{todayNet.toLocaleString()}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Total Lifetime Earnings */}
          <div className="bg-muted/50 rounded-lg p-4 shadow-sm border border-border">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                <TrendingUp className="h-4 w-4" />
                Total Lifetime Earnings
              </span>
              <Badge variant="secondary">{completedBookings} completed</Badge>
            </div>
            <div className="space-y-1">
              <div className="text-2xl font-bold text-foreground">
                ₹{netPayout.toLocaleString()}
              </div>
              <div className="text-xs text-muted-foreground space-y-0.5">
                <div className="flex justify-between">
                  <span>Gross Revenue:</span>
                  <span>₹{Math.round(grossRevenue).toLocaleString()}</span>
                </div>
                <div className="flex justify-between text-orange-600 dark:text-orange-400">
                  <span>{commissionLabel}:</span>
                  <span>- ₹{Math.round(commissionAmount).toLocaleString()}</span>
                </div>
                <div className="flex justify-between text-orange-500 dark:text-orange-300">
                  <span>GST on Commission (18%):</span>
                  <span>- ₹{Math.round(commissionGst).toLocaleString()}</span>
                </div>
                <div className="flex justify-between font-semibold text-foreground pt-1 border-t">
                  <span>Net Payout:</span>
                  <span>₹{netPayout.toLocaleString()}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Pending Revenue */}
          {pendingRevenue > 0 && (
            <div className="bg-yellow-500/10 dark:bg-yellow-600/10 rounded-lg p-4 border border-yellow-500/30 dark:border-yellow-600/30">
              <div className="flex items-center gap-2 mb-2">
                <AlertCircle className="h-4 w-4 text-yellow-600 dark:text-yellow-400" />
                <span className="text-sm font-medium text-foreground">
                  Pending Revenue
                </span>
              </div>
              <div className="text-2xl font-bold text-yellow-600 dark:text-yellow-400 mb-1">
                ₹{pendingRevenue.toLocaleString()}
              </div>
              <p className="text-xs text-muted-foreground">
                From bookings not yet completed or paid
              </p>
            </div>
          )}

          {/* Next Payout */}
          <div className="bg-blue-500/10 dark:bg-blue-600/10 rounded-lg p-4 border border-blue-500/30 dark:border-blue-600/30">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium text-foreground flex items-center gap-2">
                <DollarSign className="h-4 w-4" />
                Pending Payout
              </span>
            </div>
            <div className="text-xl font-bold text-blue-600 dark:text-blue-400">
              ₹{netPayout.toLocaleString()}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Estimated payout after commission and GST deduction
            </p>
          </div>

          {/* Info Note */}
          <div className="flex items-start gap-2 p-3 bg-muted rounded-md">
            <AlertCircle className="h-4 w-4 text-muted-foreground mt-0.5 flex-shrink-0" />
            <p className="text-xs text-muted-foreground">
              Payouts are processed periodically. A commission of{" "}
              {settings.commissionRate ?? 20}% + 18% GST on commission applies to all completed
              bookings. Download detailed reports for tax purposes.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
