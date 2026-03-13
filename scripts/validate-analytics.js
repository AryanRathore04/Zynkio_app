/**
 * Business Analytics Validation Script
 *
 * Run this in MongoDB console or via Node.js script to verify
 * that analytics calculations match reality.
 *
 * Usage:
 * mongosh your-connection-string < validate-analytics.js
 */

// ============================================================
// 1. CUSTOMER BEHAVIOR VALIDATION
// ============================================================

print("=== CUSTOMER BEHAVIOR VALIDATION ===\n");

// Total customers with completed bookings
const customersWithBookings = db.bookings.aggregate([
  { $match: { status: "completed", paymentStatus: "paid" } },
  { $group: { _id: "$customerId" } },
  { $count: "total" },
]);
print(
  "Customers with completed bookings:",
  JSON.stringify(customersWithBookings.toArray()),
);

// Repeat customers (2+ bookings)
const repeatCustomers = db.bookings.aggregate([
  { $match: { status: "completed", paymentStatus: "paid" } },
  { $group: { _id: "$customerId", count: { $sum: 1 } } },
  { $match: { count: { $gte: 2 } } },
  { $count: "repeatCustomers" },
]);
print("Repeat customers:", JSON.stringify(repeatCustomers.toArray()));

// Average bookings per customer
const avgBookings = db.bookings.aggregate([
  { $match: { status: "completed", paymentStatus: "paid" } },
  { $group: { _id: "$customerId", bookingCount: { $sum: 1 } } },
  { $group: { _id: null, avgBookings: { $avg: "$bookingCount" } } },
]);
print("Average bookings per customer:", JSON.stringify(avgBookings.toArray()));

print("\n");

// ============================================================
// 2. FUNNEL VALIDATION
// ============================================================

print("=== FUNNEL VALIDATION ===\n");

const funnelCounts = db.bookings.aggregate([
  {
    $group: {
      _id: null,
      pending: { $sum: { $cond: [{ $eq: ["$status", "pending"] }, 1, 0] } },
      confirmed: { $sum: { $cond: [{ $eq: ["$status", "confirmed"] }, 1, 0] } },
      completed: { $sum: { $cond: [{ $eq: ["$status", "completed"] }, 1, 0] } },
      cancelled: { $sum: { $cond: [{ $eq: ["$status", "cancelled"] }, 1, 0] } },
      paid: { $sum: { $cond: [{ $eq: ["$paymentStatus", "paid"] }, 1, 0] } },
    },
  },
]);
print("Funnel stage counts:", JSON.stringify(funnelCounts.toArray(), null, 2));

print("\n");

// ============================================================
// 3. DEMAND TIMING VALIDATION
// ============================================================

print("=== DEMAND TIMING VALIDATION ===\n");

// Top 3 peak hours
const peakHours = db.bookings.aggregate([
  { $match: { status: { $in: ["confirmed", "completed"] } } },
  { $project: { hour: { $hour: "$datetime" } } },
  { $group: { _id: "$hour", count: { $sum: 1 } } },
  { $sort: { count: -1 } },
  { $limit: 3 },
]);
print("Top 3 peak hours:", JSON.stringify(peakHours.toArray(), null, 2));

// Top 3 peak days
const peakDays = db.bookings.aggregate([
  { $match: { status: { $in: ["confirmed", "completed"] } } },
  { $project: { dayOfWeek: { $dayOfWeek: "$datetime" } } },
  { $group: { _id: "$dayOfWeek", count: { $sum: 1 } } },
  { $sort: { count: -1 } },
  { $limit: 3 },
]);
print(
  "Top 3 peak days (1=Sunday, 7=Saturday):",
  JSON.stringify(peakDays.toArray(), null, 2),
);

print("\n");

// ============================================================
// 4. CITY DEMAND VALIDATION
// ============================================================

print("=== CITY DEMAND VALIDATION ===\n");

