"use client";

import { useState } from "react";
import { Bell, Menu, Home, MessageSquare } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { VendorSidebar } from "./VendorSidebar";
import { useRouter } from "next/navigation";
import { NotificationBell } from "@/components/notifications";
import { FeedbackReportDialog } from "@/components/feedback/FeedbackReportDialog";

interface VendorHeaderProps {
  activeView: string;
  setActiveView: (view: string) => void;
  onSignOut: () => void;
  pendingBookingsCount?: number;
}

export function VendorHeader({
  activeView,
  setActiveView,
  onSignOut,
  pendingBookingsCount = 0,
}: VendorHeaderProps) {
  const router = useRouter();
  const pageTitles: Record<string, { title: string; subtitle: string }> = {
    overview: {
      title: "Vendor Overview",
      subtitle: "Monitor your business performance and recent activity",
    },
    analytics: {
      title: "Analytics",
      subtitle: "Track your business metrics and performance trends",
    },
    bookings: {
      title: "Manage Bookings",
      subtitle: "View and manage all your customer bookings",
    },
    messages: {
      title: "Messages",
      subtitle: "Chat with your customers about their bookings",
    },
    services: {
      title: "Manage Services",
      subtitle: "Add, edit, or remove services you offer",
    },
    staff: {
      title: "Manage Staff",
      subtitle: "Organize your team and their schedules",
    },
    coupons: {
      title: "Coupons & Promotions",
      subtitle: "Create and manage discount codes for your customers",
    },
    earnings: {
      title: "Earnings & Payouts",
      subtitle: "View your revenue, commissions, and payout history",
    },
    support: {
      title: "Support & Reports",
      subtitle: "Submit and track support tickets",
    },
    profile: {
      title: "Business Profile",
      subtitle: "Update your business information and settings",
    },
    reviews: {
      title: "Reviews",
      subtitle: "View and respond to customer reviews",
    },
    insights: {
      title: "Growth Insights",
      subtitle: "Analyze growth trends and business insights",
    },
    availability: {
      title: "Service Availability",
      subtitle: "Configure your available hours and service schedules",
    },
    settings: {
      title: "Settings",
      subtitle: "Manage your dashboard and account preferences",
    },
  };

  const currentPage = pageTitles[activeView] || pageTitles.overview;

  const handleGoToMainWebsite = () => {
    router.push("/");
  };

  return (
    <header className="flex h-14 items-center gap-2 sm:gap-3 md:gap-4 border-b border-border/50 bg-gradient-to-r from-card via-card to-muted/5 px-3 sm:px-4 lg:h-[70px] lg:px-6 shadow-sm backdrop-blur-sm">
      <Sheet>
        <SheetTrigger asChild>
          <Button
            variant="outline"
            size="icon"
            className="shrink-0 md:hidden hover:bg-primary/10 border-border/50 shadow-sm h-9 w-9"
          >
            <Menu className="h-4 w-4 sm:h-5 sm:w-5" />
            <span className="sr-only">Toggle navigation menu</span>
          </Button>
        </SheetTrigger>
        <SheetContent side="left" className="flex flex-col p-0 w-64 bg-card">
          <VendorSidebar
            activeView={activeView}
            setActiveView={setActiveView}
            onSignOut={onSignOut}
            isMobile={true}
          />
        </SheetContent>
      </Sheet>
      <div className="w-full flex-1 min-w-0">
        <h1 className="text-base sm:text-lg md:text-xl lg:text-2xl font-bold bg-gradient-to-r from-foreground to-foreground/70 bg-clip-text text-transparent tracking-tight truncate">
          {currentPage.title}
        </h1>
        <p className="text-[11px] sm:text-xs md:text-sm text-muted-foreground mt-0.5 font-medium truncate">
          {currentPage.subtitle}
        </p>
      </div>
      <Button
        variant="outline"
        size="sm"
        onClick={handleGoToMainWebsite}
        className="ml-auto h-8 px-3 sm:h-9 sm:px-4 bg-transparent hover:bg-primary/10 text-muted-foreground hover:text-primary border-border/50 transition-all duration-200 group flex-shrink-0 hidden sm:flex items-center gap-2"
      >
        <Home className="h-3.5 w-3.5 sm:h-4 sm:w-4 group-hover:scale-110 transition-transform" />
        <span className="text-xs sm:text-sm font-medium">Main Website</span>
      </Button>
      <Button
        variant="ghost"
        size="icon"
        onClick={handleGoToMainWebsite}
        className="ml-auto h-9 w-9 bg-transparent hover:bg-primary/10 text-muted-foreground hover:text-primary border-0 transition-all duration-200 group flex-shrink-0 sm:hidden"
        title="Go to Main Website"
      >
        <Home className="h-4 w-4 group-hover:scale-110 transition-transform" />
        <span className="sr-only">Go to Main Website</span>
      </Button>

      {/* Pending Bookings Bell - Quick access to bookings section */}
      <Button
        variant="ghost"
        size="icon"
        onClick={() => setActiveView("bookings")}
        className="relative h-9 w-9 bg-transparent hover:bg-primary/10 text-muted-foreground hover:text-primary transition-all duration-200 flex-shrink-0"
        title="Pending Bookings"
      >
        <Bell className="h-5 w-5" />
        {pendingBookingsCount > 0 && (
          <span className="absolute -top-1 -right-1 h-5 min-w-5 flex items-center justify-center text-[10px] font-semibold bg-orange-500 text-white rounded-full px-1">
            {pendingBookingsCount > 99 ? "99+" : pendingBookingsCount}
          </span>
        )}
        <span className="sr-only">
          Pending Bookings{" "}
          {pendingBookingsCount > 0 && `(${pendingBookingsCount})`}
        </span>
      </Button>

      {/* Notification Bell with Drawer - All notifications (bookings, payments, system alerts, etc.) */}
      <NotificationBell className="flex-shrink-0" />

      {/* Feedback / Report Problem Button */}
      <FeedbackReportDialog
        trigger={
          <Button
            variant="ghost"
            size="icon"
            className="h-9 w-9 bg-transparent hover:bg-primary/10 text-muted-foreground hover:text-primary transition-all duration-200 flex-shrink-0"
            title="Report a Problem / Feedback"
          >
            <MessageSquare className="h-5 w-5" />
            <span className="sr-only">Report a Problem / Feedback</span>
          </Button>
        }
      />
    </header>
  );
}
