import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import Review from "@/models/Review";
import Booking from "@/models/Booking";
import Vendor from "@/models/Vendor";
import mongoose from "mongoose";
import { serverLogger as logger } from "@/lib/logger";
import { requireAuth, AuthenticatedRequest } from "@/lib/middleware/auth";
import { adminEvents } from "@/lib/events/admin-events";

export const dynamic = "force-dynamic";

/**
 * POST /api/reviews
 * Create a new review for a completed booking
 *
 * STRICT REQUIREMENTS:
 * - User must be authenticated
 * - Booking must exist and belong to the user
 * - Booking status must be "completed"
 * - Payment status must be "paid"
 * - No existing review for this booking
 * - Rating (1-5) is MANDATORY
 * - Review text (10-500 chars) is MANDATORY
 */
async function handleCreateReview(request: AuthenticatedRequest) {
  try {
    // Get userId from authenticated user (verified by requireAuth middleware)
    const userId = request.user.id;

    const body = await request.json();
    const { bookingId, rating, reviewText, comment, salonId } = body;

    // Support both reviewText and comment for backward compatibility
    const finalReviewText = reviewText || comment;

    logger.info("📝 Review submission attempt", {
      userId,
      bookingId,
      rating,
      hasReviewText: !!finalReviewText,
      salonId,
    });

    // Validation: Check required fields
    if (!bookingId) {
      logger.warn("❌ Missing bookingId");
      return NextResponse.json(
        { success: false, error: "Booking ID is required" },
        { status: 400 },
      );
    }

    if (!rating || rating < 1 || rating > 5 || !Number.isInteger(rating)) {
      logger.warn("❌ Invalid rating", { rating });
      return NextResponse.json(
        {
          success: false,
          error: "Rating must be a whole number between 1 and 5",
        },
        { status: 400 },
      );
    }

    if (!finalReviewText || typeof finalReviewText !== "string") {
      logger.warn("❌ Missing review text");
      return NextResponse.json(
        { success: false, error: "Review text is mandatory" },
        { status: 400 },
      );
    }

    const trimmedReview = finalReviewText.trim();
    if (trimmedReview.length < 10) {
      logger.warn("❌ Review too short", { length: trimmedReview.length });
      return NextResponse.json(
        { success: false, error: "Review must be at least 10 characters" },
        { status: 400 },
      );
    }

    if (trimmedReview.length > 500) {
      logger.warn("❌ Review too long", { length: trimmedReview.length });
      return NextResponse.json(
        { success: false, error: "Review must not exceed 500 characters" },
        { status: 400 },
      );
    }

    await connectDB();

    // Check if booking exists and belongs to user
    logger.info("🔍 Fetching booking", { bookingId, userId });
    const booking = await Booking.findById(bookingId);

    if (!booking) {
      logger.warn("❌ Booking not found", { bookingId });
      return NextResponse.json(
        { success: false, error: "Booking not found" },
        { status: 404 },
      );
    }

    // Verify booking ownership (booking uses customerId, not userId)
    if (booking.customerId.toString() !== userId) {
      logger.warn("❌ Booking ownership mismatch", {
        bookingCustomerId: booking.customerId.toString(),
        userId,
      });
      return NextResponse.json(
        { success: false, error: "You can only review your own bookings" },
        { status: 403 },
      );
    }

    logger.info("✅ Booking verified", {
      bookingId,
      status: booking.status,
      paymentStatus: booking.paymentStatus,
      vendorId: booking.vendorId,
    });

    // Check booking status
    if (booking.status !== "completed") {
      logger.warn("❌ Booking not completed", {
        bookingId,
        status: booking.status,
      });
      return NextResponse.json(
        {
          success: false,
          error: "Reviews can only be submitted for completed appointments",
        },
        { status: 400 },
      );
    }

    // Check payment status
    if (booking.paymentStatus !== "paid") {
      logger.warn("❌ Payment not completed", {
        bookingId,
        paymentStatus: booking.paymentStatus,
      });
      return NextResponse.json(
        {
          success: false,
          error: "Reviews can only be submitted for paid bookings",
        },
        { status: 400 },
      );
    }

    // Check if review already exists
    logger.info("🔍 Checking for existing review", { bookingId });
    const existingReview = await Review.findOne({ bookingId });

    if (existingReview) {
      logger.warn("❌ Review already exists", {
        bookingId,
        existingReviewId: existingReview._id,
      });
      return NextResponse.json(
        {
          success: false,
          error: "You have already reviewed this booking",
        },
        { status: 400 },
      );
    }

    // Start a transaction for atomic updates
    const mongoSession = await mongoose.startSession();
    mongoSession.startTransaction();

    try {
      logger.info("💾 Creating review", {
        bookingId,
        customerId: userId,
        vendorId: booking.vendorId,
        rating,
      });

      // Create the review
      const review = await Review.create(
        [
          {
            bookingId,
            customerId: userId,
            vendorId: booking.vendorId,
            serviceId: booking.serviceId,
            rating,
            reviewText: trimmedReview,
            photos: body.photos || [],
            status: "active",
            isVerifiedBooking: true,
            reviewSource: "post_booking",
          },
        ],
        { session: mongoSession },
      );

      logger.info("✅ Review created", { reviewId: review[0]._id });

      // Update vendor rating atomically
      await Vendor.findByIdAndUpdate(
        booking.vendorId,
        {
          $inc: {
            ratingSum: rating,
            ratingCount: 1,
            totalReviews: 1, // Keep for backward compatibility
          },
        },
        { session: mongoSession },
      );

      logger.info("📊 Vendor rating updated", { vendorId: booking.vendorId });

      // Calculate and update average rating
      const vendor = await Vendor.findById(booking.vendorId).session(
        mongoSession,
      );
      if (
        vendor &&
        vendor.ratingCount !== undefined &&
        vendor.ratingSum !== undefined
      ) {
        vendor.averageRating =
          vendor.ratingCount > 0
            ? parseFloat((vendor.ratingSum / vendor.ratingCount).toFixed(2))
            : 0;
        vendor.rating = vendor.averageRating; // Keep for backward compatibility
        await vendor.save({ session: mongoSession });

        logger.info("✅ Vendor average rating calculated", {
          vendorId: booking.vendorId,
          averageRating: vendor.averageRating,
          ratingCount: vendor.ratingCount,
        });
      }

      await mongoSession.commitTransaction();

      logger.info("✅ Transaction committed successfully");

      // Populate customer info for response
      const populatedReview = await Review.findById(review[0]._id)
        .populate("customerId", "firstName lastName profileImage")
        .lean();

      logger.info("🎉 Review submission SUCCESS", {
        reviewId: review[0]._id,
        bookingId,
        vendorId: booking.vendorId,
        rating,
      });

      // Emit admin real-time event for review posted
      try {
        const User = (await import("../../../models/User")).default;

        const customerData = (await User.findById(userId)
          .select("firstName lastName")
          .lean()) as { firstName?: string; lastName?: string } | null;
        const vendorData = (await User.findById(booking.vendorId)
          .select("businessName firstName lastName")
          .lean()) as {
          businessName?: string;
          firstName?: string;
          lastName?: string;
        } | null;

        adminEvents.emitReviewPosted({
          reviewId: review[0]._id.toString(),
          bookingId: bookingId,
          customerId: userId,
          customerName: customerData
            ? `${customerData.firstName || ""} ${customerData.lastName || ""}`.trim() ||
              "Customer"
            : "Customer",
          vendorId: booking.vendorId.toString(),
          vendorName:
            vendorData?.businessName ||
            (vendorData
              ? `${vendorData.firstName || ""} ${vendorData.lastName || ""}`.trim() ||
                "Vendor"
              : "Vendor"),
          rating: rating,
          reviewText: trimmedReview || "",
          status: "active",
        });
      } catch (eventError) {
        logger.error("Failed to emit review posted event", {
          reviewId: review[0]._id,
          error:
            eventError instanceof Error
              ? eventError.message
              : String(eventError),
        });
        // Don't fail review creation if event emission fails
      }

      return NextResponse.json(
        {
          success: true,
          data: populatedReview,
          message: "Review submitted successfully",
        },
        { status: 201 },
      );
    } catch (error) {
      await mongoSession.abortTransaction();
      throw error;
    } finally {
      mongoSession.endSession();
    }
  } catch (error: any) {
    console.error("Error creating review:", error);
    return NextResponse.json(
      {
        success: false,
        error: process.env.NODE_ENV !== "production" ? (error.message || "Failed to create review") : "Failed to create review",
      },
      { status: 500 },
    );
  }
}

