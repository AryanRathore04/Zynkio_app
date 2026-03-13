"use client";

import { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import { AirbnbHeader } from "@/components/nav/airbnb-header";
import { BottomNav } from "@/components/nav/bottom-nav";
import { ChatList } from "@/components/chat/ChatList";
import { ChatWindow } from "@/components/chat/ChatWindow";
import { Card } from "@/components/ui/card";
import { MessageSquare } from "lucide-react";

function MessagesContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, loading: authLoading } = useAuth();
  const [selectedBookingId, setSelectedBookingId] = useState<string | null>(
    null,
  );

  // Check if bookingId is in URL params (for direct links)
  useEffect(() => {
    const bookingIdFromUrl = searchParams.get("bookingId");
    if (bookingIdFromUrl) {
      setSelectedBookingId(bookingIdFromUrl);
    }
  }, [searchParams]);

  useEffect(() => {
    if (!authLoading && !user) {
      router.push("/signin?redirect=/messages");
    }
  }, [user, authLoading, router]);

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-sm text-muted-foreground">Loading...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return null;
  }

  return (
    <div className="min-h-screen bg-background">
      <AirbnbHeader />

      <main className="container mx-auto px-4 py-6 pb-20 md:pb-6 max-w-7xl">
        <h1 className="text-2xl md:text-3xl font-bold mb-6">Messages</h1>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Chat List - Hidden on mobile when chat is open */}
          <Card
            className={`lg:col-span-1 overflow-hidden ${
              selectedBookingId ? "hidden lg:block" : ""
            }`}
          >
            <div className="p-4 border-b bg-muted/50">
              <h2 className="font-semibold flex items-center gap-2">
                <MessageSquare className="h-5 w-5" />
                Conversations
              </h2>
            </div>
            <div className="overflow-y-auto max-h-[calc(100vh-220px)]">
              <ChatList
                currentUserId={user.id}
                currentUserRole={user.userType as "customer" | "vendor"}
                onChatSelect={setSelectedBookingId}
                selectedChatId={selectedBookingId || undefined}
              />
            </div>
          </Card>

          {/* Chat Window */}
          <Card
            className={`lg:col-span-2 overflow-hidden ${
              selectedBookingId ? "" : "hidden lg:flex"
            } ${!selectedBookingId ? "items-center justify-center" : ""}`}
          >
            {selectedBookingId ? (
              <ChatWindow
                bookingId={selectedBookingId}
                currentUserId={user.id}
                currentUserRole={user.userType as "customer" | "vendor"}
                onClose={() => setSelectedBookingId(null)}
              />
            ) : (
              <div className="text-center p-12">
                <MessageSquare className="h-16 w-16 text-muted-foreground mx-auto mb-4" />
                <h3 className="text-lg font-semibold mb-2">
                  Select a conversation
                </h3>
                <p className="text-sm text-muted-foreground">
                  Choose a chat from the list to start messaging
                </p>
              </div>
            )}
          </Card>
        </div>
      </main>

      <BottomNav />
    </div>
  );
}

export default function MessagesPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center">
          <div className="text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
            <p className="text-sm text-muted-foreground">Loading messages...</p>
          </div>
        </div>
      }
    >
      <MessagesContent />
    </Suspense>
  );
}
