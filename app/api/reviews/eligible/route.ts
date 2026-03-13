import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import Review from "@/models/Review";
import Booking from "@/models/Booking";
import { verifyAccessToken } from "@/lib/auth";

export const dynamic = "force-dynamic";

/**
 * GET /api/reviews/eligible?bookingId={id}
 * or
 * GET /api/reviews/eligible?vendorId={id}
 *
 * Check if user can submit a review for a booking or if they have any eligible bookings for a vendor
 */
export async function GET(request: NextRequest) {
  try {
    // Use JWT auth consistent with all other API routes
    const authHeader = request.headers.get("authorization");
    const token = authHeader?.startsWith("Bearer ")
      ? authHeader.slice(7)
      : null;

    let userId: string | null = null;
    if (token) {
      try {
        const decoded = verifyAccessToken(token);
        userId = decoded?.id || null;
      } catch {
        userId = null;
      }
    }

    if (!userId) {
      return NextResponse.json(
        { success: false, error: "Authentication required" },
        { status: 401 },
      );
    }

    const { searchParams } = new URL(request.url);
    const bookingId = searchParams.get("bookingId");
    const bookingIds = searchParams.get("bookingIds"); // comma-separated for batch
    const vendorId = searchParams.get("vendorId");

    if (!bookingId && !bookingIds && !vendorId) {
      return NextResponse.json(
        {
          success: false,
          error: "bookingId, bookingIds, or vendorId is required",
        },
        { status: 400 },
      );
    }

    await connectDB();

    // Batch eligibility check for multiple bookings
    if (bookingIds) {
      const ids = bookingIds.split(",").filter(Boolean).slice(0, 50); // cap at 50
      const bookings = await Booking.find({
        _id: { $in: ids },
        customerId: userId,
        status: "completed",
        paymentStatus: "paid",
      })
        .select("_id")
        .lean();

      const validIds = bookings.map((b: any) => b._id.toString());
      const reviewed = await Review.find({
        bookingId: { $in: validIds },
      }).distinct("bookingId");

      const reviewedSet = new Set(reviewed.map((id: any) => id.toString()));
      const results: Record<string, { eligible: boolean; reason?: string }> =
        {};

      for (const id of ids) {
        if (!validIds.includes(id)) {
          results[id] = { eligible: false, reason: "Not eligible" };
        } else if (reviewedSet.has(id)) {
          results[id] = { eligible: false, reason: "Already reviewed" };
        } else {
          results[id] = { eligible: true };
        }
      }

      return NextResponse.json({ success: true, results });
    }

    // Check eligibility for a specific booking
    if (bookingId) {
      const booking = await Booking.findById(bookingId);

      if (!booking) {
        return NextResponse.json({
          success: true,
          eligible: false,
          reason: "Booking not found",
        });
      }

      // Check ownership
      if (booking.customerId.toString() !== userId) {
        return NextResponse.json({
          success: true,
          eligible: false,
          reason: "Not your booking",
        });
      }

      // Check if already reviewed
      const existingReview = await Review.findOne({ bookingId });
      if (existingReview) {
        return NextResponse.json({
          success: true,
          eligible: false,
          reason: "Already reviewed",
          reviewId: existingReview._id,
        });
      }

      // Check booking status
      if (booking.status !== "completed") {
        return NextResponse.json({
          success: true,
          eligible: false,
          reason: "Booking not completed yet",
        });
      }

      // Check payment status
      if (booking.paymentStatus !== "paid") {
        return NextResponse.json({
          success: true,
          eligible: false,
          reason: "Payment not completed",
        });
      }

      // All checks passed!
      return NextResponse.json({
        success: true,
        eligible: true,
        booking: {
          id: booking._id,
          vendorId: booking.vendorId,
          serviceId: booking.serviceId,
          datetime: booking.datetime,
        },
      });
    }

    // Check for eligible bookings with a vendor
    if (vendorId) {
      const completedBookings = await Booking.find({
        customerId: userId,
        vendorId,
        status: "completed",
        paymentStatus: "paid",
      }).lean();

      if (completedBookings.length === 0) {
        return NextResponse.json({
          success: true,
          eligibleBookings: [],
          message: "No completed bookings with this vendor",
        });
      }

      // Get all reviewed booking IDs
      const reviewedBookingIds = await Review.find({
        customerId: userId,
        vendorId,
      }).distinct("bookingId");

      // Filter out already reviewed bookings
      const eligibleBookings = completedBookings.filter(
        (booking: any) =>
          !reviewedBookingIds.some(
            (id: any) => id.toString() === booking._id.toString(),
          ),
      );

      return NextResponse.json({
        success: true,
        eligibleBookings: eligibleBookings.map((b) => ({
          id: b._id,
          serviceId: b.serviceId,
          datetime: b.datetime,
          totalPrice: b.totalPrice,
        })),
        totalEligible: eligibleBookings.length,
      });
    }
  } catch (error: any) {
    console.error("Error checking review eligibility:", error);
    return NextResponse.json(
      {
        success: false,
        error: process.env.NODE_ENV !== "production" ? (error.message || "Failed to check eligibility") : "Failed to check eligibility",
      },
      { status: 500 },
    );
  }
}
