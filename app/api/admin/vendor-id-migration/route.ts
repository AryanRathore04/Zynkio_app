import { NextRequest, NextResponse } from "next/server";
import { requirePermission } from "@/lib/middleware";
import { connectDB } from "@/lib/mongodb";
import { PERMISSIONS } from "@/lib/permissions";
import { serverLogger as logger } from "@/lib/logger";

export const dynamic = "force-dynamic";

/**
 * GET /api/admin/vendor-id-migration
 * Preview vendors that are missing a vendorId (dry run).
 */
async function previewMigrationHandler(_request: NextRequest) {
  try {
    await connectDB();
    const Vendor = (await import("@/models/Vendor")).default;

    const vendorsWithoutId = await Vendor.find({ vendorId: { $in: [null, undefined, ""] } })
      .select("_id firstName lastName businessName businessType businessAddress status")
      .lean();

    return NextResponse.json({
      total: vendorsWithoutId.length,
      vendors: vendorsWithoutId.map((v: any) => ({
        id: v._id,
        name: `${v.firstName} ${v.lastName}`,
        businessName: v.businessName,
        businessType: v.businessType,
        zipCode: v.businessAddress?.zipCode,
        status: v.status,
      })),
    });
  } catch (error) {
    logger.error("Vendor ID migration preview failed", {
      error: error instanceof Error ? error.message : String(error),
    });
    return NextResponse.json(
      { error: "Failed to preview migration" },
      { status: 500 },
    );
  }
}

/**
 * POST /api/admin/vendor-id-migration
 * Assign vendorIds to all existing vendors that are missing one.
 */
async function runMigrationHandler(_request: NextRequest) {
  try {
    await connectDB();
    const Vendor = (await import("@/models/Vendor")).default;
    const { generateVendorId } = await import("@/lib/vendor-id-generator");

    // Find all vendors missing vendorId, process approved/active ones first
    const vendorsWithoutId = await Vendor.find({ vendorId: { $in: [null, undefined, ""] } })
      .select("_id businessType businessAddress status")
      .sort({ status: 1, createdAt: 1 })
      .lean();

    if (vendorsWithoutId.length === 0) {
      return NextResponse.json({
        success: true,
        message: "All vendors already have vendor IDs. No migration needed.",
        updated: 0,
        failed: 0,
      });
    }

    let updated = 0;
    let failed = 0;
    const errors: string[] = [];

    for (const vendor of vendorsWithoutId) {
      try {
        const newVendorId = await generateVendorId(
          (vendor as any).businessType,
          (vendor as any).businessAddress?.zipCode,
        );

        await Vendor.findByIdAndUpdate((vendor as any)._id, {
          vendorId: newVendorId,
        });

        logger.info("Assigned vendor ID during migration", {
          vendorDbId: (vendor as any)._id,
          newVendorId,
        });

        updated++;
      } catch (err) {
        const msg = `Vendor ${(vendor as any)._id}: ${err instanceof Error ? err.message : String(err)}`;
        errors.push(msg);
        logger.error("Failed to assign vendor ID", { vendorDbId: (vendor as any)._id, error: msg });
        failed++;
      }
    }

    return NextResponse.json({
      success: true,
      message: `Migration complete. ${updated} vendor(s) updated, ${failed} failed.`,
      updated,
      failed,
      errors: errors.length > 0 ? errors : undefined,
    });
  } catch (error) {
    logger.error("Vendor ID migration failed", {
      error: error instanceof Error ? error.message : String(error),
    });
    return NextResponse.json(
      { error: "Migration failed", message: error instanceof Error ? error.message : "Unknown error" },
      { status: 500 },
    );
  }
}

export const GET = requirePermission(PERMISSIONS.MANAGE_USERS, previewMigrationHandler);
export const POST = requirePermission(PERMISSIONS.MANAGE_USERS, runMigrationHandler);