// Export the wrapped POST handler with requireAuth middleware
export const POST = requireAuth(handleCreateReview);

/**
 * GET /api/reviews?vendorId={id}&page={page}&limit={limit}
 * Get reviews for a vendor
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const vendorId = searchParams.get("vendorId");
    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "10");

    if (!vendorId) {
      return NextResponse.json(
        { success: false, error: "Vendor ID is required" },
        { status: 400 },
      );
    }

    await connectDB();

    const skip = (page - 1) * limit;

    // Get reviews with pagination
    const reviews = await Review.find({
      vendorId,
      status: "active",
    })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate("customerId", "firstName lastName profileImage")
      .populate("serviceId", "name")
      .lean();

    // Get total count
    const total = await Review.countDocuments({
      vendorId,
      status: "active",
    });

    // Get vendor rating stats
    const vendor = (await Vendor.findById(vendorId).lean()) as any;

    return NextResponse.json({
      success: true,
      data: {
        reviews,
        pagination: {
          page,
          limit,
          total,
          pages: Math.ceil(total / limit),
        },
        stats: {
          averageRating: vendor?.averageRating || 0,
          totalReviews: vendor?.ratingCount || 0,
        },
      },
    });
  } catch (error: any) {
    console.error("Error fetching reviews:", error);
    return NextResponse.json(
      {
        success: false,
        error: process.env.NODE_ENV !== "production" ? (error.message || "Failed to fetch reviews") : "Failed to fetch reviews",
      },
      { status: 500 },
    );
  }
}
