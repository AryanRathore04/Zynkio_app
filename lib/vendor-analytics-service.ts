import { connectDB } from "./mongodb";
import { serverLogger as logger } from "./logger";
import mongoose from "mongoose";

export interface AnalyticsFilters {
  vendorId: string;
  startDate: Date;
  endDate: Date;
}

export interface AnalyticsOverview {
  totalBookings: number;
  completedBookings: number;
  cancelledBookings: number;
  noShowBookings: number;
  totalRevenue: number;
  pendingRevenue: number;
  todayRevenue: number;
  averageRating: number;
  totalReviews: number;
}

export interface BookingTrend {
  date: string;
  count: number;
  revenue: number;
}

export interface RevenueTrend {
  date: string;
  revenue: number;
  bookings: number;
}

export interface ServicePerformance {
  serviceId: string;
  serviceName: string;
  bookings: number;
  revenue: number;
}

export interface CustomerInsight {
  newCustomers: number;
  returningCustomers: number;
  peakHours: Array<{
    hour: number;
    bookings: number;
  }>;
}

export interface VendorAnalytics {
  overview: AnalyticsOverview;
  bookingTrends: BookingTrend[];
  revenueTrends: RevenueTrend[];
  servicePerformance: ServicePerformance[];
  customerInsights: CustomerInsight;
}

/**
 * Get comprehensive analytics for a vendor
 */
export async function getVendorAnalytics(
  filters: AnalyticsFilters,
): Promise<VendorAnalytics> {
  try {
    await connectDB();

    const { vendorId, startDate, endDate } = filters;

    logger.info("Fetching vendor analytics", {
      vendorId,
      startDate: startDate.toISOString(),
      endDate: endDate.toISOString(),
    });

    // Run all analytics queries in parallel for performance
    const [
      overview,
      bookingTrends,
      revenueTrends,
      servicePerformance,
      customerInsights,
    ] = await Promise.all([
      getAnalyticsOverview(vendorId, startDate, endDate),
      getBookingTrends(vendorId, startDate, endDate),
      getRevenueTrends(vendorId, startDate, endDate),
      getServicePerformance(vendorId, startDate, endDate),
      getCustomerInsights(vendorId, startDate, endDate),
    ]);

    return {
      overview,
      bookingTrends,
      revenueTrends,
      servicePerformance,
      customerInsights,
    };
  } catch (error) {
    logger.error("Error fetching vendor analytics", {
      error,
      vendorId: filters.vendorId,
    });
    throw error;
  }
}

/**
 * Get the vendor's commission rate.
 * Checks for a vendor-specific CommissionConfig first, then falls back to
 * the platform-wide site settings, and finally to the hardcoded 20% default.
 */
export async function getVendorCommissionRate(vendorId: string): Promise<number> {
  try {
    const { CommissionConfig } = await import("../models/Transaction");
    const config = await CommissionConfig.findOne({
      vendorId: new mongoose.Types.ObjectId(vendorId),
      isActive: true,
      effectiveFrom: { $lte: new Date() },
      $or: [
        { effectiveTo: { $exists: false } },
        { effectiveTo: null },
        { effectiveTo: { $gte: new Date() } },
      ],
    }).sort({ effectiveFrom: -1 });

    if (config) return config.commissionRate; // e.g. 20 means 20%
  } catch {
    // CommissionConfig may not exist yet — fall through
  }

  // Fallback: platform default 20%
  return 20;
}

/**
 * Get overview metrics
 *
 * IMPORTANT: Revenue figures now represent the VENDOR'S NET share
 * (totalPrice minus platform commission) so vendors see accurate earnings.
 */
