import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { serverLogger as logger } from "@/lib/logger";
import { requireAuth } from "@/lib/middleware/auth";

export const dynamic = "force-dynamic";

// ── Input validators ──────────────────────────────────────────────────────────
const DATE_RE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const MAX_BLOCKED_SLOTS = 366; // at most one per calendar day
const MAX_SLOTS_PER_DAY = 96; // at most one every 15 min for 24 h
const MAX_DATE_RANGE_BLOCKS = 50;
const MAX_RECURRING_BLOCKS = 7;

function isValidDate(d: string): boolean {
  if (!DATE_RE.test(d)) return false;
  const ts = Date.parse(d);
  return !isNaN(ts);
}

function isValidTime(t: string): boolean {
  return TIME_RE.test(t);
}

/**
 * GET /api/vendor/availability
 * Fetch the authenticated vendor's availability settings.
 * Creates default settings if none exist.
 */
async function getAvailabilityHandler(request: NextRequest) {
  try {
    const currentUser = (request as any).user;
    if (!currentUser || currentUser.userType !== "vendor") {
      return NextResponse.json(
        { success: false, error: "Vendor authentication required" },
        { status: 403 },
      );
    }

    await connectDB();
    const VendorAvailability = (await import("../../../../models/VendorAvailability")).default;

    let availability = await VendorAvailability.findOne({ vendorId: currentUser.id }).lean();

    // Auto-create default availability if none exists
    if (!availability) {
      const created = await VendorAvailability.create({ vendorId: currentUser.id });
      availability = created.toObject();
    }

    return NextResponse.json({ success: true, data: availability });
  } catch (error) {
    logger.error("Error fetching vendor availability", { error });
    return NextResponse.json(
      { success: false, error: "Failed to fetch availability" },
      { status: 500 },
    );
  }
}

/**
 * PATCH /api/vendor/availability
 * Update the vendor's availability settings.
 *
 * Supports partial updates:
 * - workingHours: Record<DayOfWeek, { isOpen, startTime, endTime, breaks }>
 * - blockedSlots: Array<{ date, slots, allDay, reason }>
 * - recurringBlocks: Array<{ dayOfWeek, isBlocked }>
 * - dateRangeBlocks: Array<{ startDate, endDate, reason }>
 * - slotInterval: number (15-120)
 */
