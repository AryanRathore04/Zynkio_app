import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { requireAuth } from "@/lib/middleware/auth"; // Correct import path based on other files
import { serverLogger as logger } from "@/lib/logger";
import { format } from "date-fns";

export const dynamic = "force-dynamic";

async function rescheduleBookingHandler(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const params = await context.params;
    const bookingId = params.id;
    const currentUser = (request as any).user;

    // Verify user is a vendor or admin
    // Note: Customers might also want to reschedule, but the current task is for Vendor Dashboard.
    if (
      !currentUser ||
      (currentUser.userType !== "vendor" && currentUser.userType !== "admin")
    ) {
      return NextResponse.json(
        { error: "Only vendors can reschedule bookings" },
        { status: 403 },
      );
    }

    const body = await request.json();
    const { date, time } = body;

    if (!date || !time) {
      return NextResponse.json(
        { error: "Date and time are required" },
        { status: 400 },
      );
    }

    await connectDB();
    const Booking = (await import("../../../../../models/Booking")).default;

    // Fetch booking
    const booking = await Booking.findById(bookingId)
      .populate("customerId", "firstName lastName email phone")
      .populate("vendorId", "businessName email")
      .populate("serviceId", "name duration price");

    if (!booking) {
      return NextResponse.json({ error: "Booking not found" }, { status: 404 });
    }

    // Verify ownership
    if (
      currentUser.userType === "vendor" &&
      booking.vendorId._id.toString() !== currentUser.id
    ) {
      return NextResponse.json(
        { error: "You can only reschedule your own bookings" },
        { status: 403 },
      );
    }

    // Validate status
    if (
      booking.status === "cancelled" ||
      booking.status === "completed" ||
      booking.status === "no_show"
    ) {
      return NextResponse.json(
        { error: `Cannot reschedule a ${booking.status} booking` },
        { status: 400 },
      );
    }

    // Parse new datetime
    // Assuming date is YYYY-MM-DD and time is HH:MM
    // Use ISO string with Z suffix to ensure consistent UTC-based parsing
    // regardless of server timezone
    const newDatetime = new Date(`${date}T${time}:00.000Z`);

    if (isNaN(newDatetime.getTime())) {
      return NextResponse.json(
        { error: "Invalid date or time format" },
        { status: 400 },
      );
    }

    // Check if date is in the past
    if (newDatetime < new Date()) {
      return NextResponse.json(
        { error: "Cannot reschedule to a past date" },
        { status: 400 },
      );
    }

    const oldDatetime = booking.datetime;

    // Update booking
    booking.datetime = newDatetime;
    booking.updatedAt = new Date();
    // If status was pending, keep it pending. If confirmed, keep it confirmed.
    // Optionally, if we wanted to re-confirm, we could set it to pending.
    // But usually rescheduling maintains the status if it's just a time change by the vendor.

    await booking.save();

    logger.info("Booking rescheduled", {
      bookingId,
      vendorId: currentUser.id,
      oldDatetime,
      newDatetime,
    });

    // Send notification
    try {
      const { NotificationService } =
        await import("@/lib/notification-service");

      const customer = booking.customerId;
      const vendor = booking.vendorId;
      const service = booking.serviceId;

      const formattedDate = format(newDatetime, "EEEE, MMMM d, yyyy");
      const formattedTime = format(newDatetime, "h:mm a");

      await NotificationService.createNotification({
        recipientId: customer._id.toString(),
        type: "booking_rescheduled",
        title: "Booking Rescheduled",
        message: `Your booking for ${service.name} at ${vendor.businessName || vendor.email} has been rescheduled to ${formattedDate} at ${formattedTime}.`,
        channels: ["email", "in_app"],
        emailSubject: "Booking Rescheduled - Zynkio",
        data: {
          bookingId: booking._id.toString(),
          serviceName: service.name,
          vendorName: vendor.businessName || vendor.email,
          oldDatetime: oldDatetime,
          newDatetime: newDatetime,
          bookingDate: formattedDate,
          bookingTime: formattedTime,
          url: `${process.env.NEXT_PUBLIC_APP_URL}/bookings/${booking._id}`,
        },
      });

      logger.info("Reschedule notification sent", { bookingId });
    } catch (error) {
      logger.error("Failed to send reschedule notification", {
        bookingId,
        error: error instanceof Error ? error.message : String(error),
      });
      // Don't fail the request if notification fails
    }

    return NextResponse.json({
      success: true,
      message: "Booking rescheduled successfully",
      booking: {
        id: booking._id.toString(),
        datetime: booking.datetime,
        date: date,
        time: time,
      },
    });
  } catch (error) {
    logger.error("Reschedule booking error:", {
      error: error instanceof Error ? error.message : String(error),
    });
    return NextResponse.json(
      { error: "Failed to reschedule booking" },
      { status: 500 },
    );
  }
}

export const PATCH = requireAuth(rescheduleBookingHandler);