async function getAnalyticsOverview(
  vendorId: string,
  startDate: Date,
  endDate: Date,
): Promise<AnalyticsOverview> {
  const Booking = (await import("../models/Booking")).default;
  const Review = (await import("../models/Review")).default;

  // Get commission rate for this vendor
  // Vendor share = 1 - (commissionRate/100) * 1.18  (commission + 18% GST on commission)
  const commissionRate = await getVendorCommissionRate(vendorId);
  const commFraction = commissionRate / 100;
  const vendorShareMultiplier = 1 - (commFraction + commFraction * 0.18); // 0.764 for 20% commission

  // Compute start of today (midnight UTC) for todayRevenue
  const startOfToday = new Date();
  startOfToday.setUTCHours(0, 0, 0, 0);

  // Aggregate bookings data
  const bookingStats = await Booking.aggregate([
    {
      $match: {
        vendorId,
        createdAt: { $gte: startDate, $lte: endDate },
      },
    },
    {
      $group: {
        _id: null,
        totalBookings: { $sum: 1 },
        completedBookings: {
          $sum: { $cond: [{ $eq: ["$status", "completed"] }, 1, 0] },
        },
        cancelledBookings: {
          $sum: { $cond: [{ $eq: ["$status", "cancelled"] }, 1, 0] },
        },
        noShowBookings: {
          $sum: { $cond: [{ $eq: ["$status", "no_show"] }, 1, 0] },
        },
        // Gross revenue for completed+paid bookings
        grossRevenue: {
          $sum: {
            $cond: [
              {
                $and: [
                  { $eq: ["$status", "completed"] },
                  { $eq: ["$paymentStatus", "paid"] },
                ],
              },
              "$totalPrice",
              0,
            ],
          },
        },
        // Pending revenue: pending/confirmed bookings OR completed-but-unpaid
        grossPendingRevenue: {
          $sum: {
            $cond: [
              {
                $or: [
                  {
                    $and: [{ $in: ["$status", ["pending", "confirmed"]] }],
                  },
                  {
                    $and: [
                      { $eq: ["$status", "completed"] },
                      { $ne: ["$paymentStatus", "paid"] },
                    ],
                  },
                ],
              },
              "$totalPrice",
              0,
            ],
          },
        },
        // Today's revenue: completed+paid bookings completed today
        // Using completedAt for accurate daily revenue tracking
        // Fallback to createdAt if completedAt is not set (legacy bookings)
        grossTodayRevenue: {
          $sum: {
            $cond: [
              {
                $and: [
                  { $eq: ["$status", "completed"] },
                  { $eq: ["$paymentStatus", "paid"] },
                  {
                    $or: [
                      { $gte: ["$completedAt", startOfToday] },
                      {
                        $and: [
                          { $eq: [{ $ifNull: ["$completedAt", null] }, null] },
                          { $gte: ["$createdAt", startOfToday] },
                        ],
                      },
                    ],
                  },
                ],
              },
              "$totalPrice",
              0,
            ],
          },
        },
      },
    },
  ]);

  // Get review stats
  const reviewStats = await Review.aggregate([
    {
      $match: {
        vendorId,
        status: "active",
        createdAt: { $gte: startDate, $lte: endDate },
      },
    },
    {
      $group: {
        _id: null,
        averageRating: { $avg: "$rating" },
        totalReviews: { $sum: 1 },
      },
    },
  ]);

  const bookingData = bookingStats[0] || {};
  const reviewData = reviewStats[0] || {};

  // Apply commission deduction — vendor sees their NET share
  return {
    totalBookings: bookingData.totalBookings || 0,
    completedBookings: bookingData.completedBookings || 0,
    cancelledBookings: bookingData.cancelledBookings || 0,
    noShowBookings: bookingData.noShowBookings || 0,
    totalRevenue: Math.round(
      (bookingData.grossRevenue || 0) * vendorShareMultiplier,
    ),
    pendingRevenue: Math.round(
      (bookingData.grossPendingRevenue || 0) * vendorShareMultiplier,
    ),
    todayRevenue: Math.round(
      (bookingData.grossTodayRevenue || 0) * vendorShareMultiplier,
    ),
    averageRating: reviewData.averageRating
      ? Math.round(reviewData.averageRating * 10) / 10
      : 0,
    totalReviews: reviewData.totalReviews || 0,
  };
}

/**
 * Get booking trends over time
 * Revenue reflects vendor's net share (after commission deduction)
 */
async function getBookingTrends(
  vendorId: string,
  startDate: Date,
  endDate: Date,
): Promise<BookingTrend[]> {
  const Booking = (await import("../models/Booking")).default;

  const commissionRate = await getVendorCommissionRate(vendorId);
  const commFraction1 = commissionRate / 100;
  const vendorShareMultiplier = 1 - (commFraction1 + commFraction1 * 0.18);

  const trends = await Booking.aggregate([
    {
      $match: {
        vendorId,
        createdAt: { $gte: startDate, $lte: endDate },
      },
    },
    {
      $group: {
        _id: {
          $dateToString: { format: "%Y-%m-%d", date: "$createdAt" },
        },
        count: { $sum: 1 },
        grossRevenue: {
          $sum: {
            $cond: [
              {
                $and: [
                  { $eq: ["$status", "completed"] },
                  { $eq: ["$paymentStatus", "paid"] },
                ],
              },
              "$totalPrice",
              0,
            ],
          },
        },
      },
    },
    {
      $sort: { _id: 1 },
    },
    {
      $project: {
        date: "$_id",
        count: 1,
        revenue: {
          $round: [{ $multiply: ["$grossRevenue", vendorShareMultiplier] }, 0],
        },
        _id: 0,
      },
    },
  ]);

  return trends;
}

/**
 * Get revenue trends over time
 * Revenue reflects vendor's net share (after commission deduction)
 */
