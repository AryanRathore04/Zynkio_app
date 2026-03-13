import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { requireAuth } from "@/lib/middleware";
import type { AuthenticatedRequest } from "@/lib/middleware/auth";
import { serverLogger as logger } from "@/lib/logger";
import mongoose from "mongoose";

export const dynamic = "force-dynamic";

/**
 * GET /api/chat/messages
 * Fetch messages for a chat room (paginated)
 *
 * Query params:
 * - chatRoomId: required
 * - limit: optional (default 50, max 100)
 * - before: optional (cursor for pagination)
 */
async function getMessagesHandler(request: NextRequest) {
  try {
    const currentUser = (request as AuthenticatedRequest).user;

    if (!currentUser) {
      return NextResponse.json(
        { error: "Authentication required" },
        { status: 401 },
      );
    }
    const { searchParams } = new URL(request.url);
    const chatRoomId = searchParams.get("chatRoomId");
    const limit = Math.min(
      parseInt(searchParams.get("limit") || "50", 10),
      100,
    );
    const before = searchParams.get("before"); // Message ID for cursor pagination

    if (!chatRoomId) {
      return NextResponse.json(
        { error: "Chat room ID is required" },
        { status: 400 },
      );
    }

    // Validate ObjectId format
    if (!mongoose.Types.ObjectId.isValid(chatRoomId)) {
      return NextResponse.json(
        { error: "Invalid chat room ID format" },
        { status: 400 },
      );
    }

    await connectDB();

    const ChatRoom = (await import("../../../../models/ChatRoom")).default;
    const Message = (await import("../../../../models/Message")).default;

    // STEP 1: Verify chat room exists and user has access
    const chatRoom = await ChatRoom.findById(chatRoomId);

    if (!chatRoom) {
      return NextResponse.json(
        { error: "Chat room not found" },
        { status: 404 },
      );
    }

    // STEP 2: Verify user belongs to chat room
    const isCustomer = chatRoom.customerId.toString() === currentUser.id;
    const isVendor = chatRoom.vendorId.toString() === currentUser.id;

    if (!isCustomer && !isVendor) {
      logger.warn("Messages fetch denied: User not part of chat", {
        chatRoomId,
        userId: currentUser.id,
      });
      return NextResponse.json(
        { error: "You do not have access to this chat" },
        { status: 403 },
      );
    }

    // STEP 3: Build query with cursor pagination
    const query: any = {
      chatRoomId: chatRoom._id,
      deleted: false,
    };

    if (before && mongoose.Types.ObjectId.isValid(before)) {
      query._id = { $lt: new mongoose.Types.ObjectId(before) };
    }

    // STEP 4: Fetch messages (most recent first)
    const messages = await Message.find(query)
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean();

    // STEP 5: Mark messages as read by current user
    const unreadMessageIds = messages
      .filter(
        (msg) =>
          !msg.readBy.map((id) => id.toString()).includes(currentUser.id),
      )
      .map((msg) => msg._id);

    if (unreadMessageIds.length > 0) {
      await Message.updateMany(
        { _id: { $in: unreadMessageIds } },
        { $addToSet: { readBy: currentUser.id } },
      );

      // Reset unread count for current user
      const userRole = isCustomer ? "customer" : "vendor";
      await ChatRoom.findByIdAndUpdate(chatRoom._id, {
        [`unreadCount.${userRole}`]: 0,
      });
    }

    logger.info("Messages fetched", {
      chatRoomId,
      userId: currentUser.id,
      count: messages.length,
      markedAsRead: unreadMessageIds.length,
    });

    return NextResponse.json({
      success: true,
      data: {
        messages: messages.map((msg) => ({
          _id: msg._id.toString(),
          chatRoomId: msg.chatRoomId.toString(),
          senderId: msg.senderId.toString(),
          senderRole: msg.senderRole,
          content: msg.content,
          readBy: msg.readBy.map((id) => id.toString()),
          createdAt: msg.createdAt,
        })),
        hasMore: messages.length === limit,
        nextCursor:
          messages.length > 0
            ? messages[messages.length - 1]._id.toString()
            : null,
      },
    });
  } catch (error) {
    logger.error("Error fetching messages", {
      error: error instanceof Error ? error.message : String(error),
      userId: (request as AuthenticatedRequest).user?.id,
    });

    return NextResponse.json(
      {
        error: "Failed to fetch messages",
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

export const GET = requireAuth(getMessagesHandler);
