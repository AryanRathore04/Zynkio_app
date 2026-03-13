import { NextRequest, NextResponse } from "next/server";
import { requirePermission } from "@/lib/middleware";
import { PERMISSIONS } from "@/lib/permissions";
import { connectDB } from "@/lib/mongodb";
import Vendor from "@/models/Vendor";
import Service from "@/models/Service";
import Booking from "@/models/Booking";
import Review from "@/models/Review";
import { serverLogger as logger } from "@/lib/logger";
import mongoose from "mongoose";

export const dynamic = "force-dynamic";

/**
 * GET /api/admin/vendors/[id]
 * Get full vendor profile, services, recent bookings, reviews, images
 */
async function getVendorDetailHandler(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    await connectDB();
    const { id } = await params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json(
        { success: false, error: "Invalid vendor ID" },
        { status: 400 },
      );
    }

    // Fetch vendor with all fields except sensitive auth data
    const vendor = await Vendor.findById(id)
      .select(
        "-password -refreshToken -passwordResetToken -passwordResetExpires -googleId -facebookId",
      )
      .lean();

    if (!vendor) {
      return NextResponse.json(
        { success: false, error: "Vendor not found" },
        { status: 404 },
      );
    }

    const vendorIdStr = (vendor as any)._id.toString();

    // Fetch all related data in parallel
    const [services, bookings, reviews, bookingStats, kycVerification] = await Promise.all([
      Service.find({ vendorId: vendorIdStr }).lean(),
      Booking.find({ vendorId: vendorIdStr })
        .sort({ createdAt: -1 })
        .limit(50)
        .lean(),
      Review.find({ vendorId: vendorIdStr })
        .sort({ createdAt: -1 })
        .limit(50)
        .lean(),
      Booking.aggregate([
        { $match: { vendorId: vendorIdStr } },
        {
          $group: {
            _id: null,
            totalBookings: { $sum: 1 },
            totalRevenue: { $sum: "$totalPrice" },
            completedBookings: {
              $sum: { $cond: [{ $eq: ["$status", "completed"] }, 1, 0] },
            },
            cancelledBookings: {
              $sum: { $cond: [{ $eq: ["$status", "cancelled"] }, 1, 0] },
            },
          },
        },
      ]),
      // Fetch KYC verification record — try by kycVerificationId first, fallback to vendorId lookup
      (async () => {
        try {
          const VendorVerification = (await import("@/models/VendorVerification")).default;
          const kycId = (vendor as any).kycVerificationId;
          if (kycId) {
            return await VendorVerification.findById(kycId).lean();
          }
          // Fallback: look up by vendorId in case the link was not set
          return await VendorVerification.findOne({ vendorId: vendorIdStr }).sort({ createdAt: -1 }).lean();
        } catch {
          return null;
        }
      })(),
    ]);

    const stats = bookingStats[0] || {
      totalBookings: 0,
      totalRevenue: 0,
      completedBookings: 0,
      cancelledBookings: 0,
    };

    logger.info("Admin viewed vendor detail", {
      adminId: (request as any).user?.id,
      vendorId: vendorIdStr,
    });

    return NextResponse.json({
      success: true,
      vendor: {
        ...vendor,
        _id: vendorIdStr,
      },
      services: services.map((s: any) => ({ ...s, _id: s._id.toString() })),
      bookings: bookings.map((b: any) => ({ ...b, _id: b._id.toString() })),
      reviews: reviews.map((r: any) => ({ ...r, _id: r._id.toString() })),
      stats,
      kycVerification: kycVerification ?? null,
    });
  } catch (error) {
    logger.error("Error fetching vendor detail", { error });
    return NextResponse.json(
      { success: false, error: "Failed to fetch vendor details" },
      { status: 500 },
    );
  }
}

/**
 * PATCH /api/admin/vendors/[id]
 * Admin edit vendor profile, services, status
 * Updates appear as system updates — no vendor notification about admin edits
 */
