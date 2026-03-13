import { connectDB } from "@/lib/mongodb";
import { serverLogger as logger } from "@/lib/logger";

/**
 * Admin Analytics Service
 *
 * Single source of truth for all admin analytics.
 * Uses Transaction model as primary source for revenue metrics.
 * Falls back to Booking model with correct filters when needed.
 *
 * CRITICAL: All revenue metrics MUST come from completed transactions,
 * not from booking totals, to ensure accuracy.
 */

export interface AdminDashboardMetrics {
  // User metrics
  totalUsers: number;
  userChange: number; // percentage
  usersByType: {
    admins: number;
    vendors: number;
    customers: number;
  };

  // Booking metrics
  totalBookings: number;
  currentMonthBookings: number;
  bookingChange: number; // percentage
  bookingsByStatus: {
    total: number;
    pending: number;
    confirmed: number;
    completed: number;
    cancelled: number;
    noShow: number;
  };

  // Revenue metrics (from TRANSACTIONS - actual payments)
  totalRevenue: number;
  todayRevenue: number;
  revenueChange: number; // percentage
  platformCommission: number;
  vendorPayouts: number;

  // Payment status breakdown (from BOOKINGS)
  paymentBreakdown: {
    paid: number;
    pending: number;
    refunded: number;
    refundPending: number;
  };

  // Vendor metrics
  totalVendors: number;
  activeVendors: number;
  pendingApproval: number;
  vendorChange: number; // percentage
}

export interface PopularCityMetrics {
  city: string;
  state: string;
  bookingCount: number;
  revenue: number; // From completed transactions
  vendorCount: number;
  averageRating: number;
}

