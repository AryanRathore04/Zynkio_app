import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { requireAuth } from "@/lib/middleware";
import type { AuthenticatedRequest } from "@/lib/middleware/auth";
import { serverLogger as logger } from "@/lib/logger";
import mongoose from "mongoose";

export const dynamic = "force-dynamic";

/**
 * GET /api/chat/room
 * Fetch or create a chat room for a specific booking
 *
 * CRITICAL SECURITY:
 * - Only works with valid, confirmed bookings
 * - User must be either customer or vendor of the booking
 * - Booking status must allow chat
 */
async function getChatRoomHandler(request: NextRequest) {
  try {
    const currentUser = (request as AuthenticatedRequest).user;

    if (!currentUser) {
      return NextResponse.json(
        { error: "Authentication required" },
        { status: 401 },
      );
    }
    const { searchParams } = new URL(request.url);
    const bookingId = searchParams.get("bookingId");

    if (!bookingId) {
      return NextResponse.json(
        { error: "Booking ID is required" },
        { status: 400 },
      );
    }

    // Validate ObjectId format
    if (!mongoose.Types.ObjectId.isValid(bookingId)) {
      return NextResponse.json(
        { error: "Invalid booking ID format" },
        { status: 400 },
      );
    }

    await connectDB();

    const Booking = (await import("../../../../models/Booking")).default;
    const ChatRoom = (await import("../../../../models/ChatRoom")).default;

    // STEP 1: Verify booking exists and belongs to user
    const booking = await Booking.findById(bookingId);

    if (!booking) {
      logger.warn("Chat access denied: Booking not found", {
        bookingId,
        userId: currentUser.id,
      });
      return NextResponse.json({ error: "Booking not found" }, { status: 404 });
    }

    // STEP 2: Verify user is either customer or vendor
    const isCustomer = booking.customerId.toString() === currentUser.id;
    const isVendor = booking.vendorId.toString() === currentUser.id;

    if (!isCustomer && !isVendor) {
      logger.warn("Chat access denied: User not part of booking", {
        bookingId,
        userId: currentUser.id,
        customerId: booking.customerId.toString(),
        vendorId: booking.vendorId.toString(),
      });
      return NextResponse.json(
        { error: "You do not have access to this chat" },
        { status: 403 },
      );
    }

    // STEP 3: Verify booking status allows chat
    const ALLOWED_STATUSES = ["confirmed", "in_progress", "completed"];

    if (!ALLOWED_STATUSES.includes(booking.status)) {
      logger.warn("Chat access denied: Invalid booking status", {
        bookingId,
        status: booking.status,
        userId: currentUser.id,
      });
      return NextResponse.json(
        {
          error: "Chat is not available for this booking",
          reason: `Booking status is ${booking.status}`,
          allowedStatuses: ALLOWED_STATUSES,
        },
        { status: 403 },
      );
    }

    // STEP 4: Find or create chat room
    let chatRoom = await ChatRoom.findOne({ bookingId: booking._id });

    if (!chatRoom) {
      // Auto-create chat room on first access
      chatRoom = await ChatRoom.create({
        bookingId: booking._id,
        customerId: booking.customerId,
        vendorId: booking.vendorId,
        status: "active",
        lastMessageAt: new Date(),
        unreadCount: {
          customer: 0,
          vendor: 0,
        },
      });

      logger.info("Chat room created", {
        chatRoomId: chatRoom._id.toString(),
        bookingId,
        customerId: booking.customerId.toString(),
        vendorId: booking.vendorId.toString(),
      });
    }

    // STEP 5: Return chat room with participant info
    const Customer = (await import("../../../../models/Customer")).default;
    const Vendor = (await import("../../../../models/Vendor")).default;

    const customer = await Customer.findById(booking.customerId).select(
      "firstName lastName profileImage",
    );
    const vendor = await Vendor.findById(booking.vendorId).select(
      "businessName profileImage",
    );

    logger.info("Chat room accessed", {
      chatRoomId: chatRoom._id.toString(),
      bookingId,
      userId: currentUser.id,
      userRole: isCustomer ? "customer" : "vendor",
    });

    return NextResponse.json({
      success: true,
      data: {
        chatRoom: {
          _id: chatRoom._id.toString(),
          bookingId: chatRoom.bookingId.toString(),
          customerId: chatRoom.customerId.toString(),
          vendorId: chatRoom.vendorId.toString(),
          status: chatRoom.status,
          lastMessageAt: chatRoom.lastMessageAt,
          unreadCount: isCustomer
            ? chatRoom.unreadCount.customer
            : chatRoom.unreadCount.vendor,
          createdAt: chatRoom.createdAt,
        },
        participants: {
          customer: customer
            ? {
                _id: customer._id.toString(),
                firstName: customer.firstName,
                lastName: customer.lastName,
                profileImage: customer.profileImage,
              }
            : null,
          vendor: vendor
            ? {
                _id: vendor._id.toString(),
                businessName: vendor.businessName,
                profileImage: vendor.profileImage,
              }
            : null,
        },
        currentUserRole: isCustomer ? "customer" : "vendor",
      },
    });
  } catch (error) {
    logger.error("Error fetching/creating chat room", {
      error: error instanceof Error ? error.message : String(error),
      userId: (request as AuthenticatedRequest).user?.id,
    });

    return NextResponse.json(
      {
        error: "Failed to access chat room",
        details:
          process.env.NODE_ENV === "development"
            ? error instanceof Error
              ? error.message
              : String(error)
            : undefined,
      },
      { status: 500 },
    );
  }
}

export const GET = requireAuth(getChatRoomHandler);
