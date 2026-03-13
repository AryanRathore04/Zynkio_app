"use client";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { Route } from "next";
import dynamic from "next/dynamic";
import { useAuth } from "@/hooks/useAuth";
import { useVendorHeartbeat } from "@/hooks/useVendorHeartbeat";
import { useBookingNotifications } from "@/hooks/useBookingNotifications";
import { getErrorMessage } from "@/lib/client-error-helpers";
import {
  vendorService,
  type VendorProfile,
  type VendorService as Service,
  type Booking,
} from "@/services/vendor";
import { OnboardingWizard } from "@/components/vendor/OnboardingWizard";
import { VendorSidebar } from "./components/VendorSidebar";
import { VendorHeader } from "./components/VendorHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { XCircle } from "lucide-react";
import { DashboardThemeProvider } from "@/components/DashboardThemeProvider";

// Eagerly load the default view (overview)
import { VendorOverview } from "./components/VendorOverview";

// Dynamically import analytics section to defer heavy recharts library
const VendorAnalyticsSection = dynamic(
  () =>
    import("./components/VendorAnalyticsSection").then(
      (mod) => mod.VendorAnalyticsSection,
    ),
  { loading: () => <SectionLoader />, ssr: false },
);

// Dynamically import other sections for code splitting
const BookingsSection = dynamic(
  () =>
    import("./components/BookingsSection").then((mod) => mod.BookingsSection),
  { loading: () => <SectionLoader />, ssr: false },
);
const VendorMessagesSection = dynamic(
  () =>
    import("./components/VendorMessagesSection").then(
      (mod) => mod.VendorMessagesSection,
    ),
  { loading: () => <SectionLoader />, ssr: false },
);
const ServicesSection = dynamic(
  () =>
    import("./components/ServicesSection").then((mod) => mod.ServicesSection),
  { loading: () => <SectionLoader />, ssr: false },
);
const CouponsSection = dynamic(
  () => import("./components/CouponsSection").then((mod) => mod.CouponsSection),
  { loading: () => <SectionLoader />, ssr: false },
);
const ProfileSection = dynamic(
  () => import("./components/ProfileSection").then((mod) => mod.ProfileSection),
  { loading: () => <SectionLoader />, ssr: false },
);
const VendorEarningsSection = dynamic(
  () =>
    import("./components/VendorEarningsSection").then(
      (mod) => mod.VendorEarningsSection,
    ),
  { loading: () => <SectionLoader />, ssr: false },
);
const VendorSupportSection = dynamic(
  () =>
    import("./components/VendorSupportSection").then(
      (mod) => mod.VendorSupportSection,
    ),
  { loading: () => <SectionLoader />, ssr: false },
);
const VendorReviewsSection = dynamic(
  () =>
    import("./components/VendorReviewsSection").then(
      (mod) => mod.VendorReviewsSection,
    ),
  { loading: () => <SectionLoader />, ssr: false },
);
const VendorGrowthInsights = dynamic(
  () =>
    import("./components/VendorGrowthInsights").then(
      (mod) => mod.VendorGrowthInsights,
    ),
  { loading: () => <SectionLoader />, ssr: false },
);
const ServiceAvailability = dynamic(
  () =>
    import("./components/ServiceAvailability").then(
      (mod) => mod.ServiceAvailability,
    ),
  { loading: () => <SectionLoader />, ssr: false },
);
const ProfileStrengthMeter = dynamic(
  () =>
    import("./components/ProfileStrengthMeter").then(
      (mod) => mod.ProfileStrengthMeter,
    ),
  { loading: () => <SectionLoader />, ssr: false },
);
const VendorSettingsSection = dynamic(
  () =>
    import("./components/VendorSettingsSection").then(
      (mod) => mod.VendorSettingsSection,
    ),
  { loading: () => <SectionLoader />, ssr: false },
);
const VendorSmartInsights = dynamic(
  () =>
    import("@/components/vendor/VendorSmartInsights").then(
      (mod) => mod.VendorSmartInsights,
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

export default function VendorDashboardPage() {
  const router = useRouter();
  const { user, userProfile, signOut, refreshUserProfile } = useAuth();
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [vendorStatus, setVendorStatus] = useState<string | null>(null);
  const [profileRefreshed, setProfileRefreshed] = useState(false);

  // Hash-based navigation for browser back/forward and bookmarking
  const validViews = [
    "overview",
    "analytics",
    "bookings",
    "messages",
    "services",
    "coupons",
    "earnings",
    "support",
    "profile",
    "reviews",
    "insights",
    "availability",
    "settings",
  ];
  const [activeView, setActiveView] = useState(() => {
    if (typeof window !== "undefined") {
      const hash = window.location.hash.replace("#", "");
      if (validViews.includes(hash)) return hash;
    }
    return "overview";
  });

  const handleSetActiveView = useCallback((view: string) => {
    setActiveView(view);
    window.history.pushState(null, "", `#${view}`);
  }, []);

  useEffect(() => {
    const onHashChange = () => {
      const hash = window.location.hash.replace("#", "");
      if (validViews.includes(hash)) setActiveView(hash);
      else setActiveView("overview");
    };
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);
  const [vendorProfile, setVendorProfile] = useState<VendorProfile | null>(
    null,
  );
  const [services, setServices] = useState<Service[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [analytics, setAnalytics] = useState({
    totalBookings: 0,
    pendingBookings: 0,
    completedBookings: 0,
    totalRevenue: 0,
    todayRevenue: 0,
    pendingRevenue: 0,
    averageRating: 0,
    totalReviews: 0,
  });

  // ============================================================
  // VENDOR HEARTBEAT (Phase 4)
  // ============================================================
  // Send heartbeat every 60 seconds to maintain online status
  useVendorHeartbeat({
    enabled:
      !!user &&
      userProfile?.userType === "vendor" &&
      vendorStatus === "approved",
    interval: 60000, // 60 seconds
    onError: (error) => {
      console.warn("[VendorDashboard] Heartbeat error:", error.message);
    },
    onSuccess: () => {
      console.warn("[VendorDashboard] Heartbeat sent successfully");
    },
  });

  // ============================================================
  // BOOKING NOTIFICATIONS (Real-time alerts)
  // ============================================================
  // Poll for new bookings every 30 seconds
  const { newBookingCount, clearNotifications } = useBookingNotifications({
    enabled:
      !!user &&
      userProfile?.userType === "vendor" &&
      vendorStatus === "approved" &&
      !isLoading,
    vendorId: user?.id,
    currentBookingCount: bookings.length,
    onNewBooking: () => {
      // Reload vendor data when new booking detected
      console.warn("[Dashboard] New booking detected, reloading data...");
      loadVendorData();
    },
    pollingInterval: 30000, // 30 seconds
  });

  // Refresh profile on mount to get latest status
  // Then check onboarding gates using the FRESHEST data from the server
  useEffect(() => {
    let cancelled = false;

    const initializeDashboard = async () => {
      if (!user?.id) {
        console.warn("[Dashboard] User not ready yet, waiting...");
        setIsLoading(false);
        return;
      }

      // Redirect customers to home page
      if (user.userType === "customer") {
        console.warn(
          "⚠️ [DASHBOARD] Customer trying to access vendor dashboard, redirecting...",
        );
        alert(
          "This page is only accessible to vendors. Please sign up as a vendor to access this feature.",
        );
        router.push("/" as Route);
        return;
      }

      // Only allow vendors and admins
      if (user.userType !== "vendor" && user.userType !== "admin") {
        console.warn("[Dashboard] Unauthorized user type:", user.userType);
        router.push("/signin" as Route);
        return;
      }

      setIsLoading(true);

      try {
        // CRITICAL: Always refresh from server to get the latest gating fields
        console.warn("[Dashboard] Refreshing user profile from server...");
        await refreshUserProfile();
        console.warn("[Dashboard] Profile refreshed successfully");
      } catch (error) {
        console.warn("⚠️ [DASHBOARD] Failed to refresh profile:", error);
        // Continue with existing data
      }

      if (cancelled) return;
      setProfileRefreshed(true);
    };

    initializeDashboard();

    return () => {
      cancelled = true;
    };
  }, [user?.id]); // Only re-run when user id changes (login/logout)

  // Once profile is refreshed, run the gating checks
  useEffect(() => {
    if (!profileRefreshed || !user?.id) return;
    checkOnboardingStatus();
  }, [
    profileRefreshed,
    userProfile?.phoneVerified,
    userProfile?.kycStatus,
    userProfile?.status,
    userProfile?.onboardingCompleted,
  ]);

  const checkOnboardingStatus = async () => {
    try {
      setIsLoading(true);

      if (!user?.id) {
        console.warn("[Dashboard] User not ready yet, waiting...");
        setIsLoading(false);
        return;
      }

      console.warn("[Dashboard] Checking onboarding status for user:", {
        userId: user.id,
        userType: user.userType,
        phoneVerified: userProfile?.phoneVerified,
        kycStatus: userProfile?.kycStatus,
        status: userProfile?.status,
      });

      // Only allow vendors and admins (customer check already done in init)
      if (user.userType !== "vendor" && user.userType !== "admin") {
        router.push("/signin" as Route);
        return;
      }

      // Check vendor approval status first
      if (user.userType === "vendor") {
        // GATE 1: Check phone verification (must come first)
        const isPhoneVerified = userProfile?.phoneVerified === true;
        console.warn(
          "[Dashboard] Phone verification status:",
          isPhoneVerified,
        );

        if (!isPhoneVerified) {
          console.warn(
            "[Dashboard] Phone not verified, redirecting to verification...",
          );
          router.push("/vendor/verify-phone" as Route);
          return;
        }

        // GATE 2: Check KYC status — handle ALL possible states
        const kycStatus = userProfile?.kycStatus || "not_started";
        console.warn("[Dashboard] KYC status:", kycStatus);

        if (kycStatus === "not_started") {
          console.warn(
            "[Dashboard] KYC not submitted, redirecting to upload...",
          );
          router.push("/vendor/kyc-upload" as Route);
          return;
        }

        if (kycStatus === "rejected") {
          console.warn(
            "[Dashboard] KYC rejected, redirecting to upload for resubmission...",
          );
          router.push("/vendor/kyc-upload" as Route);
          return;
        }

        if (kycStatus === "submitted" || kycStatus === "pending") {
          console.warn(
            "[Dashboard] KYC submitted, showing KYC status page...",
          );
          router.push("/vendor/kyc-status" as Route);
          return;
        }

        // GATE 3: Check vendor approval status (only reached if KYC is approved)
        const currentStatus = userProfile?.status || "unknown";
        console.warn(
          "[Dashboard] Current vendor status from userProfile:",
          currentStatus,
        );

        setVendorStatus(currentStatus);

        if (currentStatus === "pending_approval") {
          console.warn(
            "[Dashboard] Vendor status is pending_approval, showing pending screen",
          );
          setIsLoading(false);
          return;
        }

        if (currentStatus === "rejected" || currentStatus === "suspended") {
          console.warn(
            "[Dashboard] Vendor status is rejected/suspended, showing appropriate message",
          );
          setIsLoading(false);
          return;
        }

        if (currentStatus === "approved") {
          console.warn(
            "[Dashboard] Vendor is approved, checking onboarding completion",
          );

          // Check if onboarding is completed
          const onboardingCompleted = userProfile?.onboardingCompleted || false;
          console.warn("[Dashboard] Onboarding status from userProfile:", {
            completed: onboardingCompleted,
          });

          if (!onboardingCompleted) {
            console.warn(
              "[Dashboard] Onboarding not completed, showing wizard",
            );
            setShowOnboarding(true);
            setIsLoading(false);
            return;
          }

          console.warn(
            "[Dashboard] Onboarding completed, loading dashboard data",
          );
        }
      }

      console.warn("[Dashboard] Loading dashboard data...");
      await loadVendorData();
    } catch (error) {
      console.error("🔴 [DASHBOARD] Error checking onboarding status:", error);
      const errorMessage = getErrorMessage(error);

      // Provide specific error messages
      if (
        errorMessage.includes("401") ||
        errorMessage.includes("authentication")
      ) {
        setLoadError("Session expired. Please sign in again.");
      } else if (
        errorMessage.includes("403") ||
        errorMessage.includes("forbidden")
      ) {
        setLoadError("Access denied. Please contact support.");
      } else if (
        errorMessage.includes("network") ||
        errorMessage.includes("Failed to fetch")
      ) {
        setLoadError(
          "Network error. Please check your connection and try again.",
        );
      } else {
        setLoadError(
          "An unexpected error occurred. Please try refreshing the page.",
        );
      }
      setIsLoading(false);
    }
  };

  const handleRetry = () => {
    setLoadError(null);
    setRetryCount((prev) => prev + 1);
    checkOnboardingStatus();
  };

  const loadVendorData = async () => {
    try {
      setIsLoading(true);

      const uid = user?.id;
      if (!uid) return;

      console.warn("[Dashboard] Loading vendor data for user:", uid);

      // Parallelize all API calls for faster loading
      const [
        profile,
        vendorServices,
        vendorBookings,
        analyticsData,
      ] = await Promise.all([
        vendorService.getVendorProfile(uid),
        vendorService.getVendorServices(uid),
        vendorService.getVendorBookings(uid),
        vendorService.getVendorAnalytics(uid),
      ]);

      // Set all data
      setVendorProfile(profile);
      setServices(vendorServices);
      setBookings(vendorBookings);
      setAnalytics(analyticsData);
    } catch (error) {
      console.error("Error loading vendor data:", error);
      const errorMessage = getErrorMessage(error);
      if (
        errorMessage.includes("Failed to fetch") ||
        errorMessage.includes("401")
      ) {
        console.warn("[Dashboard] Authentication error, redirecting to signin");
        router.push("/signin" as Route);
        return;
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleUpdateProfile = async (updatedProfile: any) => {
    try {
      const uid = user?.id || "demo-vendor";
      console.warn("[Dashboard] Updating profile for user:", uid);

      // Transform the profile data to match VendorProfile type
      const profileUpdate: any = {
        businessName: updatedProfile.businessName,
        businessType: updatedProfile.businessType,
        phone: updatedProfile.phone,
        email: updatedProfile.email,
        description: updatedProfile.description,
        amenities: updatedProfile.amenities,
      };

      // Handle businessAddress properly
      if (
        updatedProfile.businessAddress ||
        updatedProfile.area ||
        updatedProfile.city ||
        updatedProfile.state ||
        updatedProfile.zipCode ||
        updatedProfile.coordinates
      ) {
        profileUpdate.businessAddress = {
          street: updatedProfile.businessAddress || "",
          area: updatedProfile.area || "", // Include area field
          city: updatedProfile.city || "",
          state: updatedProfile.state || "",
          zipCode: updatedProfile.zipCode || "",
          country: updatedProfile.country || "",
          coordinates: updatedProfile.coordinates || undefined,
        };
      }

      await vendorService.updateVendorProfile(uid, profileUpdate);
      console.warn("[Dashboard] Profile updated successfully");
      await loadVendorData();
    } catch (error) {
      console.error("Error updating profile:", error);
      throw error;
    }
  };

  const handleToggleStoreHomeService = async (enabled: boolean) => {
    try {
      const uid = user?.id || "demo-vendor";
      const newServiceType = enabled ? "home" : "in_store";
      await vendorService.updateVendorProfile(uid, { serviceType: newServiceType } as any);
      await loadVendorData();
    } catch (error) {
      console.error("Error toggling store home service:", error);
      throw error;
    }
  };

  const handleUploadThumbnail = async (file: File) => {
    try {
      if (file.size > 5 * 1024 * 1024) {
        throw new Error("Image size should be less than 5MB");
      }

      if (!file.type.startsWith("image/")) {
        throw new Error("Please upload an image file");
      }

      const formData = new FormData();
      formData.append("thumbnail", file);

      console.warn("[Dashboard] Uploading featured thumbnail...");

      const response = await fetch("/api/vendor/thumbnail", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${localStorage.getItem("accessToken")}`,
        },
        body: formData,
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Failed to upload thumbnail");
      }

      const data = await response.json();
      console.warn("[Dashboard] Thumbnail uploaded successfully");

      await loadVendorData();
    } catch (error) {
      console.error("🔴 [THUMBNAIL] Error uploading thumbnail:", error);
      throw error;
    }
  };

  const handleUploadImages = async (files: FileList) => {
    try {
      const formData = new FormData();
      for (let i = 0; i < files.length; i++) {
        formData.append("images", files[i]);
      }

      const response = await fetch("/api/vendor/images", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${localStorage.getItem("accessToken")}`,
        },
        body: formData,
      });

      if (!response.ok) {
        throw new Error("Failed to upload images");
      }

      await loadVendorData();
    } catch (error) {
      console.error("Error uploading images:", error);
      throw error;
    }
  };

  const handleDeleteImage = async (imageUrl: string) => {
    try {
      const response = await fetch("/api/vendor/images", {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("accessToken")}`,
        },
        body: JSON.stringify({ imageUrl }),
      });

      if (!response.ok) {
        throw new Error("Failed to delete image");
      }

      await loadVendorData();
    } catch (error) {
      console.error("Error deleting image:", error);
      throw error;
    }
  };

  const handleAddService = async (service: Omit<Service, "id">) => {
    try {
      await vendorService.addService({
        ...service,
        vendorId: vendorProfile?.id || user?.id || "demo-vendor",
      } as any);
      await loadVendorData();
    } catch (error) {
      console.error("Error adding service:", error);
      throw error;
    }
  };

  const handleUpdateService = async (id: string, service: Partial<Service>) => {
    try {
      await vendorService.updateService(id, service);
      await loadVendorData();
    } catch (error) {
      console.error("Error updating service:", error);
      throw error;
    }
  };

  const handleDeleteService = async (serviceId: string) => {
    try {
      await vendorService.deleteService(serviceId);
      await loadVendorData();
    } catch (error) {
      console.error("Error deleting service:", error);
      throw error;
    }
  };

  const handleUpdateBookingStatus = async (
    bookingId: string,
    status: string,
  ) => {
    try {
      await vendorService.updateBookingStatus(
        bookingId,
        status as Booking["status"],
      );

      // Reload vendor data to refresh analytics and booking list
      await loadVendorData();

      console.warn("[Dashboard] Booking status updated and data reloaded", {
        bookingId,
        newStatus: status,
      });
    } catch (error) {
      console.error("Error updating booking status:", error);
      throw error;
    }
  };

  const handleSignOut = async () => {
    try {
      console.warn("[Dashboard] Signing out user");
      await signOut();
      router.push("/" as Route);
    } catch (error) {
      console.error("Error signing out:", error);
      const errorMessage = getErrorMessage(error);
      alert(`Failed to sign out: ${errorMessage}`);
    }
  };

  const handleOnboardingComplete = async () => {
    try {
      console.warn("[Onboarding] Marking onboarding as complete...");

      const token = localStorage.getItem("accessToken");
      if (!token) {
        throw new Error("No authentication token found. Please sign in again.");
      }

      console.warn("[Onboarding] Sending request to API...");

      const response = await fetch("/api/vendor/onboarding", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
      });

      console.warn("[Onboarding] Response status:", response.status);

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        console.error("🔴 [ONBOARDING] API Error:", errorData);

        let errorMessage = "Failed to complete onboarding";
        if (response.status === 401) {
          errorMessage = "Authentication failed. Please sign in again.";
        } else if (response.status === 403) {
          errorMessage = "You don't have permission to complete onboarding.";
        } else if (response.status === 404) {
          errorMessage = "Vendor profile not found. Please contact support.";
        } else if (errorData.error) {
          errorMessage = errorData.error;
        } else if (errorData.details) {
          errorMessage = `${errorMessage}: ${errorData.details}`;
        }

        throw new Error(errorMessage);
      }

      const data = await response.json();
      console.warn("[Onboarding] Onboarding marked as complete");

      // Refresh user profile to get the updated onboardingCompleted status
      console.warn("[Onboarding] Refreshing user profile...");
      await refreshUserProfile();

      // Wait a bit more to ensure profile is fully updated
      await new Promise((resolve) => setTimeout(resolve, 800));

      console.warn(
        "[Onboarding] Profile refreshed, hiding onboarding wizard",
      );
      setShowOnboarding(false);

      console.warn("[Onboarding] Loading dashboard data...");

      // Directly load the dashboard data instead of rechecking status
      await loadVendorData();
    } catch (error) {
      console.error("🔴 [ONBOARDING] Error completing onboarding:", error);
      alert(`Failed to complete onboarding: ${getErrorMessage(error)}`);
    }
  };

  // Loading state
  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-background via-background to-muted/20 flex items-center justify-center">
        <div className="text-center space-y-4">
          <div className="relative w-16 h-16 mx-auto">
            <div className="absolute inset-0 rounded-full border-4 border-primary/20"></div>
            <div className="absolute inset-0 rounded-full border-4 border-primary border-t-transparent animate-spin"></div>
          </div>
          <p className="text-muted-foreground font-medium animate-pulse">
            Loading your dashboard...
          </p>
        </div>
      </div>
    );
  }

  // Access denied for non-vendors
  if (user && user.userType !== "vendor" && user.userType !== "admin") {
    return (
      <div className="min-h-screen bg-gradient-to-br from-background via-background to-muted/20 flex items-center justify-center p-4">
        <div className="max-w-2xl w-full bg-gradient-to-br from-card to-card/80 rounded-3xl shadow-2xl border border-border/50 p-8 text-center backdrop-blur-sm">
          <div className="mb-6">
            <div className="mx-auto h-24 w-24 bg-gradient-to-br from-orange-500/20 to-orange-600/20 rounded-full flex items-center justify-center shadow-lg">
              <XCircle className="h-12 w-12 text-orange-500" />
            </div>
          </div>
          <h1 className="text-3xl font-heading font-bold text-foreground mb-2">
            Access Denied
          </h1>
          <p className="text-muted-foreground mb-8 text-lg leading-relaxed">
            This page is only accessible to vendors. Please sign up as a vendor
            to access the vendor dashboard.
          </p>
          <div className="flex gap-3 justify-center">
            <Button
              onClick={() => router.push("/" as Route)}
              className="shadow-lg hover:shadow-xl transition-all"
            >
              Go to Home
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // Onboarding wizard
  if (showOnboarding) {
    return (
      <OnboardingWizard
        userId={user?.id || ""}
        userEmail={user?.email || ""}
        onComplete={handleOnboardingComplete}
      />
    );
  }

  // Pending approval status
  if (vendorStatus === "pending_approval") {
    return (
      <div className="min-h-screen bg-gradient-to-br from-background via-background to-muted/20 flex items-center justify-center p-3 sm:p-4">
        <div className="max-w-2xl w-full bg-gradient-to-br from-card to-card/80 rounded-2xl sm:rounded-3xl shadow-2xl border border-border/50 p-6 sm:p-8 text-center backdrop-blur-sm">
          <div className="mb-4 sm:mb-6">
            <div className="mx-auto h-20 w-20 sm:h-24 sm:w-24 bg-gradient-to-br from-yellow-500/20 to-yellow-600/20 rounded-full flex items-center justify-center shadow-lg animate-pulse">
              <div className="h-10 w-10 sm:h-12 sm:w-12 rounded-full bg-yellow-500/20 flex items-center justify-center">
                <Badge className="h-6 w-6 sm:h-8 sm:w-8 bg-yellow-500 shadow-lg" />
              </div>
            </div>
          </div>
          <h1 className="text-2xl sm:text-3xl font-heading font-bold text-foreground mb-2">
            Pending Approval
          </h1>
          <p className="text-muted-foreground mb-6 sm:mb-8 text-base sm:text-lg leading-relaxed px-2">
            Your vendor account is currently pending approval. We'll notify you
            once it's been reviewed.
          </p>
          <Button
            onClick={() => router.push("/" as Route)}
            className="shadow-lg hover:shadow-xl transition-all w-full sm:w-auto"
          >
            Go to Home
          </Button>
        </div>
      </div>
    );
  }

  // Rejected/suspended status
  if (vendorStatus === "rejected" || vendorStatus === "suspended") {
    return (
      <div className="min-h-screen bg-gradient-to-br from-background via-background to-muted/20 flex items-center justify-center p-3 sm:p-4">
        <div className="max-w-2xl w-full bg-gradient-to-br from-card to-card/80 rounded-2xl sm:rounded-3xl shadow-2xl border border-red-500/20 p-6 sm:p-8 text-center backdrop-blur-sm">
          <div className="mb-4 sm:mb-6">
            <div className="mx-auto h-20 w-20 sm:h-24 sm:w-24 bg-gradient-to-br from-red-500/20 to-red-600/20 rounded-full flex items-center justify-center shadow-lg">
              <XCircle className="h-10 w-10 sm:h-12 sm:w-12 text-red-500" />
            </div>
          </div>
          <h1 className="text-2xl sm:text-3xl font-heading font-bold text-foreground mb-2">
            {vendorStatus === "rejected"
              ? "Account Rejected"
              : "Account Suspended"}
          </h1>
          <p className="text-muted-foreground mb-6 sm:mb-8 text-base sm:text-lg leading-relaxed px-2">
            {vendorStatus === "rejected"
              ? "Your vendor account application was not approved."
              : "Your vendor account has been suspended."}
          </p>
          <Button
            onClick={() => router.push("/" as Route)}
            variant="destructive"
            className="shadow-lg hover:shadow-xl transition-all w-full sm:w-auto"
          >
            Go to Home
          </Button>
        </div>
      </div>
    );
  }

  // Load error
  if (loadError) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-background via-background to-muted/20 flex items-center justify-center p-3 sm:p-4">
        <div className="max-w-2xl w-full bg-gradient-to-br from-card to-card/80 rounded-2xl sm:rounded-3xl shadow-2xl border border-red-500/20 p-6 sm:p-8 text-center backdrop-blur-sm">
          <div className="mb-4 sm:mb-6">
            <div className="mx-auto h-20 w-20 sm:h-24 sm:w-24 bg-gradient-to-br from-red-500/20 to-red-600/20 rounded-full flex items-center justify-center shadow-lg">
              <XCircle className="h-12 w-12 sm:h-16 sm:w-16 text-red-500" />
            </div>
          </div>
          <h2 className="text-xl sm:text-2xl font-heading font-bold text-foreground mb-3">
            Something went wrong
          </h2>
          <p className="text-red-500 mb-6 sm:mb-8 font-medium text-base sm:text-lg break-words px-2">
            {loadError}
          </p>
          <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 justify-center">
            <Button
              onClick={handleRetry}
              variant="default"
              className="shadow-lg hover:shadow-xl transition-all w-full sm:w-auto"
            >
              Retry Loading
            </Button>
            <Button
              onClick={() => router.push("/signin" as Route)}
              variant="outline"
              className="shadow-lg hover:shadow-xl transition-all w-full sm:w-auto"
            >
              Sign In Again
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // Prepare data for components
  const recentBookingsData = bookings.map((booking) => {
    // Handle datetime conversion properly
    let formattedDate = "";
    let formattedTime = "";

    // If datetime field exists, use it
    if ((booking as any).datetime) {
      const dt = new Date((booking as any).datetime);
      formattedDate = dt.toISOString();
      formattedTime = dt.toLocaleTimeString("en-US", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      });
    }
    // Otherwise use bookingDate and bookingTime from API
    else if (booking.bookingDate) {
      if (typeof booking.bookingDate === "string") {
        // If it's just a date string (YYYY-MM-DD), combine with time
        formattedDate = booking.bookingDate;
        formattedTime = booking.bookingTime || "00:00";
      } else {
        // If it's a Date object
        const dt = new Date(booking.bookingDate);
        formattedDate = dt.toISOString();
        formattedTime =
          booking.bookingTime ||
          dt.toLocaleTimeString("en-US", {
            hour: "2-digit",
            minute: "2-digit",
            hour12: false,
          });
      }
    } else {
      formattedDate = new Date().toISOString();
      formattedTime = "00:00";
    }

    return {
      id: booking.id!,
      customerName: booking.customerName || "Unknown",
      customerEmail: booking.customerEmail || "",
      customerPhone: booking.customerPhone || "",
      serviceName: booking.serviceName || "Unknown Service",
      serviceId: (booking as any).serviceId || "",
      date: formattedDate,
      time: formattedTime,
      status: booking.status || "pending",
      amount: booking.servicePrice || 0,
      paymentStatus: (booking as any).paymentStatus || "pending",
      customerGender: booking.customerGender || undefined,
    };
  });

  const servicesData = services.map((service) => ({
    id: service.id!,
    name: service.name,
    description: service.description,
    category: service.category,
    duration: service.duration,
    price: service.price,
    active: service.active ?? true,
    homeServiceAvailable: (service as any).homeServiceAvailable ?? false,
    serviceType: (service as any).serviceType ?? "instore",
  }));

  const profileData = {
    businessName: vendorProfile?.businessName || "",
    businessType: vendorProfile?.businessType || "",
    businessAddress: vendorProfile?.businessAddress?.street || "",
    area: vendorProfile?.businessAddress?.area || "", // NEW: Include area field
    city: vendorProfile?.businessAddress?.city || "",
    state: vendorProfile?.businessAddress?.state || "",
    zipCode: vendorProfile?.businessAddress?.zipCode || "",
    country: vendorProfile?.businessAddress?.country || "",
    phone: vendorProfile?.phone || "",
    email: vendorProfile?.email || "",
    description: vendorProfile?.description || "",
    amenities: vendorProfile?.amenities || [],
    profileImage: vendorProfile?.profileImage,
    images: vendorProfile?.images || [],
    coordinates: vendorProfile?.businessAddress?.coordinates || undefined,
    structuredVendorId: (vendorProfile as any)?.structuredVendorId || "",
  };

  // Main dashboard with dark theme
  return (
    <DashboardThemeProvider>
      <div className="flex md:grid min-h-screen w-full md:grid-cols-[220px_1fr] lg:grid-cols-[280px_1fr] bg-gradient-to-br from-background via-background to-muted/20 text-foreground overflow-hidden">
        <VendorSidebar
          activeView={activeView}
          setActiveView={handleSetActiveView}
          onSignOut={handleSignOut}
          newBookingCount={newBookingCount}
        />
        <div className="flex flex-col w-full min-w-0 overflow-hidden">
          <VendorHeader
            activeView={activeView}
            setActiveView={handleSetActiveView}
            onSignOut={handleSignOut}
            pendingBookingsCount={analytics.pendingBookings}
          />
          <main className="flex flex-1 flex-col gap-3 sm:gap-4 p-3 sm:p-4 lg:gap-6 lg:p-6 overflow-x-hidden overflow-y-auto w-full">
            <div className="w-full max-w-7xl mx-auto min-w-0">
              {activeView === "overview" && (
                <>
                  <div className="mb-4">
                    <ProfileStrengthMeter
                      profile={profileData}
                      servicesCount={servicesData.length}
                      staffCount={0}
                    />
                  </div>
                  <VendorOverview
                    analytics={analytics}
                    recentBookings={recentBookingsData}
                  />
                  <div className="mt-6">
                    <VendorSmartInsights />
                  </div>
                </>
              )}
              {activeView === "analytics" && <VendorAnalyticsSection />}
              {activeView === "bookings" && (
                <BookingsSection
                  bookings={recentBookingsData}
                  onUpdateStatus={handleUpdateBookingStatus}
                />
              )}
              {activeView === "messages" && (
                <VendorMessagesSection vendorId={user?.id || ""} />
              )}
              {activeView === "services" && (
                <ServicesSection
                  services={servicesData}
                  vendorServiceType={(vendorProfile as any)?.serviceType || "in_store"}
                  onAddService={handleAddService}
                  onUpdateService={handleUpdateService}
                  onDeleteService={handleDeleteService}
                  onToggleStoreHomeService={handleToggleStoreHomeService}
                />
              )}
              {activeView === "coupons" && <CouponsSection />}
              {activeView === "earnings" && <VendorEarningsSection />}
              {activeView === "support" && <VendorSupportSection />}
              {activeView === "reviews" && (
                <VendorReviewsSection vendorId={user?.id || ""} />
              )}
              {activeView === "insights" && (
                <VendorGrowthInsights
                  analytics={analytics}
                  profileCompletion={(() => {
                    let count = 0;
                    const total = 10;
                    if (profileData?.businessName) count++;
                    if (
                      profileData?.description &&
                      profileData.description.length > 20
                    )
                      count++;
                    if (profileData?.phone) count++;
                    if (profileData?.email) count++;
                    if (profileData?.businessAddress) count++;
                    if (profileData?.profileImage) count++;
                    if ((profileData?.images?.length || 0) >= 3) count++;
                    if (servicesData.length >= 1) count++;
                    if ((profileData?.amenities?.length || 0) >= 1) count++;
                    return Math.round((count / total) * 100);
                  })()}
                  servicesCount={servicesData.length}
                />
              )}
              {activeView === "availability" && (
                <ServiceAvailability
                  services={servicesData.map((s: any) => ({
                    id: s._id || s.id,
                    name: s.name,
                    price: s.price,
                    duration: s.duration,
                    isActive: s.isActive ?? true,
                    homeServiceAvailable: s.homeServiceAvailable ?? false,
                  }))}
                  workingHours={{ start: "09:00", end: "18:00" }}
                  offDays={[]}
                  onUpdateService={async (serviceId, updates) => {
                    await handleUpdateService(serviceId, updates);
                  }}
                  onUpdateWorkingHours={async (hours) => {
                    console.warn("[Dashboard] Working hours update:", hours);
                  }}
                  onUpdateOffDays={async (days) => {
                    console.warn("[Dashboard] Off days update:", days);
                  }}
                />
              )}
              {activeView === "settings" && user?.id && (
                <VendorSettingsSection vendorId={user.id} />
              )}
              {activeView === "profile" && (
                <ProfileSection
                  profile={profileData}
                  onUpdateProfile={handleUpdateProfile}
                  onUploadThumbnail={handleUploadThumbnail}
                  onUploadImages={handleUploadImages}
                  onDeleteImage={handleDeleteImage}
                />
              )}
            </div>
          </main>
        </div>
      </div>
    </DashboardThemeProvider>
  );
}
