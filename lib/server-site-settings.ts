import { connectDB } from "@/lib/mongodb";
import mongoose from "mongoose";

export interface ServerSiteSettings {
  platformName: string;
  supportEmail: string;
  maintenanceMode: boolean;
  allowNewVendors: boolean;
  razorpayEnabled: boolean;
  minBookingAmount: number;
}

const DEFAULT_SETTINGS: ServerSiteSettings = {
  platformName: "Zynkio",
  supportEmail: "support@zynkio.com",
  maintenanceMode: false,
  allowNewVendors: true,
  razorpayEnabled: true,
  minBookingAmount: 100,
};

/**
 * Server-side utility to fetch site settings
 * Use this in Server Components, API routes, and generateMetadata
 */
export async function getServerSiteSettings(): Promise<ServerSiteSettings> {
  try {
    await connectDB();

    const settingsSchema = new mongoose.Schema({
      platformName: String,
      supportEmail: String,
      maintenanceMode: Boolean,
      allowNewVendors: Boolean,
      razorpayEnabled: Boolean,
      minBookingAmount: Number,
    });

    const Settings =
      mongoose.models.Settings || mongoose.model("Settings", settingsSchema);

    const settings = await Settings.findOne({}).select(
      "platformName supportEmail maintenanceMode allowNewVendors razorpayEnabled minBookingAmount",
    );

    if (!settings) {
      return DEFAULT_SETTINGS;
    }

    // Normalize legacy "CityScroll" brand name stored in production DB
    const normalizeName = (n: string | undefined) =>
      !n || n === "CityScroll" || n === "cityscroll" ? "Zynkio" : n;

    return {
      platformName: normalizeName(settings.platformName),
      supportEmail: settings.supportEmail || DEFAULT_SETTINGS.supportEmail,
      maintenanceMode:
        settings.maintenanceMode ?? DEFAULT_SETTINGS.maintenanceMode,
      allowNewVendors:
        settings.allowNewVendors ?? DEFAULT_SETTINGS.allowNewVendors,
      razorpayEnabled:
        settings.razorpayEnabled ?? DEFAULT_SETTINGS.razorpayEnabled,
      minBookingAmount:
        settings.minBookingAmount || DEFAULT_SETTINGS.minBookingAmount,
    };
  } catch (error) {
    console.error("[getServerSiteSettings] Error fetching settings:", error);
    return DEFAULT_SETTINGS;
  }
}
