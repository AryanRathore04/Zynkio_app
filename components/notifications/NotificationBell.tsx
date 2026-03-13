"use client";

import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Bell } from "lucide-react";
import { useNotificationContext } from "./NotificationProvider";
import { NotificationDrawer } from "./NotificationDrawer";

interface NotificationBellProps {
  className?: string;
  variant?: "default" | "mobile";
}

export function NotificationBell({
  className,
  variant = "default",
}: NotificationBellProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);

  const { unreadCount, isAuthenticated } = useNotificationContext();

  if (!isAuthenticated) {
    return null;
  }

  if (variant === "mobile") {
    // Mobile bottom nav version — consistent sizing with other nav icons
    return (
      <>
        <button
          onClick={() => setDrawerOpen(true)}
          className={`relative flex flex-col items-center justify-center touch-manipulation ${className}`}
          aria-label={`Alerts ${unreadCount > 0 ? `(${unreadCount} unread)` : ""}`}
        >
          <Bell className="h-5 w-5 mb-0.5" />
          {unreadCount > 0 && (
            <Badge
              variant="destructive"
              className="absolute -top-1 -right-2 h-4 min-w-4 text-[9px] p-0 flex items-center justify-center"
            >
              {unreadCount > 99 ? "99+" : unreadCount}
            </Badge>
          )}
          <span className="text-[10px] font-medium leading-tight">Alerts</span>
        </button>
        <NotificationDrawer open={drawerOpen} onOpenChange={setDrawerOpen} />
      </>
    );
  }

  // Desktop version
  return (
    <>
      <Button
        variant="ghost"
        size="icon"
        onClick={() => setDrawerOpen(true)}
        className={`relative hover:bg-accent ${className}`}
        aria-label={`Notifications ${unreadCount > 0 ? `(${unreadCount} unread)` : ""}`}
      >
        <Bell className="h-5 w-5 text-foreground" />
        {unreadCount > 0 && (
          <Badge
            variant="destructive"
            className="absolute -top-1 -right-1 h-5 min-w-5 text-xs p-0 flex items-center justify-center"
          >
            {unreadCount > 99 ? "99+" : unreadCount}
          </Badge>
        )}
        <span className="sr-only">
          Notifications {unreadCount > 0 && `(${unreadCount} unread)`}
        </span>
      </Button>
      <NotificationDrawer open={drawerOpen} onOpenChange={setDrawerOpen} />
    </>
  );
}
