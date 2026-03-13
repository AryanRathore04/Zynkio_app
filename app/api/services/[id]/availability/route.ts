import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { serverLogger as logger } from "@/lib/logger";
import {
  getVendorAvailabilityConfig,
  getWorkingHoursForDay,
  isDateBlocked,
  getBlockedSlotsForDate,
  buildSlotList,
} from "@/lib/vendor-availability";
import type { DayOfWeek } from "@/models/VendorAvailability";

export const dynamic = "force-dynamic";

type RouteParams = {
  params: Promise<{ id: string }>;
};

const DAY_NAMES: DayOfWeek[] = [
  "sunday",
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
];

/**
 * GET /api/services/[id]/availability
 *
 * Unified service availability endpoint — SINGLE SOURCE OF TRUTH.
 *
 * Availability is determined by:
 *  1. Service active status
 *  2. Vendor working hours for the requested day
 *  3. Vendor-blocked slots / days / date ranges / recurring blocks
 *  4. Existing bookings (pending or confirmed)
 *
 * NO staff dependency. Vendor working hours come from VendorAvailability model.
 * If no VendorAvailability record exists, defaults are used (Mon-Sat 9-18, Sun closed).
 */
export async function GET(request: NextRequest, context: RouteParams) {
  try {
    const params = await context.params;
    const serviceId = params.id;
    const { searchParams } = new URL(request.url);
    const date = searchParams.get("date"); // Optional: YYYY-MM-DD

    await connectDB();
    const Service = (await import("../../../../../models/Service")).default;
    const Booking = (await import("../../../../../models/Booking")).default;

    // 1. Fetch service
    const serviceDoc = await Service.findById(serviceId).lean();
    if (!serviceDoc || Array.isArray(serviceDoc)) {
      return NextResponse.json(
        { success: false, error: "Service not found" },
        { status: 404 },
      );
    }
    const service = serviceDoc as any;
    const serviceDuration = service.duration || 60;

    // 2. Check if service is active
    if (!service.isActive) {
      return NextResponse.json({
        success: true,
        data: {
          serviceId,
          serviceName: service.name,
          duration: serviceDuration,
          isAvailable: false,
          reason: "SERVICE_DISABLED",
          message: "This service is currently unavailable",
          isServiceActive: false,
          ...(date && { date, timeSlots: [], availableSlots: [], totalSlots: 0, bookedSlots: 0 }),
        },
      });
    }

    // 3. Get vendor availability configuration
    const vendorAvailability = await getVendorAvailabilityConfig(service.vendorId);
    const slotInterval = vendorAvailability?.slotInterval || 30;

    // 4. If no date requested, just return service is available
    if (!date) {
      return NextResponse.json({
        success: true,
        data: {
          serviceId,
          serviceName: service.name,
          duration: serviceDuration,
          isAvailable: true,
          reason: "AVAILABLE",
          message: "Service is available for booking",
          isServiceActive: true,
        },
      });
    }

    // 5. Calculate time slots for the requested date
    const targetDate = new Date(date);
    targetDate.setHours(0, 0, 0, 0);
    const dayOfWeek = DAY_NAMES[targetDate.getDay()];

    // Check if the entire date is blocked
    if (isDateBlocked(vendorAvailability, date, dayOfWeek)) {
      return NextResponse.json({
        success: true,
        data: {
          serviceId,
          serviceName: service.name,
          duration: serviceDuration,
          isAvailable: true,
          reason: "AVAILABLE",
          message: "Service is available for booking",
          isServiceActive: true,
          date,
          timeSlots: [],
          availableSlots: [],
          totalSlots: 0,
          bookedSlots: 0,
          dayBlocked: true,
          dayBlockedReason: "Vendor is closed on this date",
        },
      });
    }

    // Get working hours for this day
    const workingHours = getWorkingHoursForDay(vendorAvailability, dayOfWeek);

    if (!workingHours.isOpen) {
      return NextResponse.json({
        success: true,
        data: {
          serviceId,
          serviceName: service.name,
          duration: serviceDuration,
          isAvailable: true,
          reason: "AVAILABLE",
          message: "Service is available for booking",
          isServiceActive: true,
          date,
          timeSlots: [],
          availableSlots: [],
          totalSlots: 0,
          bookedSlots: 0,
          dayBlocked: true,
          dayBlockedReason: "Vendor is closed on this day",
        },
      });
    }

    // Get blocked slots for this specific date
    const blockedSlotTimes = getBlockedSlotsForDate(vendorAvailability, date);

    // Fetch existing bookings for this vendor on this date
    const startOfDay = new Date(targetDate);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(targetDate);
    endOfDay.setHours(23, 59, 59, 999);

    const existingBookings = await Booking.find({
      vendorId: service.vendorId,
      datetime: { $gte: startOfDay, $lte: endOfDay },
      status: { $in: ["pending", "confirmed"] },
    })
      .select("datetime duration")
      .lean();

    // Build the slot list
    const timeSlots = buildSlotList(
      workingHours,
      serviceDuration,
      slotInterval,
      date,
      blockedSlotTimes,
      existingBookings as any[],
    );

    const availableSlots = timeSlots.filter((s) => s.available).map((s) => s.time);

    logger.info("Service availability checked", {
      serviceId,
      date,
      slotsChecked: timeSlots.length,
      availableSlots: availableSlots.length,
      blockedSlots: timeSlots.filter((s) => s.status === "blocked").length,
      bookedSlots: timeSlots.filter((s) => s.status === "booked").length,
    });

    return NextResponse.json({
      success: true,
      data: {
        serviceId,
        serviceName: service.name,
        duration: serviceDuration,
        isAvailable: true,
        reason: "AVAILABLE",
        message: "Service is available for booking",
        isServiceActive: true,
        date,
        timeSlots,
        availableSlots,
        totalSlots: timeSlots.length,
        bookedSlots: timeSlots.filter((s) => !s.available).length,
      },
    });
  } catch (error) {
    const params = await context.params;
    logger.error("Error checking service availability", {
      error,
      serviceId: params.id,
    });
    return NextResponse.json(
      { success: false, error: "Failed to check service availability" },
      { status: 500 },
    );
  }
}
