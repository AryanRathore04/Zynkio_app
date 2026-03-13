import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { serverLogger as logger } from "@/lib/logger";
import { verifyAuth } from "@/lib/middleware";

/**
 * GET /api/reviews/eligibility?salonId=XXX
 *
 * Returns whether the authenticated user can review the specified salon,
 * based on completed and paid bookings without existing reviews.
 *
 * Response:
 * {
 *   canReview: boolean,
 *   bookingId?: string,
 *   reason?: string
 * }
 */
async function handleEligibilityCheck(request: NextRequest) {
  try {
    // Try to verify auth, but don't require it - return graceful response if not authenticated
    const user = await verifyAuth(request);

    if (!user) {
      logger.info("Review eligibility: User not authenticated");
      return NextResponse.json({
        canReview: false,
        reason: "NOT_AUTHENTICATED",
      });
    }

    // Get customerId from authenticated user
    const customerId = user.id;

    logger.info("🔍 Review eligibility check started", {
      customerId,
      userType: user.userType,
      email: user.email,
    });
    const { searchParams } = new URL(request.url);
    const salonId = searchParams.get("salonId");

    if (!salonId) {
      logger.warn("❌ Review eligibility: Missing salonId", { customerId });
      return NextResponse.json(
        {
          canReview: false,
          reason: "MISSING_SALON_ID",
        },
        { status: 400 },
      );
    }

    await connectDB();

    const Booking = (await import("@/models/Booking")).default;
    const Review = (await import("@/models/Review")).default;

    // CRITICAL FIX: Use customerId and vendorId to match Booking model schema
    logger.info("🔎 Querying bookings", {
      customerId,
      vendorId: salonId,
      query: "customerId, vendorId, status=completed, paymentStatus=paid",
    });

    const eligibleBookings = await Booking.find({
      customerId, // Changed from userId
      vendorId: salonId, // Changed from salonId to vendorId
      status: "completed",
      paymentStatus: "paid",
    })
      .sort({ createdAt: -1 })
      .limit(10) // Check recent bookings
      .select("_id vendorId customerId status paymentStatus createdAt")
      .lean();

    logger.info(`📋 Found ${eligibleBookings.length} eligible bookings`, {
      customerId,
      salonId,
      bookings: eligibleBookings.map((b: any) => ({
        id: b._id.toString(),
        status: b.status,
        paymentStatus: b.paymentStatus,
        createdAt: b.createdAt,
      })),
    });

    if (!eligibleBookings || eligibleBookings.length === 0) {
      logger.info("❌ No eligible bookings found", { customerId, salonId });
      return NextResponse.json({
        canReview: false,
        reason: "NO_COMPLETED_BOOKING",
        debug: {
          customerId,
          salonId,
          queriedFields:
            "customerId, vendorId, status=completed, paymentStatus=paid",
        },
      });
    }

    // Check if any of these bookings don't have a review yet
    const bookingIds = eligibleBookings.map((b: any) => b._id.toString());

    logger.info("🔍 Checking for existing reviews", {
      customerId,
      salonId,
      bookingIds,
    });

    const existingReviews = await Review.find({
      bookingId: { $in: bookingIds },
    })
      .select("bookingId")
      .lean();

    logger.info(`📝 Found ${existingReviews.length} existing reviews`, {
      customerId,
      salonId,
      reviewedBookingIds: existingReviews.map((r: any) =>
        r.bookingId.toString(),
      ),
    });

    const reviewedBookingIds = new Set(
      existingReviews.map((r: any) => r.bookingId.toString()),
    );

    // Find first booking without a review
    const unreviewedBooking = eligibleBookings.find(
      (b: any) => !reviewedBookingIds.has(b._id.toString()),
    );

    if (!unreviewedBooking) {
      logger.info("❌ All eligible bookings already reviewed", {
        customerId,
        salonId,
      });
      return NextResponse.json({
        canReview: false,
        reason: "ALREADY_REVIEWED",
        debug: {
          eligibleBookingsCount: eligibleBookings.length,
          allReviewed: true,
        },
      });
    }

    logger.info("✅ User CAN review!", {
      customerId,
      salonId,
      bookingId: (unreviewedBooking as any)._id.toString(),
    });

    return NextResponse.json({
      canReview: true,
      bookingId: (unreviewedBooking as any)._id.toString(),
      salonId,
      debug: {
        totalEligibleBookings: eligibleBookings.length,
        totalReviewed: existingReviews.length,
        unreviewedBookingId: (unreviewedBooking as any)._id.toString(),
      },
    });
  } catch (error) {
    logger.error("❌ Error checking review eligibility", {
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
    });
    return NextResponse.json(
      {
        canReview: false,
        reason: "SERVER_ERROR",
        ...(process.env.NODE_ENV !== "production" && { error: error instanceof Error ? error.message : "Unknown error" }),
      },
      { status: 500 },
    );
  }
}

// Export handler without requireAuth - authentication is optional for this informational endpoint
export const GET = handleEligibilityCheck;
