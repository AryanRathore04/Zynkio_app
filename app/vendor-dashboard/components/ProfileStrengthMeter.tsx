"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CheckCircle, Circle, AlertCircle } from "lucide-react";

interface ProfileStrengthMeterProps {
  profile: {
    businessName?: string;
    description?: string;
    phone?: string;
    email?: string;
    businessAddress?: string;
    address?: string;
    profileImage?: string;
    thumbnail?: string;
    images?: string[];
    amenities?: string[];
  } | null;
  servicesCount: number;
  staffCount: number;
}

interface ChecklistItem {
  label: string;
  completed: boolean;
  tip?: string;
}

export function ProfileStrengthMeter({
  profile,
  servicesCount,
  staffCount,
}: ProfileStrengthMeterProps) {
  const checklist: ChecklistItem[] = [
    {
      label: "Business name",
      completed: !!profile?.businessName,
      tip: "Add your business name",
    },
    {
      label: "Business description",
      completed: !!(profile?.description && profile.description.length > 20),
      tip: "Add a detailed description (20+ chars)",
    },
    {
      label: "Phone number",
      completed: !!profile?.phone,
      tip: "Add your contact phone number",
    },
    {
      label: "Email address",
      completed: !!profile?.email,
      tip: "Add your business email",
    },
    {
      label: "Business address",
      completed: !!(profile?.businessAddress || profile?.address),
      tip: "Add your location for local search",
    },
    {
      label: "Profile image",
      completed: !!(profile?.profileImage || profile?.thumbnail),
      tip: "Upload a professional business photo",
    },
    {
      label: "Gallery (3+ images)",
      completed: (profile?.images?.length || 0) >= 3,
      tip: "Add 3 more images to rank higher",
    },
    {
      label: "At least 1 service",
      completed: servicesCount >= 1,
      tip: "Add your first service to start getting bookings",
    },
    {
      label: "At least 1 staff member",
      completed: staffCount >= 1,
      tip: "Add a staff member to enable bookings",
    },
    {
      label: "Amenities listed",
      completed: (profile?.amenities?.length || 0) >= 1,
      tip: "List your amenities (WiFi, AC, parking, etc.)",
    },
  ];

  const completedCount = checklist.filter((item) => item.completed).length;
  const totalCount = checklist.length;
  const percentage = Math.round((completedCount / totalCount) * 100);

  const getColor = () => {
    if (percentage >= 80) return "text-green-600 dark:text-green-400";
    if (percentage >= 50) return "text-yellow-600 dark:text-yellow-400";
    return "text-red-600 dark:text-red-400";
  };

  const getBarColor = () => {
    if (percentage >= 80) return "bg-green-500";
    if (percentage >= 50) return "bg-yellow-500";
    return "bg-red-500";
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-sm font-medium flex items-center justify-between">
          <span>Profile Strength</span>
          <span className={`text-lg font-bold ${getColor()}`}>
            {percentage}%
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent>
        {/* Progress bar */}
        <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2.5 mb-4">
          <div
            className={`h-2.5 rounded-full transition-all ${getBarColor()}`}
            style={{ width: `${percentage}%` }}
          />
        </div>

        {/* Incomplete items (show tips) */}
        <div className="space-y-2">
          {checklist
            .filter((item) => !item.completed)
            .slice(0, 3) // Show top 3 incomplete items
            .map((item, index) => (
              <div key={index} className="flex items-center gap-2 text-sm">
                <AlertCircle className="h-4 w-4 text-orange-500 flex-shrink-0" />
                <span className="text-muted-foreground">{item.tip}</span>
              </div>
            ))}

          {/* Show a couple completed items */}
          {checklist
            .filter((item) => item.completed)
            .slice(0, 2)
            .map((item, index) => (
              <div
                key={`done-${index}`}
                className="flex items-center gap-2 text-sm"
              >
                <CheckCircle className="h-4 w-4 text-green-500 flex-shrink-0" />
                <span className="text-muted-foreground line-through">
                  {item.label}
                </span>
              </div>
            ))}
        </div>

        {percentage === 100 && (
          <p className="text-sm text-green-600 dark:text-green-400 font-medium mt-3">
            ✨ Profile is complete! You&apos;re set for maximum visibility.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
