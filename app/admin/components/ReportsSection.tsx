"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  FileText,
  Download,
  TrendingUp,
  Users,
  DollarSign,
  Calendar,
} from "lucide-react";
import { toast } from "@/hooks/use-toast";

interface Stats {
  totalBookings: number;
  totalRevenue: number;
  activeVendors: number;
  totalUsers: number;
}

export function ReportsSection() {
  const [dateRange, setDateRange] = useState("last30days");
  const [reportType, setReportType] = useState("revenue");
  const [generating, setGenerating] = useState(false);
  const [downloadFormat, setDownloadFormat] = useState<"csv" | "json">("csv");
  const [stats, setStats] = useState<Stats>({
    totalBookings: 0,
    totalRevenue: 0,
    activeVendors: 0,
    totalUsers: 0,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadStats();
  }, []);

  const loadStats = async () => {
    try {
      let token = localStorage.getItem("accessToken");
      console.warn(
        "[ReportsSection] Loading stats with token:",
        token ? "present" : "missing",
      );

      let response = await fetch("/api/admin/stats", {
        headers: { Authorization: `Bearer ${token}` },
      });

      console.warn(
        "[ReportsSection] Stats API response status:",
        response.status,
      );

      // If we get 401 or 403, try to refresh the token
      if (response.status === 401 || response.status === 403) {
        console.warn("[ReportsSection] Token expired/invalid in loadStats, refreshing...");

        try {
          const refreshResponse = await fetch("/api/auth/refresh", {
            method: "POST",
            credentials: "include",
          });

          if (refreshResponse.ok) {
            const refreshData = await refreshResponse.json();
            const newToken = refreshData.accessToken;
            if (newToken) {
              token = newToken;
              localStorage.setItem("accessToken", newToken);
              console.warn("[ReportsSection] Token refreshed, retrying...");

              // Retry the request with new token
              response = await fetch("/api/admin/stats", {
                headers: { Authorization: `Bearer ${newToken}` },
              });
            } else {
              console.error("[ReportsSection] No token in refresh response");
              return;
            }
          } else {
            console.error("[ReportsSection] Token refresh failed");
            // Token refresh failed - user might need to sign in again
            return;
          }
        } catch (refreshError) {
          console.error(
            "[ReportsSection] Error refreshing token:",
            refreshError,
          );
          return;
        }
      }

      if (response.ok) {
        const data = await response.json();
        console.warn("[ReportsSection] Stats API data received");
        setStats(data.stats);
      } else {
        const errorData = await response.text();
        console.error(
          "[ReportsSection] Stats API error:",
          response.status,
          errorData,
        );
      }
    } catch (error) {
      console.error("[ReportsSection] Error loading stats:", error);
    } finally {
      setLoading(false);
    }
  };

  const reports = [
    {
      id: "revenue",
      name: "Revenue Report",
      description: "Detailed breakdown of revenue by period",
      icon: DollarSign,
    },
    {
      id: "bookings",
      name: "Bookings Report",
      description: "Booking statistics and trends",
      icon: Calendar,
    },
    {
      id: "vendors",
      name: "Vendor Performance",
      description: "Top performing vendors and metrics",
      icon: TrendingUp,
    },
    {
      id: "users",
      name: "User Activity",
      description: "User engagement and growth metrics",
      icon: Users,
    },
  ];

  const generateReport = async () => {
    setGenerating(true);
    try {
      let token = localStorage.getItem("accessToken");
      let response = await fetch(
        `/api/admin/reports?type=${reportType}&range=${dateRange}`,
        {
          headers: { Authorization: `Bearer ${token}` },
        },
      );

      // If we get 401 or 403, try to refresh the token
      if (response.status === 401 || response.status === 403) {
        console.warn("[ReportsSection] Token expired/invalid in generateReport, refreshing...");

        try {
          const refreshResponse = await fetch("/api/auth/refresh", {
            method: "POST",
            credentials: "include",
          });

          if (refreshResponse.ok) {
            const refreshData = await refreshResponse.json();
            const newToken = refreshData.accessToken;
            if (newToken) {
              token = newToken;
              localStorage.setItem("accessToken", newToken);

              // Retry the request with new token
              response = await fetch(
                `/api/admin/reports?type=${reportType}&range=${dateRange}`,
                {
                  headers: { Authorization: `Bearer ${newToken}` },
                },
              );
            } else {
              throw new Error("No token received from refresh");
            }
          } else {
            throw new Error("Token refresh failed - please sign in again");
          }
        } catch (refreshError) {
          throw new Error("Authentication failed - please sign in again");
        }
      }

      if (response.ok) {
        const data = await response.json();

        if (!data.success || !data.report) {
          throw new Error("Invalid report data received");
        }

        // Download based on selected format
        if (downloadFormat === "csv") {
          downloadCSV(data.report);
        } else {
          downloadJSON(data.report);
        }

        toast({
          title: "Success",
          description: `Report downloaded successfully as ${downloadFormat.toUpperCase()}`,
        });
      } else {
        const errorData = await response.json();
        throw new Error(errorData.message || "Failed to generate report");
      }
    } catch (error) {
      console.error("Report generation error:", error);
      toast({
        title: "Error",
        description:
          error instanceof Error ? error.message : "Failed to generate report",
        variant: "destructive",
      });
    } finally {
      setGenerating(false);
    }
  };

  const downloadCSV = (report: any) => {
    const csvContent = convertReportToCSV(report);
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${reportType}-report-${
      new Date().toISOString().split("T")[0]
    }.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);
  };

  const downloadJSON = (report: any) => {
    const jsonContent = JSON.stringify(report, null, 2);
    const blob = new Blob([jsonContent], {
      type: "application/json;charset=utf-8;",
    });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${reportType}-report-${
      new Date().toISOString().split("T")[0]
    }.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);
  };

  const convertReportToCSV = (report: any) => {
    const lines: string[] = [];

    // Helper function to escape CSV values properly
    const escapeCSV = (value: any): string => {
      if (value === null || value === undefined) return "";
      const str = String(value);
      // If value contains comma, quote, or newline, wrap in quotes and escape quotes
      if (str.includes(",") || str.includes('"') || str.includes("\n")) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    };

    // Helper to format currency
    const formatCurrency = (value: number): string => {
      return `₹${value.toLocaleString("en-IN")}`;
    };

    // Add report header with metadata
    lines.push("=== REPORT METADATA ===");
    lines.push(`Report Type,${escapeCSV(report.type?.toUpperCase() || "")}`);
    lines.push(`Date Range,${escapeCSV(report.dateRange || "")}`);
    lines.push(
      `Generated On,${new Date().toLocaleString("en-IN", {
        dateStyle: "full",
        timeStyle: "short",
      })}`,
    );
    lines.push(
      `Start Date,${new Date(report.startDate).toLocaleDateString("en-IN")}`,
    );
    lines.push(
      `End Date,${new Date(report.endDate).toLocaleDateString("en-IN")}`,
    );
    lines.push("");

    // Add summary section with proper formatting
    if (report.summary) {
      lines.push("=== SUMMARY STATISTICS ===");
      lines.push("Metric,Value");
      Object.entries(report.summary).forEach(([key, value]) => {
        const formattedKey = key
          .replace(/([A-Z])/g, " $1")
          .replace(/^./, (str) => str.toUpperCase())
          .trim();

        // Format currency values
        let formattedValue = value;
        if (
          key.toLowerCase().includes("revenue") ||
          key.toLowerCase().includes("value")
        ) {
          formattedValue = formatCurrency(Number(value));
        } else if (typeof value === "number") {
          formattedValue = value.toLocaleString("en-IN");
        }

        lines.push(`${escapeCSV(formattedKey)},${escapeCSV(formattedValue)}`);
      });
      lines.push("");
      lines.push("");
    }

    // Add detailed data based on report type
    if (report.type === "revenue" || report.type === "bookings") {
      if (report.bookings && report.bookings.length > 0) {
        lines.push("=== BOOKINGS DETAILS ===");
        lines.push(
          "Booking ID,Date,Time,Customer Name,Customer Email,Vendor,Service,Amount (₹),Status",
        );

        report.bookings.forEach((booking: any) => {
          const date = booking.datetime ? new Date(booking.datetime) : null;
          const customerName =
            booking.customerId?.name || booking.customerId?.firstName
              ? `${booking.customerId?.firstName || ""} ${
                  booking.customerId?.lastName || ""
                }`.trim()
              : "N/A";
          const customerEmail = booking.customerId?.email || "N/A";

          lines.push(
            [
              escapeCSV(booking._id || ""),
              escapeCSV(date ? date.toLocaleDateString("en-IN") : "N/A"),
              escapeCSV(
                date
                  ? date.toLocaleTimeString("en-IN", {
                      hour: "2-digit",
                      minute: "2-digit",
                    })
                  : "N/A",
              ),
              escapeCSV(customerName),
              escapeCSV(customerEmail),
              escapeCSV(booking.vendorId?.businessName || "N/A"),
              escapeCSV(booking.service || booking.serviceName || "N/A"),
              escapeCSV((booking.totalPrice || 0).toLocaleString("en-IN")),
              escapeCSV((booking.status || "").toUpperCase()),
            ].join(","),
          );
        });

        // Add totals row
        const totalAmount = report.bookings.reduce(
          (sum: number, b: any) => sum + (b.totalPrice || 0),
          0,
        );
        lines.push("");
        lines.push(`TOTAL,,,,,,,${totalAmount.toLocaleString("en-IN")},`);
      }
    } else if (report.type === "vendors") {
      if (report.vendors && report.vendors.length > 0) {
        lines.push("=== VENDOR PERFORMANCE ===");
        lines.push(
          "Vendor Name,Email,Phone,Total Bookings,Total Revenue (₹),Average per Booking (₹),Status",
        );

        report.vendors.forEach((vendor: any) => {
          const avgPerBooking =
            vendor.bookingCount > 0
              ? Math.round(vendor.revenue / vendor.bookingCount)
              : 0;

          lines.push(
            [
              escapeCSV(vendor.businessName || ""),
              escapeCSV(vendor.email || ""),
              escapeCSV(vendor.phone || "N/A"),
              escapeCSV(vendor.bookingCount || 0),
              escapeCSV((vendor.revenue || 0).toLocaleString("en-IN")),
              escapeCSV(avgPerBooking.toLocaleString("en-IN")),
              escapeCSV(vendor.isApproved ? "Approved" : "Pending Approval"),
            ].join(","),
          );
        });

        // Add totals row
        const totalBookings = report.vendors.reduce(
          (sum: number, v: any) => sum + (v.bookingCount || 0),
          0,
        );
        const totalRevenue = report.vendors.reduce(
          (sum: number, v: any) => sum + (v.revenue || 0),
          0,
        );
        lines.push("");
        lines.push(
          `TOTAL,,,${totalBookings},${totalRevenue.toLocaleString("en-IN")},,`,
        );
      }
    } else if (report.type === "users") {
      if (report.users && report.users.length > 0) {
        lines.push("=== USER ACTIVITY ===");
        lines.push("User Type,Name,Email,Phone,Joined Date,Account Status");

        report.users.forEach((user: any) => {
          const name =
            user.name ||
            user.businessName ||
            (user.firstName
              ? `${user.firstName} ${user.lastName || ""}`.trim()
              : "N/A");
          const joinedDate = user.createdAt
            ? new Date(user.createdAt).toLocaleDateString("en-IN")
            : "N/A";
          const status = user.approvalStatus || user.status || "N/A";

          lines.push(
            [
              escapeCSV((user.userType || "").toUpperCase()),
              escapeCSV(name),
              escapeCSV(user.email || ""),
              escapeCSV(user.phone || "N/A"),
              escapeCSV(joinedDate),
              escapeCSV(status.toUpperCase()),
            ].join(","),
          );
        });

        // Add count summary
        const userTypes = report.users.reduce((acc: any, user: any) => {
          const type = user.userType || "unknown";
          acc[type] = (acc[type] || 0) + 1;
          return acc;
        }, {});

        lines.push("");
        lines.push("=== USER TYPE SUMMARY ===");
        lines.push("User Type,Count");
        Object.entries(userTypes).forEach(([type, count]) => {
          lines.push(`${escapeCSV((type as string).toUpperCase())},${count}`);
        });
      }
    }

    // Add footer
    lines.push("");
    lines.push("");
    lines.push("=== END OF REPORT ===");
    lines.push(`Generated by Zynkio Admin Dashboard`);
    lines.push(`Report ID: ${report.type}-${Date.now()}`);

    return lines.join("\n");
  };

  return (
    <div className="space-y-6">
      {/* Report Configuration */}
      <Card className="bg-card border-border">
        <CardHeader>
          <CardTitle className="text-foreground">Generate Report</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label className="text-foreground">Report Type</Label>
              <Select value={reportType} onValueChange={setReportType}>
                <SelectTrigger className="bg-background text-foreground border-border">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-card border-border">
                  {reports.map((report) => (
                    <SelectItem key={report.id} value={report.id}>
                      {report.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-foreground">Date Range</Label>
              <Select value={dateRange} onValueChange={setDateRange}>
                <SelectTrigger className="bg-background text-foreground border-border">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-card border-border">
                  <SelectItem value="last7days">Last 7 Days</SelectItem>
                  <SelectItem value="last30days">Last 30 Days</SelectItem>
                  <SelectItem value="last3months">Last 3 Months</SelectItem>
                  <SelectItem value="last6months">Last 6 Months</SelectItem>
                  <SelectItem value="lastyear">Last Year</SelectItem>
                  <SelectItem value="all">All Time</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div>
            <Label className="text-foreground">Download Format</Label>
            <Select
              value={downloadFormat}
              onValueChange={(value: "csv" | "json") =>
                setDownloadFormat(value)
              }
            >
              <SelectTrigger className="bg-background text-foreground border-border">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-card border-border">
                <SelectItem value="csv">CSV (Spreadsheet)</SelectItem>
                <SelectItem value="json">JSON (Data)</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <Button
            onClick={generateReport}
            disabled={generating}
            className="w-full"
          >
            <Download className="h-4 w-4 mr-2" />
            {generating
              ? "Generating..."
              : `Generate & Download Report (${downloadFormat.toUpperCase()})`}
          </Button>
        </CardContent>
      </Card>

      {/* Available Reports */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {reports.map((report) => {
          const Icon = report.icon;
          return (
            <Card
              key={report.id}
              className={`cursor-pointer transition-all hover:border-primary bg-card border-border ${
                reportType === report.id ? "border-primary" : ""
              }`}
              onClick={() => setReportType(report.id)}
            >
              <CardHeader>
                <div className="flex items-start gap-4">
                  <div className="p-3 bg-primary/10 rounded-lg">
                    <Icon className="h-6 w-6 text-primary" />
                  </div>
                  <div className="flex-1">
                    <CardTitle className="text-lg text-foreground">
                      {report.name}
                    </CardTitle>
                    <p className="text-sm text-muted-foreground mt-1">
                      {report.description}
                    </p>
                  </div>
                </div>
              </CardHeader>
            </Card>
          );
        })}
      </div>

      {/* Quick Stats */}
      <Card className="bg-card border-border">
        <CardHeader>
          <CardTitle className="text-foreground">Report Statistics</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="text-center py-4 text-muted-foreground">
              Loading statistics...
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className="text-center p-4 bg-muted rounded-lg">
                <div className="text-2xl font-bold text-primary">
                  {stats.totalBookings.toLocaleString()}
                </div>
                <div className="text-sm text-muted-foreground">
                  Total Bookings
                </div>
              </div>
              <div className="text-center p-4 bg-muted rounded-lg">
                <div className="text-2xl font-bold text-primary">
                  ₹{(stats.totalRevenue / 100000).toFixed(1)}L
                </div>
                <div className="text-sm text-muted-foreground">
                  Total Revenue
                </div>
              </div>
              <div className="text-center p-4 bg-muted rounded-lg">
                <div className="text-2xl font-bold text-primary">
                  {stats.activeVendors}
                </div>
                <div className="text-sm text-muted-foreground">
                  Active Vendors
                </div>
              </div>
              <div className="text-center p-4 bg-muted rounded-lg">
                <div className="text-2xl font-bold text-primary">
                  {stats.totalUsers.toLocaleString()}
                </div>
                <div className="text-sm text-muted-foreground">Total Users</div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
