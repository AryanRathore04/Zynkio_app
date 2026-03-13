import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { verifyAuth } from "@/lib/middleware";
import { findUserById, updateUser } from "@/lib/user-model-utils";
import Booking from "@/models/Booking";
import Review from "@/models/Review";
import { serverLogger as logger } from "@/lib/logger";

export async function GET(request: NextRequest) {
  try {
    const user = await verifyAuth(request);
    if (!user) {
      return NextResponse.json(
        { error: "Authentication required" },
        { status: 401 },
      );
    }

    await connectDB();

    const userDoc = await findUserById(user.id, user.userType);
    if (!userDoc) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    // Fetch user statistics
    const [totalBookings, completedBookings, reviewsReceived] =
      await Promise.all([
        Booking.countDocuments({ customerId: userDoc._id.toString() }),
        Booking.countDocuments({
          customerId: userDoc._id.toString(),
          status: "completed",
        }),
        user.userType === "vendor"
          ? Review.countDocuments({
              vendorId: userDoc._id.toString(),
              status: "published",
            })
          : 0,
      ]);

    // Calculate average rating for vendors
    let averageRating = userDoc.rating || 0;
    if (user.userType === "vendor" && reviewsReceived > 0) {
      const ratingAggregation = await Review.aggregate([
        {
          $match: {
            vendorId: userDoc._id.toString(),
            status: "published",
          },
        },
        {
          $group: {
            _id: null,
            avgRating: { $avg: "$rating" },
          },
        },
      ]);
      averageRating =
        ratingAggregation.length > 0
          ? Number(ratingAggregation[0].avgRating.toFixed(1))
          : 0;
    }

    // Calculate member duration
    const memberSince = userDoc.createdAt;
    const daysSinceMember = Math.floor(
      (Date.now() - memberSince.getTime()) / (1000 * 60 * 60 * 24),
    );

    const userProfile = {
      id: userDoc._id.toString(),
      email: userDoc.email,
      firstName: userDoc.firstName,
      lastName: userDoc.lastName,
      phone: userDoc.phone,
      userType: user.userType,
      businessName: userDoc.businessName,
      businessType: userDoc.businessType,
      businessAddress: userDoc.businessAddress,
      profileImage: userDoc.profileImage,
      description: userDoc.description,
      verified: userDoc.verified,
      status: userDoc.status,
      rating: averageRating,
      totalBookings,
      completedBookings,
      reviewsReceived,
      memberSince: memberSince.toISOString(),
      daysSinceMember,
      createdAt: userDoc.createdAt.toISOString(),
      updatedAt: userDoc.updatedAt.toISOString(),
    };

    logger.info("User profile fetched", {
      userId: user.id,
      userType: user.userType,
    });

    return NextResponse.json(
      { user: userProfile },
      {
        status: 200,
        headers: {
          "Cache-Control": "private, no-cache, no-store, must-revalidate",
        },
      },
    );
  } catch (error: any) {
    logger.error("Error fetching user profile", {
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
    });

    return NextResponse.json(
      { error: "Failed to fetch user profile", ...(process.env.NODE_ENV !== "production" && { message: error.message }) },
      { status: 500 },
    );
  }
}

export async function PUT(request: NextRequest) {
  try {
    const user = await verifyAuth(request);
    if (!user) {
      return NextResponse.json(
        { error: "Authentication required" },
        { status: 401 },
      );
    }

    const body = await request.json();
    const {
      firstName,
      lastName,
      phone,
      profileImage,
      description,
      businessName,
      businessType,
      businessAddress,
    } = body;

    // Input validation and sanitization
    const sanitize = (val: any, maxLen: number): string | undefined => {
      if (val === undefined || val === null) return undefined;
      if (typeof val !== "string") return undefined;
      return val.trim().slice(0, maxLen) || undefined;
    };

    const phoneRegex = /^[+]?[\d\s\-()]{6,20}$/;
    const urlRegex = /^https?:\/\/.{1,500}$/;

    await connectDB();

    const updateData: any = {};
    if (firstName !== undefined) updateData.firstName = sanitize(firstName, 50);
    if (lastName !== undefined) updateData.lastName = sanitize(lastName, 50);
    if (phone !== undefined) {
      const cleanPhone = sanitize(phone, 20);
      if (cleanPhone && !phoneRegex.test(cleanPhone)) {
        return NextResponse.json(
          { error: "Invalid phone number format" },
          { status: 400 },
        );
      }
      updateData.phone = cleanPhone;
    }
    if (profileImage !== undefined) {
      const cleanUrl = sanitize(profileImage, 500);
      if (cleanUrl && !urlRegex.test(cleanUrl)) {
        return NextResponse.json(
          { error: "Invalid profile image URL" },
          { status: 400 },
        );
      }
      updateData.profileImage = cleanUrl;
    }
    if (description !== undefined)
      updateData.description = sanitize(description, 1000);
    if (businessName !== undefined)
      updateData.businessName = sanitize(businessName, 100);
    if (businessType !== undefined)
      updateData.businessType = sanitize(businessType, 50);
    if (businessAddress && typeof businessAddress === "object") {
      updateData.businessAddress = {
        street: sanitize(businessAddress.street, 200),
        city: sanitize(businessAddress.city, 100),
        state: sanitize(businessAddress.state, 100),
        zipCode: sanitize(businessAddress.zipCode, 20),
        country: sanitize(businessAddress.country, 100),
      };
    }

    // Remove undefined fields
    Object.keys(updateData).forEach(
      (key) => updateData[key] === undefined && delete updateData[key],
    );

    if (Object.keys(updateData).length === 0) {
      return NextResponse.json(
        { error: "No valid fields to update" },
        { status: 400 },
      );
    }

    const userDoc = await updateUser(user.id, user.userType, updateData);

    if (!userDoc) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    logger.info("User profile updated", {
      userId: user.id,
      fields: Object.keys(updateData),
    });

    const safeUser = userDoc.toSafeObject ? userDoc.toSafeObject() : userDoc;

    return NextResponse.json(
      {
        message: "Profile updated successfully",
        user: safeUser,
      },
      { status: 200 },
    );
  } catch (error: any) {
    logger.error("Error updating user profile", {
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
    });

    return NextResponse.json(
      { error: "Failed to update profile", ...(process.env.NODE_ENV !== "production" && { message: error.message }) },
      { status: 500 },
    );
  }
}
