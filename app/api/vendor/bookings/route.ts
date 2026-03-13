import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { serverLogger as logger } from "@/lib/logger";
import { requireAuth } from "@/lib/middleware/auth";

export const dynamic = "force-dynamic";

async function getVendorBookingsHandler(request: NextRequest) {
  const currentUser = (request as any).user;

  // Verify user is a vendor
  if (!currentUser || currentUser.userType !== "vendor") {
    logger.warn("Non-vendor attempted to access vendor bookings", {
      userId: currentUser?.id,
      userType: currentUser?.userType,
    });
    return NextResponse.json(
      { error: "Only vendors can access this endpoint" },
      { status: 403 },
    );
  }

  // Use authenticated user's ID instead of query parameter to prevent unauthorized access
  const vendorId = currentUser.id;
  const { searchParams } = new URL(request.url);
  const status = searchParams.get("status");

  // Handle test scenarios (only in development)
  if (
    process.env.NODE_ENV === "development" &&
    (vendorId === "test" || vendorId.startsWith("test-"))
  ) {
    // PRIVACY: No customer contact info in test data
    const testBookings = [
      {
        id: "booking-1",
        customerName: "John Doe",
        // customerEmail: REMOVED for privacy
        // customerPhone: REMOVED for privacy
        serviceName: "Relaxing Massage",
        servicePrice: 2500,
        bookingDate: new Date(),
        bookingTime: "14:00",
        status: "pending",
        vendorId: vendorId,
        createdAt: new Date().toISOString(),
      },
      {
        id: "booking-2",
        customerName: "Jane Smith",
        // customerEmail: REMOVED for privacy
        // customerPhone: REMOVED for privacy
        serviceName: "Facial Treatment",
        servicePrice: 1800,
        bookingDate: new Date(),
        bookingTime: "16:00",
        status: "confirmed",
        vendorId: vendorId,
        createdAt: new Date().toISOString(),
      },
    ];

    let filteredBookings = testBookings;
    if (status) {
      filteredBookings = testBookings.filter((b: any) => b.status === status);
    }

    return NextResponse.json(filteredBookings);
  }

  try {
    await connectDB();
    const Booking = (await import("../../../../models/Booking")).default;

    // Build query filter - use vendorId from authenticated user
    const filter: any = { vendorId: vendorId };
    if (status) {
      filter.status = status;
    }

    logger.info("Fetching vendor bookings", {
      vendorId,
      status: status || "all",
    });

    const bookings = await Booking.find(filter).sort({ datetime: 1 }).lean(); // Sort by booking datetime ascending (upcoming first)

    // Batch-fetch customer and service data to avoid N+1 queries
    const Customer = (await import("../../../../models/Customer")).default;
    const Service = (await import("../../../../models/Service")).default;

    const customerIds = [...new Set(bookings.map((b: any) => b.customerId?.toString()).filter(Boolean))];
    const serviceIds = [...new Set(bookings.map((b: any) => b.serviceId?.toString()).filter(Boolean))];

    const Staff = (await import("../../../../models/Staff")).default;

    const staffIds = [...new Set(bookings.map((b: any) => b.staffId?.toString()).filter(Boolean))];

    const [customers, services, staffMembers] = await Promise.all([
      Customer.find({ _id: { $in: customerIds } }).select("firstName lastName").lean(),
      Service.find({ _id: { $in: serviceIds } }).select("name price category duration").lean(),
      staffIds.length > 0
        ? Staff.find({ _id: { $in: staffIds } }).select("firstName lastName").lean()
        : Promise.resolve([]),
    ]);

    const customerMap = new Map(customers.map((c: any) => [c._id.toString(), c]));
    const serviceMap = new Map(services.map((s: any) => [s._id.toString(), s]));
    const staffMap = new Map((staffMembers as any[]).map((s: any) => [s._id.toString(), s]));

    const formattedBookings = bookings.map((booking: any) => {
        // Extract date and time from datetime field
        const bookingDateTime = new Date(booking.datetime);
        const bookingDate = bookingDateTime.toISOString().split("T")[0]; // YYYY-MM-DD
        const bookingTime = bookingDateTime.toTimeString().slice(0, 5); // HH:MM

        // Look up customer from batch-fetched map
        const customer = booking.customerId ? customerMap.get(booking.customerId.toString()) : null;
        const customerName = customer ? `${customer.firstName} ${customer.lastName}` : "Unknown Customer";

        // Look up service from batch-fetched map
        const service = booking.serviceId ? serviceMap.get(booking.serviceId.toString()) : null;
        const serviceName = service ? service.name : "Unknown Service";
        const servicePrice = booking.totalPrice || (service ? service.price : 0);

        // Look up assigned staff from batch-fetched map
        const staff = booking.staffId ? staffMap.get(booking.staffId.toString()) : null;
        const staffName = staff ? `${staff.firstName} ${staff.lastName}` : undefined;

        // PRIVACY: Return only non-sensitive customer information
        return {
          id: booking._id.toString(),
          customerName,
          // customerEmail: REMOVED for privacy
          // customerPhone: REMOVED for privacy
          serviceName,
          serviceId: booking.serviceId?.toString(),
          servicePrice,
          bookingDate: bookingDate,
          bookingTime: bookingTime,
          datetime: booking.datetime, // Include original datetime for reference
          status: booking.status,
          paymentStatus: booking.paymentStatus || "pending",
          vendorId: booking.vendorId.toString(),
          staffId: booking.staffId?.toString() || undefined,
          staffName,
          customerGender: booking.customerGender || undefined,
          createdAt: booking.createdAt,
          updatedAt: booking.updatedAt,
        };
    });

    return NextResponse.json(formattedBookings);
  } catch (error) {
    logger.error("Vendor bookings fetch error:", {
      error: error instanceof Error ? error.message : String(error),
      vendorId: (request as any).user?.id,
    });
    return NextResponse.json({ error: "Database error" }, { status: 500 });
  }
}

