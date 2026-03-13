import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { requireAuth } from "@/lib/middleware";
import { validateInput, sanitizeObject } from "@/lib/validation";
import { z } from "zod";
import { serverLogger as logger } from "@/lib/logger";

const vendorCouponSchema = z.object({
  code: z
    .string()
    .min(3)
    .max(20)
    .regex(/^[A-Z0-9]+$/),
  title: z.string().min(1).max(100),
  description: z.string().max(500).optional(),
  backgroundImage: z.string().optional(),
  category: z
    .enum(["Hair", "Makeup", "Facial", "Spa", "Nails", "General", "First Booking"])
    .default("General"),
  type: z.enum(["percentage", "fixed_amount"]),
  value: z.number().min(0),
  minimumAmount: z.number().min(0).optional(),
  maximumDiscount: z.number().min(0).optional(),
  serviceCategories: z.array(z.string()).optional(),
  serviceIds: z.array(z.string()).optional(),
  maxUses: z.number().min(1).optional(),
  maxUsesPerCustomer: z.number().min(1).default(1),
  startDate: z.string().datetime(),
  endDate: z.string().datetime(),
  isActive: z.boolean().default(true),
});

export const dynamic = "force-dynamic";

// GET /api/vendor/coupons - Get vendor's coupons
async function getCouponsHandler(request: NextRequest) {
  try {
    const currentUser = (
      request as unknown as { user?: { id: string; userType: string } }
    ).user;

    if (!currentUser || currentUser.userType !== "vendor") {
      return NextResponse.json(
        { error: "Unauthorized - Vendor access required" },
        { status: 403 },
      );
    }

    await connectDB();
    const Coupon = (await import("@/models/Coupon")).default;

    // Get query parameters
    const searchParams = request.nextUrl.searchParams;
    const status = searchParams.get("status");
    const category = searchParams.get("category");

    // Build query - vendor can only see their own coupons
    const query: any = { vendorId: currentUser.id };

    if (status === "active") {
      query.isActive = true;
      query.endDate = { $gte: new Date() };
    } else if (status === "inactive") {
      query.isActive = false;
    } else if (status === "expired") {
      query.endDate = { $lt: new Date() };
    }

    if (category) {
      query.category = category;
    }

    const coupons = await Coupon.find(query).sort({ createdAt: -1 }).lean();

    logger.info("Vendor coupons fetched successfully", {
      vendorId: currentUser.id,
      count: coupons.length,
    });

    return NextResponse.json({
      success: true,
      coupons,
    });
  } catch (error) {
    logger.error("Fetch vendor coupons error:", { error });
    return NextResponse.json(
      { error: "Failed to fetch coupons" },
      { status: 500 },
    );
  }
}

// POST /api/vendor/coupons - Create new vendor coupon
async function createCouponHandler(request: NextRequest) {
  try {
    const currentUser = (
      request as unknown as { user?: { id: string; userType: string } }
    ).user;

    if (!currentUser || currentUser.userType !== "vendor") {
      return NextResponse.json(
        { error: "Unauthorized - Vendor access required" },
        { status: 403 },
      );
    }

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

    // Vendors cannot create free service coupons (admin only)
    if (sanitized.type === "free_service") {
      return NextResponse.json(
        { error: "Vendors cannot create free service coupons" },
        { status: 403 },
      );
    }

    const validation = validateInput(vendorCouponSchema, sanitized);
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

    // Create vendor coupon - MUST include vendorId
    const coupon = new Coupon({
      ...validatedData,
      code: validatedData.code.toUpperCase(),
      vendorId: currentUser.id, // Vendor-specific coupon
      createdBy: currentUser.id,
      currentUses: 0,
      usedBy: [],
    });

    await coupon.save();

    logger.info("Vendor coupon created successfully", {
      vendorId: currentUser.id,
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
    logger.error("Create vendor coupon error:", { error });
    return NextResponse.json(
      { error: "Failed to create coupon" },
      { status: 500 },
    );
  }
}

export async function GET(request: NextRequest) {
  return requireAuth(getCouponsHandler)(request);
}

export async function POST(request: NextRequest) {
  return requireAuth(createCouponHandler)(request);
}
