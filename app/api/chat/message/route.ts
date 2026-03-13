import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { requireAuth } from "@/lib/middleware";
import type { AuthenticatedRequest } from "@/lib/middleware/auth";
import { serverLogger as logger } from "@/lib/logger";
import { z } from "zod";
import { validateInput, sanitizeObject } from "@/lib/validation";
import mongoose from "mongoose";

export const dynamic = "force-dynamic";

const sendMessageSchema = z.object({
  chatRoomId: z.string().min(1, "Chat room ID is required"),
  content: z
    .string()
    .min(1, "Message cannot be empty")
    .max(2000, "Message too long (max 2000 characters)"),
});

/**
 * POST /api/chat/message
 * Send a message in a chat room
 *
 * CRITICAL SECURITY:
 * - Validates user belongs to the chat room
 * - Validates booking is still valid
 * - Sanitizes message content
 */
async function sendMessageHandler(request: NextRequest) {
  try {
    const currentUser = (request as AuthenticatedRequest).user;

    if (!currentUser) {
      return NextResponse.json(
        { error: "Authentication required" },
        { status: 401 },
      );
    }
    const body = await request.json();
    const sanitized = sanitizeObject(body);

    // Validate input
    const validation = validateInput(sendMessageSchema, sanitized);
    if (!validation.success) {
      return NextResponse.json(
        { error: "Invalid input", message: validation.error },
        { status: 400 },
      );
    }

    const { chatRoomId, content } = validation.data;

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
    const Booking = (await import("../../../../models/Booking")).default;

    // STEP 1: Verify chat room exists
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
      logger.warn("Message send denied: User not part of chat", {
        chatRoomId,
        userId: currentUser.id,
      });
      return NextResponse.json(
        { error: "You do not have access to this chat" },
        { status: 403 },
      );
    }

    // STEP 3: Verify booking is still valid
    const booking = await Booking.findById(chatRoom.bookingId);

    if (!booking) {
      return NextResponse.json(
        { error: "Associated booking not found" },
        { status: 404 },
      );
    }

    const ALLOWED_STATUSES = ["confirmed", "in_progress", "completed"];

    if (!ALLOWED_STATUSES.includes(booking.status)) {
      return NextResponse.json(
        {
          error: "Cannot send messages for this booking",
          reason: `Booking status is ${booking.status}`,
        },
        { status: 403 },
      );
    }

    // Check if chat room is closed
    if (chatRoom.status === "closed") {
      return NextResponse.json(
        { error: "This chat has been closed" },
        { status: 403 },
      );
    }

    // STEP 4: Create message (sanitization happens in model pre-save hook)
    const message = await Message.create({
      chatRoomId: chatRoom._id,
      senderId: currentUser.id,
      senderRole: isCustomer ? "customer" : "vendor",
      content: content.trim(),
      readBy: [currentUser.id], // Sender has read their own message
    });

    // STEP 5: Update chat room
    const recipientRole = isCustomer ? "vendor" : "customer";
    await ChatRoom.findByIdAndUpdate(chatRoom._id, {
      lastMessageAt: new Date(),
      $inc: {
        [`unreadCount.${recipientRole}`]: 1,
      },
    });

    logger.info("Message sent", {
      messageId: message._id.toString(),
      chatRoomId,
      senderId: currentUser.id,
      senderRole: isCustomer ? "customer" : "vendor",
    });

    // STEP 6: Trigger notification (async, don't wait)
    const recipientId = isCustomer
      ? chatRoom.vendorId.toString()
      : chatRoom.customerId.toString();

    // Import notification service
    const { NotificationService } = await import("@/lib/notification-service");

    NotificationService.createNotification({
      recipientId: recipientId,
      type: "chat_message",
      title: "New message",
      message: isCustomer
        ? "You have a new message from a customer"
        : "You have a new message from the vendor",
      channels: ["in_app"],
      data: {
        chatRoomId: chatRoom._id.toString(),
        bookingId: chatRoom.bookingId.toString(),
        senderId: currentUser.id,
      },
    }).catch((err: Error) => {
      logger.error("Failed to send chat notification", { error: err });
    });

    return NextResponse.json({
      success: true,
      data: {
        message: {
          _id: message._id.toString(),
          chatRoomId: message.chatRoomId.toString(),
          senderId: message.senderId.toString(),
          senderRole: message.senderRole,
          content: message.content,
          readBy: message.readBy.map((id) => id.toString()),
          createdAt: message.createdAt,
        },
      },
    });
  } catch (error) {
    logger.error("Error sending message", {
      error: error instanceof Error ? error.message : String(error),
      userId: (request as AuthenticatedRequest).user?.id,
    });

    return NextResponse.json(
      {
        error: "Failed to send message",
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

export const POST = requireAuth(sendMessageHandler);