async function updateAvailabilityHandler(request: NextRequest) {
  try {
    const currentUser = (request as any).user;
    if (!currentUser || currentUser.userType !== "vendor") {
      return NextResponse.json(
        { success: false, error: "Vendor authentication required" },
        { status: 403 },
      );
    }

    const body = await request.json();
    const { workingHours, blockedSlots, recurringBlocks, dateRangeBlocks, slotInterval } = body;

    await connectDB();
    const VendorAvailability = (await import("../../../../models/VendorAvailability")).default;

    const updateData: any = {};

    if (workingHours) {
      // Validate working hours
      const validDays = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];
      for (const day of Object.keys(workingHours)) {
        if (!validDays.includes(day)) continue;
        const dh = workingHours[day];
        // Validate time format
        if (dh.startTime && !isValidTime(dh.startTime)) {
          return NextResponse.json(
            { success: false, error: `Invalid start time format for ${day} — expected HH:MM` },
            { status: 400 },
          );
        }
        if (dh.endTime && !isValidTime(dh.endTime)) {
          return NextResponse.json(
            { success: false, error: `Invalid end time format for ${day} — expected HH:MM` },
            { status: 400 },
          );
        }
        if (dh.startTime && dh.endTime && dh.startTime >= dh.endTime) {
          return NextResponse.json(
            { success: false, error: `Invalid hours for ${day}: start must be before end` },
            { status: 400 },
          );
        }
        // Validate breaks time format
        if (Array.isArray(dh.breaks)) {
          for (const b of dh.breaks) {
            if ((b.startTime && !isValidTime(b.startTime)) || (b.endTime && !isValidTime(b.endTime))) {
              return NextResponse.json(
                { success: false, error: `Invalid break time format for ${day} — expected HH:MM` },
                { status: 400 },
              );
            }
          }
        }
        updateData[`workingHours.${day}`] = dh;
      }
    }

    if (blockedSlots !== undefined) {
      if (!Array.isArray(blockedSlots) || blockedSlots.length > MAX_BLOCKED_SLOTS) {
        return NextResponse.json(
          { success: false, error: `blockedSlots must be an array of at most ${MAX_BLOCKED_SLOTS} entries` },
          { status: 400 },
        );
      }
      for (const bs of blockedSlots) {
        if (!isValidDate(bs.date)) {
          return NextResponse.json(
            { success: false, error: `Invalid date "${bs.date}" in blockedSlots — expected YYYY-MM-DD` },
            { status: 400 },
          );
        }
        if (Array.isArray(bs.slots) && bs.slots.length > MAX_SLOTS_PER_DAY) {
          return NextResponse.json(
            { success: false, error: `Too many slots for date ${bs.date} — max ${MAX_SLOTS_PER_DAY}` },
            { status: 400 },
          );
        }
      }
      updateData.blockedSlots = blockedSlots;
    }

    if (recurringBlocks !== undefined) {
      if (!Array.isArray(recurringBlocks) || recurringBlocks.length > MAX_RECURRING_BLOCKS) {
        return NextResponse.json(
          { success: false, error: `recurringBlocks must be an array of at most ${MAX_RECURRING_BLOCKS} entries` },
          { status: 400 },
        );
      }
      updateData.recurringBlocks = recurringBlocks;
    }

    if (dateRangeBlocks !== undefined) {
      if (!Array.isArray(dateRangeBlocks) || dateRangeBlocks.length > MAX_DATE_RANGE_BLOCKS) {
        return NextResponse.json(
          { success: false, error: `dateRangeBlocks must be an array of at most ${MAX_DATE_RANGE_BLOCKS} entries` },
          { status: 400 },
        );
      }
      for (const drb of dateRangeBlocks) {
        if (!isValidDate(drb.startDate) || !isValidDate(drb.endDate)) {
          return NextResponse.json(
            { success: false, error: `Invalid date in dateRangeBlocks — expected YYYY-MM-DD` },
            { status: 400 },
          );
        }
      }
      updateData.dateRangeBlocks = dateRangeBlocks;
    }

    if (slotInterval !== undefined) {
      if (slotInterval < 15 || slotInterval > 120) {
        return NextResponse.json(
          { success: false, error: "Slot interval must be between 15 and 120 minutes" },
          { status: 400 },
        );
      }
      updateData.slotInterval = slotInterval;
    }

    const availability = await VendorAvailability.findOneAndUpdate(
      { vendorId: currentUser.id },
      { $set: updateData },
      { new: true, upsert: true },
    ).lean();

    logger.info("Vendor availability updated", {
      vendorId: currentUser.id,
      updatedFields: Object.keys(updateData),
    });

    return NextResponse.json({ success: true, data: availability });
  } catch (error) {
    logger.error("Error updating vendor availability", { error });
    return NextResponse.json(
      { success: false, error: "Failed to update availability" },
      { status: 500 },
    );
  }
}

/**
 * POST /api/vendor/availability
 * Add a blocked slot or date range block.
 *
 * Body:
 * - type: "blocked_slot" | "date_range_block"
 * - For blocked_slot: { date, slots, allDay, reason }
 * - For date_range_block: { startDate, endDate, reason }
 */
