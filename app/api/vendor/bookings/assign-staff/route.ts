import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { serverLogger as logger } from "@/lib/logger";
import { requireAuth } from "@/lib/middleware/auth";
import { z } from "zod";
import { sanitizeAndValidate } from "@/lib/validation";
import mongoose from "mongoose";

export const dynamic = "force-dynamic";

const assignStaffSchema = z.object({
  bookingId: z.string().min(1, "Booking ID is required"),
  staffId: z.string().min(1, "Staff ID is required"),
});

/**
 * POST /api/vendor/bookings/assign-staff
 * Allows vendor to assign a staff member to a booking post-creation
 */
async function assignStaffHandler(request: NextRequest) {
  const currentUser = (request as any).user;

  // Verify user is a vendor
  if (!currentUser || currentUser.userType !== "vendor") {
    return NextResponse.json(
      { error: "Only vendors can assign staff to bookings" },
      { status: 403 },
    );
  }

  try {
    const rawBody = await request.text();
    const bodyData = rawBody ? JSON.parse(rawBody) : {};

    const validation = sanitizeAndValidate(assignStaffSchema, bodyData);
    if (!validation.success) {
      return NextResponse.json(
        { error: validation.error, code: "VALIDATION_ERROR" },
        { status: 400 },
      );
    }

    const { bookingId, staffId } = validation.data;
    const vendorId = currentUser.id;

    await connectDB();

    const Booking = (await import("@/models/Booking")).default;
    const Staff = (await import("@/models/Staff")).default;

    // Verify the booking belongs to this vendor
    const booking = await Booking.findById(bookingId);
    if (!booking) {
      return NextResponse.json(
        { error: "Booking not found", code: "NOT_FOUND" },
        { status: 404 },
      );
    }

    if (booking.vendorId.toString() !== vendorId) {
      return NextResponse.json(
        { error: "You can only assign staff to your own bookings", code: "FORBIDDEN" },
        { status: 403 },
      );
    }

    // Verify booking is in an assignable state
    if (booking.status === "cancelled" || booking.status === "completed") {
      return NextResponse.json(
        {
          error: `Cannot assign staff to a ${booking.status} booking`,
          code: "INVALID_STATE",
        },
        { status: 400 },
      );
    }

    // Verify the staff member exists, belongs to vendor, and is active
    const staff = await Staff.findById(staffId);
    if (!staff) {
      return NextResponse.json(
        { error: "Staff member not found", code: "STAFF_NOT_FOUND" },
        { status: 404 },
      );
    }

    if (staff.vendorId.toString() !== vendorId) {
      return NextResponse.json(
        { error: "Staff member does not belong to your business", code: "FORBIDDEN" },
        { status: 403 },
      );
    }

    if (!staff.isActive) {
      return NextResponse.json(
        { error: "Staff member is currently inactive", code: "STAFF_INACTIVE" },
        { status: 400 },
      );
    }

    // Check if staff can perform this service (if services are restricted)
    if (staff.services && staff.services.length > 0) {
      const serviceIdStr = booking.serviceId.toString();
      const canPerform = staff.services.some(
        (s: any) => s.toString() === serviceIdStr,
      );
      if (!canPerform) {
        return NextResponse.json(
          {
            error: "This staff member is not qualified for this service",
            code: "STAFF_INELIGIBLE",
          },
          { status: 400 },
        );
      }
    }

    // Check for conflicting bookings for this staff at the same time
    const bookingDuration = booking.duration || 60;
    const bookingStart = new Date(booking.datetime);
    const bookingEnd = new Date(bookingStart.getTime() + bookingDuration * 60000);

    // Find all active bookings for this staff in a wide window, then check overlap in code
    // This avoids the bug where using only the current booking's duration misses
    // longer existing bookings that overlap from an earlier start time.
    const MAX_SERVICE_DURATION_MINS = 480; // 8 hours max possible service
    const candidateBookings = await Booking.find({
      _id: { $ne: new mongoose.Types.ObjectId(bookingId) },
      staffId: staffId,
      status: { $in: ["pending", "confirmed"] },
      datetime: {
        $lt: bookingEnd,
        $gte: new Date(bookingStart.getTime() - MAX_SERVICE_DURATION_MINS * 60000),
      },
    });

    // Check actual overlap: existing booking's [start, start+duration) overlaps [bookingStart, bookingEnd)
    const conflictingBooking = candidateBookings.find((existing: any) => {
      const existingStart = new Date(existing.datetime).getTime();
      const existingEnd = existingStart + (existing.duration || 60) * 60000;
      return existingStart < bookingEnd.getTime() && existingEnd > bookingStart.getTime();
    });

    if (conflictingBooking) {
      return NextResponse.json(
        {
          error: "Staff member has a conflicting booking at this time",
          code: "STAFF_CONFLICT",
          conflictingBookingId: conflictingBooking._id,
        },
        { status: 409 },
      );
    }

    // Assign the staff
    const updatedBooking = await Booking.findByIdAndUpdate(
      bookingId,
      {
        staffId: staffId,
        staffAssignedAt: new Date(),
        staffAssignedBy: vendorId,
      },
      { new: true },
    )
      .populate("staffId", "firstName lastName")
      .populate("serviceId", "name");

    logger.info("Staff assigned to booking", {
      bookingId,
      staffId,
      vendorId,
      staffName: `${staff.firstName} ${staff.lastName}`,
      bookingDatetime: booking.datetime,
    });

    return NextResponse.json({
      success: true,
      message: "Staff assigned successfully",
      booking: {
        id: updatedBooking!._id.toString(),
        staffId: updatedBooking!.staffId,
        staffAssignedAt: updatedBooking!.staffAssignedAt,
        status: updatedBooking!.status,
      },
    });
  } catch (error) {
    logger.error("Failed to assign staff to booking", {
      error: error instanceof Error ? error.message : String(error),
      userId: currentUser.id,
    });

    return NextResponse.json(
      {
        error: "Failed to assign staff",
        code: "INTERNAL_ERROR",
        timestamp: new Date().toISOString(),
      },
      { status: 500 },
    );
  }
}

export const POST = requireAuth(assignStaffHandler);
