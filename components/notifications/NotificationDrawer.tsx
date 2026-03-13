"use client";

import React, { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Bell,
  Calendar,
  DollarSign,
  CheckCircle,
  Clock,
  MessageSquare,
  Loader2,
  AlertCircle,
  RefreshCw,
  X,
  Check,
} from "lucide-react";
import { formatDistanceToNow, format } from "date-fns";
import { useNotificationContext } from "./NotificationProvider";
import { useRouter } from "next/navigation";

const NOTIFICATION_ICONS = {
  booking_confirmation: Calendar,
  booking_reminder: Clock,
  booking_cancellation: Calendar,
  booking_status_update: Calendar,
  payment_confirmation: DollarSign,
  staff_assignment: MessageSquare,
  vendor_approval: CheckCircle,
  vendor_approved: CheckCircle,
  vendor_verification_started: CheckCircle,
  system_announcement: Bell,
  transfer_failure_alert: AlertCircle,
  manual_payout_required: AlertCircle,
  review_reminder: MessageSquare,
};

const NOTIFICATION_COLORS = {
  booking_confirmation:
    "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400",
  booking_reminder:
    "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400",
  booking_cancellation:
    "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400",
  booking_status_update:
    "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400",
  payment_confirmation:
    "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400",
  staff_assignment:
    "bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-400",
  vendor_approval:
    "bg-primary/10 text-primary dark:bg-emerald-900/30 dark:text-emerald-400",
  vendor_approved:
    "bg-primary/10 text-primary dark:bg-emerald-900/30 dark:text-emerald-400",
  vendor_verification_started:
    "bg-primary/10 text-primary dark:bg-emerald-900/30 dark:text-emerald-400",
  system_announcement:
    "bg-accent text-foreground",
  transfer_failure_alert:
    "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400",
  manual_payout_required:
    "bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-400",
  review_reminder:
    "bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-400",
};

