import React from "react";
import { Badge } from "@/app/components/ui/badge";
import { AlertCircle, AlertTriangle, Info } from "lucide-react";
import { cn } from "@/lib/utils";

export type UrgencyLevel = "none" | "low" | "medium" | "high" | "critical";

interface UrgencyBadgeProps {
  urgency: UrgencyLevel;
  count?: number;
  message: string;
  className?: string;
}

export function UrgencyBadge({
  urgency,
  count,
  message,
  className,
}: UrgencyBadgeProps) {
  // Don't render anything for "none" urgency
  if (urgency === "none") {
    return null;
  }

  // Icon selection based on urgency
  const Icon =
    urgency === "critical" || urgency === "high"
      ? AlertCircle
      : urgency === "medium"
        ? AlertTriangle
        : Info;

  // Color and animation classes based on urgency
  const variantClass = {
    low: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400 border-blue-300 dark:border-blue-700",
    medium:
      "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400 border-yellow-300 dark:border-yellow-700",
    high: "bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-400 border-orange-300 dark:border-orange-700",
    critical:
      "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400 border-red-300 dark:border-red-700 animate-pulse",
  }[urgency];

  const displayText =
    count !== undefined && count > 0 ? `${count} ${message}` : message;

  return (
    <Badge
      variant="outline"
      className={cn("gap-1 font-medium", variantClass, className)}
    >
      <Icon className="h-3 w-3" />
      <span>{displayText}</span>
    </Badge>
  );
}

// Helper function to determine urgency level based on a count and thresholds
export function getCountBasedUrgency(
  count: number,
  thresholds: {
    low?: number;
    medium?: number;
    high?: number;
    critical?: number;
  },
): UrgencyLevel {
  if (count === 0) return "none";
  if (thresholds.critical !== undefined && count >= thresholds.critical)
    return "critical";
  if (thresholds.high !== undefined && count >= thresholds.high) return "high";
  if (thresholds.medium !== undefined && count >= thresholds.medium)
    return "medium";
  if (thresholds.low !== undefined && count >= thresholds.low) return "low";
  return "none";
}
