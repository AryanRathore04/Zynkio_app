"use client";

import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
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
  Settings,
  ExternalLink,
} from "lucide-react";
import { format, formatDistanceToNow } from "date-fns";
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
  booking_confirmation: "bg-green-100 text-green-800",
  booking_reminder: "bg-yellow-100 text-yellow-800",
  booking_cancellation: "bg-red-100 text-red-800",
  booking_status_update: "bg-blue-100 text-blue-800",
  payment_confirmation: "bg-green-100 text-green-800",
  staff_assignment: "bg-purple-100 text-purple-800",
  vendor_approval: "bg-primary/10 text-primary",
  vendor_approved: "bg-primary/10 text-primary",
  vendor_verification_started: "bg-primary/10 text-primary",
  system_announcement: "bg-accent text-foreground",
  transfer_failure_alert: "bg-red-100 text-red-800",
  manual_payout_required: "bg-orange-100 text-orange-800",
  review_reminder: "bg-purple-100 text-purple-800",
};

export function NotificationCenter({ className }: { className?: string }) {
  const [activeTab, setActiveTab] = useState("all");
  const router = useRouter();

  const {
    notifications,
    unreadCount,
    loading,
    error,
    isAuthenticated,
    markAsRead,
    markAllAsRead,
    clearAllRead,
    refresh,
  } = useNotificationContext();

  const handleNotificationClick = (notification: any) => {
    if (notification.status !== "read") {
      markAsRead(notification._id);
    }
    if (notification.data?.url) {
      router.push(notification.data.url);
    } else if (notification.data?.bookingId) {
      router.push(`/bookings/${notification.data.bookingId}` as any);
    } else if (
      notification.data?.salonId &&
      notification.type === "review_reminder"
    ) {
      router.push(
        `/salon/${notification.data.salonId}?bookingId=${notification.data.bookingId}&showReview=true` as any,
      );
    }
  };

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
    if (activeTab === "system")
      return notification.type === "system_announcement";
    return true;
  });

  // Show auth error if not authenticated
  if (!isAuthenticated) {
    return (
      <Card className={className}>
        <CardHeader>
          <CardTitle>Notifications</CardTitle>
          <CardDescription>
            You need to be logged in to view notifications
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col items-center justify-center p-8 text-center">
            <AlertCircle className="h-12 w-12 text-muted-foreground mb-3" />
            <p className="text-sm font-medium">Not authenticated</p>
            <p className="text-xs text-muted-foreground mt-1">
              Please log in to view your notifications
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className={className}>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Bell className="h-5 w-5" />
            <CardTitle>Notifications</CardTitle>
            {unreadCount > 0 && (
              <Badge variant="destructive" className="h-5 px-2 text-xs">
                {unreadCount}
              </Badge>
            )}
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => refresh()}
            disabled={loading}
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin mr-2" />
            ) : (
              <RefreshCw className="h-4 w-4 mr-2" />
            )}
            Refresh
          </Button>
        </div>
        <CardDescription>
          Stay updated with your bookings and important announcements
        </CardDescription>
      </CardHeader>

      <CardContent>
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="all">All</TabsTrigger>
            <TabsTrigger value="unread">
              Unread
              {unreadCount > 0 && (
                <Badge variant="secondary" className="ml-1 h-4 px-1 text-xs">
                  {unreadCount}
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="bookings">Bookings</TabsTrigger>
            <TabsTrigger value="system">System</TabsTrigger>
          </TabsList>

          {/* Action bar */}
          {notifications.length > 0 && (
            <div className="flex items-center justify-between mt-3 mb-1">
              {unreadCount > 0 ? (
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-xs h-7 px-2 text-blue-600 hover:text-blue-700"
                  onClick={() => markAllAsRead()}
                >
                  <CheckCircle className="h-3 w-3 mr-1" />
                  Mark all as read
                </Button>
              ) : (
                <span className="text-xs text-muted-foreground">All caught up</span>
              )}
              <div className="flex items-center gap-1">
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-xs h-7 px-2 text-rose-600 hover:text-rose-700"
                  onClick={() => clearAllRead()}
                >
                  <X className="h-3 w-3 mr-1" />
                  Clear read
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-xs h-7 px-2"
                  onClick={() => router.push("/account/notifications" as any)}
                >
                  <Settings className="h-3 w-3 mr-1" />
                  Settings
                </Button>
              </div>
            </div>
          )}

          <TabsContent value={activeTab} className="mt-4">
            <ScrollArea className="h-[600px] w-full">
              {error ? (
                <div className="flex flex-col items-center justify-center p-8 text-center">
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
                <div className="flex items-center justify-center p-8">
                  <Loader2 className="h-6 w-6 animate-spin mr-2" />
                  <span>Loading notifications...</span>
                </div>
              ) : filteredNotifications.length === 0 ? (
                <div className="text-center p-8">
                  <Bell className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <h3 className="text-lg font-semibold">No Notifications</h3>
                  <p className="text-muted-foreground">
                    {activeTab === "unread"
                      ? "You're all caught up! No unread notifications."
                      : "No notifications to show yet."}
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredNotifications.map((notification) => {
                    const isUnread = notification.status !== "read";
                    const isNavigable = !!(notification.data?.url || notification.data?.bookingId);

                    return (
                      <Card
                        key={notification._id}
                        className={`p-4 transition-all cursor-pointer hover:bg-muted/50 hover:shadow-sm ${
                          isUnread
                            ? "bg-blue-50/50 dark:bg-blue-950/10 border-l-4 border-l-blue-500"
                            : "opacity-80"
                        }`}
                        onClick={() => handleNotificationClick(notification)}
                      >
                        <div className="flex items-start space-x-3">
                          <div className={`mt-1 p-2 rounded-full ${getNotificationColor(notification.type)}`}>
                            {getNotificationIcon(notification.type)}
                          </div>

                          <div className="flex-1 space-y-1 min-w-0">
                            <div className="flex items-start justify-between gap-2">
                              <h4
                                className={`text-sm font-semibold leading-tight ${
                                  isUnread ? "text-foreground" : "text-muted-foreground"
                                }`}
                              >
                                {notification.title}
                              </h4>
                              <div className="flex items-center space-x-2 flex-shrink-0">
                                <Badge
                                  variant="outline"
                                  className={`text-[10px] px-1.5 ${getNotificationColor(notification.type)}`}
                                >
                                  {formatNotificationType(notification.type)}
                                </Badge>
                                {isUnread && (
                                  <Badge
                                    variant="secondary"
                                    className="text-[10px] px-1.5 py-0 h-5"
                                  >
                                    NEW
                                  </Badge>
                                )}
                              </div>
                            </div>

                            <p className="text-sm text-muted-foreground line-clamp-2">
                              {notification.message}
                            </p>

                            {notification.data?.bookingId && (
                              <p className="text-xs text-muted-foreground/70">
                                Booking #{notification.data.bookingId.slice(-8)}
                              </p>
                            )}

                            {isNavigable && (
                              <Button
                                variant="outline"
                                size="sm"
                                className="h-6 text-[10px] px-2 mt-1"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleNotificationClick(notification);
                                }}
                              >
                                <ExternalLink className="h-3 w-3 mr-1" />
                                View Details
                              </Button>
                            )}

                            <div className="flex items-center justify-between pt-1">
                              <p className="text-xs text-muted-foreground">
                                {formatDistanceToNow(
                                  new Date(notification.createdAt),
                                  { addSuffix: true },
                                )}
                              </p>

                              {notification.status === "read" &&
                                notification.readAt && (
                                  <p className="text-xs text-muted-foreground flex items-center">
                                    <Check className="h-3 w-3 mr-1" />
                                    Read{" "}
                                    {format(
                                      new Date(notification.readAt),
                                      "MMM d, h:mm a",
                                    )}
                                  </p>
                                )}
                            </div>
                          </div>
                        </div>
                      </Card>
                    );
                  })}
                </div>
              )}
            </ScrollArea>
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}