// Top 5 cities by booking count
const topCities = db.bookings.aggregate([
  {
    $match: {
      status: { $in: ["confirmed", "completed"] },
      paymentStatus: "paid",
    },
  },
  {
    $lookup: {
      from: "vendors",
      let: { vendorIdString: "$vendorId" },
      pipeline: [
        {
          $match: {
            $expr: { $eq: [{ $toString: "$_id" }, "$$vendorIdString"] },
          },
        },
      ],
      as: "vendor",
    },
  },
  { $unwind: "$vendor" },
  {
    $group: {
      _id: {
        city: "$vendor.businessAddress.city",
        state: "$vendor.businessAddress.state",
      },
      bookingCount: { $sum: 1 },
      revenue: { $sum: "$totalPrice" },
    },
  },
  { $match: { "_id.city": { $ne: null, $exists: true } } },
  { $sort: { bookingCount: -1 } },
  { $limit: 5 },
]);
print(
  "Top 5 cities by bookings:",
  JSON.stringify(topCities.toArray(), null, 2),
);

print("\n");

// ============================================================
// 5. VENDOR PERFORMANCE VALIDATION
// ============================================================

print("=== VENDOR PERFORMANCE VALIDATION ===\n");

// Acceptance rate calculation
const acceptanceRate = db.bookings.aggregate([
  {
    $group: {
      _id: null,
      total: { $sum: 1 },
      accepted: {
        $sum: {
          $cond: [{ $in: ["$status", ["confirmed", "completed"]] }, 1, 0],
        },
      },
    },
  },
  {
    $project: {
      total: 1,
      accepted: 1,
      acceptanceRate: {
        $multiply: [{ $divide: ["$accepted", "$total"] }, 100],
      },
    },
  },
]);
print(
  "Platform acceptance rate:",
  JSON.stringify(acceptanceRate.toArray(), null, 2),
);

// Average response time (if confirmedAt exists)
const avgResponseTime = db.bookings.aggregate([
  {
    $match: {
      status: "confirmed",
      confirmedAt: { $exists: true },
    },
  },
  {
    $project: {
      responseTimeMs: {
        $subtract: ["$confirmedAt", "$createdAt"],
      },
    },
  },
  {
    $group: {
      _id: null,
      avgResponseMs: { $avg: "$responseTimeMs" },
      avgResponseMinutes: { $avg: { $divide: ["$responseTimeMs", 60000] } },
      count: { $sum: 1 },
    },
  },
]);
print(
  "Average response time:",
  JSON.stringify(avgResponseTime.toArray(), null, 2),
);

print("\n");

// ============================================================
// 6. QUALITY METRICS VALIDATION
// ============================================================

print("=== QUALITY METRICS VALIDATION ===\n");

// Overall rating and review count
const overallRating = db.reviews.aggregate([
  { $match: { status: "active" } },
  {
    $group: {
      _id: null,
      avgRating: { $avg: "$rating" },
      totalReviews: { $sum: 1 },
    },
  },
]);
print(
  "Overall platform rating:",
  JSON.stringify(overallRating.toArray(), null, 2),
);

// Rating distribution
const ratingDistribution = db.reviews.aggregate([
  { $match: { status: "active" } },
  {
    $group: {
      _id: "$rating",
      count: { $sum: 1 },
    },
  },
  { $sort: { _id: -1 } },
]);
print(
  "Rating distribution:",
  JSON.stringify(ratingDistribution.toArray(), null, 2),
);

print("\n");

// ============================================================
// SUMMARY
// ============================================================

print("=== VALIDATION SUMMARY ===\n");
print("✅ Run all queries above");
print("✅ Compare results with analytics dashboard");
print("✅ Verify numbers match within expected margin");
print("\nIf discrepancies exist:");
print("1. Check date range filters");
print("2. Verify status and paymentStatus filters");
print("3. Review aggregation pipeline logic");
print("4. Check for data type mismatches (String vs ObjectId)");
print("\n=== END VALIDATION ===\n");
