import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { serverLogger as logger } from "@/lib/logger";
import {
  getVendorAvailabilityConfig,
  getWorkingHoursForDay,
  isDateBlocked,
  getBlockedSlotsForDate,
  timeToMinutes,
  hasBookingConflict,
} from "@/lib/vendor-availability";
import type { DayOfWeek } from "@/models/VendorAvailability";
import mongoose from "mongoose";

export const dynamic = "force-dynamic";

// Dedicated rate limiter for the public validate endpoint
// Higher limit than auth'd endpoints since users browse multiple slots
const VALIDATE_RATE_WINDOW = 60 * 1000; // 1 minute
const VALIDATE_MAX_REQUESTS = 30;
const validateRateCounts = new Map<string, { count: number; resetTime: number }>();

function validateRateLimit(ip: string): boolean {
  const now = Date.now();
  const existing = validateRateCounts.get(ip);
  if (!existing || now > existing.resetTime) {
    validateRateCounts.set(ip, { count: 1, resetTime: now + VALIDATE_RATE_WINDOW });
    return true;
  }
  if (existing.count >= VALIDATE_MAX_REQUESTS) return false;
  existing.count++;
  return true;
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

/**
 * POST /api/bookings/validate
 *
 * Pre-validation endpoint to check if a booking can be made.
 * NO staff dependency — uses vendor working hours and booking conflicts only.
 */
async function validateBookingHandler(request: NextRequest) {
  try {
    // Rate limiting: 30 validation requests per minute per IP
    const clientIp =
      request.headers.get("x-forwarded-for")?.split(",")[0].trim() ||
      request.headers.get("x-real-ip") ||
      "unknown";
    if (!validateRateLimit(clientIp)) {
      return NextResponse.json(
        { success: false, error: "RATE_LIMITED", message: "Too many requests. Please wait before trying again." },
        { status: 429 },
      );
    }

    const body = await request.json();
    const { serviceId, datetime } = body;

    if (!serviceId || !datetime) {
      return NextResponse.json(
        { success: false, error: "Service ID and datetime are required" },
        { status: 400 },
      );
    }

    // Validate serviceId is a valid MongoDB ObjectId to prevent malformed DB queries
    if (!mongoose.Types.ObjectId.isValid(serviceId)) {
      return NextResponse.json(
        { success: false, valid: false, error: "SERVICE_NOT_FOUND", message: "Service not found" },
        { status: 404 },
      );
    }

    await connectDB();
    const Service = (await import("../../../../models/Service")).default;
    const Booking = (await import("../../../../models/Booking")).default;

    // 1. Check if service exists and is active
    const serviceDoc = await Service.findById(serviceId).lean();
    if (!serviceDoc || Array.isArray(serviceDoc)) {
      return NextResponse.json(
        {
          success: false,
          valid: false,
          error: "SERVICE_NOT_FOUND",
          message: "Service not found",
        },
        { status: 404 },
      );
    }
    const service = serviceDoc as any;

    if (!service.isActive) {
      return NextResponse.json({
        success: true,
        valid: false,
        error: "SERVICE_DISABLED",
        message: "This service has been disabled by the vendor",
      });
    }

    // 2. Check booking datetime validity
    const bookingDate = new Date(datetime);
    const now = new Date();

    if (bookingDate <= now) {
      return NextResponse.json({
        success: true,
        valid: false,
        error: "PAST_DATETIME",
        message: "Cannot book in the past. Please select a future date and time.",
      });
    }

    const maxAdvanceBookingDays = 90;
    const maxDate = new Date();
    maxDate.setDate(maxDate.getDate() + maxAdvanceBookingDays);
    if (bookingDate > maxDate) {
      return NextResponse.json({
        success: true,
        valid: false,
        error: "TOO_FAR_FUTURE",
        message: `Bookings can only be made up to ${maxAdvanceBookingDays} days in advance`,
      });
    }

    // 3. Check vendor availability for this date
    const vendorAvailability = await getVendorAvailabilityConfig(service.vendorId);
    const dateStr = `${bookingDate.getFullYear()}-${String(bookingDate.getMonth() + 1).padStart(2, "0")}-${String(bookingDate.getDate()).padStart(2, "0")}`;
    const dayOfWeek = DAY_NAMES[bookingDate.getDay()];

    // Check if date is blocked
    if (isDateBlocked(vendorAvailability, dateStr, dayOfWeek)) {
      return NextResponse.json({
        success: true,
        valid: false,
        error: "DATE_BLOCKED",
        message: "The vendor is closed on this date. Please select another date.",
      });
    }

    // Check working hours
    const workingHours = getWorkingHoursForDay(vendorAvailability, dayOfWeek);
    if (!workingHours.isOpen) {
      return NextResponse.json({
        success: true,
        valid: false,
        error: "VENDOR_CLOSED",
        message: "The vendor is closed on this day. Please select another day.",
      });
    }

    // Check if time is within working hours
    const bookingTimeMinutes = bookingDate.getHours() * 60 + bookingDate.getMinutes();
    const serviceDuration = service.duration || 60;
    const startMinutes = timeToMinutes(workingHours.startTime);
    const endMinutes = timeToMinutes(workingHours.endTime);

    if (bookingTimeMinutes < startMinutes || bookingTimeMinutes + serviceDuration > endMinutes) {
      return NextResponse.json({
        success: true,
        valid: false,
        error: "OUTSIDE_WORKING_HOURS",
        message: "This time is outside the vendor's working hours.",
      });
    }

    // Check if time falls during a break
    const isDuringBreak = workingHours.breaks.some((b) => {
      const breakStart = timeToMinutes(b.startTime);
      const breakEnd = timeToMinutes(b.endTime);
      return bookingTimeMinutes < breakEnd && (bookingTimeMinutes + serviceDuration) > breakStart;
    });

    if (isDuringBreak) {
      return NextResponse.json({
        success: true,
        valid: false,
        error: "DURING_BREAK",
        message: "This time falls during the vendor's break. Please select another time.",
      });
    }

    // Check if specific slot is blocked
    const blockedSlots = getBlockedSlotsForDate(vendorAvailability, dateStr);
    const slotTimeStr = `${String(bookingDate.getHours()).padStart(2, "0")}:${String(bookingDate.getMinutes()).padStart(2, "0")}`;
    if (blockedSlots.has(slotTimeStr)) {
      return NextResponse.json({
        success: true,
        valid: false,
        error: "SLOT_BLOCKED",
        message: "This time slot has been blocked by the vendor. Please select another time.",
      });
    }

    // 4. Check for time slot conflicts with existing bookings
    const startOfDay = new Date(bookingDate);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(bookingDate);
    endOfDay.setHours(23, 59, 59, 999);

    const existingBookings = await Booking.find({
      vendorId: service.vendorId,
      datetime: { $gte: startOfDay, $lte: endOfDay },
      status: { $in: ["pending", "confirmed"] },
    })
      .select("datetime duration")
      .lean();

    const conflict = hasBookingConflict(
      bookingTimeMinutes,
      serviceDuration,
      existingBookings as any[],
      dateStr,
    );

    if (conflict) {
      return NextResponse.json({
        success: true,
        valid: false,
        error: "TIME_SLOT_TAKEN",
        message: "This time slot is no longer available. Please select another time.",
      });
    }

    // 5. All checks passed
    logger.info("Booking validation passed", { serviceId, datetime });

    return NextResponse.json({
      success: true,
      valid: true,
      message: "Booking can proceed",
      data: {
        serviceId,
        serviceName: service.name,
        duration: serviceDuration,
        price: service.price,
        datetime: bookingDate.toISOString(),
      },
    });
  } catch (error) {
    logger.error("Booking validation error", { error });
    return NextResponse.json(
      {
        success: false,
        error: "VALIDATION_ERROR",
        message: "Failed to validate booking",
      },
      { status: 500 },
    );
  }
}

export const POST = validateBookingHandler;
