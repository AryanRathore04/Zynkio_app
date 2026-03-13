import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { serverLogger as logger } from "@/lib/logger";
import mongoose from "mongoose";

// Removed force-dynamic to allow ISR caching to work properly
export const revalidate = 300; // Cache for 5 minutes - ISR

// Settings Schema (same as admin but read-only for public)
const settingsSchema = new mongoose.Schema(
  {
    platformName: { type: String, default: "Zynkio" },
    supportEmail: { type: String, default: "support@zynkio.com" },
    allowNewVendors: { type: Boolean, default: true },
    maintenanceMode: { type: Boolean, default: false },
    commissionRate: { type: Number, default: 20 },
    razorpayEnabled: { type: Boolean, default: true },
    minBookingAmount: { type: Number, default: 100 },
    emailNotifications: { type: Boolean, default: true },
    smsNotifications: { type: Boolean, default: false },
    pushNotifications: { type: Boolean, default: true },
    autoApproveVendors: { type: Boolean, default: false },
    requireVendorVerification: { type: Boolean, default: true },
    maxServicesPerVendor: { type: Number, default: 50 },
    enableTwoFactor: { type: Boolean, default: false },
    sessionTimeout: { type: Number, default: 30 },
    maxLoginAttempts: { type: Number, default: 5 },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true },
);

const Settings =
  mongoose.models.Settings || mongoose.model("Settings", settingsSchema);

// GET /api/site-settings - Public endpoint for frontend to fetch platform settings
export async function GET(request: NextRequest) {
  try {
    await connectDB();

    // Get settings or create default
    let settings = await Settings.findOne({}).select(
      "platformName supportEmail maintenanceMode allowNewVendors razorpayEnabled minBookingAmount commissionRate",
    );

    if (!settings) {
      settings = await Settings.create({});
    }

    logger.info("Site settings retrieved for frontend");

    // Normalize legacy brand name — production DB may still have old "CityScroll" value
    const normalizeName = (n: string | undefined) =>
      !n || n === "CityScroll" || n === "cityscroll" ? "Zynkio" : n;

    // Self-healing migration: update the stored name if it's still the old brand
    if (settings.platformName === "CityScroll" || settings.platformName === "cityscroll") {
      await Settings.updateOne({ _id: settings._id }, { $set: { platformName: "Zynkio" } });
    }

    return NextResponse.json(
      {
        success: true,
        settings: {
          platformName: normalizeName(settings.platformName),
          supportEmail: settings.supportEmail || "support@zynkio.com",
          maintenanceMode: settings.maintenanceMode || false,
          allowNewVendors: settings.allowNewVendors ?? true,
          razorpayEnabled: settings.razorpayEnabled ?? true,
          minBookingAmount: settings.minBookingAmount || 100,
          commissionRate: settings.commissionRate ?? 20,
        },
      },
      {
        headers: {
          "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
        },
      },
    );
  } catch (error: any) {
    logger.error("Error fetching site settings", { error });

    // Return default values on error to prevent frontend breakage
    return NextResponse.json(
      {
        success: true,
        settings: {
          platformName: "Zynkio",
          supportEmail: "support@zynkio.com",
          maintenanceMode: false,
          allowNewVendors: true,
          razorpayEnabled: true,
          minBookingAmount: 100,
          commissionRate: 20,
        },
      },
      { status: 200 },
    );
  }
}
