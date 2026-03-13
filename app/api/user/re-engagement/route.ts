import { NextRequest, NextResponse } from "next/server";
import { verifyAuth, rateLimitFallback } from "@/lib/middleware";
import { connectDB } from "@/lib/mongodb";
import { serverLogger as logger } from "@/lib/logger";

// ─── Re-engagement Data API ────────────────────────────────────────────────────
// Returns data needed for smart welcome banner and re-engagement features.
// ────────────────────────────────────────────────────────────────────────────────

export async function GET(request: NextRequest) {
  try {
    const user = await verifyAuth(request);
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Authentication required" },
        { status: 401 },
      );
    }

    // Rate limit per user
    if (!rateLimitFallback(`reengage:${user.id}`)) {
      return NextResponse.json(
        { success: false, error: "Too many requests" },
        { status: 429 },
      );
    }

    await connectDB();
    const Booking = (await import("@/models/Booking")).default;
    const Customer = (await import("@/models/Customer")).default;
    const Service = (await import("@/models/Service")).default;
    const Vendor = (await import("@/models/Vendor")).default;

    // Parallel queries
    const [lastBooking, totalBookings, customer] = await Promise.all([
      Booking.findOne({
        customerId: user.id,
        status: "completed",
      })
        .sort({ datetime: -1 })
        .lean(),

      Booking.countDocuments({
        customerId: user.id,
        status: "completed",
      }),

      Customer.findById(user.id).select("birthday").lean(),
    ]);

    let daysSinceLastBooking: number | null = null;
    let lastServiceName: string | null = null;
    let lastVendorName: string | null = null;
    let lastVendorId: string | null = null;

    if (lastBooking) {
      const lastDate = (lastBooking as any).datetime || (lastBooking as any).createdAt;
      daysSinceLastBooking = Math.floor(
        (Date.now() - new Date(lastDate).getTime()) / (1000 * 60 * 60 * 24),
      );

      // Get service and vendor names
      const [service, vendor] = await Promise.all([
        (lastBooking as any).serviceId
          ? Service.findById((lastBooking as any).serviceId).select("name").lean()
          : null,
        (lastBooking as any).vendorId
          ? Vendor.findById((lastBooking as any).vendorId).select("businessName").lean()
          : null,
      ]);

      lastServiceName = (service as any)?.name || null;
      lastVendorName = (vendor as any)?.businessName || null;
      lastVendorId = (lastBooking as any).vendorId || null;
    }

    // Birthday check
    const now = new Date();
    const isBirthdayMonth =
      (customer as any)?.birthday &&
      new Date((customer as any).birthday).getMonth() === now.getMonth();

    return NextResponse.json({
      success: true,
      data: {
        daysSinceLastBooking,
        lastServiceName,
        lastVendorName,
        lastVendorId,
        isBirthdayMonth: isBirthdayMonth || false,
        totalBookings,
      },
    });
  } catch (error) {
    logger.error("Error getting re-engagement data", { error });
    return NextResponse.json(
      { success: false, error: "Failed to load data" },
      { status: 500 },
    );
  }
}
