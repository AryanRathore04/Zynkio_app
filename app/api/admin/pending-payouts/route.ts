/**
 * Admin Pending Payouts API
 * Phase 4: Lists all transactions requiring manual payout
 * Modified to work with bookings when no transactions exist
 */

import { NextRequest, NextResponse } from "next/server";
import { requirePermission } from "@/lib/middleware";
import { PERMISSIONS } from "@/lib/permissions";
import { connectDB } from "@/lib/mongodb";
import Transaction from "@/models/Transaction";
import Vendor from "@/models/Vendor";
import Booking from "@/models/Booking";
import Service from "@/models/Service";
import PayoutLog from "@/models/PayoutLog";
import { serverLogger as logger } from "@/lib/logger";
import { CommissionPayoutService } from "@/lib/commission-payout-service";

export const dynamic = "force-dynamic";

// Default platform commission rate (20%), overridden by per-vendor CommissionConfig
const DEFAULT_COMMISSION_RATE = 20; // Percentage (e.g. 20 means 20%), matches CommissionConfig schema

async function getPendingPayoutsHandler(req: NextRequest) {
  try {
    await connectDB();

    // Get query parameters
    const searchParams = req.nextUrl.searchParams;
    const status = searchParams.get("status") || "all"; // all, pending, failed
    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "20");

    // First check if we have transactions
    const hasTransactions = await Transaction.countDocuments({
      requiresManualPayout: true,
    });

    console.warn("[PAYOUTS] Has transactions:", hasTransactions);

    if (hasTransactions > 0) {
      // Use existing transaction-based logic
      return await getPayoutsFromTransactions(req, page, limit, status);
    } else {
      // Fallback to booking-based calculation
      return await getPayoutsFromBookings(req, page, limit, status);
    }
  } catch (error) {
    logger.error("Failed to fetch pending payouts", {
      error: error instanceof Error ? error.message : String(error),
    });

    return NextResponse.json(
      {
        success: false,
        message: "Failed to fetch pending payouts",
        ...(process.env.NODE_ENV !== "production" && { error: error instanceof Error ? error.message : "Unknown error" }),
      },
      { status: 500 },
    );
  }
}

async function getPayoutsFromBookings(
  req: NextRequest,
  page: number,
  limit: number,
  status: string,
) {
  // Get all processed booking IDs from PayoutLog
  const processedPayouts = await PayoutLog.find({}).select("bookingId").lean();
  const processedBookingIds = processedPayouts.map((p: any) => p.bookingId);

  console.warn("[PAYOUTS] Already processed bookings:", processedBookingIds.length);

  // Get completed bookings that haven't been paid out yet
  const query: any = {
    status: "completed",
    paymentStatus: "paid",
    _id: { $nin: processedBookingIds }, // Exclude already processed bookings
  };

  const totalCount = await Booking.countDocuments(query);
  console.warn("[PAYOUTS] Total pending bookings:", totalCount);

  const skip = (page - 1) * limit;
  const bookings = await Booking.find(query)
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit)
    .lean();

  console.warn("[PAYOUTS] Fetched bookings:", bookings.length);

  // Enrich with vendor, service, and customer data using batch queries
  const vendorIds = [...new Set(bookings.map((b: any) => b.vendorId))];
  const serviceIds = [
    ...new Set(bookings.map((b: any) => b.serviceId).filter(Boolean)),
  ];
  const customerIds = [
    ...new Set(bookings.map((b: any) => b.customerId).filter(Boolean)),
  ];

  const [vendors, services, customers] = await Promise.all([
    Vendor.find({ _id: { $in: vendorIds } })
      .select("businessName email phone payoutSettings")
      .lean(),
    Service.find({ _id: { $in: serviceIds } })
      .select("name price")
      .lean(),
    // Dynamic import Customer model since it may be defined in different model files
    (async () => {
      try {
        const CustomerModel = (await import("@/models/Customer")).default;
        return await CustomerModel.find({ _id: { $in: customerIds } })
          .select("firstName lastName email")
          .lean();
      } catch {
        return [];
      }
    })(),
  ]);

  const vendorMap = new Map(vendors.map((v: any) => [v._id.toString(), v]));
  const serviceMap = new Map(services.map((s: any) => [s._id.toString(), s]));
  const customerMap = new Map(customers.map((c: any) => [c._id.toString(), c]));

  // Batch fetch commission configs for all vendors
  const commissionConfigs = new Map<string, any>();
  await Promise.all(
    vendorIds.map(async (vid: string) => {
      const config = await CommissionPayoutService.getActiveCommissionConfig(
        vid.toString(),
      );
      commissionConfigs.set(vid.toString(), config);
    }),
  );

  const enrichedPayouts = bookings.map((booking: any) => {
    const vendor = vendorMap.get(booking.vendorId?.toString());
    const service = serviceMap.get(booking.serviceId?.toString());
    const customer = customerMap.get(booking.customerId?.toString());
    const amount = booking.totalPrice || 0;

    const commissionConfig = commissionConfigs.get(
      booking.vendorId?.toString(),
    );
    const commissionRate =
      commissionConfig?.commissionRate ?? DEFAULT_COMMISSION_RATE;
    const platformCommission =
      commissionConfig?.commissionType === "flat_fee"
        ? Math.round(commissionRate)
        : Math.round((amount * commissionRate) / 100);
    const vendorPayout = amount - platformCommission;

    const canUseAutoPayout =
      vendor &&
      vendor.payoutSettings?.isVerified &&
      vendor.payoutSettings?.autoPayoutEnabled &&
      vendor.payoutSettings?.razorpayFundAccountId;

    const customerName = customer
      ? `${customer.firstName || ""} ${customer.lastName || ""}`.trim() ||
        "Customer"
      : "Customer";

    return {
      transactionId: booking._id.toString(),
      bookingId: booking._id.toString(),
      vendorId: booking.vendorId,
      amount,
      vendorPayout,
      platformCommission,
      transferStatus: "pending",
      createdAt: booking.createdAt,
      vendor: vendor
        ? {
            businessName: vendor.businessName || "Unknown Vendor",
            email: vendor.email,
            phone: vendor.phone,
            hasLinkedAccount: false,
            canUseAutoPayout: !!canUseAutoPayout,
            razorpayFundAccountId: vendor.payoutSettings?.razorpayFundAccountId,
            preferredPayoutMode:
              vendor.payoutSettings?.preferredPayoutMode || "IMPS",
          }
        : null,
      booking: {
        serviceName: service?.name || "Service",
        serviceDate: booking.datetime,
        customerName,
      },
    };
  });

  // Calculate summary from ALL pending bookings (not just current page)
  const allPendingSummary = await Booking.aggregate([
    { $match: query },
    {
      $group: {
        _id: null,
        totalAmount: { $sum: "$totalPrice" },
        count: { $sum: 1 },
      },
    },
  ]);
  const dbTotalAmount = allPendingSummary[0]?.totalAmount || 0;
  // Estimate commission using default rate for the summary
  const estimatedCommission = Math.round(
    (dbTotalAmount * DEFAULT_COMMISSION_RATE) / 100,
  );

  const summary = {
    totalPending: totalCount,
    totalFailed: 0,
    totalAmount: dbTotalAmount,
    totalVendorPayout: dbTotalAmount - estimatedCommission,
    totalPlatformCommission: estimatedCommission,
  };

  console.warn("[PAYOUTS] Summary:", summary);

  return NextResponse.json({
    success: true,
    payouts: enrichedPayouts,
    pagination: {
      page,
      limit,
      totalPages: Math.ceil(totalCount / limit),
      totalCount,
    },
    summary,
  });
}