async function addBlockHandler(request: NextRequest) {
  try {
    const currentUser = (request as any).user;
    if (!currentUser || currentUser.userType !== "vendor") {
      return NextResponse.json(
        { success: false, error: "Vendor authentication required" },
        { status: 403 },
      );
    }

    const body = await request.json();
    const { type } = body;

    await connectDB();
    const VendorAvailability = (await import("../../../../models/VendorAvailability")).default;

    // Ensure document exists
    await VendorAvailability.findOneAndUpdate(
      { vendorId: currentUser.id },
      { $setOnInsert: { vendorId: currentUser.id } },
      { upsert: true },
    );

    if (type === "blocked_slot") {
      const { date, slots, allDay, reason } = body;
      if (!date) {
        return NextResponse.json(
          { success: false, error: "Date is required for blocked slot" },
          { status: 400 },
        );
      }
      if (!isValidDate(date)) {
        return NextResponse.json(
          { success: false, error: "Invalid date format — expected YYYY-MM-DD" },
          { status: 400 },
        );
      }
      if (Array.isArray(slots)) {
        if (slots.length > MAX_SLOTS_PER_DAY) {
          return NextResponse.json(
            { success: false, error: `Too many slots — max ${MAX_SLOTS_PER_DAY} per day` },
            { status: 400 },
          );
        }
        for (const s of slots) {
          if (typeof s !== "string" || !isValidTime(s)) {
            return NextResponse.json(
              { success: false, error: `Invalid time slot "${s}" — expected HH:MM` },
              { status: 400 },
            );
          }
        }
      }

      // Remove existing block for this date, then add new one
      await VendorAvailability.updateOne(
        { vendorId: currentUser.id },
        { $pull: { blockedSlots: { date } } },
      );

      await VendorAvailability.updateOne(
        { vendorId: currentUser.id },
        {
          $push: {
            blockedSlots: {
              date,
              slots: Array.isArray(slots) ? slots : [],
              allDay: allDay || false,
              reason: reason || undefined,
            },
          },
        },
      );
    } else if (type === "date_range_block") {
      const { startDate, endDate, reason } = body;
      if (!startDate || !endDate) {
        return NextResponse.json(
          { success: false, error: "Start and end dates are required" },
          { status: 400 },
        );
      }
      if (!isValidDate(startDate) || !isValidDate(endDate)) {
        return NextResponse.json(
          { success: false, error: "Invalid date format — expected YYYY-MM-DD" },
          { status: 400 },
        );
      }
      if (startDate > endDate) {
        return NextResponse.json(
          { success: false, error: "Start date must be before end date" },
          { status: 400 },
        );
      }

      await VendorAvailability.updateOne(
        { vendorId: currentUser.id },
        {
          $push: {
            dateRangeBlocks: {
              startDate,
              endDate,
              reason: reason || undefined,
            },
          },
        },
      );
    } else {
      return NextResponse.json(
        { success: false, error: "Invalid type. Use 'blocked_slot' or 'date_range_block'" },
        { status: 400 },
      );
    }

    const availability = await VendorAvailability.findOne({ vendorId: currentUser.id }).lean();

    logger.info("Vendor block added", {
      vendorId: currentUser.id,
      type,
    });

    return NextResponse.json({ success: true, data: availability });
  } catch (error) {
    logger.error("Error adding vendor block", { error });
    return NextResponse.json(
      { success: false, error: "Failed to add block" },
      { status: 500 },
    );
  }
}

/**
 * DELETE /api/vendor/availability
 * Remove a blocked slot or date range block.
 *
 * Query params:
 * - type: "blocked_slot" | "date_range_block"
 * - date: for blocked_slot removal
 * - startDate & endDate: for date_range_block removal
 */
async function removeBlockHandler(request: NextRequest) {
  try {
    const currentUser = (request as any).user;
    if (!currentUser || currentUser.userType !== "vendor") {
      return NextResponse.json(
        { success: false, error: "Vendor authentication required" },
        { status: 403 },
      );
    }

    const { searchParams } = new URL(request.url);
    const type = searchParams.get("type");

    await connectDB();
    const VendorAvailability = (await import("../../../../models/VendorAvailability")).default;

    if (type === "blocked_slot") {
      const date = searchParams.get("date");
      if (!date) {
        return NextResponse.json(
          { success: false, error: "Date is required" },
          { status: 400 },
        );
      }
      await VendorAvailability.updateOne(
        { vendorId: currentUser.id },
        { $pull: { blockedSlots: { date } } },
      );
    } else if (type === "date_range_block") {
      const startDate = searchParams.get("startDate");
      const endDate = searchParams.get("endDate");
      if (!startDate || !endDate) {
        return NextResponse.json(
          { success: false, error: "Start and end dates are required" },
          { status: 400 },
        );
      }
      await VendorAvailability.updateOne(
        { vendorId: currentUser.id },
        { $pull: { dateRangeBlocks: { startDate, endDate } } },
      );
    } else {
      return NextResponse.json(
        { success: false, error: "Invalid type" },
        { status: 400 },
      );
    }

    const availability = await VendorAvailability.findOne({ vendorId: currentUser.id }).lean();

    return NextResponse.json({ success: true, data: availability });
  } catch (error) {
    logger.error("Error removing vendor block", { error });
    return NextResponse.json(
      { success: false, error: "Failed to remove block" },
      { status: 500 },
    );
  }
}

export const GET = requireAuth(getAvailabilityHandler);
export const PATCH = requireAuth(updateAvailabilityHandler);
export const POST = requireAuth(addBlockHandler);
export const DELETE = requireAuth(removeBlockHandler);
