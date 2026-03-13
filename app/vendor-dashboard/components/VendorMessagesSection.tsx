"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ChatList } from "@/components/chat/ChatList";
import { ChatWindow } from "@/components/chat/ChatWindow";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { AppScrollArea } from "@/components/ui/AppScrollArea";

interface VendorMessagesSectionProps {
  vendorId: string;
}

export function VendorMessagesSection({
  vendorId,
}: VendorMessagesSectionProps) {
  const { user } = useAuth();
  const [selectedBookingId, setSelectedBookingId] = useState<string | null>(
    null,
  );
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth < 768);
    };

    checkMobile();
    window.addEventListener("resize", checkMobile);
    return () => window.removeEventListener("resize", checkMobile);
  }, []);

  const handleSelectChat = (bookingId: string) => {
    setSelectedBookingId(bookingId);
  };

  const handleBack = () => {
    setSelectedBookingId(null);
  };

  if (!user?.id) {
    return (
      <div className="flex items-center justify-center h-64">
        <p className="text-muted-foreground">Loading...</p>
      </div>
    );
  }

  return (
    <div className="space-y-4 sm:space-y-6 w-full min-w-0">
      <Card className="bg-card border-border overflow-hidden w-full min-w-0 h-[calc(100vh-180px)]">
        <CardHeader className="p-4 sm:p-5 md:p-6 border-b border-border/50">
          <div className="flex items-center gap-3">
            {isMobile && selectedBookingId && (
              <Button
                variant="ghost"
                size="sm"
                onClick={handleBack}
                className="shrink-0"
              >
                <ArrowLeft className="h-4 w-4" />
              </Button>
            )}
            <CardTitle className="text-foreground text-base sm:text-lg md:text-xl">
              Messages
            </CardTitle>
          </div>
        </CardHeader>
        <CardContent className="p-0 h-[calc(100%-80px)]">
          <div className="flex h-full">
            {/* Chat List */}
            <div
              className={`${
                isMobile
                  ? selectedBookingId
                    ? "hidden"
                    : "w-full"
                  : "w-full md:w-1/3 lg:w-1/4 border-r border-border/50"
              } h-full`}
            >
              <AppScrollArea className="h-full" scrollbarSize="thin">
                <div className="py-2">
                  <ChatList
                  currentUserId={user.id}
                  currentUserRole="vendor"
                  onChatSelect={handleSelectChat}
                  selectedChatId={selectedBookingId || undefined}
                />
                </div>
              </AppScrollArea>
            </div>

            {/* Chat Window */}
            <div
              className={`${
                isMobile ? (selectedBookingId ? "w-full" : "hidden") : "flex-1"
              } h-full`}
            >
              {selectedBookingId ? (
                <ChatWindow
                  bookingId={selectedBookingId}
                  currentUserId={user.id}
                  currentUserRole="vendor"
                  onClose={isMobile ? handleBack : undefined}
                />
              ) : (
                <div className="flex items-center justify-center h-full text-muted-foreground">
                  <div className="text-center p-6">
                    <svg
                      className="mx-auto h-12 w-12 text-muted-foreground/50 mb-3"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={1.5}
                        d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"
                      />
                    </svg>
                    <p className="text-sm">
                      Select a conversation to start messaging
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
