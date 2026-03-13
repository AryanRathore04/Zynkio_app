import { NextRequest, NextResponse } from "next/server";
import { requirePermission } from "@/lib/middleware";
import { PERMISSIONS } from "@/lib/permissions";
import { connectDB } from "@/lib/mongodb";
import Booking from "@/models/Booking";
import Admin from "@/models/Admin";
import Vendor from "@/models/Vendor";
import Customer from "@/models/Customer";
import Service from "@/models/Service";
import { serverLogger as logger } from "@/lib/logger";

export const dynamic = "force-dynamic";

async function getReportsHandler(request: NextRequest) {
  try {
    await connectDB();

    const { searchParams } = new URL(request.url);
    const reportType = searchParams.get("type") || "revenue";
    const dateRange = searchParams.get("range") || "last30days";

    // Calculate date range
    const now = new Date();
    let startDate = new Date();

    switch (dateRange) {
      case "last7days":
        startDate.setDate(now.getDate() - 7);
        break;
      case "last30days":
        startDate.setDate(now.getDate() - 30);
        break;
      case "last3months":
        startDate.setMonth(now.getMonth() - 3);
        break;
      case "last6months":
        startDate.setMonth(now.getMonth() - 6);
        break;
      case "lastyear":
        startDate.setFullYear(now.getFullYear() - 1);
        break;
      case "all":
        startDate = new Date(0); // Beginning of time
        break;
      default:
        startDate.setDate(now.getDate() - 30);
    }

    // Fetch data based on report type
    let reportData: any = {};

    if (reportType === "revenue" || reportType === "bookings") {
      const bookings = await Booking.find({
        createdAt: { $gte: startDate },
      })
        .populate("vendorId", "businessName")
        .populate("customerId", "name email")
        .lean();

      const totalRevenue = bookings.reduce((sum, booking: any) => {
        return sum + (booking.totalPrice || 0);
      }, 0);

      const completedBookings = bookings.filter(
        (b) => b.status === "completed",
      ).length;
      const pendingBookings = bookings.filter(
        (b) => b.status === "pending" || b.status === "confirmed",
      ).length;
      const cancelledBookings = bookings.filter(
        (b) => b.status === "cancelled",
      ).length;

      reportData = {
        type: reportType,
        dateRange,
        startDate,
        endDate: now,
        summary: {
          totalBookings: bookings.length,
          completedBookings,
          pendingBookings,
          cancelledBookings,
          totalRevenue,
          averageBookingValue:
            bookings.length > 0 ? totalRevenue / bookings.length : 0,
        },
        bookings: bookings.slice(0, 100), // Limit to 100 for PDF
      };
    } else if (reportType === "vendors") {
      const vendors = await Vendor.find({})
        .select("_id businessName email status")
        .lean();
      const activeVendors = vendors.filter((v: any) => v.status === "approved");

      // Aggregate booking stats per vendor in a single query (replaces N+1 pattern)
      const bookingAggregation = await Booking.aggregate([
        { $match: { createdAt: { $gte: startDate } } },
        {
          $group: {
            _id: "$vendorId",
            bookingCount: { $sum: 1 },
            revenue: { $sum: { $ifNull: ["$totalPrice", 0] } },
          },
        },
      ]);

      // Build a lookup map for O(1) access
      const statsMap = new Map(
        bookingAggregation.map((s: any) => [s._id.toString(), s]),
      );

      const vendorStats = vendors.map((vendor: any) => {
        const stats = statsMap.get(vendor._id.toString()) || {
          bookingCount: 0,
          revenue: 0,
        };
        return {
          vendorId: vendor._id,
          businessName: vendor.businessName,
          email: vendor.email,
          bookingCount: stats.bookingCount,
          revenue: stats.revenue,
          isApproved: vendor.status === "approved",
        };
      });

      reportData = {
        type: reportType,
        dateRange,
        startDate,
        endDate: now,
        summary: {
          totalVendors: vendors.length,
          activeVendors: activeVendors.length,
          pendingApproval: vendors.length - activeVendors.length,
        },
        vendors: vendorStats.sort((a, b) => b.revenue - a.revenue),
      };
    } else if (reportType === "users") {
      // Fetch users from all three models
      const [newAdmins, newVendors, newCustomers] = await Promise.all([
        Admin.find({ createdAt: { $gte: startDate } }).lean(),
        Vendor.find({ createdAt: { $gte: startDate } }).lean(),
        Customer.find({ createdAt: { $gte: startDate } }).lean(),
      ]);

      const [totalAdmins, totalVendors, totalCustomers] = await Promise.all([
        Admin.countDocuments({}),
        Vendor.countDocuments({}),
        Customer.countDocuments({}),
      ]);

      const totalUsers = totalAdmins + totalVendors + totalCustomers;
      const newUsers =
        newAdmins.length + newVendors.length + newCustomers.length;

      // Combine all users
      const allNewUsers = [
        ...newAdmins.map((u: any) => ({ ...u, userType: "admin" })),
        ...newVendors.map((u: any) => ({ ...u, userType: "vendor" })),
        ...newCustomers.map((u: any) => ({ ...u, userType: "customer" })),
      ];

      // Get user activity (customers who made bookings)
      const activeUserIds = await Booking.distinct("customerId", {
        createdAt: { $gte: startDate },
      });

      reportData = {
        type: reportType,
        dateRange,
        startDate,
        endDate: now,
        summary: {
          totalUsers,
          newUsers,
          activeUsers: activeUserIds.length,
          userGrowth:
            totalUsers > 0 ? ((newUsers / totalUsers) * 100).toFixed(2) : 0,
        },
        users: allNewUsers.slice(0, 100),
      };
    }

    // Generate simple PDF-like response
    // For production, you'd use a library like pdfkit or puppeteer
    // For now, we'll return JSON data that can be used to generate a PDF client-side
    logger.info("Admin report generated", {
      adminId: (request as any).user?.id,
      reportType,
      dateRange,
    });

    return NextResponse.json({
      success: true,
      report: reportData,
    });
  } catch (error: any) {
    logger.error("Error generating admin report", { error });
    return NextResponse.json(
      {
        success: false,
        error: "Failed to generate report",
        ...(process.env.NODE_ENV !== "production" && { message: error.message }),
      },
      { status: 500 },
    );
  }
}

// SECURITY: Uses requirePermission which does full DB validation (user exists + not suspended)
export const GET = requirePermission(PERMISSIONS.VIEW_FINANCIAL_REPORTS, getReportsHandler);
