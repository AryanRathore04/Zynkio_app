import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { requireAuth } from "@/lib/middleware";
import type { AuthenticatedRequest } from "@/lib/middleware/auth";
import { validateInput, sanitizeObject } from "@/lib/validation";
import { z } from "zod";
import { serverLogger as logger } from "@/lib/logger";
import { apiErrorFromThrown } from "@/lib/errors";
import { NotificationService } from "@/lib/notification-service";
import { CouponService } from "@/lib/coupon-service";
import { adminEvents } from "@/lib/events/admin-events";
import mongoose from "mongoose";
import type { IService } from "../../../models/Service";
import type { IUser } from "../../../models/User";
import type { IBooking } from "../../../models/Booking";

// Booking schema — no staff dependency
const enhancedBookingSchema = z.object({
  serviceId: z.string().min(1, "Service ID is required"),
  datetime: z
    .string()
    .datetime("Invalid datetime format")
    .refine(
      (dateStr) => {
        const bookingDate = new Date(dateStr);
        const now = new Date();
        // Allow bookings that are at most 5 minutes in the past (to account for timezone/processing delays)
        const fiveMinutesAgo = new Date(now.getTime() - 5 * 60 * 1000);
        return bookingDate > fiveMinutesAgo;
      },
      {
        message: "Booking datetime must be in the future",
      },
    ),
  notes: z.string().max(500).optional(),
  customerGender: z.enum(["male", "female", "other"]).optional(),
  couponId: z.string().optional(), // Coupon ID if applied
  couponCode: z.string().optional(), // Coupon code if applied
  discountAmount: z.number().optional(), // Discount amount in rupees (server re-validates)
});

type LeanService = Partial<IService> & { vendor?: Partial<IUser> | string };

export const dynamic = "force-dynamic";

async function getBookingsHandler(request: AuthenticatedRequest) {
  try {
    // User is guaranteed to exist by requireAuth middleware
    const currentUser = request.user;

    // PRODUCTION DEBUG: Log user details
    console.warn("[BOOKINGS GET] Request received:", {
      hasUser: !!currentUser,
      userId: currentUser?.id,
      userType: currentUser?.userType,
    });

    // Defensive check (should never happen if middleware works correctly)
    if (!currentUser || !currentUser.id) {
      console.error("[BOOKINGS GET] User object missing or invalid:", {
        hasUser: !!currentUser,
        hasId: currentUser?.id,
      });
      return NextResponse.json(
        {
          error: "Authentication required",
          message: "Authentication required",
          code: "UNAUTHORIZED",
          timestamp: new Date().toISOString(),
        },
        { status: 401 },
      );
    }

    console.warn("[BOOKINGS GET] Fetching bookings for user:", {
      userId: currentUser.id,
      userType: currentUser.userType,
    });

    // Connect to database
    try {
      await connectDB();
    } catch (dbError) {
      logger.error("Database connection failed", { error: dbError });
      return NextResponse.json(
        {
          error: "Service temporarily unavailable",
          code: "DATABASE_CONNECTION_ERROR",
          timestamp: new Date().toISOString(),
        },
        { status: 503 },
      );
    }

    // CRITICAL: Import ALL models used in populate() for serverless (Vercel)
    // Each serverless function must explicitly register models - cannot rely on side effects
    const Booking = (await import("../../../models/Booking")).default;
    const Service = (await import("../../../models/Service")).default; // Required for populate("serviceId")
    const User = (await import("../../../models/User")).default; // Required for populate("vendorId", "customerId")
    const Vendor = (await import("../../../models/Vendor")).default; // Required for populate("vendorId")
    const Customer = (await import("../../../models/Customer")).default; // Required for populate("customerId")

    console.warn("[BOOKINGS GET] Models loaded successfully");

    // Build query based on user type
    const query: any = {};
    if (currentUser.userType === "vendor") {
      query.vendorId = currentUser.id;
    } else {
      query.customerId = currentUser.id;
    }

    // Pagination support (defaults: page 1, limit 20, max 50)
    const url = new URL(request.url);
    const page = Math.max(1, parseInt(url.searchParams.get("page") || "1"));
    const limit = Math.min(50, Math.max(1, parseInt(url.searchParams.get("limit") || "20")));
    const skip = (page - 1) * limit;

    // Optional status filter
    const statusFilter = url.searchParams.get("status");
    if (statusFilter && ["pending", "confirmed", "completed", "cancelled"].includes(statusFilter)) {
      query.status = statusFilter;
    }

    // Get total count for pagination metadata
    const totalCount = await Booking.countDocuments(query);

    // Fetch bookings with populated fields
    // PRIVACY: Vendor contact info (email, phone) is NOT included in populate
    // Only business name and address are exposed to customers
    const bookings = await Booking.find(query)
      .populate("serviceId", "name price duration")
      .populate("vendorId", "businessName businessAddress") // PRIVACY: No email or phone
      .populate("customerId", "firstName lastName email")
      .sort({ datetime: -1 })
      .skip(skip)
      .limit(limit)
      .lean();

    logger.info("Bookings fetched successfully", {
      userId: currentUser.id,
      userType: currentUser.userType,
      count: bookings.length,
    });

    return NextResponse.json({
      success: true,
      data: {
        bookings,
        count: bookings.length,
        pagination: {
          page,
          limit,
          totalCount,
          totalPages: Math.ceil(totalCount / limit),
        },
      },
    });
  } catch (error) {
    console.error("[BOOKINGS GET] Unexpected error:", {
      errorType: (error as any)?.constructor?.name,
      errorMessage: error instanceof Error ? error.message : String(error),
      errorStack: error instanceof Error ? error.stack : undefined,
    });
    logger.error("Fetch bookings error:", {
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
    });
    return apiErrorFromThrown(error, "/api/bookings");
  }
}