async function getRevenueTrends(
  vendorId: string,
  startDate: Date,
  endDate: Date,
): Promise<RevenueTrend[]> {
  const Booking = (await import("../models/Booking")).default;

  const commissionRate = await getVendorCommissionRate(vendorId);
  const commFraction2 = commissionRate / 100;
  const vendorShareMultiplier = 1 - (commFraction2 + commFraction2 * 0.18);

  const trends = await Booking.aggregate([
    {
      $match: {
        vendorId,
        status: "completed",
        paymentStatus: "paid",
        createdAt: { $gte: startDate, $lte: endDate },
      },
    },
    {
      $group: {
        _id: {
          $dateToString: { format: "%Y-%m-%d", date: "$createdAt" },
        },
        grossRevenue: { $sum: "$totalPrice" },
        bookings: { $sum: 1 },
      },
    },
    {
      $sort: { _id: 1 },
    },
    {
      $project: {
        date: "$_id",
        revenue: {
          $round: [{ $multiply: ["$grossRevenue", vendorShareMultiplier] }, 0],
        },
        bookings: 1,
        _id: 0,
      },
    },
  ]);

  return trends;
}

/**
 * Get service performance metrics
 */
async function getServicePerformance(
  vendorId: string,
  startDate: Date,
  endDate: Date,
): Promise<ServicePerformance[]> {
  const Booking = (await import("../models/Booking")).default;
  const Service = (await import("../models/Service")).default;

  const commissionRate = await getVendorCommissionRate(vendorId);
  const commFraction3 = commissionRate / 100;
  const vendorShareMultiplier = 1 - (commFraction3 + commFraction3 * 0.18);

  const performance = await Booking.aggregate([
    {
      $match: {
        vendorId,
        createdAt: { $gte: startDate, $lte: endDate },
      },
    },
    {
      $group: {
        _id: "$serviceId",
        bookings: { $sum: 1 },
        grossRevenue: {
          $sum: {
            $cond: [
              {
                $and: [
                  { $eq: ["$status", "completed"] },
                  { $eq: ["$paymentStatus", "paid"] },
                ],
              },
              "$totalPrice",
              0,
            ],
          },
        },
      },
    },
    {
      $sort: { bookings: -1 },
    },
    {
      $limit: 10,
    },
  ]);

  // Fetch service names
  const serviceIds = performance.map((p) => p._id);
  const services = await Service.find({ _id: { $in: serviceIds } }).select(
    "name",
  ).lean() as unknown as Array<{ _id: any; name: string }>;

  const serviceMap = new Map(services.map((s) => [s._id.toString(), s.name]));

  return performance.map((p) => ({
    serviceId: p._id,
    serviceName: serviceMap.get(p._id) || "Unknown Service",
    bookings: p.bookings,
    revenue: Math.round(p.grossRevenue * vendorShareMultiplier),
  }));
}

/**
 * Get customer insights
 *
 * FIX: New vs returning now checks if the customer has ANY bookings
 * before the date range, not just within the range.
 */
async function getCustomerInsights(
  vendorId: string,
  startDate: Date,
  endDate: Date,
): Promise<CustomerInsight> {
  const Booking = (await import("../models/Booking")).default;

  // Get all unique customers in the date range,
  // then check if each had prior bookings (before startDate)
  const customerFrequency = await Booking.aggregate([
    {
      $match: {
        vendorId,
        createdAt: { $gte: startDate, $lte: endDate },
      },
    },
    {
      // Get unique customers in the range
      $group: {
        _id: "$customerId",
      },
    },
    {
      // Look up if this customer has ANY bookings with this vendor before the range
      $lookup: {
        from: "bookings",
        let: { cid: "$_id" },
        pipeline: [
          {
            $match: {
              $expr: {
                $and: [
                  { $eq: ["$customerId", "$$cid"] },
                  { $eq: ["$vendorId", vendorId] },
                  { $lt: ["$createdAt", startDate] },
                ],
              },
            },
          },
          { $limit: 1 }, // We only need to know if at least one exists
          { $project: { _id: 1 } },
        ],
        as: "priorBookings",
      },
    },
    {
      $group: {
        _id: null,
        newCustomers: {
          $sum: {
            $cond: [{ $eq: [{ $size: "$priorBookings" }, 0] }, 1, 0],
          },
        },
        returningCustomers: {
          $sum: {
            $cond: [{ $gt: [{ $size: "$priorBookings" }, 0] }, 1, 0],
          },
        },
      },
    },
  ]);

  // Get peak hours
  const peakHours = await Booking.aggregate([
    {
      $match: {
        vendorId,
        createdAt: { $gte: startDate, $lte: endDate },
      },
    },
    {
      $group: {
        _id: { $hour: "$datetime" },
        bookings: { $sum: 1 },
      },
    },
    {
      $sort: { bookings: -1 },
    },
    {
      $limit: 5,
    },
    {
      $project: {
        hour: "$_id",
        bookings: 1,
        _id: 0,
      },
    },
  ]);

  const customerData = customerFrequency[0] || {};

  return {
    newCustomers: customerData.newCustomers || 0,
    returningCustomers: customerData.returningCustomers || 0,
    peakHours: peakHours,
  };
}
