import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { NotificationService } from "@/lib/notification-service";
import { serverLogger as logger } from "@/lib/logger";
import { addDays, startOfDay, endOfDay } from "date-fns";

// Verify cron authorization
function verifyCronAuth(request: NextRequest): boolean {
  const authHeader = request.headers.get("authorization");
  const cronKey = authHeader?.replace("Bearer ", "");
  return cronKey === process.env.CRON_SECRET_KEY;
}

// GET /api/cron/reminders - Send booking reminders (called by Vercel cron)
// Vercel crons only support GET requests, so the actual reminder-sending logic
// must live here rather than in a POST handler.
export async function GET(request: NextRequest) {
  try {
    if (!verifyCronAuth(request)) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    await connectDB();
    const Booking = (await import("../../../../models/Booking")).default;

    const tomorrow = addDays(new Date(), 1);
    const startOfTomorrow = startOfDay(tomorrow);
    const endOfTomorrow = endOfDay(tomorrow);

    const bookingsNeedingReminders = await Booking.find({
      datetime: {
        $gte: startOfTomorrow,
        $lte: endOfTomorrow,
      },
      status: { $in: ["pending", "confirmed"] },
      reminderSent: { $ne: true },
    });

    logger.info(
      `[CronReminders] Found ${bookingsNeedingReminders.length} bookings needing reminders for tomorrow`,
    );

    // If no bookings need reminders, return early with status info
    if (bookingsNeedingReminders.length === 0) {
      return NextResponse.json({
        success: true,
        data: {
          bookingsNeedingReminders: 0,
          targetDate: tomorrow.toISOString().split("T")[0],
          successCount: 0,
          errorCount: 0,
        },
        message: "No bookings need reminders",
      });
    }

    let successCount = 0;
    let errorCount = 0;

    // Process in batches of 10
    const BATCH_SIZE = 10;
    for (let i = 0; i < bookingsNeedingReminders.length; i += BATCH_SIZE) {
      const batch = bookingsNeedingReminders.slice(i, i + BATCH_SIZE);
      const results = await Promise.all(
        batch.map(async (booking: any) => {
          try {
            await NotificationService.sendBookingReminder(
              booking._id.toString(),
            );
            return true;
          } catch (error) {
            logger.error("Failed to send booking reminder", {
              bookingId: booking._id,
              error:
                error instanceof Error ? error.message : String(error),
            });
            return false;
          }
        }),
      );
      results.forEach((ok) => (ok ? successCount++ : errorCount++));
    }

    return NextResponse.json({
      success: true,
      data: {
        totalBookings: bookingsNeedingReminders.length,
        successCount,
        errorCount,
        targetDate: tomorrow.toISOString().split("T")[0],
      },
      message: `Sent ${successCount} reminders, ${errorCount} failed`,
    });
  } catch (error) {
    logger.error("Cron reminder job failed", {
      error: error instanceof Error ? error.message : String(error),
    });

    return NextResponse.json(
      { success: false, error: "Reminder job failed" },
      { status: 500 },
    );
  }
}

// POST /api/cron/reminders - Send booking reminders (24 hours before)
export async function POST(request: NextRequest) {
  try {
    if (!verifyCronAuth(request)) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    await connectDB();

    const Booking = (await import("../../../../models/Booking")).default;

    // Find bookings scheduled for tomorrow that haven't had reminders sent
    const tomorrow = addDays(new Date(), 1);
    const startOfTomorrow = startOfDay(tomorrow);
    const endOfTomorrow = endOfDay(tomorrow);

    const bookingsNeedingReminders = await Booking.find({
      datetime: {
        $gte: startOfTomorrow,
        $lte: endOfTomorrow,
      },
      status: { $in: ["pending", "confirmed"] },
      reminderSent: { $ne: true },
    });

    logger.info(
      `Found ${bookingsNeedingReminders.length} bookings needing reminders for tomorrow`,
    );

    let successCount = 0;
    let errorCount = 0;

    // Send reminder for each booking in batches
    const BATCH_SIZE = 10;

    const processBookingReminder = async (
      booking: (typeof bookingsNeedingReminders)[number],
    ) => {
      try {
        await NotificationService.sendBookingReminder(booking._id.toString());

        logger.info("Booking reminder sent", {
          bookingId: booking._id,
          datetime: booking.datetime,
        });
        return true;
      } catch (error) {
        logger.error("Failed to send booking reminder", {
          bookingId: booking._id,
          error: error instanceof Error ? error.message : String(error),
        });
        return false;
      }
    };

    for (let i = 0; i < bookingsNeedingReminders.length; i += BATCH_SIZE) {
      const batch = bookingsNeedingReminders.slice(i, i + BATCH_SIZE);
      const results = await Promise.all(batch.map(processBookingReminder));

      results.forEach((success) => {
        if (success) {
          successCount++;
        } else {
          errorCount++;
        }
      });
    }

    return NextResponse.json({
      success: true,
      data: {
        totalBookings: bookingsNeedingReminders.length,
        successCount,
        errorCount,
        date: tomorrow.toISOString().split("T")[0],
      },
      message: `Processed ${bookingsNeedingReminders.length} booking reminders`,
    });
  } catch (error) {
    logger.error("Cron reminder job failed", {
      error: error instanceof Error ? error.message : String(error),
    });

    return NextResponse.json(
      { success: false, error: "Reminder job failed" },
      { status: 500 },
    );
  }
}
