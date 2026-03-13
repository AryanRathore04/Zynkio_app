import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { requireAuth } from "@/lib/middleware";
import { sanitizeObject } from "@/lib/validation";
import { serverLogger as logger } from "@/lib/logger";

export const dynamic = "force-dynamic";

// GET /api/admin/coupons/[id] - Get single coupon
async function getCouponHandler(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const currentUser = (
      request as unknown as { user?: { id: string; userType: string } }
    ).user;

    if (!currentUser || currentUser.userType !== "admin") {
      return NextResponse.json(
        { error: "Unauthorized - Admin access required" },
        { status: 403 },
      );
    }

    const { id } = await params;

    await connectDB();
    const Coupon = (await import("@/models/Coupon")).default;

    const coupon = await Coupon.findById(id).lean();

    if (!coupon) {
      return NextResponse.json({ error: "Coupon not found" }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      coupon,
    });
  } catch (error) {
    logger.error("Fetch coupon error:", { error });
    return NextResponse.json(
      { error: "Failed to fetch coupon" },
      { status: 500 },
    );
  }
}

// PUT /api/admin/coupons/[id] - Update coupon
async function updateCouponHandler(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const currentUser = (
      request as unknown as { user?: { id: string; userType: string } }
    ).user;

    if (!currentUser || currentUser.userType !== "admin") {
      return NextResponse.json(
        { error: "Unauthorized - Admin access required" },
        { status: 403 },
      );
    }

    const { id } = await params;
    const body = await request.json();
    const sanitized = sanitizeObject(body);

    await connectDB();
    const Coupon = (await import("@/models/Coupon")).default;

    const coupon = await Coupon.findById(id);

    if (!coupon) {
      return NextResponse.json({ error: "Coupon not found" }, { status: 404 });
    }

    // If updating dates, validate them
    if (sanitized.startDate || sanitized.endDate) {
      const startDate = new Date(sanitized.startDate || coupon.startDate);
      const endDate = new Date(sanitized.endDate || coupon.endDate);

      if (endDate <= startDate) {
        return NextResponse.json(
          { error: "End date must be after start date" },
          { status: 400 },
        );
      }
    }

    // If updating percentage value, validate it
    const effectiveType = sanitized.type || coupon.type;
    const effectiveValue = sanitized.value ?? coupon.value;
    if (effectiveType === "percentage" && effectiveValue > 100) {
      return NextResponse.json(
        { error: "Percentage value cannot exceed 100" },
        { status: 400 },
      );
    }

    // If changing code, check for duplicates
    if (sanitized.code && sanitized.code !== coupon.code) {
      const existingCoupon = await Coupon.findOne({
        code: sanitized.code.toUpperCase(),
        _id: { $ne: id },
      });
      if (existingCoupon) {
        return NextResponse.json(
          { error: "Coupon code already exists" },
          { status: 409 },
        );
      }
      sanitized.code = sanitized.code.toUpperCase();
    }

    // SECURITY: Allowlist fields to prevent mass assignment
    const ALLOWED_COUPON_FIELDS = new Set([
      'code', 'title', 'description', 'type', 'value', 'category',
      'minimumAmount', 'maximumDiscount', 'backgroundImage',
      'startDate', 'endDate', 'maxUses', 'maxUsesPerCustomer', 'isActive',
      'serviceCategories', 'serviceIds', 'vendorId',
      'firstTimeCustomersOnly', 'minimumRating', 'daysOfWeek', 'timeSlots',
    ]);

    // Update coupon - only allowlisted fields
    Object.keys(sanitized).forEach((key) => {
      if (!ALLOWED_COUPON_FIELDS.has(key)) return; // Skip disallowed fields
      if (sanitized[key] === undefined) {
        // If undefined is explicitly sent, unset the field
        coupon.set(key, undefined);
      } else {
        // Otherwise, set the new value
        coupon.set(key, sanitized[key]);
      }
    });

    await coupon.save();

    logger.info("Coupon updated successfully", {
      adminId: currentUser.id,
      couponId: coupon._id,
      code: coupon.code,
    });

    return NextResponse.json({
      success: true,
      message: "Coupon updated successfully",
      coupon,
    });
  } catch (error) {
    logger.error("Update coupon error:", { error });
    return NextResponse.json(
      { error: "Failed to update coupon" },
      { status: 500 },
    );
  }
}

// DELETE /api/admin/coupons/[id] - Delete coupon
async function deleteCouponHandler(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const currentUser = (
      request as unknown as { user?: { id: string; userType: string } }
    ).user;

    if (!currentUser || currentUser.userType !== "admin") {
      return NextResponse.json(
        { error: "Unauthorized - Admin access required" },
        { status: 403 },
      );
    }

    const { id } = await params;

    await connectDB();
    const Coupon = (await import("@/models/Coupon")).default;

    const coupon = await Coupon.findById(id);

    if (!coupon) {
      return NextResponse.json({ error: "Coupon not found" }, { status: 404 });
    }

    // Check if coupon has been used
    if (coupon.currentUses > 0) {
      return NextResponse.json(
        {
          error:
            "Cannot delete coupon that has been used. Consider deactivating it instead.",
        },
        { status: 400 },
      );
    }

    await Coupon.findByIdAndDelete(id);

    logger.info("Coupon deleted successfully", {
      adminId: currentUser.id,
      couponId: id,
      code: coupon.code,
    });

    return NextResponse.json({
      success: true,
      message: "Coupon deleted successfully",
    });
  } catch (error) {
    logger.error("Delete coupon error:", { error });
    return NextResponse.json(
      { error: "Failed to delete coupon" },
      { status: 500 },
    );
  }
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  return requireAuth((req: NextRequest) => getCouponHandler(req, context))(
    request,
  );
}

export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  return requireAuth((req: NextRequest) => updateCouponHandler(req, context))(
    request,
  );
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  return requireAuth((req: NextRequest) => deleteCouponHandler(req, context))(
    request,
  );
}
