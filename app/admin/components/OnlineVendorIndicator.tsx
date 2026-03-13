import React from "react";
import { Badge } from "@/app/components/ui/badge";
import { Circle } from "lucide-react";
import { cn } from "@/lib/utils";

interface OnlineVendorIndicatorProps {
  isOnline: boolean;
  lastSeen?: Date | string | null;
  showLabel?: boolean;
  size?: "sm" | "md" | "lg";
  className?: string;
}

export function OnlineVendorIndicator({
  isOnline,
  lastSeen,
  showLabel = true,
  size = "md",
  className,
}: OnlineVendorIndicatorProps) {
  const sizeClasses = {
    sm: "h-2 w-2",
    md: "h-3 w-3",
    lg: "h-4 w-4",
  };

  const textSizeClasses = {
    sm: "text-xs",
    md: "text-sm",
    lg: "text-base",
  };

  const getLastSeenText = () => {
    if (!lastSeen) return "Never";

    const lastSeenDate =
      typeof lastSeen === "string" ? new Date(lastSeen) : lastSeen;
    const now = Date.now();
    const diff = now - lastSeenDate.getTime();

    const minutes = Math.floor(diff / (60 * 1000));
    const hours = Math.floor(diff / (60 * 60 * 1000));
    const days = Math.floor(diff / (24 * 60 * 60 * 1000));

    if (minutes < 1) return "Just now";
    if (minutes < 60) return `${minutes}m ago`;
    if (hours < 24) return `${hours}h ago`;
    if (days < 7) return `${days}d ago`;

    return lastSeenDate.toLocaleDateString();
  };

  if (showLabel) {
    return (
      <Badge
        variant="outline"
        className={cn(
          "gap-1.5 font-medium",
          isOnline
            ? "border-green-300 bg-green-50 text-green-700 dark:border-green-700 dark:bg-green-950/30 dark:text-green-400"
            : "border-gray-300 bg-gray-50 text-gray-600 dark:border-gray-700 dark:bg-gray-900/30 dark:text-gray-400",
          className,
        )}
      >
        <Circle
          className={cn(
            sizeClasses[size],
            isOnline
              ? "fill-green-500 text-green-500 animate-pulse"
              : "fill-gray-400 text-gray-400",
          )}
        />
        <span className={textSizeClasses[size]}>
          {isOnline ? "Online" : getLastSeenText()}
        </span>
      </Badge>
    );
  }

  // Icon only mode
  return (
    <div
      className={cn("relative inline-flex items-center", className)}
      title={isOnline ? "Online" : `Last seen: ${getLastSeenText()}`}
    >
      <Circle
        className={cn(
          sizeClasses[size],
          isOnline
            ? "fill-green-500 text-green-500 animate-pulse"
            : "fill-gray-400 text-gray-400",
        )}
      />
    </div>
  );
}

// Component to display vendor count with online indicators
interface OnlineVendorCountProps {
  onlineCount: number;
  totalCount?: number;
  className?: string;
}

export function OnlineVendorCount({
  onlineCount,
  totalCount,
  className,
}: OnlineVendorCountProps) {
  return (
    <div className={cn("flex items-center gap-2", className)}>
      <Circle className="h-3 w-3 fill-green-500 text-green-500 animate-pulse" />
      <span className="font-semibold text-green-600 dark:text-green-400">
        {onlineCount}
      </span>
      {totalCount !== undefined && (
        <>
          <span className="text-muted-foreground">/</span>
          <span className="text-muted-foreground">{totalCount}</span>
        </>
      )}
      <span className="text-sm text-muted-foreground">
        {onlineCount === 1 ? "vendor" : "vendors"} online
      </span>
    </div>
  );
}
