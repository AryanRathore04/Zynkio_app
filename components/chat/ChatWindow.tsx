"use client";

import { useState, useEffect, useRef } from "react";
import { format } from "date-fns";
import { Loader2, Send, ArrowLeft, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { toast } from "@/hooks/use-toast";
import { AppScrollArea } from "@/components/ui/AppScrollArea";

interface Message {
  _id: string;
  chatRoomId: string;
  senderId: string;
  senderRole: "customer" | "vendor";
  content: string;
  readBy: string[];
  createdAt: string;
}

interface ChatRoom {
  _id: string;
  bookingId: string;
  customerId: string;
  vendorId: string;
  status: "active" | "closed";
  lastMessageAt: string;
  unreadCount: number;
  createdAt: string;
}

interface Participant {
  _id: string;
  firstName?: string;
  lastName?: string;
  businessName?: string;
  profileImage?: string;
}

interface ChatWindowProps {
  bookingId: string;
  currentUserId: string;
  currentUserRole: "customer" | "vendor";
  onClose?: () => void;
}

export function ChatWindow({
  bookingId,
  currentUserId,
  currentUserRole,
  onClose,
}: ChatWindowProps) {
  const [chatRoom, setChatRoom] = useState<ChatRoom | null>(null);
  const [participants, setParticipants] = useState<{
    customer: Participant | null;
    vendor: Participant | null;
  } | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  // Auto-scroll to bottom when new messages arrive
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // Fetch chat room and initial messages
  useEffect(() => {
    const initializeChat = async () => {
      try {
        setLoading(true);
        setError(null);

        const token = localStorage.getItem("accessToken");

        // Fetch or create chat room
        const roomResponse = await fetch(
          `/api/chat/room?bookingId=${bookingId}`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          },
        );

        if (!roomResponse.ok) {
          const errorData = await roomResponse.json();
          throw new Error(errorData.error || "Failed to access chat");
        }

        const roomData = await roomResponse.json();
        setChatRoom(roomData.data.chatRoom);
        setParticipants(roomData.data.participants);

        // Fetch messages
        const messagesResponse = await fetch(
          `/api/chat/messages?chatRoomId=${roomData.data.chatRoom._id}&limit=50`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          },
        );

        if (messagesResponse.ok) {
          const messagesData = await messagesResponse.json();
          setMessages(messagesData.data.messages.reverse()); // Reverse to show oldest first
          setHasMore(messagesData.data.hasMore);
        }
      } catch (err) {
        console.error("Failed to initialize chat:", err);
        setError(
          err instanceof Error
            ? err.message
            : "Failed to load chat. Please try again.",
        );
      } finally {
        setLoading(false);
      }
    };

    initializeChat();
  }, [bookingId]);

  // Poll for new messages every 5 seconds
  useEffect(() => {
    if (!chatRoom) return;
    const token = localStorage.getItem("accessToken");
    if (!token) return;

    const pollMessages = async () => {
      try {
        const res = await fetch(
          `/api/chat/messages?chatRoomId=${chatRoom._id}&limit=50`,
          { headers: { Authorization: `Bearer ${token}` } },
        );
        if (res.ok) {
          const data = await res.json();
          const newMessages = data.data?.messages?.reverse() || [];
          setMessages((prev) => {
            // Only update if new messages exist (compare by last message id)
            if (
              newMessages.length > 0 &&
              (prev.length === 0 ||
                newMessages[newMessages.length - 1]._id !==
                  prev[prev.length - 1]._id)
            ) {
              return newMessages;
            }
            return prev;
          });
        }
      } catch {
        // Silently fail on polling errors — don't disrupt the user
      }
    };

    const intervalId = setInterval(pollMessages, 5000);
    return () => clearInterval(intervalId);
  }, [chatRoom]);

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!newMessage.trim() || !chatRoom) return;

    try {
      setSending(true);
      const token = localStorage.getItem("accessToken");

      const response = await fetch("/api/chat/message", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          chatRoomId: chatRoom._id,
          content: newMessage.trim(),
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Failed to send message");
      }

      const data = await response.json();
      setMessages((prev) => [...prev, data.data.message]);
      setNewMessage("");
    } catch (err) {
      console.error("Failed to send message:", err);
      toast({
        title: "Failed to send message",
        description: err instanceof Error ? err.message : "Please try again",
        variant: "destructive",
      });
    } finally {
      setSending(false);
    }
  };

  // Get other participant's info
  const otherParticipant =
    currentUserRole === "customer"
      ? participants?.vendor
      : participants?.customer;
  const otherParticipantName =
    currentUserRole === "customer"
      ? participants?.vendor?.businessName
      : participants?.customer
        ? `${participants.customer.firstName} ${participants.customer.lastName}`
        : "User";

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full min-h-[400px]">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin text-primary mx-auto mb-4" />
          <p className="text-sm text-muted-foreground">Loading chat...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6 max-w-md mx-auto mt-8 bg-card border border-border rounded-lg">
        <div className="flex items-start gap-3">
          <AlertCircle className="h-5 w-5 text-destructive mt-0.5" />
          <div>
            <h3 className="font-semibold text-destructive mb-2">
              Chat Unavailable
            </h3>
            <p className="text-sm text-muted-foreground mb-4">{error}</p>
            {onClose && (
              <Button onClick={onClose} variant="outline" size="sm">
                Go Back
              </Button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full max-h-screen bg-background">
      {/* Header */}
      <div className="flex items-center gap-3 p-4 border-b border-border bg-card/50 backdrop-blur-sm sticky top-0 z-10">
        {onClose && (
          <Button
            variant="ghost"
            size="icon"
            onClick={onClose}
            className="md:hidden"
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
        )}
        <Avatar className="h-10 w-10">
          <AvatarImage src={otherParticipant?.profileImage} />
          <AvatarFallback className="bg-primary/20 text-primary">
            {otherParticipantName?.charAt(0).toUpperCase()}
          </AvatarFallback>
        </Avatar>
        <div className="flex-1 min-w-0">
          <h2 className="font-semibold text-sm md:text-base truncate text-foreground">
            {otherParticipantName}
          </h2>
          <p className="text-xs text-muted-foreground">
            {chatRoom?.status === "active" ? "Active" : "Chat closed"}
          </p>
        </div>
      </div>

      {/* Messages */}
      <AppScrollArea
        className="flex-1 p-4 md:p-6 pb-24 md:pb-6"
        scrollbarSize="thin"
      >
        <div className="space-y-3 md:space-y-4">
          {messages.length === 0 ? (
            <div className="flex items-center justify-center h-full">
              <div className="text-center max-w-sm">
                <p className="text-sm text-muted-foreground mb-2">
                  No messages yet
                </p>
                <p className="text-xs text-muted-foreground">
                  Start the conversation by sending a message
                </p>
              </div>
            </div>
          ) : (
            <>
              {messages.map((message) => {
                const isCurrentUser = message.senderId === currentUserId;
                return (
                  <div
                    key={message._id}
                    className={`flex ${
                      isCurrentUser ? "justify-end" : "justify-start"
                    }`}
                  >
                    <div
                      className={`max-w-[75%] md:max-w-[60%] rounded-xl p-3 md:p-4 shadow-sm ${
                        isCurrentUser
                          ? "bg-primary text-primary-foreground"
                          : "bg-muted text-foreground"
                      }`}
                    >
                      <p className="text-sm whitespace-pre-wrap break-words">
                        {message.content}
                      </p>
                      <p
                        className={`text-xs mt-1 ${
                          isCurrentUser
                            ? "text-primary-foreground/70"
                            : "text-muted-foreground"
                        }`}
                      >
                        {format(new Date(message.createdAt), "h:mm a")}
                      </p>
                    </div>
                  </div>
                );
              })}
              <div ref={messagesEndRef} />
            </>
          )}
        </div>
      </AppScrollArea>

      {/* Quick Reply Templates (vendor only) */}
      {currentUserRole === "vendor" && chatRoom?.status === "active" && (
        <div className="px-4 pt-2 pb-0 border-t border-border/50 bg-card/50 fixed md:sticky bottom-[calc(4rem+56px)] md:bottom-auto left-0 right-0 z-30 md:z-auto overflow-x-auto">
          <div className="flex gap-2 pb-2">
            {[
              "On my way!",
              "Service confirmed ✓",
              "Running 10 min late",
              "See you at your appointment!",
              "Thank you for choosing us!",
            ].map((template) => (
              <button
                key={template}
                type="button"
                onClick={() => setNewMessage(template)}
                className="whitespace-nowrap text-xs px-3 py-1.5 rounded-full border border-border bg-muted hover:bg-accent transition-colors text-foreground shrink-0"
              >
                {template}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Input */}
      <form
        onSubmit={handleSendMessage}
        className="p-4 border-t border-border bg-background backdrop-blur-sm fixed md:sticky bottom-16 md:bottom-0 left-0 right-0 z-40 md:z-auto"
      >
        <div className="flex gap-2">
          <Input
            value={newMessage}
            onChange={(e) => setNewMessage(e.target.value)}
            placeholder="Type a message..."
            disabled={sending || chatRoom?.status === "closed"}
            maxLength={2000}
            className="flex-1 bg-background border-border text-foreground placeholder:text-muted-foreground"
          />
          <Button
            type="submit"
            disabled={!newMessage.trim() || sending}
            size="icon"
          >
            {sending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}
