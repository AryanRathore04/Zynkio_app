"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import type { Route } from "next";
import dynamic from "next/dynamic";
import { useAuth } from "@/hooks/useAuth";
import { DashboardThemeProvider } from "@/components/DashboardThemeProvider";
import { AdminSidebar } from "./components/AdminSidebar";
import { SidebarProvider, SidebarTrigger } from "@/app/components/ui/sidebar";
import { Separator } from "@/app/components/ui/separator";
import { NotificationBell } from "@/components/notifications/NotificationBell";

// Eagerly load dashboard components (shown by default)
import { AdminSectionCards } from "@/app/admin/components/AdminSectionCards";
import { AdminChartInteractive } from "@/app/admin/components/AdminChartInteractive";
import { AdminDataTable } from "@/app/admin/components/AdminDataTable";
import { LiveIndicator, MiniLiveIndicator } from "./components/LiveIndicator";
import { LiveEventFeed } from "./components/LiveEventFeed";

// Real-time hooks
import { useAdminRealtimeData } from "@/hooks/useAdminRealtimeData";
import { useAlertSounds } from "@/hooks/useAlertSounds";
import { AlertSoundControl } from "./components/AlertSoundControl";

// Dynamically import section components for code splitting
// These are loaded only when their respective tabs are accessed
const VendorApproval = dynamic(
  () => import("./components/VendorApproval").then((mod) => mod.VendorApproval),
  { loading: () => <SectionLoader />, ssr: false },
);
const UnifiedAnalyticsSection = dynamic(
  () =>
    import("./components/UnifiedAnalyticsSection").then(
      (mod) => mod.UnifiedAnalyticsSection,
    ),
  { loading: () => <SectionLoader />, ssr: false },
);
const UsersSection = dynamic(
  () => import("./components/UsersSection").then((mod) => mod.UsersSection),
  { loading: () => <SectionLoader />, ssr: false },
);
const ServicesManagement = dynamic(
  () =>
    import("./components/ServicesManagement").then(
      (mod) => mod.ServicesManagement,
    ),
  { loading: () => <SectionLoader />, ssr: false },
);
const SettingsSection = dynamic(
  () =>
    import("./components/SettingsSection").then((mod) => mod.SettingsSection),
  { loading: () => <SectionLoader />, ssr: false },
);
const ReportsSection = dynamic(
  () => import("./components/ReportsSection").then((mod) => mod.ReportsSection),
  { loading: () => <SectionLoader />, ssr: false },
);
const FeedbackReportsSection = dynamic(
  () =>
    import("./components/FeedbackReportsSection").then(
      (mod) => mod.FeedbackReportsSection,
    ),
  { loading: () => <SectionLoader />, ssr: false },
);
const AdminPayoutsSection = dynamic(
  () =>
    import("./components/PayoutsSection").then(
      (mod) => mod.AdminPayoutsSection,
    ),
  { loading: () => <SectionLoader />, ssr: false },
);
const CouponsSection = dynamic(
  () => import("./components/CouponsSection").then((mod) => mod.CouponsSection),
  { loading: () => <SectionLoader />, ssr: false },
);
const BookingsSection = dynamic(
  () =>
    import("./components/BookingsSection").then((mod) => mod.BookingsSection),
  { loading: () => <SectionLoader />, ssr: false },
);
const TestingUsersSection = dynamic(
  () =>
    import("./components/TestingUsersSection").then(
      (mod) => mod.TestingUsersSection,
    ),
  { loading: () => <SectionLoader />, ssr: false },
);
const VendorManagement = dynamic(
  () =>
    import("./components/VendorManagement").then(
      (mod) => mod.VendorManagement,
    ),
  { loading: () => <SectionLoader />, ssr: false },
);

// Simple loading component for dynamic sections
function SectionLoader() {
  return (
    <div className="flex items-center justify-center py-12">
      <div className="text-muted-foreground">Loading section...</div>
    </div>
  );
}

interface DashboardStats {
  totalUsers: { value: string; change: string; trend: string };
  monthlyBookings: { value: string; change: string; trend: string };
  revenue: { value: string; change: string; trend: string; rawValue: number };
  activeVendors: { value: string; change: string; trend: string };
}

