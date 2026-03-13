import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { requireAuth } from "@/lib/middleware";
import type { AuthenticatedRequest } from "@/lib/middleware/auth";
import { serverLogger as logger } from "@/lib/logger";

export const dynamic = "force-dynamic";

/**
 * GET /api/chat/rooms
 * Fetch all chat rooms for the authenticated user
 *
 * Returns list of active chats with last message preview
 */
async function getChatRoomsHandler(request: NextRequest) {
  try {
    const currentUser = (request as AuthenticatedRequest).user;

    if (!currentUser) {
      return NextResponse.json(
        { error: "Authentication required" },
        { status: 401 },
      );
    }

    await connectDB();

    const ChatRoom = (await import("../../../../models/ChatRoom")).default;
    const Message = (await import("../../../../models/Message")).default;
    const Customer = (await import("../../../../models/Customer")).default;
    const Vendor = (await import("../../../../models/Vendor")).default;
    const Booking = (await import("../../../../models/Booking")).default;

    // Build query based on user type
    const query: any = {};
    if (currentUser.userType === "customer") {
      query.customerId = currentUser.id;
    } else if (currentUser.userType === "vendor") {
      query.vendorId = currentUser.id;
    } else {
      return NextResponse.json(
        { error: "Invalid user type for chat access" },
        { status: 403 },
      );
    }

    // Fetch chat rooms sorted by recent activity
    const chatRooms = await ChatRoom.find(query)
      .sort({ lastMessageAt: -1 })
      .lean();

    // Optimized: Batch fetching to avoid N+1 queries
    // Collect all IDs first
    const customerIds = [...new Set(chatRooms.map((r) => r.customerId))];
    const vendorIds = [...new Set(chatRooms.map((r) => r.vendorId))];
    const bookingIds = [...new Set(chatRooms.map((r) => r.bookingId))];
    const chatRoomIds = chatRooms.map((r) => r._id);

    // Fetch all related data in parallel
    const [customers, vendors, bookings, latestMessages] = await Promise.all([
      Customer.find({ _id: { $in: customerIds } })
        .select("firstName lastName profileImage")
        .lean(),
      Vendor.find({ _id: { $in: vendorIds } })
        .select("businessName profileImage")
        .lean(),
      Booking.find({ _id: { $in: bookingIds } })
        .select("status datetime")
        .lean(),
      Message.aggregate([
        { $match: { chatRoomId: { $in: chatRoomIds }, deleted: false } },
        { $sort: { createdAt: -1 } },
        {
          $group: {
            _id: "$chatRoomId",
            lastMessage: { $first: "$$ROOT" },
          },
        },
      ]),
    ]);

    // Create lookup maps for O(1) access
    const customerMap = new Map(
      customers.map((c: any) => [c._id.toString(), c]),
    );
    const vendorMap = new Map(vendors.map((v: any) => [v._id.toString(), v]));
    const bookingMap = new Map(bookings.map((b: any) => [b._id.toString(), b]));
    const messageMap = new Map(
      latestMessages.map((m: any) => [m._id.toString(), m.lastMessage]),
    );

    // Enrich chat rooms using in-memory data
    const enrichedChatRooms = chatRooms.map((room) => {
      const customer: any = customerMap.get(room.customerId.toString());
      const vendor: any = vendorMap.get(room.vendorId.toString());
      const booking: any = bookingMap.get(room.bookingId.toString());
      const lastMessage: any = messageMap.get(room._id.toString());

      return {
        _id: room._id.toString(),
        bookingId: room.bookingId.toString(),
        customerId: room.customerId.toString(),
        vendorId: room.vendorId.toString(),
        status: room.status,
        lastMessageAt: room.lastMessageAt,
        unreadCount:
          currentUser.userType === "customer"
            ? room.unreadCount.customer
            : room.unreadCount.vendor,
        createdAt: room.createdAt,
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
        lastMessage: lastMessage
          ? {
              _id: lastMessage._id.toString(),
              content: lastMessage.content.substring(0, 100), // Preview
              senderId: lastMessage.senderId.toString(),
              senderRole: lastMessage.senderRole,
              createdAt: lastMessage.createdAt,
            }
          : null,
        booking: booking
          ? {
              status: booking.status,
              datetime: booking.datetime,
            }
          : null,
      };
    });

    logger.info("Chat rooms fetched", {
      userId: currentUser.id,
      userType: currentUser.userType,
      count: enrichedChatRooms.length,
    });

    return NextResponse.json({
      success: true,
      data: {
        chatRooms: enrichedChatRooms,
        count: enrichedChatRooms.length,
      },
    });
  } catch (error) {
    logger.error("Error fetching chat rooms", {
      error: error instanceof Error ? error.message : String(error),
      userId: (request as AuthenticatedRequest).user?.id,
    });

    return NextResponse.json(
      {
        error: "Failed to fetch chat rooms",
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

export const GET = requireAuth(getChatRoomsHandler);