async function updateVendorHandler(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    await connectDB();
    const { id } = await params;
    const body = await request.json();

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json(
        { success: false, error: "Invalid vendor ID" },
        { status: 400 },
      );
    }

    const vendor = await Vendor.findById(id);
    if (!vendor) {
      return NextResponse.json(
        { success: false, error: "Vendor not found" },
        { status: 404 },
      );
    }

    const adminId = (request as any).user?.id;

    // Determine what kind of update this is
    const { action, updates, serviceId, serviceUpdates, imageAction, imageUrl } =
      body;

    // Handle special actions
    if (action === "disable") {
      vendor.vendorStatus = "suspended";
      vendor.status = "suspended";
      await vendor.save();

      logger.info("Admin disabled vendor", {
        adminId,
        vendorId: id,
      });

      return NextResponse.json({
        success: true,
        message: "Vendor disabled",
      });
    }

    if (action === "enable") {
      vendor.vendorStatus = "active";
      vendor.status = "approved";
      await vendor.save();

      logger.info("Admin enabled vendor", {
        adminId,
        vendorId: id,
      });

      return NextResponse.json({
        success: true,
        message: "Vendor enabled",
      });
    }

    // Handle image removal
    if (action === "removeImage" && imageUrl) {
      vendor.images = (vendor.images || []).filter(
        (img: string) => img !== imageUrl,
      );
      if (vendor.profileImage === imageUrl) {
        vendor.profileImage = undefined;
      }
      await vendor.save();

      logger.info("Admin removed vendor image", {
        adminId,
        vendorId: id,
      });

      return NextResponse.json({
        success: true,
        message: "Image removed",
      });
    }

    // Handle service update
    if (action === "updateService" && serviceId && serviceUpdates) {
      if (!mongoose.Types.ObjectId.isValid(serviceId)) {
        return NextResponse.json(
          { success: false, error: "Invalid service ID" },
          { status: 400 },
        );
      }

      // Validate that this service belongs to this vendor
      const service = await Service.findOne({
        _id: serviceId,
        vendorId: id,
      });
      if (!service) {
        return NextResponse.json(
          { success: false, error: "Service not found for this vendor" },
          { status: 404 },
        );
      }

      // Whitelist allowed service update fields
      const allowedServiceFields = [
        "name",
        "description",
        "price",
        "displayPrice",
        "duration",
        "category",
        "isActive",
        "homeServiceAvailable",
        "features",
      ];
      const sanitizedServiceUpdates: Record<string, unknown> = {};
      for (const key of allowedServiceFields) {
        if (serviceUpdates[key] !== undefined) {
          sanitizedServiceUpdates[key] = serviceUpdates[key];
        }
      }

      if (Object.keys(sanitizedServiceUpdates).length === 0) {
        return NextResponse.json(
          { success: false, error: "No valid service fields to update" },
          { status: 400 },
        );
      }

      sanitizedServiceUpdates.updatedAt = new Date();

      await Service.findByIdAndUpdate(serviceId, sanitizedServiceUpdates, {
        new: true,
      });

      logger.info("Admin updated vendor service", {
        adminId,
        vendorId: id,
        serviceId,
        fields: Object.keys(sanitizedServiceUpdates),
      });

      return NextResponse.json({
        success: true,
        message: "Service updated",
      });
    }

    // Handle vendor profile updates
    if (updates && typeof updates === "object") {
      // Whitelist allowed vendor profile fields
      const allowedVendorFields = [
        "firstName",
        "lastName",
        "phone",
        "businessName",
        "businessType",
        "serviceType",
        "description",
        "businessAddress",
        "profileImage",
        "images",
      ];

      const sanitizedUpdates: Record<string, unknown> = {};
      for (const key of allowedVendorFields) {
        if (updates[key] !== undefined) {
          sanitizedUpdates[key] = updates[key];
        }
      }

      if (Object.keys(sanitizedUpdates).length === 0) {
        return NextResponse.json(
          { success: false, error: "No valid fields to update" },
          { status: 400 },
        );
      }

      // Apply updates silently — no notification to vendor
      await Vendor.findByIdAndUpdate(
        id,
        { $set: sanitizedUpdates },
        { new: true },
      );

      logger.info("Admin updated vendor profile", {
        adminId,
        vendorId: id,
        fields: Object.keys(sanitizedUpdates),
      });

      return NextResponse.json({
        success: true,
        message: "Vendor profile updated",
      });
    }

    return NextResponse.json(
      { success: false, error: "No valid action or updates provided" },
      { status: 400 },
    );
  } catch (error) {
    logger.error("Error updating vendor", { error });
    return NextResponse.json(
      { success: false, error: "Failed to update vendor" },
      { status: 500 },
    );
  }
}

export const GET = requirePermission(
  PERMISSIONS.MANAGE_USERS,
  getVendorDetailHandler,
);
export const PATCH = requirePermission(
  PERMISSIONS.MANAGE_USERS,
  updateVendorHandler,
);