interface Booking {
  id: string;
  customer: string;
  vendor: string;
  service: string;
  amount: string;
  rawAmount: number;
  status: string;
  date: string;
  createdAt: string;
}

// Helper functions for browser notifications
function getEventNotificationTitle(eventType: string): string {
  const titles: Record<string, string> = {
    "payout:failed": "🚨 Payout Failed",
    "payment:failed": "🚨 Payment Failed",
    "review:reported": "⚠️ Review Reported",
    "alert:critical": "🚨 Critical Alert",
    "booking:cancelled": "❌ Booking Cancelled",
  };
  return titles[eventType] || "⚠️ Critical Event";
}

function getEventNotificationBody(event: any): string {
  switch (event.type) {
    case "payout:failed":
      return `Payout failed for ${event.data.vendorName}. Amount: ₹${event.data.amount}. Reason: ${event.data.failureReason || "Unknown"}`;
    case "payment:failed":
      return `Payment failed for booking ${event.data.bookingId}. Amount: ₹${event.data.amount}`;
    case "review:reported":
      return `Review reported by user. Review ID: ${event.data.reviewId}`;
    case "alert:critical":
      return event.data.message || "A critical alert has been triggered";
    case "booking:cancelled":
      return `Booking cancelled by ${event.data.cancelledByType}. Customer: ${event.data.customerName}`;
    default:
      return "A critical event requires your attention";
  }
}

