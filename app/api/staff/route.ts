import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { verifyAuth } from "@/lib/middleware";
import {
  validateRequest,
  validateStaffSchedule,
  staffQuerySchema,
  validateInput,
} from "@/lib/validation";
import { serverLogger as logger } from "@/lib/logger";
import { AppError, ValidationError } from "@/lib/errors";
import { staffCreationSchema, staffUpdateSchema } from "@/lib/validation";

// GET /api/staff - List all staff for a vendor (public endpoint for booking)
export async function GET(request: NextRequest) {
  try {
    await connectDB();

    const Staff = (await import("../../../models/Staff")).default;

    const { searchParams } = new URL(request.url);

    // Validate query parameters to prevent NoSQL injection
    // Filter out null values - Zod optional() expects undefined, not null
    const queryParams = {
      vendorId: searchParams.get("vendorId") || undefined,
      serviceId: searchParams.get("serviceId") || undefined,
      isActive: searchParams.get("isActive") || undefined,
      gender: searchParams.get("gender") || undefined,
    };

    console.warn("[STAFF] Received query params:", queryParams);

    const validation = validateInput(staffQuerySchema, queryParams);
    if (!validation.success) {
      logger.warn("Invalid query parameters for staff endpoint", {
        error: validation.error,
        queryParams,
      });
      console.error("Validation failed:", validation.error);
      return NextResponse.json(
        { success: false, error: validation.error },
        { status: 400 },
      );
    }

    const { vendorId, serviceId, isActive, gender } = validation.data;

    // Require vendorId for queries
    if (!vendorId) {
      return NextResponse.json(
        { success: false, error: "vendorId is required" },
        { status: 400 },
      );
    }

    // Try to get authenticated user for additional access control
    // Staff listings are PUBLIC for booking, but vendors get more details
    let user: any = null;
    const authHeader = request.headers.get("authorization");
    if (authHeader) {
      try {
        user = await verifyAuth(request);
        logger.info("Staff query with auth", {
          vendorId,
          userId: user?.id,
          userType: user?.userType,
        });
      } catch (authError) {
        // Auth failed but that's OK - staff listings are public
        logger.info("Staff query without valid auth - public access", {
          vendorId,
        });
      }
    }

    // Access control logic:
    // - Vendors can view their OWN staff with full details (for management)
    // - Anyone (including other vendors) can view other vendors' staff publicly (for booking)
    // - Public access returns limited staff info only
    // No restrictions - staff listings are public for booking purposes

    // Build query with optional gender filter
    const query: any = { vendorId: vendorId, isActive: true };
    if (gender) {
      query.gender = gender;
    }

    const staff = await Staff.find(query)
      .populate("services", "name price duration")
      .sort({ firstName: 1, lastName: 1 })
      .lean(); // Convert to plain JavaScript objects

    logger.info("Staff list retrieved", {
      vendorId: vendorId,
      staffCount: staff.length,
      requestedBy: user?.id || "public",
      userType: user?.userType || "public",
    });

    // Return safe staff data for customers (hide sensitive info)
    // Full data for vendors viewing their own staff and admins
    const shouldReturnFullData =
      user &&
      (user.userType === "admin" ||
        (user.userType === "vendor" && user.id === vendorId));

    const staffData = shouldReturnFullData
      ? staff
      : staff.map((s) => ({
          _id: s._id,
          firstName: s.firstName,
          lastName: s.lastName,
          gender: s.gender,
          specialization: s.specialization,
          services: s.services,
          isActive: s.isActive,
          rating: s.rating,
          experience: s.experience,
          bio: s.bio,
          avatar: s.avatar,
        }));

    return NextResponse.json({
      success: true,
      data: staffData,
    });
  } catch (error) {
    logger.error("Error retrieving staff list", { error });

    if (error instanceof AppError) {
      return NextResponse.json(
        { success: false, error: error.message },
        { status: error.statusCode },
      );
    }

    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 },
    );
  }
}

// POST /api/staff - Create new staff member
export async function POST(request: NextRequest) {
  try {
    const user = await verifyAuth(request);

    if (!user) {
      return NextResponse.json(
        { success: false, error: "Authentication required" },
        { status: 401 },
      );
    }

    // Check if user has permission to manage staff
    if (user.userType !== "admin" && user.userType !== "vendor") {
      return NextResponse.json(
        { success: false, error: "Insufficient permissions" },
        { status: 403 },
      );
    }

    await connectDB();

    const Staff = (await import("../../../models/Staff")).default;
    const Vendor = (await import("../../../models/Vendor")).default;
    const Service = (await import("../../../models/Service")).default;

    const body = await request.json();
    const validatedData = validateRequest(staffCreationSchema, body);

    // Validate schedule if provided
    if (validatedData.schedule) {
      const scheduleValidation = validateStaffSchedule(validatedData.schedule);
      if (!scheduleValidation.isValid) {
        throw new ValidationError(
          `Invalid schedule: ${scheduleValidation.errors.join(", ")}`,
        );
      }
    }

    // Ensure vendor can only create staff for themselves
    const vendorId =
      user.userType === "admin" ? validatedData.vendorId : user.id;

    // Verify vendor exists
    const vendor = await Vendor.findById(vendorId).select("-password");
    if (!vendor) {
      throw new ValidationError("Invalid vendor");
    }

    // Verify all service IDs exist and belong to the vendor
    if (validatedData.services && validatedData.services.length > 0) {
      const services = await Service.find({
        _id: { $in: validatedData.services },
        vendorId,
      });

      if (services.length !== validatedData.services.length) {
        throw new ValidationError(
          "One or more services do not exist or do not belong to this vendor",
        );
      }
    }

    // Check for duplicate email within vendor
    const existingStaff = await Staff.findOne({
      vendorId,
      email: validatedData.email,
    });

    if (existingStaff) {
      throw new ValidationError("Staff member with this email already exists");
    }

    // Import default schedule if no schedule provided
    const { defaultStaffSchedule } = await import("../../../models/Staff");

    const staff = new Staff({
      ...validatedData,
      vendorId,
      isActive: true,
      // Use provided schedule or default schedule
      schedule: validatedData.schedule || defaultStaffSchedule,
    });

    await staff.save();

    logger.info("New staff member created", {
      staffId: staff._id,
      vendorId,
      createdBy: user.id,
      hasSchedule: !!staff.schedule,
    });

    return NextResponse.json(
      {
        success: true,
        data: staff,
        message: "Staff member created successfully",
      },
      { status: 201 },
    );
  } catch (error) {
    logger.error("Error creating staff member", {
      error,
      errorMessage: error instanceof Error ? error.message : String(error),
      errorStack: error instanceof Error ? error.stack : undefined,
    });

    if (error instanceof ValidationError) {
      return NextResponse.json(
        { success: false, error: error.message },
        { status: 400 },
      );
    }

    if (error instanceof AppError) {
      return NextResponse.json(
        { success: false, error: error.message },
        { status: error.statusCode },
      );
    }

    // Return detailed error message in development
    const errorMessage =
      process.env.NODE_ENV !== "production" && error instanceof Error ? error.message : "Internal server error";
    return NextResponse.json(
      { success: false, error: errorMessage },
      { status: 500 },
    );
  }
}
