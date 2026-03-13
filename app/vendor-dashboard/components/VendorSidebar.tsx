"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard,
  Calendar,
  Briefcase,
  UserCircle,
  LogOut,
  Tag,
  BarChart3,
  MessageSquare,
  Wallet,
  Headphones,
  Star,
  TrendingUp,
  Clock,
  Settings,
} from "lucide-react";
import { AppScrollArea } from "@/components/ui/AppScrollArea";

interface VendorSidebarProps {
  activeView: string;
  setActiveView: (view: string) => void;
  onSignOut: () => void;
  isMobile?: boolean;
  newBookingCount?: number;
}

function SidebarContent({
  activeView,
  setActiveView,
  onSignOut,
  newBookingCount = 0,
}: VendorSidebarProps) {
  const navItems = [
    {
      title: "Overview",
      icon: LayoutDashboard,
      value: "overview",
    },
    {
      title: "Analytics",
      icon: BarChart3,
      value: "analytics",
    },
    {
      title: "Bookings",
      icon: Calendar,
      value: "bookings",
    },
    {
      title: "Messages",
      icon: MessageSquare,
      value: "messages",
    },
    {
      title: "Services",
      icon: Briefcase,
      value: "services",
    },
    {
      title: "Coupons",
      icon: Tag,
      value: "coupons",
    },
    {
      title: "Earnings",
      icon: Wallet,
      value: "earnings",
    },
    {
      title: "Reviews",
      icon: Star,
      value: "reviews",
    },
    {
      title: "Insights",
      icon: TrendingUp,
      value: "insights",
    },
    {
      title: "Availability",
      icon: Clock,
      value: "availability",
    },
    {
      title: "Support",
      icon: Headphones,
      value: "support",
    },
    {
      title: "Settings",
      icon: Settings,
      value: "settings",
    },
    {
      title: "Profile",
      icon: UserCircle,
      value: "profile",
    },
  ];

  return (
    <div className="flex h-full max-h-screen flex-col gap-2">
      <div className="flex h-14 items-center border-b border-border/50 px-3 md:px-4 lg:h-[60px] lg:px-6 bg-gradient-to-r from-primary/10 to-transparent">
        <Link href="/" className="flex items-center gap-2 font-semibold group">
          <div className="h-7 w-7 md:h-8 md:w-8 rounded-lg bg-gradient-to-br from-primary to-primary/80 flex items-center justify-center text-primary-foreground font-bold text-xs md:text-sm shadow-md group-hover:shadow-lg transition-all">
            CS
          </div>
          <span className="text-base md:text-lg lg:text-xl font-bold bg-gradient-to-r from-foreground to-foreground/80 bg-clip-text text-transparent hidden lg:inline">
            Zynkio Vendor
          </span>
          <span className="text-base md:text-lg font-bold bg-gradient-to-r from-foreground to-foreground/80 bg-clip-text text-transparent lg:hidden">
            Vendor
          </span>
        </Link>
      </div>
      <AppScrollArea className="flex-1 py-3 md:py-4">
        <nav className="grid items-start px-2 text-xs md:text-sm font-medium lg:px-4 gap-1.5 md:gap-2">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeView === item.value;
            return (
              <button
                key={item.value}
                onClick={() => setActiveView(item.value)}
                className={cn(
                  "flex items-center gap-2 md:gap-3 rounded-xl px-3 md:px-4 py-2.5 md:py-3 transition-all duration-200 font-medium relative overflow-hidden group",
                  isActive
                    ? "bg-gradient-to-r from-primary to-primary/90 text-primary-foreground shadow-lg shadow-primary/20"
                    : "text-muted-foreground hover:bg-muted/50 hover:text-foreground",
                )}
              >
                {isActive && (
                  <div className="absolute inset-0 bg-gradient-to-r from-primary/15 to-transparent" />
                )}
                <Icon
                  className={cn(
                    "h-4 w-4 md:h-5 md:w-5 transition-transform group-hover:scale-110 relative z-10 flex-shrink-0",
                    isActive && "drop-shadow-sm",
                  )}
                />
                <span className="relative z-10 truncate flex-1">{item.title}</span>
                {item.value === "bookings" && newBookingCount > 0 && (
                  <span className="relative z-10 flex-shrink-0 bg-red-500 text-white text-[11px] md:text-xs font-bold rounded-full h-5 w-5 flex items-center justify-center motion-safe:animate-pulse shadow-lg" aria-label={`${newBookingCount} new bookings`}>
                    {newBookingCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </AppScrollArea>
      <div className="mt-auto p-3 md:p-4 border-t border-border/50">
        <button
          onClick={onSignOut}
          className="flex w-full items-center gap-2 md:gap-3 rounded-xl px-3 md:px-4 py-2.5 md:py-3 text-muted-foreground transition-all duration-200 hover:bg-red-500/10 hover:text-red-500 font-medium group text-xs md:text-sm"
        >
          <LogOut className="h-4 w-4 md:h-5 md:w-5 transition-transform group-hover:scale-110 flex-shrink-0" />
          <span className="truncate">Sign Out</span>
        </button>
      </div>
    </div>
  );
}

export function VendorSidebar({
  activeView,
  setActiveView,
  onSignOut,
  isMobile = false,
  newBookingCount = 0,
}: VendorSidebarProps) {
  // If it's mobile (used in Sheet), don't apply the hidden class
  if (isMobile) {
    return (
      <div className="border-r border-border/50 bg-gradient-to-b from-card to-card/95 shadow-lg h-full">
        <SidebarContent
          activeView={activeView}
          setActiveView={setActiveView}
          onSignOut={onSignOut}
          newBookingCount={newBookingCount}
        />
      </div>
    );
  }

  // Desktop version with hidden on mobile
  return (
    <div className="hidden border-r border-border/50 bg-gradient-to-b from-card to-card/95 md:block shadow-lg">
      <SidebarContent
        activeView={activeView}
        setActiveView={setActiveView}
        onSignOut={onSignOut}
        newBookingCount={newBookingCount}
      />
    </div>
  );
}
