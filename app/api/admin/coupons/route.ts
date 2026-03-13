import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { requirePermission } from "@/lib/middleware";
import { PERMISSIONS } from "@/lib/permissions";
import type { AuthenticatedRequest } from "@/lib/middleware/auth";
import { validateInput, sanitizeObject } from "@/lib/validation";
import { z } from "zod";
import { serverLogger as logger } from "@/lib/logger";

const couponSchema = z.object({
  code: z
    .string()
    .min(3)
    .max(20)
    .regex(/^[A-Z0-9]+$/),
  title: z.string().min(1).max(100),
  description: z.string().max(500).optional(),
  backgroundImage: z.string().optional(),
  category: z
    .enum([
      "Hair",
      "Makeup",
      "Facial",
      "Spa",
      "Nails",
      "General",
      "First Booking",
    ])
    .default("General"),
  type: z.enum(["percentage", "fixed_amount", "free_service"]),
  value: z.number().min(0),
  minimumAmount: z.number().min(0).optional(),
  maximumDiscount: z.number().min(0).optional(),
  vendorId: z.string().optional(),
  serviceCategories: z.array(z.string()).optional(),
  serviceIds: z.array(z.string()).optional(),
  maxUses: z.number().min(1).optional(),
  maxUsesPerCustomer: z.number().min(1).default(1),
  startDate: z.string().datetime(),
  endDate: z.string().datetime(),
  isActive: z.boolean().default(true),
  firstTimeCustomersOnly: z.boolean().optional(),
  minimumRating: z.number().min(0).max(5).optional(),
  daysOfWeek: z.array(z.number().min(0).max(6)).optional(),
  timeSlots: z
    .array(
      z.object({
        start: z.string().regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/),
        end: z.string().regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/),
      }),
    )
    .optional(),
});

export const dynamic = "force-dynamic";

// GET /api/admin/coupons - Get all coupons
async function getCouponsHandler(request: NextRequest) {
  try {
    const currentUser = (request as any).user;

    await connectDB();
    const Coupon = (await import("@/models/Coupon")).default;

    // Get query parameters
    const searchParams = request.nextUrl.searchParams;
    const status = searchParams.get("status");
    const type = searchParams.get("type");
    const vendorId = searchParams.get("vendorId");

    // Build query
    const query: any = {};
    if (status === "active") {
      query.isActive = true;
      query.endDate = { $gte: new Date() };
    } else if (status === "inactive") {
      query.isActive = false;
    } else if (status === "expired") {
      query.endDate = { $lt: new Date() };
    }

    if (type) {
      query.type = type;
    }

    if (vendorId) {
      query.vendorId = vendorId;
    }

    const coupons = await Coupon.find(query).sort({ createdAt: -1 }).lean();

    logger.info("Coupons fetched successfully", {
      adminId: currentUser.id,
      count: coupons.length,
    });

    return NextResponse.json({
      success: true,
      coupons,
    });
  } catch (error) {
    logger.error("Fetch coupons error:", { error });
    return NextResponse.json(
      { error: "Failed to fetch coupons" },
      { status: 500 },
    );
  }
}

// POST /api/admin/coupons - Create new coupon
async function createCouponHandler(request: NextRequest) {
  try {
    const currentUser = (request as any).user;

    const body = await request.json();
    const sanitized = sanitizeObject(body);

    // Validate dates
    const startDate = new Date(sanitized.startDate);
    const endDate = new Date(sanitized.endDate);

    if (endDate <= startDate) {
      return NextResponse.json(
        { error: "End date must be after start date" },
        { status: 400 },
      );
    }

    // Validate percentage value
    if (sanitized.type === "percentage" && sanitized.value > 100) {
      return NextResponse.json(
        { error: "Percentage value cannot exceed 100" },
        { status: 400 },
      );
    }

    const validation = validateInput(couponSchema, sanitized);
    if (!validation.success) {
      return NextResponse.json(
        { error: "Invalid input", message: validation.error },
        { status: 400 },
      );
    }

    const validatedData = validation.data;

    await connectDB();
    const Coupon = (await import("@/models/Coupon")).default;

    // Check if coupon code already exists
    const existingCoupon = await Coupon.findOne({
      code: validatedData.code.toUpperCase(),
    });
    if (existingCoupon) {
      return NextResponse.json(
        { error: "Coupon code already exists" },
        { status: 409 },
      );
    }

    // Create coupon
    const coupon = new Coupon({
      ...validatedData,
      code: validatedData.code.toUpperCase(),
      createdBy: currentUser.id,
      currentUses: 0,
      usedBy: [],
    });

    await coupon.save();

    logger.info("Coupon created successfully", {
      adminId: currentUser.id,
      couponId: coupon._id,
      code: coupon.code,
    });

    return NextResponse.json(
      {
        success: true,
        message: "Coupon created successfully",
        coupon,
      },
      { status: 201 },
    );
  } catch (error) {
    logger.error("Create coupon error:", { error });
    return NextResponse.json(
      { error: "Failed to create coupon" },
      { status: 500 },
    );
  }
}

export const GET = requirePermission(
  PERMISSIONS.MANAGE_PLATFORM_SETTINGS,
  getCouponsHandler as any,
);

export const POST = requirePermission(
  PERMISSIONS.MANAGE_PLATFORM_SETTINGS,
  createCouponHandler as any,
);
