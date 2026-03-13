import { NextRequest, NextResponse } from "next/server";
import { requirePermission } from "@/lib/middleware";
import { connectDB } from "@/lib/mongodb";
import { PERMISSIONS } from "@/lib/permissions";
import { serverLogger as logger } from "@/lib/logger";
import mongoose from "mongoose";

export const dynamic = "force-dynamic";

/**
 * POST /api/admin/fix-vendor-ids
 *
 * Retroactively re-generates vendorIds for all approved vendors whose current
 * ID starts with "OTH000000" — the fallback that fires when businessType and
 * zipCode are both missing at approval time.
 *
 * Pass { dryRun: true } in the request body to preview changes without saving.
 */
async function fixVendorIdsHandler(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const dryRun: boolean = body.dryRun === true;
    // Optional: fix a single vendor by MongoDB _id
    const mongoId: string | undefined =
      typeof body.mongoId === "string" && body.mongoId ? body.mongoId : undefined;

    await connectDB();
    const Vendor = (await import("@/models/Vendor")).default;
    const { generateVendorId } = await import("@/lib/vendor-id-generator");

    // Build query: specific vendor OR all vendors with the OTH000000 fallback ID
    const query = mongoId
      ? { _id: new mongoose.Types.ObjectId(mongoId) }
      : { vendorId: { $regex: /^OTH000000/ }, status: "approved" };

    const badVendors = await Vendor.find(query)
      .select("_id vendorId businessType businessName businessAddress")
      .lean<{ _id: mongoose.Types.ObjectId; vendorId?: string; businessType?: string; businessName?: string; businessAddress?: { zipCode?: string } }[]>();

    if (badVendors.length === 0) {
      return NextResponse.json({
        success: true,
        message: mongoId
          ? "Vendor not found."
          : "No vendors with OTH000000 IDs found — nothing to fix.",
        fixed: 0,
        dryRun,
      });
    }

    const results: Array<{
      id: string;
      oldVendorId: string;
      newVendorId: string;
      businessType?: string;
      businessName?: string;
      zipCode?: string;
    }> = [];

    for (const vendor of badVendors) {
      const oldVendorId = vendor.vendorId as string;
      const businessType = vendor.businessType;
      const businessName = vendor.businessName;
      const zipCode = vendor.businessAddress?.zipCode;

      // generateVendorId already handles undefined gracefully; it uses
      // businessName as a fallback if businessType produces "OTH"
      const newVendorId = await generateVendorId(
        businessType,
        zipCode,
        businessName,
      );

      results.push({
        id: vendor._id.toString(),
        oldVendorId,
        newVendorId,
        businessType,
        businessName,
        zipCode,
      });

      if (!dryRun) {
        await Vendor.findByIdAndUpdate(vendor._id, {
          vendorId: newVendorId,
        });
        logger.info("Fixed vendor ID (retroactive)", {
          vendorMongoId: vendor._id.toString(),
          oldVendorId,
          newVendorId,
          businessType,
          businessName,
          zipCode,
        });
      }
    }

    return NextResponse.json({
      success: true,
      dryRun,
      fixed: results.length,
      message: dryRun
        ? `DRY RUN — ${results.length} vendor IDs would be updated (pass dryRun: false to apply).`
        : `Successfully updated ${results.length} vendor ID(s).`,
      results,
    });
  } catch (error) {
    logger.error("fix-vendor-ids error", {
      error: error instanceof Error ? error.message : String(error),
    });
    return NextResponse.json(
      { error: "Failed to fix vendor IDs", message: String(error) },
      { status: 500 },
    );
  }
}

export const POST = requirePermission(
  PERMISSIONS.APPROVE_VENDORS,
  fixVendorIdsHandler,
);
