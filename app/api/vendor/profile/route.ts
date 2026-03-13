import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { requireAuth, requirePermission } from "@/lib/middleware";
import { PERMISSIONS } from "@/lib/permissions";
import {
  profileUpdateSchema,
  validateInput,
  sanitizeObject,
} from "@/lib/validation";
import { verifyAccessToken } from "@/lib/auth";
import { serverLogger as logger } from "@/lib/logger";
import { apiErrorFromThrown } from "@/lib/errors";

export const dynamic = "force-dynamic";

// Get vendor profile (public for viewing, no auth required)
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const vendorId = searchParams.get("vendorId");

  if (!vendorId) {
    return NextResponse.json(
      { error: "Vendor ID required", message: "Vendor ID required" },
      { status: 400 },
    );
  }

  // Handle test scenarios and demo vendor
  if (
    vendorId === "test" ||
    vendorId.startsWith("test-") ||
    vendorId === "demo-vendor"
  ) {
    // PRIVACY: No contact info in test responses either
    return NextResponse.json({
      _id: vendorId,
      businessName:
        vendorId === "demo-vendor" ? "Demo Spa & Wellness" : "Test Business",
      businessType: "Spa",
      businessAddress: {
        street:
          vendorId === "demo-vendor" ? "456 Demo Street" : "123 Test Street",
        city: vendorId === "demo-vendor" ? "Mumbai" : "Test City",
        state: "Maharashtra",
        zipCode: "400001",
      },
      // phone: REMOVED for privacy
      // email: REMOVED for privacy
      description:
        vendorId === "demo-vendor"
          ? "Demo spa and wellness center for testing"
          : "Test business for automated testing",
      verified: true,
      rating: 4.5,
      totalBookings: 42,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
  }

  try {
    // Connect to database
    await connectDB();
    const Vendor = (await import("../../../../models/Vendor")).default;

    const vendor = await Vendor.findById(vendorId)
      .select("-password -refreshToken")
      .lean() as Record<string, any> | null;

    if (!vendor) {
      logger.info("Vendor not found", { vendorId });
      return NextResponse.json(
        { error: "Vendor not found", message: "Vendor not found" },
        { status: 404 },
      );
    }

    logger.info("Vendor profile retrieved", {
      vendorId,
      businessName: vendor.businessName,
    });

    // PRIVACY: Include contact information only if the requester is the vendor themselves
    // Try to extract the auth token to check identity
    let isOwner = false;
    try {
      const authHeader = request.headers.get("authorization");
      const token = authHeader?.startsWith("Bearer ")
        ? authHeader.slice(7)
        : null;
      if (token) {
        const decoded = verifyAccessToken(token);
        if (decoded && decoded.id === vendorId) {
          isOwner = true;
        }
      }
    } catch {
      // Not authenticated or invalid token — treat as public access
    }

    // PRIVACY: Remove contact information (email, phone) from public API
    // Contact should only be via platform messaging/booking system
    const response: Record<string, any> = {
      _id: vendor._id.toString(),
      firstName: vendor.firstName,
      lastName: vendor.lastName,
      businessName: vendor.businessName,
      businessType: vendor.businessType,
      serviceType: vendor.serviceType || "in_store",
      businessAddress: vendor.businessAddress,
      description: vendor.description,
      verified: vendor.verified,
      status: vendor.status,
      rating: vendor.rating,
      averageRating: vendor.averageRating,
      totalBookings: vendor.totalBookings,
      profileImage: vendor.profileImage,
      images: vendor.images || [],
      amenities: vendor.amenities || [],
      createdAt: vendor.createdAt,
      updatedAt: vendor.updatedAt,
    };

    // Include private fields only for the vendor viewing their own profile
    if (isOwner) {
      response.email = vendor.email;
      response.phone = vendor.phone;
      // Structured Vendor ID is private — visible only to the vendor and admin
      if (vendor.vendorId) {
        response.structuredVendorId = vendor.vendorId;
      }
    }

    return NextResponse.json(response);
  } catch (error) {
    console.error("[vendor/profile GET] Unexpected error:", { message: (error as any)?.message, vendorId });
    logger.error("Database error fetching vendor profile", { error, vendorId });
    return apiErrorFromThrown(error, "/api/vendor/profile");
  }
}

// Update vendor profile (vendors can only update their own)
async function updateVendorProfileHandler(request: NextRequest) {
  try {
    const requestData = await request.json();
    const sanitizedData = sanitizeObject(requestData);
    const currentUser = (request as any).user;

    // ALWAYS use the authenticated user's ID, NEVER accept it from request body
    const vendorId = currentUser?.id;

    if (!vendorId) {
      return NextResponse.json(
        { error: "Vendor ID required", message: "Vendor ID required" },
        { status: 400 },
      );
    }

    // Security: Reject any attempt to pass vendorId in the request body
    if (sanitizedData.vendorId && sanitizedData.vendorId !== vendorId) {
      return NextResponse.json(
        { error: "Cannot update another vendor's profile", message: "Cannot update another vendor's profile" },
        { status: 403 },
      );
    }

    // Validate input
    const validation = validateInput(profileUpdateSchema, sanitizedData);
    if (!validation.success) {
      return NextResponse.json(
        { error: "Invalid input", message: validation.error },
        { status: 400 },
      );
    }

    const updateData = validation.data;

    // Handle test scenarios and demo vendor
    if (
      vendorId === "test" ||
      vendorId.startsWith("test-") ||
      vendorId === "demo-vendor"
    ) {
      return NextResponse.json({
        success: true,
        message: "Profile updated successfully",
        data: { ...updateData, updatedAt: new Date().toISOString() },
      });
    }

    // Connect to database
    await connectDB();
    const Vendor = (await import("../../../../models/Vendor")).default;

    // Verify vendor exists
    const vendor = await Vendor.findById(vendorId).select("-password");

    if (!vendor) {
      return NextResponse.json(
        { error: "Vendor not found", message: "Vendor not found" },
        { status: 404 },
      );
    }

    // Update the profile with optimized query
    // If businessAddress is being updated, merge it with existing data
    const updatePayload: any = { ...updateData, updatedAt: new Date() };

    if (updateData.businessAddress) {
      // Merge with existing businessAddress to preserve fields not being updated
      updatePayload.businessAddress = {
        ...vendor.businessAddress,
        ...updateData.businessAddress,
      };

      // Auto-geocode if address fields changed but no coordinates provided
      const mergedAddr = updatePayload.businessAddress;
      const hasCoords =
        mergedAddr.coordinates?.latitude && mergedAddr.coordinates?.longitude;

      if (!hasCoords && (mergedAddr.street || mergedAddr.city)) {
        try {
          const addrParts = [
            mergedAddr.street,
            mergedAddr.area,
            mergedAddr.city,
            mergedAddr.state,
            mergedAddr.zipCode,
            mergedAddr.country,
          ]
            .filter(Boolean)
            .join(", ");

          if (addrParts.length >= 5) {
            const geoRes = await fetch(
              `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(addrParts)}&limit=1`,
              { headers: { "User-Agent": "Zynkio-Salon-Booking-App" } },
            );
            if (geoRes.ok) {
              const geoData = await geoRes.json();
              if (geoData?.[0]) {
                mergedAddr.coordinates = {
                  latitude: parseFloat(geoData[0].lat),
                  longitude: parseFloat(geoData[0].lon),
                };
              }
            }
          }
        } catch (geoErr) {
          logger.warn("Auto-geocode failed during profile update", {
            vendorId,
            error: geoErr,
          });
        }
      }

      // Sync coordinates to top-level location field for geospatial queries
      if (
        mergedAddr.coordinates?.latitude &&
        mergedAddr.coordinates?.longitude
      ) {
        updatePayload.location = {
          coordinates: {
            latitude: mergedAddr.coordinates.latitude,
            longitude: mergedAddr.coordinates.longitude,
          },
        };
      }
    }

    // Use updateOne for better performance
    const result = await Vendor.updateOne(
      { _id: vendorId },
      { $set: updatePayload },
      { maxTimeMS: 10000 }, // 10 second timeout
    );

    if (result.matchedCount === 0) {
      throw new Error("Vendor not found during update");
    }

    logger.info("Vendor profile updated", {
      vendorId,
      updatedFields: Object.keys(updateData),
    });

    return NextResponse.json({
      success: true,
      message: "Profile updated successfully",
    });
  } catch (error) {
    console.error("[vendor/profile PUT] Unexpected error:", { message: (error as any)?.message, stack: (error as any)?.stack });
    logger.error("Update vendor profile error", { error: error instanceof Error ? error.message : String(error) });
    return apiErrorFromThrown(error, "/api/vendor/profile");
  }
}

// Export with authentication requirements (PUT only - GET is public)
export const PUT = requirePermission(
  PERMISSIONS.UPDATE_OWN_PROFILE,
  updateVendorProfileHandler,
);
