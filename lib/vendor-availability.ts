/**
 * Shared utility functions for vendor availability logic.
 * Used by both service availability and vendor availability APIs.
 * Eliminates staff dependency — availability is based on vendor working hours,
 * existing bookings, and vendor-defined blocks.
 */

import type { IVendorAvailability, DayOfWeek } from "@/models/VendorAvailability";

const DEFAULT_WORKING_DAY = {
  isOpen: true,
  startTime: "09:00",
  endTime: "18:00",
  breaks: [{ startTime: "13:00", endTime: "14:00" }],
};

const DEFAULT_SUNDAY = {
  isOpen: false,
  startTime: "09:00",
  endTime: "18:00",
  breaks: [],
};

/**
 * Get vendor availability config, or return defaults if none exists.
 */
export async function getVendorAvailabilityConfig(vendorId: string): Promise<IVendorAvailability | null> {
  const VendorAvailability = (await import("@/models/VendorAvailability")).default;
  return VendorAvailability.findOne({ vendorId }).lean() as unknown as Promise<IVendorAvailability | null>;
}

/**
 * Get working hours for a specific day, with defaults.
 */
export function getWorkingHoursForDay(
  availability: IVendorAvailability | null,
  dayOfWeek: DayOfWeek,
): { isOpen: boolean; startTime: string; endTime: string; breaks: Array<{ startTime: string; endTime: string }> } {
  if (availability?.workingHours?.[dayOfWeek]) {
    return availability.workingHours[dayOfWeek];
  }
  // Default hours
  return dayOfWeek === "sunday" ? DEFAULT_SUNDAY : DEFAULT_WORKING_DAY;
}

/**
 * Check if a specific date is blocked (all-day) by any of the vendor's block rules.
 */
export function isDateBlocked(
  availability: IVendorAvailability | null,
  dateStr: string, // "YYYY-MM-DD"
  dayOfWeek: DayOfWeek,
): boolean {
  if (!availability) return false;

  // Check recurring blocks (weekly off days)
  if (availability.recurringBlocks?.length) {
    const recurringBlock = availability.recurringBlocks.find(
      (rb) => rb.dayOfWeek === dayOfWeek,
    );
    if (recurringBlock?.isBlocked) return true;
  }

  // Check specific date blocks (all-day)
  if (availability.blockedSlots?.length) {
    const dateBlock = availability.blockedSlots.find(
      (bs) => bs.date === dateStr && bs.allDay,
    );
    if (dateBlock) return true;
  }

  // Check date range blocks
  if (availability.dateRangeBlocks?.length) {
    const inRange = availability.dateRangeBlocks.some(
      (drb) => dateStr >= drb.startDate && dateStr <= drb.endDate,
    );
    if (inRange) return true;
  }

  return false;
}

/**
 * Get list of specifically blocked slot times for a date.
 */
export function getBlockedSlotsForDate(
  availability: IVendorAvailability | null,
  dateStr: string,
): Set<string> {
  const blocked = new Set<string>();
  if (!availability?.blockedSlots?.length) return blocked;

  const dateBlock = availability.blockedSlots.find((bs) => bs.date === dateStr);
  if (dateBlock?.slots) {
    dateBlock.slots.forEach((s) => blocked.add(s));
  }

  return blocked;
}

/**
 * Generate time slots between start and end times.
 * Excludes break periods.
 */
export function generateTimeSlots(
  startTime: string,
  endTime: string,
  serviceDuration: number,
  interval: number = 30,
  breaks: Array<{ startTime: string; endTime: string }> = [],
): string[] {
  const slots: string[] = [];
  const startMinutes = timeToMinutes(startTime);
  const endMinutes = timeToMinutes(endTime);

  let current = startMinutes;

  while (current + serviceDuration <= endMinutes) {
    const slotTime = minutesToTimeStr(current);

    // Check if the entire service duration falls outside breaks
    const slotEnd = current + serviceDuration;
    const conflictsWithBreak = breaks.some((b) => {
      const breakStart = timeToMinutes(b.startTime);
      const breakEnd = timeToMinutes(b.endTime);
      // Slot overlaps with break if slot starts before break ends AND slot ends after break starts
      return current < breakEnd && slotEnd > breakStart;
    });

    if (!conflictsWithBreak) {
      slots.push(slotTime);
    }

    current += interval;
  }

  return slots;
}

/**
 * Check if a booking overlaps with existing bookings.
 */
export function hasBookingConflict(
  bookingStartMinutes: number,
  bookingDuration: number,
  existingBookings: Array<{ datetime: Date; duration: number }>,
  targetDateStr: string,
): boolean {
  const bookingEnd = bookingStartMinutes + bookingDuration;

  return existingBookings.some((booking) => {
    const bDate = booking.datetime instanceof Date ? booking.datetime : new Date(booking.datetime);
    const bDateStr = `${bDate.getFullYear()}-${String(bDate.getMonth() + 1).padStart(2, "0")}-${String(bDate.getDate()).padStart(2, "0")}`;
    if (bDateStr !== targetDateStr) return false;

    const bStartMinutes = bDate.getHours() * 60 + bDate.getMinutes();
    const bEndMinutes = bStartMinutes + (booking.duration || 60);

    // Overlap check
    return bookingStartMinutes < bEndMinutes && bookingEnd > bStartMinutes;
  });
}

/**
 * Determine slot status for display purposes.
 */
export type SlotStatus = "available" | "booked" | "blocked";

export interface SlotInfo {
  time: string;
  available: boolean;
  status: SlotStatus;
  reason?: string;
}

/**
 * Build complete slot list for a date, considering working hours, blocks, and existing bookings.
 */
export function buildSlotList(
  workingHours: { isOpen: boolean; startTime: string; endTime: string; breaks: Array<{ startTime: string; endTime: string }> },
  serviceDuration: number,
  slotInterval: number,
  dateStr: string,
  blockedSlotTimes: Set<string>,
  existingBookings: Array<{ datetime: Date; duration: number }>,
): SlotInfo[] {
  if (!workingHours.isOpen) return [];

  const allSlots = generateTimeSlots(
    workingHours.startTime,
    workingHours.endTime,
    serviceDuration,
    slotInterval,
    workingHours.breaks,
  );

  return allSlots.map((slotTime) => {
    // Check if vendor blocked this slot
    if (blockedSlotTimes.has(slotTime)) {
      return { time: slotTime, available: false, status: "blocked" as SlotStatus, reason: "Blocked by vendor" };
    }

    // Check if there's an existing booking at this time
    const slotMinutes = timeToMinutes(slotTime);
    const isBooked = hasBookingConflict(slotMinutes, serviceDuration, existingBookings, dateStr);
    if (isBooked) {
      return { time: slotTime, available: false, status: "booked" as SlotStatus, reason: "Already booked" };
    }

    return { time: slotTime, available: true, status: "available" as SlotStatus };
  });
}

// Helpers
function timeToMinutes(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

function minutesToTimeStr(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${h.toString().padStart(2, "0")}:${m.toString().padStart(2, "0")}`;
}

export { timeToMinutes, minutesToTimeStr };
