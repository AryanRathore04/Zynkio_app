"use client";

import { useState, useEffect } from "react";
import { format, formatDistanceToNow } from "date-fns";
import { MessageSquare, Loader2 } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";

interface ChatRoomPreview {
  _id: string;
  bookingId: string;
  customerId: string;
  vendorId: string;
  status: "active" | "closed";
  lastMessageAt: string;
  unreadCount: number;
  participants: {
    customer: {
      _id: string;
      firstName: string;
      lastName: string;
      profileImage?: string;
    } | null;
    vendor: {
      _id: string;
      businessName: string;
      profileImage?: string;
    } | null;
  };
  lastMessage: {
    _id: string;
    content: string;
    senderId: string;
    senderRole: "customer" | "vendor";
    createdAt: string;
  } | null;
  booking: {
    status: string;
    datetime: string;
  } | null;
}

interface ChatListProps {
  currentUserId: string;
  currentUserRole: "customer" | "vendor";
  onChatSelect: (bookingId: string) => void;
  selectedChatId?: string;
}

export function ChatList({
  currentUserId,
  currentUserRole,
  onChatSelect,
  selectedChatId,
}: ChatListProps) {
  const [chatRooms, setChatRooms] = useState<ChatRoomPreview[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchChatRooms = async () => {
      try {
        setLoading(true);
        const token = localStorage.getItem("accessToken");

        const response = await fetch("/api/chat/rooms", {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        if (!response.ok) {
          throw new Error("Failed to fetch chats");
        }

        const data = await response.json();
        setChatRooms(data.data.chatRooms);
      } catch (err) {
        console.error("Failed to fetch chat rooms:", err);
        setError("Failed to load chats");
      } finally {
        setLoading(false);
      }
    };

    fetchChatRooms();

    // Refresh chat list every 30 seconds
    const interval = setInterval(fetchChatRooms, 30000);
    return () => clearInterval(interval);
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-48">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center p-6 text-sm text-muted-foreground">
        {error}
      </div>
    );
  }

  if (chatRooms.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-48 text-center p-6">
        <MessageSquare className="h-12 w-12 text-muted-foreground mb-3" />
        <p className="text-sm font-medium mb-1">No chats yet</p>
        <p className="text-xs text-muted-foreground">
          Your conversations will appear here after booking
        </p>
      </div>
    );
  }

  return (
    <div className="divide-y divide-border/30">
      {chatRooms.map((room) => {
        const otherParticipant =
          currentUserRole === "customer"
            ? room.participants.vendor
            : room.participants.customer;
        const otherParticipantName =
          currentUserRole === "customer"
            ? room.participants.vendor?.businessName
            : room.participants.customer
            ? `${room.participants.customer.firstName} ${room.participants.customer.lastName}`
            : "User";

        const isSelected = selectedChatId === room.bookingId;

        return (
          <div
            key={room._id}
            onClick={() => onChatSelect(room.bookingId)}
            className={`p-4 md:p-5 cursor-pointer transition-all duration-200 ${
              isSelected
                ? "bg-muted/80 border-l-4 border-primary"
                : "hover:bg-muted/40"
            }`}
          >
            <div className="flex items-start gap-3 md:gap-4">
              <Avatar className="h-12 w-12 md:h-14 md:w-14 flex-shrink-0">
                <AvatarImage src={otherParticipant?.profileImage} />
                <AvatarFallback className="bg-primary/20 text-primary text-lg">
                  {otherParticipantName?.charAt(0).toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <div className="flex-1 min-w-0">
                <div className="flex items-start justify-between gap-2 mb-1.5.5">
                  <h3 className="font-semibold text-sm md:text-base truncate text-foreground">
                    {otherParticipantName}
                  </h3>
                  {room.lastMessage && (
                    <span className="text-xs text-muted-foreground whitespace-nowrap flex-shrink-0">
                      {formatDistanceToNow(
                        new Date(room.lastMessage.createdAt),
                        { addSuffix: true },
                      )}
                    </span>
                  )}
                </div>
                {room.lastMessage && (
                  <p className="text-sm text-muted-foreground truncate mb-2">
                    {room.lastMessage.senderRole === currentUserRole
                      ? "You: "
                      : ""}
                    {room.lastMessage.content}
                  </p>
                )}
                <div className="flex items-center gap-2 mt-2">
                  {room.booking && (
                    <Badge variant="outline" className="text-xs border-border">
                      {room.booking.status}
                    </Badge>
                  )}
                  {room.unreadCount > 0 && (
                    <Badge className="text-xs bg-primary text-primary-foreground">
                      {room.unreadCount} new
                    </Badge>
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
