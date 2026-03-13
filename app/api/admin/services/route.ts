import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { requirePermission } from "@/lib/middleware";
import { PERMISSIONS } from "@/lib/permissions";
import { serverLogger as logger } from "@/lib/logger";
import Service from "@/models/Service";
import Vendor from "@/models/Vendor";

export const dynamic = "force-dynamic";

// GET /api/admin/services - Get all services
async function getServicesHandler(request: NextRequest) {
  try {
    await connectDB();

    // Get all services
    const services = await Service.find().lean();

    // Get unique vendor IDs
    const vendorIds = [
      ...new Set(services.map((s: any) => s.vendorId).filter(Boolean)),
    ];

    // Fetch all vendors
    const vendors = await Vendor.find({ _id: { $in: vendorIds } })
      .select("businessName firstName lastName")
      .lean();

    // Create vendor map for quick lookup
    const vendorMap = new Map(vendors.map((v: any) => [v._id.toString(), v]));

    // Transform services to include vendor name
    const transformedServices = services.map((service: any) => {
      const vendor = vendorMap.get(service.vendorId?.toString());
      const vendorName = vendor
        ? vendor.businessName ||
          `${vendor.firstName || ""} ${vendor.lastName || ""}`.trim() ||
          "Unknown Vendor"
        : "Unknown Vendor";

      return {
        _id: service._id.toString(),
        vendorId: service.vendorId?.toString() || "",
        vendorName,
        name: service.name,
        category: service.category,
        price: service.price,
        duration: service.duration,
        description: service.description || "",
        isActive: service.isActive !== false,
      };
    });

    logger.info("Admin fetched all services", {
      count: transformedServices.length,
    });

    return NextResponse.json({
      success: true,
      services: transformedServices,
    });
  } catch (error) {
    logger.error("Error fetching services for admin", { error });
    return NextResponse.json(
      { success: false, error: "Failed to fetch services" },
      { status: 500 },
    );
  }
}

// SECURITY: Uses requirePermission for full DB validation
export const GET = requirePermission(PERMISSIONS.MANAGE_USERS, getServicesHandler);