export const GET = requireAuth(getVendorBookingsHandler);

async function updateBookingStatusHandler(request: NextRequest) {
  const currentUser = (request as any).user;

  // Verify user is a vendor
  if (!currentUser || currentUser.userType !== "vendor") {
    return NextResponse.json(
      { error: "Only vendors can update booking status" },
      { status: 403 },
    );
  }

  try {
    const body = await request.json();
    const { id, status } = body || {};

    if (!id || !status) {
      return NextResponse.json(
        { error: "id and status required" },
        { status: 400 },
      );
    }

    // Validate status transitions
    const validStatuses = [
      "pending",
      "confirmed",
      "completed",
      "cancelled",
      "no_show",
    ];
    if (!validStatuses.includes(status)) {
      return NextResponse.json(
        {
          error: `Invalid status. Must be one of: ${validStatuses.join(", ")}`,
        },
        { status: 400 },
      );
    }

    await connectDB();
    const Booking = (await import("../../../../models/Booking")).default;

    // Find booking and verify it belongs to this vendor
    const booking = await Booking.findById(id);
    if (!booking) {
      return NextResponse.json({ error: "Booking not found" }, { status: 404 });
    }

    if (booking.vendorId.toString() !== currentUser.id) {
      logger.warn("Vendor attempted to update another vendor's booking", {
        vendorId: currentUser.id,
        bookingId: id,
        bookingVendorId: booking.vendorId.toString(),
      });
      return NextResponse.json(
        { error: "You can only update your own bookings" },
        { status: 403 },
      );
    }

    // Enforce status workflow
    const currentStatus = booking.status;
    const validTransitions: Record<string, string[]> = {
      pending: ["confirmed", "cancelled"],
      confirmed: ["completed", "cancelled", "no_show"],
      completed: [], // Final state
      cancelled: ["confirmed"], // Allow reinstatement to confirmed
      no_show: [], // Final state
    };

    if (!validTransitions[currentStatus]?.includes(status)) {
      return NextResponse.json(
        { error: `Cannot change status from ${currentStatus} to ${status}` },
        { status: 400 },
      );
    }

    // Update booking
    const updateData: any = {
      status,
      updatedAt: new Date(),
    };

    // Set completedAt timestamp when marking as completed for accurate revenue tracking
    if (status === "completed") {
      updateData.completedAt = new Date();
    }

    await Booking.findByIdAndUpdate(id, updateData);

    logger.info("Booking status updated", {
      bookingId: id,
      vendorId: currentUser.id,
      oldStatus: currentStatus,
      newStatus: status,
    });

    // Send status update notification to customer
    try {
      const { NotificationService } =
        await import("../../../../lib/notification-service");
      await NotificationService.sendBookingStatusUpdate(
        id,
        currentStatus,
        status,
      );

      logger.info("Status update notification sent", {
        bookingId: id,
        oldStatus: currentStatus,
        newStatus: status,
      });
    } catch (notificationError) {
      logger.error("Failed to send status update notification", {
        error:
          notificationError instanceof Error
            ? notificationError.message
            : String(notificationError),
        bookingId: id,
      });
      // Don't throw - status update is still successful
    }

    // CRITICAL: Send review reminder if booking is completed AND payment is successful
    if (status === "completed") {
      try {
        // Re-fetch booking to get latest payment status
        const updatedBooking = await Booking.findById(id).populate(
          "vendorId",
          "businessName",
        );

        if (updatedBooking && updatedBooking.paymentStatus === "paid") {
          const { NotificationService } =
            await import("../../../../lib/notification-service");

          // CRITICAL FIX: Use customerId, not userId
          await NotificationService.sendReviewReminder(
            updatedBooking._id.toString(),
            updatedBooking.customerId.toString(), // Changed from userId
            updatedBooking.vendorId.businessName || "the salon",
          );

          logger.info("✅ Review reminder sent", {
            bookingId: id,
            customerId: updatedBooking.customerId.toString(),
            vendorName: updatedBooking.vendorId.businessName,
          });
        } else {
          logger.info("Review reminder skipped - payment not completed", {
            bookingId: id,
            paymentStatus: updatedBooking?.paymentStatus,
          });
        }
      } catch (reviewReminderError) {
        logger.error("Failed to send review reminder", {
          error:
            reviewReminderError instanceof Error
              ? reviewReminderError.message
              : String(reviewReminderError),
          bookingId: id,
        });
        // Don't throw - booking update is still successful
      }
    }

    return NextResponse.json({ ok: true, status });
  } catch (error) {
    logger.error("Update booking error:", {
      error: error instanceof Error ? error.message : String(error),
      vendorId: (request as any).user?.id,
    });
    return NextResponse.json(
      { error: "Failed to update booking" },
      { status: 500 },
    );
  }
}

export const PUT = requireAuth(updateBookingStatusHandler);