async function getPayoutsFromTransactions(
  req: NextRequest,
  page: number,
  limit: number,
  status: string,
) {
  // Original transaction-based logic
  const query: any = {
    requiresManualPayout: true,
  };

  if (status === "pending") {
    query.transferStatus = "pending";
  } else if (status === "failed") {
    query.transferStatus = "failed";
  } else if (status !== "all") {
    query.transferStatus = status;
  }

  const totalCount = await Transaction.countDocuments(query);
  const skip = (page - 1) * limit;
  const transactions = await Transaction.find(query)
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit)
    .lean();

  const enrichedTransactions = await Promise.all(
    transactions.map(async (transaction: any) => {
      const [vendor, booking] = await Promise.all([
        Vendor.findById(transaction.vendorId).select(
          "businessName email phone payoutSettings",
        ),
        Booking.findById(transaction.bookingId).select(
          "serviceName serviceDate serviceTime customerName",
        ),
      ]);

      return {
        ...transaction,
        vendor: vendor
          ? {
              id: vendor._id,
              businessName: vendor.businessName,
              email: vendor.email,
              phone: vendor.phone,
              hasLinkedAccount: !!(vendor as any).payoutSettings
                ?.linkedAccountId,
              linkedAccountId: (vendor as any).payoutSettings?.linkedAccountId,
            }
          : null,
        booking: booking
          ? {
              id: booking._id,
              serviceName: booking.serviceName,
              serviceDate: booking.serviceDate,
              serviceTime: booking.serviceTime,
              customerName: booking.customerName,
            }
          : null,
      };
    }),
  );

  // Calculate summary from ALL matching transactions (not just current page)
  const allTransactionSummary = await Transaction.aggregate([
    { $match: query },
    {
      $group: {
        _id: null,
        totalAmount: { $sum: "$amount" },
        totalVendorPayout: { $sum: "$vendorAmount" },
        totalPlatformCommission: { $sum: "$platformCommission" },
      },
    },
  ]);

  const summary = {
    totalPending: await Transaction.countDocuments({
      requiresManualPayout: true,
      transferStatus: "pending",
    }),
    totalFailed: await Transaction.countDocuments({
      requiresManualPayout: true,
      transferStatus: "failed",
    }),
    totalAmount: allTransactionSummary[0]?.totalAmount || 0,
    totalVendorPayout: allTransactionSummary[0]?.totalVendorPayout || 0,
    totalPlatformCommission:
      allTransactionSummary[0]?.totalPlatformCommission || 0,
  };

  return NextResponse.json({
    success: true,
    payouts: enrichedTransactions,
    pagination: {
      page,
      limit,
      totalPages: Math.ceil(totalCount / limit),
      totalCount,
    },
    summary,
  });
}

export const GET = requirePermission(
  PERMISSIONS.PROCESS_PAYOUTS,
  getPendingPayoutsHandler,
);