interface NotificationDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function NotificationDrawer({
  open,
  onOpenChange,
}: NotificationDrawerProps) {
  const [activeTab, setActiveTab] = useState("all");
  const router = useRouter();

  const {
    notifications,
    unreadCount,
    unseenCount,
    loading,
    error,
    isAuthenticated,
    markAsRead,
    markAllAsRead,
    markAllAsSeen,
    clearAllRead,
    refresh,
  } = useNotificationContext();

  // Mark all as "seen" when drawer opens
  useEffect(() => {
    if (open && unseenCount > 0) {
      console.warn(
        "[NotificationDrawer] Opened with",
        unseenCount,
        "unseen notifications",
      );
      markAllAsSeen();
    }
  }, [open, unseenCount, markAllAsSeen]);

  const getNotificationIcon = (type: string) => {
    const IconComponent =
      NOTIFICATION_ICONS[type as keyof typeof NOTIFICATION_ICONS] || Bell;
    return <IconComponent className="h-4 w-4" />;
  };

  const getNotificationColor = (type: string) => {
    return (
      NOTIFICATION_COLORS[type as keyof typeof NOTIFICATION_COLORS] ||
      "bg-accent text-foreground"
    );
  };

  const formatNotificationType = (type: string) => {
    return type
      .split("_")
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(" ");
  };

  const handleNotificationClick = (notification: any) => {
    // Mark as read
    if (notification.status !== "read") {
      markAsRead(notification._id);
    }

    // Navigate to relevant page based on notification data
    if (notification.data?.url) {
      onOpenChange(false);
      router.push(notification.data.url);
    } else if (notification.data?.bookingId) {
      onOpenChange(false);
      router.push(`/bookings/${notification.data.bookingId}` as any);
    } else if (
      notification.data?.salonId &&
      notification.type === "review_reminder"
    ) {
      onOpenChange(false);
      router.push(
        `/salon/${notification.data.salonId}?bookingId=${notification.data.bookingId}&showReview=true` as any,
      );
    }
  };

  // Filter notifications based on active tab
  const filteredNotifications = notifications.filter((notification) => {
    if (activeTab === "all") return true;
    if (activeTab === "unread") return notification.status !== "read";
    if (activeTab === "bookings") {
      return [
        "booking_confirmation",
        "booking_reminder",
        "booking_cancellation",
        "booking_status_update",
      ].includes(notification.type);
    }
    if (activeTab === "system") {
      return [
        "system_announcement",
        "transfer_failure_alert",
        "manual_payout_required",
      ].includes(notification.type);
    }
    return true;
  });

  // Group notifications by date
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);

  const todayNotifications = filteredNotifications.filter(
    (n) => new Date(n.createdAt).toDateString() === today.toDateString(),
  );
  const yesterdayNotifications = filteredNotifications.filter(
    (n) => new Date(n.createdAt).toDateString() === yesterday.toDateString(),
  );
  const earlierNotifications = filteredNotifications.filter(
    (n) =>
      new Date(n.createdAt).toDateString() !== today.toDateString() &&
      new Date(n.createdAt).toDateString() !== yesterday.toDateString(),
  );

  if (!isAuthenticated) {
    return null;
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="w-full sm:w-[540px] p-0 flex flex-col bg-background"
      >
        {/* Header */}
        <SheetHeader className="px-6 py-4 border-b bg-muted/30 space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <Bell className="h-5 w-5 text-foreground" />
              <SheetTitle className="text-lg">Notifications</SheetTitle>
              {unseenCount > 0 && (
                <Badge variant="destructive" className="h-5 px-2 text-xs">
                  {unseenCount}
                </Badge>
              )}
            </div>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => refresh()}
              disabled={loading}
              className="h-8 w-8"
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <RefreshCw className="h-4 w-4" />
              )}
            </Button>
          </div>
          <SheetDescription className="text-sm">
            Stay updated with your bookings and important announcements
          </SheetDescription>
        </SheetHeader>

        {/* Tabs */}
        <div className="px-6 pt-4">
          <Tabs
            value={activeTab}
            onValueChange={setActiveTab}
            className="w-full"
          >
            <TabsList className="grid w-full grid-cols-4">
              <TabsTrigger value="all" className="text-xs">
                All
              </TabsTrigger>
              <TabsTrigger value="unread" className="text-xs">
                Unread
                {unreadCount > 0 && (
                  <Badge
                    variant="secondary"
                    className="ml-1 h-4 px-1 text-[10px]"
                  >
                    {unreadCount}
                  </Badge>
                )}
              </TabsTrigger>
              <TabsTrigger value="bookings" className="text-xs">
                Bookings
              </TabsTrigger>
              <TabsTrigger value="system" className="text-xs">
                System
              </TabsTrigger>
            </TabsList>
          </Tabs>
        </div>

        {/* Action bar — Mark all as read + Clear all */}
        {notifications.length > 0 && (
          <div className="px-6 py-2 flex items-center justify-between border-b bg-muted/10">
            {unreadCount > 0 ? (
              <Button
                variant="ghost"
                size="sm"
                className="text-xs h-7 px-2 text-blue-600 hover:text-blue-700 dark:text-blue-400"
                onClick={() => markAllAsRead()}
              >
                <CheckCircle className="h-3 w-3 mr-1" />
                Mark all as read
              </Button>
            ) : (
              <span className="text-xs text-muted-foreground">All caught up</span>
            )}
            <Button
              variant="ghost"
              size="sm"
              className="text-xs h-7 px-2 text-rose-600 hover:text-rose-700 dark:text-rose-400"
              onClick={() => clearAllRead()}
            >
              <X className="h-3 w-3 mr-1" />
              Clear read
            </Button>
          </div>
        )}

        {/* Content */}
        <div className="flex-1 overflow-hidden">
          {error ? (
            <div className="flex flex-col items-center justify-center h-full p-8 text-center">
              <AlertCircle className="h-12 w-12 text-destructive mb-3" />
              <h3 className="text-lg font-semibold">
                Error loading notifications
              </h3>
              <p className="text-sm text-muted-foreground mt-1">{error}</p>
              <Button
                variant="outline"
                size="sm"
                onClick={() => refresh()}
                className="mt-4"
              >
                <RefreshCw className="h-4 w-4 mr-2" />
                Try Again
              </Button>
            </div>
          ) : loading && notifications.length === 0 ? (
            <div className="flex items-center justify-center h-full p-8">
              <Loader2 className="h-6 w-6 animate-spin mr-2" />
              <span>Loading notifications...</span>
            </div>
          ) : filteredNotifications.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full p-8 text-center">
              <Bell className="h-16 w-16 text-muted-foreground/50 mb-4" />
              <h3 className="text-lg font-semibold">No Notifications</h3>
              <p className="text-muted-foreground mt-1">
                {activeTab === "unread"
                  ? "You're all caught up! No unread notifications."
                  : "No notifications to show yet."}
              </p>
            </div>
          ) : (
            <ScrollArea className="h-full px-6 py-4">
              <div className="space-y-6">
                {/* Today */}
                {todayNotifications.length > 0 && (
                  <div>
                    <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">
                      Today
                    </h4>
                    <div className="space-y-2">
                      {todayNotifications.map((notification) => (
                        <NotificationCard
                          key={notification._id}
                          notification={notification}
                          onClick={() => handleNotificationClick(notification)}
                          getIcon={getNotificationIcon}
                          getColor={getNotificationColor}
                          formatType={formatNotificationType}
                        />
                      ))}
                    </div>
                  </div>
                )}

                {/* Yesterday */}
                {yesterdayNotifications.length > 0 && (
                  <div>
                    <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">
                      Yesterday
                    </h4>
                    <div className="space-y-2">
                      {yesterdayNotifications.map((notification) => (
                        <NotificationCard
                          key={notification._id}
                          notification={notification}
                          onClick={() => handleNotificationClick(notification)}
                          getIcon={getNotificationIcon}
                          getColor={getNotificationColor}
                          formatType={formatNotificationType}
                        />
                      ))}
                    </div>
                  </div>
                )}

                {/* Earlier */}
                {earlierNotifications.length > 0 && (
                  <div>
                    <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">
                      Earlier
                    </h4>
                    <div className="space-y-2">
                      {earlierNotifications.map((notification) => (
                        <NotificationCard
                          key={notification._id}
                          notification={notification}
                          onClick={() => handleNotificationClick(notification)}
                          getIcon={getNotificationIcon}
                          getColor={getNotificationColor}
                          formatType={formatNotificationType}
                        />
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </ScrollArea>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}

// Notification Card Component
function NotificationCard({
  notification,
  onClick,
  getIcon,
  getColor,
  formatType,
}: {
  notification: any;
  onClick: () => void;
  getIcon: (type: string) => React.ReactNode;
  getColor: (type: string) => string;
  formatType: (type: string) => string;
}) {
  const isUnread = notification.status !== "read";

  return (
    <div
      onClick={onClick}
      className={`
        group relative p-4 rounded-lg border transition-all cursor-pointer
        hover:bg-muted/50 hover:shadow-sm
        ${isUnread ? "bg-blue-50/50 dark:bg-blue-950/10 border-blue-200 dark:border-blue-900" : "bg-card border-border"}
      `}
    >
      {/* Unread indicator */}
      {isUnread && (
        <div className="absolute top-4 left-2 w-2 h-2 bg-blue-500 rounded-full" />
      )}

      <div className="flex items-start space-x-3 pl-3">
        <div className={`mt-1 p-2 rounded-full ${getColor(notification.type)}`}>
          {getIcon(notification.type)}
        </div>

        <div className="flex-1 space-y-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <h4
              className={`text-sm font-semibold leading-tight ${isUnread ? "text-foreground" : "text-muted-foreground"}`}
            >
              {notification.title}
            </h4>
            {isUnread && (
              <Badge
                variant="secondary"
                className="text-[10px] px-1.5 py-0 h-5 flex-shrink-0"
              >
                NEW
              </Badge>
            )}
          </div>

          <p className="text-sm text-muted-foreground line-clamp-2 leading-relaxed">
            {notification.message}
          </p>

          {notification.data?.bookingId && (
            <p className="text-xs text-muted-foreground/70">
              Booking #{notification.data.bookingId.slice(-8)}
            </p>
          )}

          {/* Action button for navigable notifications */}
          {(notification.data?.url || notification.data?.bookingId) && (
            <Button
              variant="outline"
              size="sm"
              className="h-6 text-[10px] px-2 mt-1"
              onClick={(e) => {
                e.stopPropagation();
                onClick();
              }}
            >
              View Details
            </Button>
          )}

          <div className="flex items-center justify-between pt-1">
            <p className="text-xs text-muted-foreground">
              {formatDistanceToNow(new Date(notification.createdAt), {
                addSuffix: true,
              })}
            </p>

            {notification.status === "read" && notification.readAt && (
              <div className="flex items-center text-xs text-muted-foreground">
                <Check className="h-3 w-3 mr-1" />
                Read
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