async function createBookingHandler(request: AuthenticatedRequest) {
  let session: mongoose.ClientSession | null = null;

  try {
    const raw = await request.text();
    let body: any = {};
    try {
      body = raw ? JSON.parse(raw) : {};
    } catch {
      return NextResponse.json(
        {
          error: "Invalid JSON body",
          code: "INVALID_JSON",
          timestamp: new Date().toISOString(),
        },
        { status: 400 },
      );
    }

    const sanitized = sanitizeObject(body);
    const validation = validateInput(enhancedBookingSchema, sanitized);
    if (!validation.success) {
      logger.warn("Validation failed", {
        error: validation.error,
        receivedData: Object.keys(sanitized),
        datetime: sanitized.datetime,
        now: new Date().toISOString(),
      });
      return NextResponse.json(
        {
          error: "Invalid input",
          message: validation.error,
          code: "VALIDATION_ERROR",
          timestamp: new Date().toISOString(),
        },
        { status: 400 },
      );
    }

    const {
      serviceId,
      datetime,
      notes,
      customerGender,
      couponId,
      couponCode,
      discountAmount,
    } = validation.data;

    // User is guaranteed to exist by requireAuth middleware
    const currentUser = request.user;

    logger.info("Creating booking", {
      serviceId,
      datetime,
      customerGender,
      couponId,
      couponCode,
      discountAmount,
      customerId: currentUser.id,
    });

    // Connect to database with error handling
    try {
      await connectDB();
    } catch (dbError) {
      logger.error("Database connection failed", { error: dbError });
      return NextResponse.json(
        {
          error: "Service temporarily unavailable",
          code: "DATABASE_CONNECTION_ERROR",
          timestamp: new Date().toISOString(),
        },
        { status: 503 },
      );
    }

    const Service = (await import("../../../models/Service")).default;
    const Booking = (await import("../../../models/Booking")).default;
    const Vendor = (await import("../../../models/Vendor")).default;
    const User = (await import("../../../models/User")).default; // Required for Service.populate("vendor")

    // Start MongoDB transaction for atomic operations
    session = await mongoose.startSession();
    session.startTransaction();

    try {
      // Verify service exists and get vendor ID from service (not from client!)
      const service = (await Service.findById(serviceId)
        .populate("vendor")
        .session(session)
        .lean()) as LeanService | null;

      if (!service) {
        await session.abortTransaction();
        return NextResponse.json(
          {
            error: "Service not found",
            code: "SERVICE_NOT_FOUND",
            timestamp: new Date().toISOString(),
          },
          { status: 404 },
        );
      }

      // SECURITY: Derive vendorId from service, not from client request
      const serviceVendorId =
        (service.vendorId as unknown as string) ||
        (typeof service.vendor === "string"
          ? service.vendor
          : (service.vendor as Partial<IUser> | undefined)?._id?.toString() ||
            (service.vendor as Partial<IUser> | undefined)?.toString());

      if (!serviceVendorId) {
        await session.abortTransaction();
        return NextResponse.json(
          {
            error: "Service vendor information is missing",
            code: "INVALID_SERVICE_DATA",
            timestamp: new Date().toISOString(),
          },
          { status: 400 },
        );
      }

      const vendorId = serviceVendorId;

      // Verify vendor exists and is active
      const vendor = (await Vendor.findById(vendorId)
        .select("-password")
        .session(session)
        .lean()) as Partial<IUser> | null;
      if (!vendor) {
        await session.abortTransaction();
        return NextResponse.json(
          {
            error: "Vendor not found",
            code: "VENDOR_NOT_FOUND",
            timestamp: new Date().toISOString(),
          },
          { status: 404 },
        );
      }

      logger.info("Vendor status check", {
        vendorId,
        vendorStatus: vendor.status,
        vendorUserType: vendor.userType,
        isActive: vendor.status === "active",
      });

      // Only reject if vendor is explicitly suspended or rejected
      // Allow bookings for vendors with status: active, approved, pending_approval, or undefined
      if (vendor.status === "suspended" || vendor.status === "rejected") {
        await session.abortTransaction();
        return NextResponse.json(
          {
            error: "Vendor is not currently accepting bookings",
            code: "VENDOR_INACTIVE",
            timestamp: new Date().toISOString(),
          },
          { status: 400 },
        );
      }

      // ============================================================
      // AVAILABILITY: No staff dependency. Check vendor hours & conflicts.
      // ============================================================
      const bookingDate = new Date(datetime);
      const serviceDuration = service.duration || 60;

      // ============================================================
      // SECURITY: Time slot conflict detection within transaction
      // Prevents two customers from booking the same time slot simultaneously.
      // Uses the MongoDB session to ensure atomicity — the conflict check
      // and booking creation happen as one atomic unit.
      // ============================================================
      const bookingEndTime = new Date(bookingDate.getTime() + serviceDuration * 60 * 1000);

      const conflictingBookings = await Booking.countDocuments({
        vendorId,
        status: { $in: ["pending", "confirmed"] },
        datetime: { $lt: bookingEndTime },
        $expr: {
          $gt: [
            { $add: ["$datetime", { $multiply: ["$duration", 60000] }] },
            bookingDate,
          ],
        },
      }).session(session);

      if (conflictingBookings > 0) {
          logger.warn("Time slot conflict detected", {
            vendorId,
            serviceId,
            datetime,
            conflictingBookings,
          });
          await session.abortTransaction();
          return NextResponse.json(
            {
              error: "This time slot is fully booked. Please choose a different time.",
              code: "TIME_SLOT_CONFLICT",
              timestamp: new Date().toISOString(),
            },
            { status: 409 },
          );
      }

      // Create booking atomically within transaction
      const displayPrice = typeof service.displayPrice === "number" ? service.displayPrice : (typeof service.price === "number" ? service.price : 0);
      const basePrice = typeof service.price === "number" ? service.price : 0;

      // SECURITY: Server-side coupon re-validation — never trust client-sent discountAmount
      let validatedDiscountAmount = 0;
      let couponType: "vendor" | "platform" | undefined;
      if (couponCode) {
        try {
          const couponValidation = await CouponService.validateCoupon(
            couponCode,
            currentUser.id,
            {
              vendorId,
              serviceId,
              datetime: new Date(datetime),
              totalPrice: displayPrice,
              service: service.category
                ? { category: service.category as string }
                : undefined,
            },
          );

          if (couponValidation.valid && couponValidation.discountAmount) {
            validatedDiscountAmount = couponValidation.discountAmount;
            // Determine coupon type
            couponType = couponValidation.coupon?.vendorId ? "vendor" : "platform";
            logger.info("Server-side coupon validation passed", {
              couponCode,
              clientDiscount: discountAmount,
              serverDiscount: validatedDiscountAmount,
              couponType,
              matched: discountAmount === validatedDiscountAmount,
            });
          } else {
            logger.warn("Server-side coupon validation failed", {
              couponCode,
              reason: couponValidation.reason,
              clientDiscount: discountAmount,
            });
            // Reject the booking if coupon was claimed but is invalid
            await session.abortTransaction();
            return NextResponse.json(
              {
                error: couponValidation.reason || "Invalid coupon",
                code: "INVALID_COUPON",
                timestamp: new Date().toISOString(),
              },
              { status: 400 },
            );
          }
        } catch (couponError) {
          logger.error("Coupon validation error during booking", {
            couponCode,
            error:
              couponError instanceof Error
                ? couponError.message
                : String(couponError),
          });
          // On validation error, proceed without discount for safety
          validatedDiscountAmount = 0;
        }
      }

      // ============================================================
      // PRICING CALCULATION (using new GST-aware pricing engine)
      // ============================================================
      const { commissionService } = await import("@/lib/commission-service");

      // Get vendor-specific commission rate
      let vendorCommissionRate = commissionService.getDefaultCommissionRate();
      try {
        vendorCommissionRate = await commissionService.getVendorCommissionRate(vendorId);
      } catch (e) {
        logger.warn("Failed to get vendor commission rate, using default", { vendorId });
      }

      const pricing = commissionService.calculateFullPricingWithFixedDiscount(
        displayPrice,
        validatedDiscountAmount,
        vendorCommissionRate,
        basePrice,
      );

      const bookingData: Partial<IBooking> = {
        customerId: currentUser.id,
        vendorId,
        serviceId,
        duration: serviceDuration,
        datetime: new Date(datetime),
        status: "pending",
        totalPrice: pricing.customerPayable,
        originalPrice: pricing.displayPrice,
        platformFee: 0, // Replaced by commission model
        notes: notes || undefined,
        paymentStatus: "pending",
        reminderSent: false,
        couponId: couponId || undefined,
        couponCode: couponCode || undefined,
        couponType: couponType,
        discountAmount: pricing.discountAmount || undefined,
        discountPercent: pricing.discountPercent || undefined,
        // GST & Commission fields (server-calculated, immutable)
        gstRate: pricing.gstRate,
        gstAmount: pricing.gstAmount,
        discountedPrice: pricing.discountedPrice,
        customerPayable: pricing.customerPayable,
        commissionRate: pricing.commissionRate,
        commissionAmount: pricing.commissionAmount,
        commissionGst: pricing.commissionGst,
        totalPlatformDeduction: pricing.totalPlatformDeduction,
        vendorPayout: pricing.vendorPayout,
        // Customer gender preference
        customerGender: customerGender || undefined,
        // Track if this is a home-service booking
        isHomeService: !!(service as LeanService).homeServiceAvailable,
      };

      const [booking] = await Booking.create([bookingData], { session });

      // Apply coupon if used (within transaction for atomicity)
      if (couponCode && validatedDiscountAmount) {
        try {
          const couponResult = await CouponService.applyCoupon(
            couponCode,
            currentUser.id,
            booking._id.toString(),
            validatedDiscountAmount,
            session, // SECURITY: Pass session for transaction isolation
          );

          if (!couponResult.success) {
            logger.warn("Failed to apply coupon — aborting booking", {
              bookingId: booking._id,
              couponCode,
              error: couponResult.error,
            });
            // SECURITY: Abort the transaction — don't create a discounted booking
            // if the coupon couldn't be atomically applied
            await session.abortTransaction();
            return NextResponse.json(
              {
                error: couponResult.error || "Failed to apply coupon",
                code: "COUPON_APPLICATION_FAILED",
                timestamp: new Date().toISOString(),
              },
              { status: 400 },
            );
          } else {
            logger.info("Coupon applied successfully", {
              bookingId: booking._id,
              couponCode,
              discountAmount: validatedDiscountAmount,
            });
          }
        } catch (couponError) {
          logger.error("Error applying coupon — aborting booking", {
            bookingId: booking._id,
            couponCode,
            error:
              couponError instanceof Error
                ? couponError.message
                : String(couponError),
          });
          // SECURITY: Abort transaction on coupon error to prevent discounted
          // bookings without proper coupon deduction
          await session.abortTransaction();
          return NextResponse.json(
            {
              error: "Failed to apply coupon",
              code: "COUPON_APPLICATION_ERROR",
              timestamp: new Date().toISOString(),
            },
            { status: 500 },
          );
        }
      }

      // Commit transaction
      await session.commitTransaction();

      logger.info("Booking created successfully", {
        bookingId: booking._id,
        customerId: currentUser.id,
        vendorId,
        serviceId,
        datetime,
        displayPrice: pricing.displayPrice,
        discountAmount: pricing.discountAmount,
        gstAmount: pricing.gstAmount,
        customerPayable: pricing.customerPayable,
        commissionAmount: pricing.commissionAmount,
        vendorPayout: pricing.vendorPayout,
        couponApplied: !!couponCode,
        couponType,
      });

      // Send booking confirmation notifications (outside transaction)
      try {
        await NotificationService.sendBookingConfirmation(
          booking._id.toString(),
        );
      } catch (notificationError) {
        logger.error("Failed to send booking confirmation notifications", {
          bookingId: booking._id,
          error:
            notificationError instanceof Error
              ? notificationError.message
              : String(notificationError),
        });
        // Don't fail the booking creation if notifications fail
      }

      // Emit admin real-time event
      try {
        const customerData = (await User.findById(currentUser.id)
          .select("firstName lastName")
          .lean()) as { firstName?: string; lastName?: string } | null;
        const vendorData = (await Vendor.findById(vendorId)
          .select("businessName firstName lastName")
          .lean()) as {
          businessName?: string;
          firstName?: string;
          lastName?: string;
        } | null;

        adminEvents.emitBookingCreated({
          bookingId: booking._id.toString(),
          customerId: currentUser.id,
          customerName: customerData
            ? `${customerData.firstName || ""} ${customerData.lastName || ""}`.trim() ||
              "Customer"
            : "Customer",
          vendorId: vendorId,
          vendorName:
            vendorData?.businessName ||
            (vendorData
              ? `${vendorData.firstName || ""} ${vendorData.lastName || ""}`.trim() ||
                "Vendor"
              : "Vendor"),
          serviceId: serviceId,
          serviceName: service.name || "Service",
          amount: pricing.customerPayable,
          datetime: datetime,
          status: "pending",
          paymentStatus: "pending",
        });
      } catch (eventError) {
        logger.error("Failed to emit booking created event", {
          bookingId: booking._id,
          error:
            eventError instanceof Error
              ? eventError.message
              : String(eventError),
        });
        // Don't fail booking creation if event emission fails
      }

      return NextResponse.json(
        {
          id: booking._id.toString(),
          success: true,
          booking: {
            id: booking._id.toString(),
            datetime: booking.datetime,
            status: booking.status,
            totalPrice: booking.totalPrice,
            customerPayable: pricing.customerPayable,
            gstAmount: pricing.gstAmount,
            vendorPayout: pricing.vendorPayout,
          },
        },
        { status: 201 },
      );
    } catch (transactionError) {
      // Rollback transaction on any error
      if (session && session.inTransaction()) {
        await session.abortTransaction();
      }
      throw transactionError;
    }
  } catch (error) {
    console.error("[BOOKINGS POST] Create booking error:", {
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
    });
    logger.error("Create booking error:", {
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
    });
    return apiErrorFromThrown(error, "/api/bookings");
  } finally {
    // Always end session
    if (session) {
      session.endSession();
    }
  }
}

export const GET = requireAuth(getBookingsHandler as any);
export const POST = requireAuth(createBookingHandler as any);
