import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { requirePermission } from "@/lib/middleware";
import { PERMISSIONS } from "@/lib/permissions";
import { serverLogger as logger } from "@/lib/logger";
import mongoose from "mongoose";

export const dynamic = "force-dynamic";

// Settings Schema
const settingsSchema = new mongoose.Schema(
  {
    platformName: { type: String, default: "Zynkio" },
    supportEmail: { type: String, default: "support@zynkio.com" },
    allowNewVendors: { type: Boolean, default: true },
    maintenanceMode: { type: Boolean, default: false },

    // Payment Settings
    commissionRate: { type: Number, default: 20 },
    razorpayEnabled: { type: Boolean, default: true },
    minBookingAmount: { type: Number, default: 100 },

    // Notification Settings
    emailNotifications: { type: Boolean, default: true },
    smsNotifications: { type: Boolean, default: false },
    pushNotifications: { type: Boolean, default: true },

    // Vendor Settings
    autoApproveVendors: { type: Boolean, default: false },
    requireVendorVerification: { type: Boolean, default: true },
    maxServicesPerVendor: { type: Number, default: 50 },

    // Security Settings
    enableTwoFactor: { type: Boolean, default: false },
    sessionTimeout: { type: Number, default: 30 },
    maxLoginAttempts: { type: Number, default: 5 },

    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true },
);

const Settings =
  mongoose.models.Settings || mongoose.model("Settings", settingsSchema);

// GET /api/admin/settings - Get platform settings
async function handleGet(request: NextRequest) {
  try {
    await connectDB();

    // Get settings or create default
    let settings = await Settings.findOne({});

    if (!settings) {
      settings = await Settings.create({});
    }

    // Self-healing migration: normalize legacy brand name stored in production DB
    if (settings.platformName === "CityScroll" || settings.platformName === "cityscroll") {
      await Settings.updateOne({ _id: settings._id }, { $set: { platformName: "Zynkio" } });
      settings.platformName = "Zynkio";
    }

    logger.info("Admin settings retrieved");

    return NextResponse.json({
      success: true,
      settings,
    });
  } catch (error: any) {
    logger.error("Error fetching settings", { error });
    return NextResponse.json(
      {
        success: false,
        error: "Failed to fetch settings",
        ...(process.env.NODE_ENV !== "production" && { message: error.message }),
      },
      { status: 500 },
    );
  }
}

// POST /api/admin/settings - Update platform settings
async function handlePost(request: NextRequest) {
  try {
    await connectDB();

    const body = await request.json();

    // Whitelist allowed fields to prevent mass assignment
    const allowedFields = [
      "platformName", "supportEmail", "allowNewVendors", "maintenanceMode",
      "commissionRate", "razorpayEnabled", "minBookingAmount",
      "emailNotifications", "smsNotifications", "pushNotifications",
      "autoApproveVendors", "requireVendorVerification", "maxServicesPerVendor",
      "enableTwoFactor", "sessionTimeout", "maxLoginAttempts",
    ];
    const sanitizedBody: Record<string, unknown> = {};
    for (const key of allowedFields) {
      if (key in body) {
        sanitizedBody[key] = body[key];
      }
    }

    // Validate commission rate range
    if (
      sanitizedBody.commissionRate !== undefined &&
      (typeof sanitizedBody.commissionRate !== "number" ||
        sanitizedBody.commissionRate < 0 ||
        sanitizedBody.commissionRate > 100)
    ) {
      return NextResponse.json(
        { error: "Commission rate must be a number between 0 and 100" },
        { status: 400 },
      );
    }

    // Update or create settings
    let settings = await Settings.findOne({});

    if (settings) {
      // Update existing settings with sanitized data only
      Object.assign(settings, sanitizedBody);
      await settings.save();
    } else {
      // Create new settings
      settings = await Settings.create({
        ...sanitizedBody,
      });
    }

    // FIX: Log sanitized keys only (not raw body which could leak rejected fields)
    logger.info("Admin settings updated", {
      changes: Object.keys(sanitizedBody),
    });

    return NextResponse.json({
      success: true,
      message: "Settings updated successfully",
      settings,
    });
  } catch (error: any) {
    logger.error("Error updating settings", { error });
    return NextResponse.json(
      {
        success: false,
        error: "Failed to update settings",
        ...(process.env.NODE_ENV !== "production" && { message: error.message }),
      },
      { status: 500 },
    );
  }
}

export const GET = requirePermission(
  PERMISSIONS.VIEW_ALL_ANALYTICS,
  handleGet,
);

// SECURITY: POST (write operation) uses MANAGE_PLATFORM_SETTINGS, not VIEW_ALL_ANALYTICS
export const POST = requirePermission(
  PERMISSIONS.MANAGE_PLATFORM_SETTINGS,
  handlePost,
);