export default function AdminDashboardPage() {
  const router = useRouter();
  const { user, userProfile, loading: authLoading } = useAuth();

  // Hash-based navigation for browser back/forward and bookmarking
  const validSections = [
    "dashboard",
    "bookings",
    "vendors",
    "vendor-management",
    "services",
    "coupons",
    "analytics",
    "users",
    "payouts",
    "reports",
    "feedback",
    "testing-access",
    "settings",
    "help",
  ];
  const [activeSection, setActiveSection] = useState(() => {
    if (typeof window !== "undefined") {
      const hash = window.location.hash.replace("#", "");
      if (validSections.includes(hash)) return hash;
    }
    return "dashboard";
  });

  const handleSetActiveSection = useCallback((section: string) => {
    setActiveSection(section);
    window.history.pushState(null, "", `#${section}`);
  }, []);

  useEffect(() => {
    const onHashChange = () => {
      const hash = window.location.hash.replace("#", "");
      if (validSections.includes(hash)) setActiveSection(hash);
      else setActiveSection("dashboard");
    };
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [recentBookings, setRecentBookings] = useState<Booking[]>([]);
  const [statsLoading, setStatsLoading] = useState(true);
  const [bookingsLoading, setBookingsLoading] = useState(true);

  // ============================================================
  // REAL-TIME DATA INTEGRATION (OPTIONAL - Won't block dashboard)
  // Set NEXT_PUBLIC_DISABLE_REALTIME=true in .env to disable completely
  // ============================================================

  const isRealtimeEnabled =
    process.env.NEXT_PUBLIC_DISABLE_REALTIME !== "true" &&
    !!user &&
    userProfile?.userType === "admin";

  // Alert sounds system (Phase 5)
  const alertSounds = useAlertSounds({
    enabled: isRealtimeEnabled,
    volume: 0.5,
    onError: (error) => {
      console.error("[AdminDashboard] Alert sound error:", error);
    },
  });

  // Request notification permission on mount
  useEffect(() => {
    if (typeof window !== "undefined" && "Notification" in window) {
      if (Notification.permission === "default") {
        Notification.requestPermission().then((permission) => {
          console.warn("[AdminDashboard] Notification permission:", permission);
        });
      }
    }
  }, []);

  const {
    liveStats,
    recentEvents,
    isPolling,
    lastUpdate,
    loading: realtimeLoading,
    error: realtimeError,
    refresh: refreshRealtimeData,
  } = useAdminRealtimeData({
    enabled: isRealtimeEnabled,
    pollingInterval: 30000, // 30 seconds - stable, safe polling
    onEvent: (event) => {
      console.warn("[AdminDashboard] Real-time event received:", event.type);

      // Update stats when stats update event received
      if (event.type === "stats:updated") {
        fetchStats();
      }

      // Refresh bookings on booking events
      if (event.type.startsWith("booking:")) {
        fetchBookings();
      }

      // Play alert sound based on urgency (Phase 5)
      if (
        event.urgency &&
        ["low", "medium", "high", "critical"].includes(event.urgency)
      ) {
        alertSounds.playAlert(event.urgency as any);
      }

      // Send browser notification for critical events
      if (
        event.urgency === "critical" &&
        typeof window !== "undefined" &&
        "Notification" in window &&
        Notification.permission === "granted"
      ) {
        const notificationTitle = getEventNotificationTitle(event.type);
        const notificationBody = getEventNotificationBody(event);

        const notification = new Notification(notificationTitle, {
          body: notificationBody,
          icon: "/icon-192x192.png",
          badge: "/icon-192x192.png",
          tag: event.id,
          requireInteraction: true,
        });

        notification.onclick = () => {
          window.focus();
          notification.close();
        };
      }
    },
  });

  // Check admin access
  useEffect(() => {
    if (authLoading) return;
    if (!user || !userProfile) {
      router.push("/signin" as Route);
      return;
    }
    if (userProfile.userType !== "admin") {
      router.push("/" as Route);
      return;
    }
  }, [user, userProfile, authLoading, router]);

  // Fetch dashboard stats
  const fetchStats = async () => {
    try {
      const token = localStorage.getItem("accessToken");
      console.warn(
        "[AdminDashboard] Fetching dashboard stats with token:",
        token ? "present" : "missing",
      );

      const response = await fetch("/api/admin/dashboard-stats", {
        headers: { Authorization: `Bearer ${token}` },
      });

      console.warn(
        "[AdminDashboard] Dashboard stats response status:",
        response.status,
      );

      if (response.ok) {
        const data = await response.json();
        console.warn("[AdminDashboard] Dashboard stats data received");
        setStats(data.stats);
      } else {
        const errorText = await response.text();
        console.error(
          "[AdminDashboard] Dashboard stats error:",
          response.status,
          errorText,
        );
      }
    } catch (error) {
      console.error("[AdminDashboard] Error fetching stats:", error);
    } finally {
      setStatsLoading(false);
    }
  };

  // Fetch recent bookings
  const fetchBookings = async () => {
    try {
      const token = localStorage.getItem("accessToken");
      const response = await fetch("/api/admin/bookings?limit=50", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response.ok) {
        const data = await response.json();
        setRecentBookings(data.bookings || []);
      }
    } catch (error) {
      console.error("Error fetching bookings:", error);
    } finally {
      setBookingsLoading(false);
    }
  };

  // Initial data fetch
  useEffect(() => {
    if (!user || !userProfile || userProfile.userType !== "admin") return;

    fetchStats();
    fetchBookings();
  }, [user, userProfile]);

  if (authLoading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="text-center">
          <div className="text-muted-foreground">
            Loading admin dashboard...
          </div>
        </div>
      </div>
    );
  }

  if (!user || !userProfile || userProfile.userType !== "admin") {
    return null;
  }

  const renderSectionTitle = () => {
    const titles: Record<string, { title: string; description: string }> = {
      dashboard: {
        title: "Dashboard",
        description: "Overview of your beauty services platform",
      },
      bookings: {
        title: "Bookings Management",
        description: "View and manage all bookings on the platform",
      },
      vendors: {
        title: "Vendor Approval",
        description:
          "Review and approve pending vendor applications with KYC documents",
      },
      "vendor-management": {
        title: "Vendor Management",
        description: "Full vendor visibility, profile editing, and operational control",
      },
      services: {
        title: "Services Management",
        description: "Manage all services offered on the platform",
      },
      analytics: {
        title: "Analytics & Insights",
        description: "Comprehensive platform analytics, business insights, and performance metrics",
      },
      users: {
        title: "Users Management",
        description: "Manage all users on the platform",
      },
      payouts: {
        title: "Payouts & Commissions",
        description: "Manage vendor payouts and platform commissions",
      },
      reports: {
        title: "Reports & Export",
        description: "Generate and download detailed reports",
      },
      settings: {
        title: "Platform Settings",
        description: "Configure platform settings and preferences",
      },
      "testing-access": {
        title: "Testing Access Management",
        description: "Manage testing phase users, block/unblock access, and view analytics",
      },
      help: {
        title: "Help & Support",
        description: "Get help and contact support",
      },
    };

    const current = titles[activeSection] || titles.dashboard;

    return (
      <div>
        <h1 className="text-3xl font-bold tracking-tight">{current.title}</h1>
        <p className="text-muted-foreground mt-1">{current.description}</p>
      </div>
    );
  };

  const renderSectionContent = () => {
    switch (activeSection) {
      case "dashboard":
        return (
          <>
            {/* Live Stats Overview with Polling Indicator */}
            <div className="mb-6 flex items-center justify-between">
              <LiveIndicator
                isPolling={isPolling}
                lastUpdate={lastUpdate || liveStats?.timestamp}
              />
              {realtimeError && (
                <p className="text-sm text-destructive">{realtimeError}</p>
              )}
            </div>

            {/* Main Stats Cards */}
            <AdminSectionCards
              stats={stats}
              liveStats={liveStats}
              loading={statsLoading}
            />

            {/* Live Event Feed and Charts Side-by-Side */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 px-4 lg:px-6">
              {/* Live Activity Feed (1/3 width) */}
              <div className="lg:col-span-1">
                <LiveEventFeed
                  events={recentEvents}
                  maxEvents={10}
                  showUrgentOnly={false}
                />
              </div>

              {/* Charts (2/3 width) */}
              <div className="lg:col-span-2">
                <AdminChartInteractive
                  bookings={recentBookings}
                  loading={bookingsLoading}
                />
              </div>
            </div>

            {/* Recent Bookings Table */}
            <AdminDataTable
              bookings={recentBookings}
              loading={bookingsLoading}
            />
          </>
        );

      case "bookings":
        return <BookingsSection />;

      case "vendors":
        return <VendorApproval />;

      case "vendor-management":
        return <VendorManagement />;

      case "services":
        return <ServicesManagement />;

      case "coupons":
        return <CouponsSection />;

      case "analytics":
        return <UnifiedAnalyticsSection />;

      case "users":
        return <UsersSection />;

      case "payouts":
        return <AdminPayoutsSection />;

      case "reports":
        return <ReportsSection />;

      case "feedback":
        return <FeedbackReportsSection />;

      case "testing-access":
        return <TestingUsersSection />;

      case "settings":
        return <SettingsSection />;

      case "help":
        return (
          <div className="text-center py-12">
            <p className="text-muted-foreground">Help section coming soon</p>
          </div>
        );

      default:
        return (
          <div className="text-center py-12">
            <p className="text-muted-foreground">Section not found</p>
          </div>
        );
    }
  };

  return (
    <DashboardThemeProvider>
      <SidebarProvider>
        <div className="flex h-screen w-full bg-background text-foreground">
          <AdminSidebar
            activeSection={activeSection}
            onSectionChange={handleSetActiveSection}
          />
          <div className="flex flex-1 flex-col overflow-hidden">
            {/* Header */}
            <header className="flex h-16 shrink-0 items-center gap-2 border-b px-4 bg-background">
              <SidebarTrigger className="-ml-1" />
              <Separator orientation="vertical" className="mr-2 h-4" />
              <div className="flex flex-1 items-center justify-between">
                <div className="text-sm font-semibold text-foreground">
                  Zynkio Admin
                </div>
                <div className="flex items-center gap-4">
                  {/* Mini Live Indicator */}
                  <MiniLiveIndicator
                    isPolling={isPolling}
                    lastUpdate={lastUpdate}
                  />
                  {/* Alert Sound Control */}
                  <AlertSoundControl
                    enabled={alertSounds.enabled}
                    isMuted={alertSounds.isMuted}
                    volume={alertSounds.volume}
                    onToggleMute={alertSounds.toggleMute}
                    onVolumeChange={alertSounds.setVolume}
                    onToggleEnabled={alertSounds.setEnabled}
                    onPlayTest={alertSounds.playTestSound}
                  />
                  <NotificationBell />
                </div>
              </div>
            </header>

            {/* Main Content */}
            <main className="flex-1 overflow-y-auto p-6">
              <div className="mx-auto max-w-7xl space-y-6">
                {renderSectionTitle()}
                {renderSectionContent()}
              </div>
            </main>
          </div>
        </div>
      </SidebarProvider>
    </DashboardThemeProvider>
  );
}
