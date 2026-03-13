"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Calendar, DollarSign, Star, Clock } from "lucide-react";
import { RevenueBreakdown } from "./RevenueBreakdown";

interface VendorAnalytics {
  totalBookings: number;
  pendingBookings: number;
  completedBookings: number;
  totalRevenue: number;
  todayRevenue: number;
  pendingRevenue?: number;
  averageRating: number;
  totalReviews: number;
}

interface Booking {
  id: string;
  customerName: string;
  serviceName: string;
  date: string;
  time: string;
  status: string;
  amount: number;
}

interface VendorOverviewProps {
  analytics: VendorAnalytics;
  recentBookings: Booking[];
}

export function VendorOverview({
  analytics,
  recentBookings,
}: VendorOverviewProps) {
  const getStatusBadge = (status: string) => {
    const statusMap: Record<string, string> = {
      pending: "bg-yellow-500 dark:bg-yellow-600 text-white dark:text-gray-900",
      confirmed: "bg-blue-500 dark:bg-blue-600 text-white",
      completed: "bg-green-500 dark:bg-green-600 text-white",
      cancelled: "bg-red-500 dark:bg-red-600 text-white",
      no_show: "bg-orange-600 dark:bg-orange-700 text-white",
    };
    return statusMap[status] || "bg-gray-500 dark:bg-gray-600 text-white";
  };

  const getStatusLabel = (status: string) => {
    const labelMap: Record<string, string> = {
      pending: "New Request",
      confirmed: "Confirmed",
      completed: "Completed",
      cancelled: "Cancelled",
      no_show: "No-show",
    };
    return labelMap[status] || status;
  };

  return (
    <div className="space-y-4 sm:space-y-6 w-full min-w-0">
      {/* Analytics Cards */}
      <div className="grid gap-3 sm:gap-4 grid-cols-2 lg:grid-cols-4 w-full">
        <Card className="bg-gradient-to-br from-card to-card/80 border-border shadow-lg hover:shadow-xl transition-all duration-300 hover:-translate-y-1 min-w-0">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 p-3 sm:p-4">
            <CardTitle className="text-foreground text-xs sm:text-sm font-semibold tracking-tight truncate">
              Total Bookings
            </CardTitle>
            <div className="p-1.5 sm:p-2 bg-blue-500/10 rounded-lg">
              <Calendar className="h-4 w-4 sm:h-5 sm:w-5 text-blue-500" />
            </div>
          </CardHeader>
          <CardContent className="pt-1 p-3 sm:p-4 sm:pt-1">
            <div className="text-xl sm:text-2xl lg:text-3xl font-bold bg-gradient-to-r from-blue-500 to-blue-600 bg-clip-text text-transparent">
              {analytics?.totalBookings ?? 0}
            </div>
            <p className="text-[10px] sm:text-xs text-muted-foreground mt-1 font-medium">
              {analytics?.pendingBookings ?? 0} pending
            </p>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-card to-card/80 border-border shadow-lg hover:shadow-xl transition-all duration-300 hover:-translate-y-1 min-w-0">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 p-3 sm:p-4">
            <CardTitle className="text-foreground text-xs sm:text-sm font-semibold tracking-tight truncate">
              Today's Revenue
            </CardTitle>
            <div className="p-1.5 sm:p-2 bg-green-500/10 rounded-lg flex-shrink-0">
              <DollarSign className="h-4 w-4 sm:h-5 sm:w-5 text-green-500" />
            </div>
          </CardHeader>
          <CardContent className="pt-1 p-3 sm:p-4 sm:pt-1">
            <div className="text-xl sm:text-2xl lg:text-3xl font-bold bg-gradient-to-r from-green-500 to-green-600 bg-clip-text text-transparent truncate">
              ₹{(analytics?.todayRevenue ?? 0).toLocaleString()}
            </div>
            <p className="text-[10px] sm:text-xs text-muted-foreground mt-1 font-medium truncate">
              Total: ₹{(analytics?.totalRevenue ?? 0).toLocaleString()}
            </p>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-card to-card/80 border-border shadow-lg hover:shadow-xl transition-all duration-300 hover:-translate-y-1 min-w-0">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 p-3 sm:p-4">
            <CardTitle className="text-foreground text-xs sm:text-sm font-semibold tracking-tight truncate">
              Average Rating
            </CardTitle>
            <div className="p-1.5 sm:p-2 bg-yellow-500/10 rounded-lg flex-shrink-0">
              <Star className="h-4 w-4 sm:h-5 sm:w-5 text-yellow-500 fill-yellow-500" />
            </div>
          </CardHeader>
          <CardContent className="pt-1 p-3 sm:p-4 sm:pt-1">
            <div className="text-xl sm:text-2xl lg:text-3xl font-bold bg-gradient-to-r from-yellow-500 to-yellow-600 bg-clip-text text-transparent">
              {(analytics?.averageRating ?? 0).toFixed(1)}
            </div>
            <p className="text-[10px] sm:text-xs text-muted-foreground mt-1 font-medium truncate">
              {analytics?.totalReviews ?? 0} reviews
            </p>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-card to-card/80 border-border shadow-lg hover:shadow-xl transition-all duration-300 hover:-translate-y-1 min-w-0">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 p-3 sm:p-4">
            <CardTitle className="text-foreground text-xs sm:text-sm font-semibold tracking-tight truncate">
              New Requests
            </CardTitle>
            <div className="p-1.5 sm:p-2 bg-yellow-500/10 dark:bg-yellow-600/20 rounded-lg flex-shrink-0">
              <Clock className="h-4 w-4 sm:h-5 sm:w-5 text-yellow-500 dark:text-yellow-400" />
            </div>
          </CardHeader>
          <CardContent className="pt-1 p-3 sm:p-4 sm:pt-1">
            <div className="text-xl sm:text-2xl lg:text-3xl font-bold bg-gradient-to-r from-yellow-500 to-yellow-600 bg-clip-text text-transparent">
              {analytics?.pendingBookings ?? 0}
            </div>
            <p className="text-[11px] sm:text-xs text-yellow-600 dark:text-yellow-400 mt-1 font-semibold truncate">
              {analytics?.pendingBookings === 0
                ? "All clear!"
                : "Needs attention"}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Revenue Breakdown Section */}
      <RevenueBreakdown
        totalRevenue={analytics?.totalRevenue ?? 0}
        todayRevenue={analytics?.todayRevenue ?? 0}
        pendingRevenue={analytics?.pendingRevenue ?? 0}
        completedBookings={analytics?.completedBookings ?? 0}
      />

      {/* Bookings by Type - New Requests, Upcoming, Completed */}
      <div className="grid gap-4 grid-cols-1 lg:grid-cols-3 w-full">
        {/* New Requests */}
        <Card className="bg-card border-border shadow-lg overflow-hidden">
          <CardHeader className="border-b border-border/50 bg-muted/5 p-4">
            <CardTitle className="text-foreground text-base font-bold flex items-center gap-2">
              <Clock className="h-4 w-4 text-yellow-500 dark:text-yellow-400" />
              Pending Customers
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4">
            <div className="text-3xl font-bold text-yellow-500 dark:text-yellow-400 mb-2">
              {recentBookings.filter((b) => b.status === "pending").length}
            </div>
            <p className="text-xs text-muted-foreground">
              Awaiting vendor action
            </p>
          </CardContent>
        </Card>

        {/* Upcoming Bookings */}
        <Card className="bg-card border-border shadow-lg overflow-hidden">
          <CardHeader className="border-b border-border/50 bg-muted/5 p-4">
            <CardTitle className="text-foreground text-base font-bold flex items-center gap-2">
              <Calendar className="h-4 w-4 text-blue-500" />
              Upcoming Bookings
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4">
            <div className="text-3xl font-bold text-blue-500 mb-2">
              {recentBookings.filter((b) => b.status === "confirmed").length}
            </div>
            <p className="text-xs text-muted-foreground">Confirmed bookings</p>
          </CardContent>
        </Card>

        {/* Completed */}
        <Card className="bg-card border-border shadow-lg overflow-hidden">
          <CardHeader className="border-b border-border/50 bg-muted/5 p-4">
            <CardTitle className="text-foreground text-base font-bold flex items-center gap-2">
              <Star className="h-4 w-4 text-green-500" />
              Completed
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4">
            <div className="text-3xl font-bold text-green-500 mb-2">
              {recentBookings.filter((b) => b.status === "completed").length}
            </div>
            <p className="text-xs text-muted-foreground">Total completed</p>
          </CardContent>
        </Card>
      </div>

      {/* Recent Bookings Table */}
      <Card className="bg-card border-border shadow-lg overflow-hidden w-full min-w-0">
        <CardHeader className="border-b border-border/50 bg-gradient-to-r from-card to-muted/5 p-3 sm:p-4 md:p-6">
          <CardTitle className="text-foreground text-base sm:text-lg md:text-xl font-bold tracking-tight">
            Recent Bookings
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="border-border/50 bg-muted/30 hover:bg-muted/50">
                  <TableHead className="text-foreground font-semibold text-xs sm:text-sm whitespace-nowrap">
                    Customer
                  </TableHead>
                  <TableHead className="text-foreground font-semibold text-xs sm:text-sm whitespace-nowrap">
                    Service
                  </TableHead>
                  <TableHead className="text-foreground font-semibold text-xs sm:text-sm whitespace-nowrap">
                    Date & Time
                  </TableHead>
                  <TableHead className="text-foreground font-semibold text-xs sm:text-sm whitespace-nowrap">
                    Status
                  </TableHead>
                  <TableHead className="text-right text-foreground font-semibold text-xs sm:text-sm whitespace-nowrap">
                    Amount
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {recentBookings.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={5}
                      className="text-center text-muted-foreground py-8 sm:py-12"
                    >
                      <div className="flex flex-col items-center gap-2">
                        <Calendar className="h-8 w-8 sm:h-10 sm:w-10 md:h-12 md:w-12 text-muted-foreground/50" />
                        <p className="font-medium text-sm sm:text-base">
                          No bookings found
                        </p>
                        <p className="text-xs sm:text-sm">
                          Bookings will appear here once customers make
                          reservations
                        </p>
                      </div>
                    </TableCell>
                  </TableRow>
                ) : (
                  recentBookings.slice(0, 5).map((booking) => (
                    <TableRow
                      key={booking.id}
                      className="border-border/50 hover:bg-muted/30 transition-colors"
                    >
                      <TableCell className="font-semibold text-foreground py-3 sm:py-4 text-xs sm:text-sm">
                        {booking.customerName}
                      </TableCell>
                      <TableCell className="text-foreground/90 text-xs sm:text-sm">
                        {booking.serviceName}
                      </TableCell>
                      <TableCell className="text-foreground/90 text-xs sm:text-sm">
                        <div className="flex flex-col gap-0.5">
                          <span className="font-medium">
                            {new Date(booking.date).toLocaleDateString()}
                          </span>
                          <span className="text-[10px] sm:text-xs text-muted-foreground">
                            {booking.time}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge
                          className={`${getStatusBadge(
                            booking.status,
                          )} font-medium capitalize shadow-sm text-[10px] sm:text-xs`}
                        >
                          {getStatusLabel(booking.status)}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right text-foreground font-bold text-xs sm:text-sm">
                        ₹{(booking?.amount ?? 0).toLocaleString()}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
