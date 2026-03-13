import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import Booking from "@/models/Booking";
import Customer from "@/models/Customer";
import Vendor from "@/models/Vendor";
import Service from "@/models/Service";
import { requirePermission } from "@/lib/middleware";
import { PERMISSIONS } from "@/lib/permissions";

export const dynamic = "force-dynamic";

async function checkBookingsHandler(request: NextRequest) {
  try {
    await connectDB();

    // Fetch first 10 bookings
    const bookings = await Booking.find({}).limit(10).lean();

    console.warn(`[CHECK-BOOKINGS] Checking ${bookings.length} bookings for reference issues`);

    const results = [];

    for (const booking of bookings) {
      const bookingData = booking as any;
      const customer = await Customer.findById(bookingData.customerId);
      const vendor = await Vendor.findById(bookingData.vendorId);
      const service = await Service.findById(bookingData.serviceId);

      const result = {
        bookingId: bookingData._id.toString(),
        status: bookingData.status,
        datetime: bookingData.datetime,
        customerId: bookingData.customerId,
        vendorId: bookingData.vendorId,
        serviceId: bookingData.serviceId,
        customerFound: !!customer,
        customerName: customer
          ? `${customer.firstName} ${customer.lastName}`
          : "NOT FOUND",
        vendorFound: !!vendor,
        vendorName: vendor
          ? vendor.businessName || `${vendor.firstName} ${vendor.lastName}`
          : "NOT FOUND",
        serviceFound: !!service,
        serviceName: service ? service.name : "NOT FOUND",
      };

      results.push(result);
    }

    // Count totals
    const totalBookings = await Booking.countDocuments();
    const totalCustomers = await Customer.countDocuments();
    const totalVendors = await Vendor.countDocuments();
    const totalServices = await Service.countDocuments();

    const summary = {
      totalBookings,
      totalCustomers,
      totalVendors,
      totalServices,
      bookingsChecked: results.length,
      missingCustomers: results.filter((r) => !r.customerFound).length,
      missingVendors: results.filter((r) => !r.vendorFound).length,
      missingServices: results.filter((r) => !r.serviceFound).length,
    };

    return NextResponse.json({
      success: true,
      summary,
      bookings: results,
    });
  } catch (error: any) {
    console.error("❌ Error checking bookings:", error);
    return NextResponse.json(
      {
        error: "Failed to check bookings",
        ...(process.env.NODE_ENV !== "production" && { message: error.message }),
      },
      { status: 500 },
    );
  }
}

export const GET = requirePermission(PERMISSIONS.VIEW_ALL_ANALYTICS, checkBookingsHandler);
