import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { serverLogger as logger } from "@/lib/logger";
import {
  getVendorAvailabilityConfig,
  getWorkingHoursForDay,
  isDateBlocked,
  getBlockedSlotsForDate,
  generateTimeSlots,
} from "@/lib/vendor-availability";
import type { DayOfWeek } from "@/models/VendorAvailability";

interface RouteParams {
  params: Promise<{ id: string }>;
}

// Helper function to convert 24h time to 12h format with AM/PM
function formatTimeTo12Hour(time24: string): string {
  const [hours, minutes] = time24.split(":").map(Number);
  const period = hours >= 12 ? "PM" : "AM";
  const hours12 = hours === 0 ? 12 : hours > 12 ? hours - 12 : hours;
  return `${hours12}:${minutes.toString().padStart(2, "0")} ${period}`;
}

const DAY_NAMES: DayOfWeek[] = [
  "sunday",
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
];

// GET /api/vendor/[id]/availability - Get vendor business hours and available time slots
export async function GET(request: NextRequest, context: RouteParams) {
  try {
    const params = await context.params;
    const vendorId = params.id;

    await connectDB();

    const Booking = (await import("../../../../../models/Booking")).default;
    const Vendor = (await import("../../../../../models/Vendor")).default;

    // Check if vendor exists
    const vendor = await Vendor.findById(vendorId).select("businessName");
    if (!vendor) {
      return NextResponse.json(
        { success: false, error: "Vendor not found" },
        { status: 404 },
      );
    }

    const { searchParams } = new URL(request.url);
    const dateParam = searchParams.get("date");

    // Default to today if no date specified
    const targetDate = dateParam ? new Date(dateParam) : new Date();
    targetDate.setHours(0, 0, 0, 0);

    const dayOfWeek = DAY_NAMES[targetDate.getDay()];
    const dateStr = `${targetDate.getFullYear()}-${String(targetDate.getMonth() + 1).padStart(2, "0")}-${String(targetDate.getDate()).padStart(2, "0")}`;

    // Get vendor availability config
    const vendorAvailability = await getVendorAvailabilityConfig(vendorId);
    const slotInterval = vendorAvailability?.slotInterval || 30;

    // Check if the entire date is blocked
    if (isDateBlocked(vendorAvailability, dateStr, dayOfWeek)) {
      return NextResponse.json({
        success: true,
        data: {
          vendorId,
          date: dateStr,
          dayOfWeek,
          isOpen: false,
          businessHours: null,
          availableSlots: [],
          timeSlots: [],
          totalSlots: 0,
          bookedSlots: 0,
          message: "Vendor is closed on this date",
        },
      });
    }

    // Get working hours for this day
    const workingHours = getWorkingHoursForDay(vendorAvailability, dayOfWeek);

    if (!workingHours.isOpen) {
      return NextResponse.json({
        success: true,
        data: {
          vendorId,
          date: dateStr,
          dayOfWeek,
          isOpen: false,
          businessHours: null,
          availableSlots: [],
          timeSlots: [],
          totalSlots: 0,
          bookedSlots: 0,
          message: "Closed today",
        },
      });
    }

    // Generate all time slots (using default 60 min duration for vendor-level view)
    const allSlotTimes = generateTimeSlots(
      workingHours.startTime,
      workingHours.endTime,
      60, // Default duration for vendor view
      slotInterval,
      workingHours.breaks,
    );

    // Format slots to 12-hour
    const allTimeSlots12h = allSlotTimes.map((t) => formatTimeTo12Hour(t));

    // Get existing bookings for the date to filter out booked slots
    const startOfDay = new Date(targetDate);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(targetDate);
    endOfDay.setHours(23, 59, 59, 999);

    const existingBookings = await Booking.find({
      vendorId,
      datetime: { $gte: startOfDay, $lte: endOfDay },
      status: { $in: ["pending", "confirmed"] },
    }).select("datetime duration");

    // Create set of booked times for quick lookup
    const bookedTimesSet = new Set(
      existingBookings
        .filter((booking: any) => booking.datetime)
        .map((booking: any) => {
          const dateObj = booking.datetime instanceof Date ? booking.datetime : new Date(booking.datetime);
          if (isNaN(dateObj.getTime())) return null;
          return formatTimeTo12Hour(
            `${dateObj.getHours().toString().padStart(2, "0")}:${dateObj.getMinutes().toString().padStart(2, "0")}`,
          );
        })
        .filter((time: string | null): time is string => time !== null),
    );

    // Get vendor-blocked slots for this date
    const blockedSlotTimes = getBlockedSlotsForDate(vendorAvailability, dateStr);
    const blockedSlots12h = new Set(
      Array.from(blockedSlotTimes).map((t) => formatTimeTo12Hour(t)),
    );

    // Create slots array with availability and status
    const timeSlots = allTimeSlots12h.map((slot) => {
      let status: "available" | "booked" | "blocked" = "available";
      let available = true;

      if (blockedSlots12h.has(slot)) {
        status = "blocked";
        available = false;
      } else if (bookedTimesSet.has(slot)) {
        status = "booked";
        available = false;
      }

      return { time: slot, available, status };
    });

    // Get only available slots for backward compatibility
    const availableSlots = timeSlots
      .filter((slot) => slot.available)
      .map((slot) => slot.time);

    // Format business hours
    const businessHours = {
      open: formatTimeTo12Hour(workingHours.startTime),
      close: formatTimeTo12Hour(workingHours.endTime),
      display: `${formatTimeTo12Hour(workingHours.startTime)} - ${formatTimeTo12Hour(workingHours.endTime)}`,
    };

    logger.info("Vendor availability fetched", {
      vendorId,
      date: dateStr,
      dayOfWeek,
      totalSlots: timeSlots.length,
      availableSlots: availableSlots.length,
    });

    return NextResponse.json({
      success: true,
      data: {
        vendorId,
        date: dateStr,
        dayOfWeek,
        isOpen: true,
        businessHours,
        timeSlots,
        availableSlots,
        totalSlots: timeSlots.length,
        bookedSlots: timeSlots.filter((slot) => !slot.available).length,
      },
    });
  } catch (error) {
    const params = await context.params;
    logger.error("Error fetching vendor availability", {
      error,
      vendorId: params.id,
      errorMessage: error instanceof Error ? error.message : String(error),
    });

    return NextResponse.json(
      {
        success: false,
        error: "Failed to fetch availability",
        ...(process.env.NODE_ENV !== "production" && { message: error instanceof Error ? error.message : "Unknown error" }),
      },
      { status: 500 },
    );
  }
}