export class AdminAnalyticsService {
  /**
   * Get comprehensive admin dashboard metrics
   * Uses correct data sources for each metric
   */
  static async getDashboardMetrics(): Promise<AdminDashboardMetrics> {
    try {
      await connectDB();

      // Dynamic imports
      const Admin = (await import("@/models/Admin")).default;
      const Vendor = (await import("@/models/Vendor")).default;
      const Customer = (await import("@/models/Customer")).default;
      const Booking = (await import("@/models/Booking")).default;
      const { Transaction } = await import("@/models/Transaction");

      const now = new Date();
      const firstDayOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
      const firstDayOfLastMonth = new Date(
        now.getFullYear(),
        now.getMonth() - 1,
        1,
      );
      const lastDayOfLastMonth = new Date(now.getFullYear(), now.getMonth(), 0);

      logger.info("[AdminAnalytics] Calculating dashboard metrics...");

      // ============================================================
      // USER METRICS
      // ============================================================
      const [
        totalAdmins,
        totalVendors,
        totalCustomers,
        lastMonthAdmins,
        lastMonthVendors,
        lastMonthCustomers,
        currentMonthAdmins,
        currentMonthVendors,
        currentMonthCustomers,
      ] = await Promise.all([
        // Current totals (non-suspended)
        Admin.countDocuments({ status: { $ne: "suspended" } }),
        Vendor.countDocuments({ status: { $ne: "suspended" } }),
        Customer.countDocuments({ status: { $ne: "suspended" } }),

        // Last month new users
        Admin.countDocuments({
          status: { $ne: "suspended" },
          createdAt: { $gte: firstDayOfLastMonth, $lte: lastDayOfLastMonth },
        }),
        Vendor.countDocuments({
          status: { $ne: "suspended" },
          createdAt: { $gte: firstDayOfLastMonth, $lte: lastDayOfLastMonth },
        }),
        Customer.countDocuments({
          status: { $ne: "suspended" },
          createdAt: { $gte: firstDayOfLastMonth, $lte: lastDayOfLastMonth },
        }),

        // Current month new users
        Admin.countDocuments({
          status: { $ne: "suspended" },
          createdAt: { $gte: firstDayOfMonth },
        }),
        Vendor.countDocuments({
          status: { $ne: "suspended" },
          createdAt: { $gte: firstDayOfMonth },
        }),
        Customer.countDocuments({
          status: { $ne: "suspended" },
          createdAt: { $gte: firstDayOfMonth },
        }),
      ]);

      const totalUsers = totalAdmins + totalVendors + totalCustomers;
      const lastMonthUsers =
        lastMonthAdmins + lastMonthVendors + lastMonthCustomers;
      const currentMonthUsers =
        currentMonthAdmins + currentMonthVendors + currentMonthCustomers;

      const userChange =
        lastMonthUsers > 0
          ? ((currentMonthUsers - lastMonthUsers) / lastMonthUsers) * 100
          : 0;

      logger.info("[AdminAnalytics] User metrics calculated", {
        totalUsers,
        userChange,
      });

      // ============================================================
      // BOOKING METRICS
      // ============================================================
      const [
        totalBookings,
        currentMonthBookings,
        lastMonthBookings,
        bookingsByStatus,
      ] = await Promise.all([
        Booking.countDocuments(),
        Booking.countDocuments({ createdAt: { $gte: firstDayOfMonth } }),
        Booking.countDocuments({
          createdAt: { $gte: firstDayOfLastMonth, $lte: lastDayOfLastMonth },
        }),
        Booking.aggregate([
          {
            $group: {
              _id: "$status",
              count: { $sum: 1 },
            },
          },
        ]),
      ]);

      const bookingChange =
        lastMonthBookings > 0
          ? ((currentMonthBookings - lastMonthBookings) / lastMonthBookings) *
            100
          : 0;

      // Parse booking status breakdown
      const statusMap = new Map(
        bookingsByStatus.map((s: any) => [s._id, s.count]),
      );
      const bookingsMetrics = {
        total: totalBookings,
        pending: statusMap.get("pending") || 0,
        confirmed: statusMap.get("confirmed") || 0,
        completed: statusMap.get("completed") || 0,
        cancelled: statusMap.get("cancelled") || 0,
        noShow: statusMap.get("no_show") || 0,
      };

      logger.info("[AdminAnalytics] Booking metrics calculated", {
        totalBookings,
        bookingChange,
        byStatus: bookingsMetrics,
      });

      // ============================================================
      // PAYMENT STATUS BREAKDOWN (from Bookings)
      // ============================================================
      const paymentBreakdown = await Booking.aggregate([
        {
          $group: {
            _id: "$paymentStatus",
            count: { $sum: 1 },
          },
        },
      ]);

      const paymentMap = new Map(
        paymentBreakdown.map((p: any) => [p._id, p.count]),
      );
      const paymentMetrics = {
        paid: paymentMap.get("paid") || 0,
        pending: paymentMap.get("pending") || 0,
        refunded: paymentMap.get("refunded") || 0,
        refundPending: paymentMap.get("refund_pending") || 0,
      };

      logger.info(
        "[AdminAnalytics] Payment breakdown calculated",
        paymentMetrics,
      );

      // ============================================================
      // REVENUE METRICS (from TRANSACTIONS - ACTUAL PAYMENTS)
      // ============================================================
      // ✅ CORRECT: Using Transaction model as source of truth
      // ⚠️ FALLBACK: If no transactions exist, use paid bookings
      let currentRevenue = 0;
      let previousRevenue = 0;
      let platformCommission = 0;
      let vendorPayouts = 0;
      let todayRevenue = 0;

      // Calculate start of today for today's revenue
      const startOfToday = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate(),
      );

      const [currentMonthRevenue, lastMonthRevenue, todayRevenueResult] =
        await Promise.all([
          Transaction.aggregate([
            {
              $match: {
                type: "booking_payment",
                status: "completed",
                processedAt: { $gte: firstDayOfMonth },
              },
            },
            {
              $group: {
                _id: null,
                totalRevenue: { $sum: "$amount" },
                platformCommission: { $sum: "$platformCommission" },
                vendorPayouts: { $sum: "$vendorAmount" },
              },
            },
          ]),
          Transaction.aggregate([
            {
              $match: {
                type: "booking_payment",
                status: "completed",
                processedAt: {
                  $gte: firstDayOfLastMonth,
                  $lte: lastDayOfLastMonth,
                },
              },
            },
            {
              $group: {
                _id: null,
                totalRevenue: { $sum: "$amount" },
              },
            },
          ]),
          // Today's revenue
          Transaction.aggregate([
            {
              $match: {
                type: "booking_payment",
                status: "completed",
                processedAt: { $gte: startOfToday },
              },
            },
            {
              $group: {
                _id: null,
                totalRevenue: { $sum: "$amount" },
              },
            },
          ]),
        ]);

      currentRevenue = currentMonthRevenue[0]?.totalRevenue || 0;
      previousRevenue = lastMonthRevenue[0]?.totalRevenue || 0;
      platformCommission = currentMonthRevenue[0]?.platformCommission || 0;
      vendorPayouts = currentMonthRevenue[0]?.vendorPayouts || 0;
      todayRevenue = todayRevenueResult[0]?.totalRevenue || 0;

      // FALLBACK: If no transactions, calculate from paid bookings
      if (currentRevenue === 0 && previousRevenue === 0) {
        logger.info(
          "[AdminAnalytics] No transaction data found, falling back to paid bookings",
        );

        const [currentMonthBookings, lastMonthBookings] = await Promise.all([
          Booking.aggregate([
            {
              $match: {
                paymentStatus: "paid",
                createdAt: { $gte: firstDayOfMonth },
              },
            },
            {
              $group: {
                _id: null,
                totalRevenue: { $sum: "$totalPrice" },
                count: { $sum: 1 },
              },
            },
          ]),
          Booking.aggregate([
            {
              $match: {
                paymentStatus: "paid",
                createdAt: {
                  $gte: firstDayOfLastMonth,
                  $lte: lastDayOfLastMonth,
                },
              },
            },
            {
              $group: {
                _id: null,
                totalRevenue: { $sum: "$totalPrice" },
              },
            },
          ]),
        ]);

        currentRevenue = currentMonthBookings[0]?.totalRevenue || 0;
        previousRevenue = lastMonthBookings[0]?.totalRevenue || 0;

        // Estimate commission as 20% (system default) if not available
        platformCommission = currentRevenue * 0.2;
        vendorPayouts = currentRevenue * 0.8;

        // Today's revenue fallback from bookings
        const todayBookings = await Booking.aggregate([
          {
            $match: {
              paymentStatus: "paid",
              status: "completed",
              createdAt: { $gte: startOfToday },
            },
          },
          {
            $group: {
              _id: null,
              totalRevenue: { $sum: "$totalPrice" },
            },
          },
        ]);
        todayRevenue = todayBookings[0]?.totalRevenue || 0;

        logger.info("[AdminAnalytics] Using booking data as fallback", {
          currentRevenue,
          previousRevenue,
          paidBookingsCount: currentMonthBookings[0]?.count || 0,
        });
      }

      const revenueChange =
        previousRevenue > 0
          ? ((currentRevenue - previousRevenue) / previousRevenue) * 100
          : 0;

      logger.info("[AdminAnalytics] Revenue metrics calculated", {
        currentRevenue,
        previousRevenue,
        revenueChange,
        platformCommission,
        vendorPayouts,
        source: currentRevenue > 0 ? "transactions_or_bookings" : "no_data",
      });

      // ============================================================
      // VENDOR METRICS
      // ============================================================
      const [
        activeVendors,
        pendingApproval,
        lastMonthActiveVendors,
        currentMonthActiveVendors,
      ] = await Promise.all([
        Vendor.countDocuments({ status: "approved" }),
        Vendor.countDocuments({ status: "pending_approval" }),
        Vendor.countDocuments({
          status: "approved",
          createdAt: { $gte: firstDayOfLastMonth, $lte: lastDayOfLastMonth },
        }),
        Vendor.countDocuments({
          status: "approved",
          createdAt: { $gte: firstDayOfMonth },
        }),
      ]);

      const vendorChange =
        lastMonthActiveVendors > 0
          ? ((currentMonthActiveVendors - lastMonthActiveVendors) /
              lastMonthActiveVendors) *
            100
          : 0;

      logger.info("[AdminAnalytics] Vendor metrics calculated", {
        activeVendors,
        pendingApproval,
        vendorChange,
      });

      // ============================================================
      // RETURN COMPLETE METRICS
      // ============================================================
      return {
        totalUsers,
        userChange,
        usersByType: {
          admins: totalAdmins,
          vendors: totalVendors,
          customers: totalCustomers,
        },
        totalBookings,
        currentMonthBookings,
        bookingChange,
        bookingsByStatus: bookingsMetrics,
        totalRevenue: currentRevenue,
        todayRevenue,
        revenueChange,
        platformCommission,
        vendorPayouts,
        paymentBreakdown: paymentMetrics,
        totalVendors,
        activeVendors,
        pendingApproval,
        vendorChange,
      };
    } catch (error) {
      logger.error("[AdminAnalytics] Error calculating dashboard metrics", {
        error,
      });
      throw error;
    }
  }

  /**
   * Get popular cities by actual revenue (from completed transactions)
   *
   * ✅ CORRECT: Uses Transaction model to get ACTUAL revenue
   */
  static async getPopularCities(
    limit: number = 20,
  ): Promise<PopularCityMetrics[]> {
    try {
      await connectDB();

      const { Transaction } = await import("@/models/Transaction");
      const Vendor = (await import("@/models/Vendor")).default;
      const Booking = (await import("@/models/Booking")).default;

      logger.info("[AdminAnalytics] Calculating popular cities...");

      // Get revenue by vendor from completed transactions
      const vendorRevenue = await Transaction.aggregate([
        {
          $match: {
            type: "booking_payment",
            status: "completed",
          },
        },
        {
          $group: {
            _id: "$vendorId",
            revenue: { $sum: "$amount" },
            bookingCount: { $sum: 1 },
          },
        },
      ]);

      // Get vendor details for location grouping
      const vendorIds = vendorRevenue.map((v: any) => v._id);
      const vendors = await Vendor.find({ _id: { $in: vendorIds } })
        .select("businessAddress.city businessAddress.state rating")
        .lean();

      // Create vendor map
      const vendorMap = new Map(vendors.map((v: any) => [v._id.toString(), v]));

      // Group by city
      const cityMap = new Map<
        string,
        {
          city: string;
          state: string;
          bookingCount: number;
          revenue: number;
          vendors: Set<string>;
          ratings: number[];
        }
      >();

      vendorRevenue.forEach((vr: any) => {
        const vendor = vendorMap.get(vr._id.toString());
        if (!vendor?.businessAddress?.city) return;

        const city = vendor.businessAddress.city;
        const state = vendor.businessAddress.state;
        const key = `${city},${state}`;

        if (!cityMap.has(key)) {
          cityMap.set(key, {
            city,
            state,
            bookingCount: 0,
            revenue: 0,
            vendors: new Set(),
            ratings: [],
          });
        }

        const cityData = cityMap.get(key)!;
        cityData.bookingCount += vr.bookingCount;
        cityData.revenue += vr.revenue;
        cityData.vendors.add(vr._id.toString());
        if (vendor.rating) {
          cityData.ratings.push(vendor.rating);
        }
      });

      // Convert to array and calculate averages
      const cities = Array.from(cityMap.values())
        .map((cityData) => ({
          city: cityData.city,
          state: cityData.state,
          bookingCount: cityData.bookingCount,
          revenue: cityData.revenue,
          vendorCount: cityData.vendors.size,
          averageRating:
            cityData.ratings.length > 0
              ? cityData.ratings.reduce((a, b) => a + b, 0) /
                cityData.ratings.length
              : 0,
        }))
        .sort((a, b) => b.revenue - a.revenue)
        .slice(0, limit);

      logger.info("[AdminAnalytics] Popular cities calculated", {
        cityCount: cities.length,
        topCity: cities[0]?.city,
        topRevenue: cities[0]?.revenue,
      });

      // If no data from transactions, fall back to paid bookings
      if (cities.length === 0) {
        logger.info(
          "[AdminAnalytics] No transaction data, using paid bookings",
        );

        // Get bookings with paid status and vendor details
        const paidBookings = await Booking.aggregate([
          {
            $match: {
              paymentStatus: "paid",
            },
          },
          {
            $addFields: {
              vendorObjectId: { $toObjectId: "$vendorId" },
            },
          },
          {
            $lookup: {
              from: "vendors",
              localField: "vendorObjectId",
              foreignField: "_id",
              as: "vendor",
            },
          },
          {
            $unwind: {
              path: "$vendor",
              preserveNullAndEmptyArrays: false,
            },
          },
          {
            $match: {
              "vendor.businessAddress.city": {
                $exists: true,
                $nin: [null, ""],
              },
            },
          },
          {
            $group: {
              _id: {
                city: "$vendor.businessAddress.city",
                state: "$vendor.businessAddress.state",
              },
              bookingCount: { $sum: 1 },
              revenue: { $sum: "$totalPrice" },
              vendorIds: { $addToSet: "$vendorId" },
              ratings: { $push: "$vendor.rating" },
            },
          },
          {
            $project: {
              city: "$_id.city",
              state: "$_id.state",
              bookingCount: 1,
              revenue: 1,
              vendorCount: { $size: "$vendorIds" },
              averageRating: { $avg: "$ratings" },
            },
          },
          {
            $sort: { revenue: -1 },
          },
          {
            $limit: limit,
          },
        ]);

        if (paidBookings.length > 0) {
          logger.info("[AdminAnalytics] Using paid bookings data", {
            cityCount: paidBookings.length,
            topCity: paidBookings[0]?.city,
            topRevenue: paidBookings[0]?.revenue,
          });

          return paidBookings.map((city: any) => ({
            city: city.city,
            state: city.state,
            bookingCount: city.bookingCount,
            revenue: city.revenue,
            vendorCount: city.vendorCount,
            averageRating: city.averageRating || 0,
          }));
        }

        // Last resort: just show vendor locations
        logger.info(
          "[AdminAnalytics] No paid bookings, using vendor locations",
        );
        const vendorsByCity = await Vendor.aggregate([
          { $match: { status: "approved" } },
          {
            $group: {
              _id: {
                city: "$businessAddress.city",
                state: "$businessAddress.state",
              },
              vendorCount: { $sum: 1 },
              avgRating: { $avg: "$rating" },
            },
          },
          {
            $match: {
              "_id.city": { $ne: null, $exists: true },
            },
          },
          { $sort: { vendorCount: -1 } },
          { $limit: limit },
        ]);

        return vendorsByCity.map((city: any) => ({
          city: city._id.city,
          state: city._id.state,
          bookingCount: 0,
          revenue: 0,
          vendorCount: city.vendorCount,
          averageRating: city.avgRating || 0,
        }));
      }

      return cities;
    } catch (error) {
      logger.error("[AdminAnalytics] Error calculating popular cities", {
        error,
      });
      throw error;
    }
  }

  /**
   * Get detailed revenue breakdown
   */
  static async getRevenueBreakdown(
    startDate: Date,
    endDate: Date,
  ): Promise<{
    totalRevenue: number;
    platformCommission: number;
    vendorPayouts: number;
    refunds: number;
    netRevenue: number;
  }> {
    try {
      await connectDB();
      const { Transaction } = await import("@/models/Transaction");

      const breakdown = await Transaction.aggregate([
        {
          $match: {
            processedAt: { $gte: startDate, $lte: endDate },
          },
        },
        {
          $group: {
            _id: "$type",
            total: { $sum: "$amount" },
            commission: { $sum: "$platformCommission" },
            vendorAmount: { $sum: "$vendorAmount" },
          },
        },
      ]);

      const paymentData = breakdown.find(
        (b: any) => b._id === "booking_payment",
      );
      const refundData = breakdown.find((b: any) => b._id === "refund");

      const totalRevenue = paymentData?.total || 0;
      const platformCommission = paymentData?.commission || 0;
      const vendorPayouts = paymentData?.vendorAmount || 0;
      const refunds = refundData?.total || 0;
      const netRevenue = totalRevenue - refunds;

      return {
        totalRevenue,
        platformCommission,
        vendorPayouts,
        refunds,
        netRevenue,
      };
    } catch (error) {
      logger.error("[AdminAnalytics] Error calculating revenue breakdown", {
        error,
      });
      throw error;
    }
  }
}
