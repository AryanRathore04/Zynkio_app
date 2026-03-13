"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import type { Route } from "next";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import {
  User,
  Settings,
  Heart,
  Calendar,
  CreditCard,
  HelpCircle,
  LogOut,
  ChevronRight,
  Gift,
  Bell,
  MapPin,
  Shield,
  Phone,
  Mail,
  Edit3,
  Star,
  ArrowLeft,
  AlertCircle,
  Store,
  FileText,
  KeyRound,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface UserStats {
  totalBookings: number;
  completedBookings: number;
  reviewsReceived: number;
  rating: number;
  verified: boolean;
  memberSince: string;
  daysSinceMember: number;
  profileImage?: string;
  firstName?: string;
  lastName?: string;
}

export default function AccountPage() {
  const { user, userProfile, signOut } = useAuth();
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(true);
  const [stats, setStats] = useState<UserStats | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchUserStats = async () => {
      if (!user) {
        setIsLoading(false);
        return;
      }

      try {
        const token = localStorage.getItem("accessToken");
        if (!token) {
          setIsLoading(false);
          return;
        }

        const response = await fetch("/api/user/profile", {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        if (response.ok) {
          const data = await response.json();
          setStats({
            totalBookings: data.user.totalBookings || 0,
            completedBookings: data.user.completedBookings || 0,
            reviewsReceived: data.user.reviewsReceived || 0,
            rating: data.user.rating || 0,
            verified: data.user.verified || false,
            memberSince: data.user.memberSince,
            daysSinceMember: data.user.daysSinceMember || 0,
            profileImage: data.user.profileImage,
            firstName: data.user.firstName,
            lastName: data.user.lastName,
          });
        } else {
          setStats({
            totalBookings: 0,
            completedBookings: 0,
            reviewsReceived: 0,
            rating: 0,
            verified: false,
            memberSince: new Date().toISOString(),
            daysSinceMember: 0,
          });
        }
      } catch (err) {
        console.error("Error fetching user stats:", err);
        setError("Unable to load account details");
        setStats({
          totalBookings: 0,
          completedBookings: 0,
          reviewsReceived: 0,
          rating: 0,
          verified: false,
          memberSince: new Date().toISOString(),
          daysSinceMember: 0,
        });
      } finally {
        setIsLoading(false);
      }
    };

    fetchUserStats();
  }, [user]);

  // Refetch when page becomes visible (e.g., returning from edit page)
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (!document.hidden && user) {
        const fetchUserStats = async () => {
          try {
            const token = localStorage.getItem("accessToken");
            if (!token) return;

            const response = await fetch("/api/user/profile", {
              headers: {
                Authorization: `Bearer ${token}`,
              },
            });

            if (response.ok) {
              const data = await response.json();
              setStats({
                totalBookings: data.user.totalBookings || 0,
                completedBookings: data.user.completedBookings || 0,
                reviewsReceived: data.user.reviewsReceived || 0,
                rating: data.user.rating || 0,
                verified: data.user.verified || false,
                memberSince: data.user.memberSince,
                daysSinceMember: data.user.daysSinceMember || 0,
                profileImage: data.user.profileImage,
                firstName: data.user.firstName,
                lastName: data.user.lastName,
              });
            }
          } catch (err) {
            console.error("Error refreshing user stats:", err);
          }
        };
        fetchUserStats();
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () =>
      document.removeEventListener("visibilitychange", handleVisibilityChange);
  }, [user]);

  // Redirect to signin if not authenticated
  useEffect(() => {
    if (!isLoading && !user) {
      router.push("/signin" as Route);
    }
  }, [isLoading, user, router]);

  const handleSignOut = async () => {
    try {
      await signOut();
      router.push("/" as Route);
    } catch (error) {
      console.error("Sign out error:", error);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-muted">
        <div className="text-center">
          <div className="w-12 h-12 bg-primary rounded-lg mx-auto mb-4 animate-pulse">
            <span className="flex items-center justify-center h-full text-white font-bold text-lg">
              B
            </span>
          </div>
          <div className="text-muted-foreground">Loading your account...</div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-muted">
      {/* Header with Gradient */}
      <header className="bg-gradient-to-r from-primary to-primary/80 px-4 py-4 shadow-sm">
        <div className="max-w-2xl mx-auto">
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => router.back()}
              className="p-2 hover:bg-white/20 rounded-full transition-all"
            >
              <ArrowLeft className="h-5 w-5 text-white" />
            </Button>
            <h1 className="text-lg font-bold text-white">My Account</h1>
          </div>
        </div>
      </header>

      <div className="max-w-2xl mx-auto px-3 sm:px-4 pb-20">
        {error && (
          <div className="mt-4 bg-yellow-50 border-l-4 border-yellow-400 p-3 rounded-lg shadow-sm">
            <div className="flex items-center">
              <AlertCircle className="h-5 w-5 text-yellow-400 mr-2 flex-shrink-0" />
              <p className="text-sm text-yellow-700">{error}</p>
            </div>
          </div>
        )}

        {/* Profile Card */}
        <section className="bg-background rounded-2xl shadow-sm mt-4 overflow-hidden border border-border">
          <div className="relative">
            {/* Gradient Background */}
            <div className="absolute top-0 left-0 right-0 h-24 bg-gradient-to-r from-primary/20 to-primary/10"></div>

            {/* Profile Content */}
            <div className="relative px-4 pt-14 pb-5">
              <div className="flex items-start gap-3">
                <div className="relative flex-shrink-0">
                  <div className="w-20 h-20 bg-background rounded-full flex items-center justify-center shadow-lg ring-4 ring-white">
                    {stats?.profileImage || userProfile?.profileImage ? (
                      <img
                        src={stats?.profileImage || userProfile?.profileImage}
                        alt="Profile"
                        className="w-full h-full rounded-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full rounded-full bg-gradient-to-br from-primary to-primary/80 flex items-center justify-center">
                        <User className="h-10 w-10 text-white" />
                      </div>
                    )}
                  </div>
                  {stats?.verified && (
                    <div className="absolute -bottom-1 -right-1 bg-green-500 rounded-full p-1.5 shadow-md">
                      <Shield className="h-3 w-3 text-white" fill="white" />
                    </div>
                  )}
                </div>
                <div className="flex-1 min-w-0 mt-2">
                  <h2 className="text-xl font-bold text-foreground truncate">
                    {stats?.firstName && stats?.lastName
                      ? `${stats.firstName} ${stats.lastName}`
                      : userProfile
                      ? `${userProfile.firstName} ${userProfile.lastName}`
                      : user
                      ? `${user.firstName} ${user.lastName}`
                      : "Guest User"}
                  </h2>
                  <p className="text-sm text-muted-foreground truncate mt-0.5">
                    {user?.email || "Not signed in"}
                  </p>
                  {stats && (
                    <div className="flex items-center gap-2 mt-1.5">
                      {stats.rating > 0 && (
                        <div className="flex items-center gap-1 bg-yellow-50 px-2 py-0.5 rounded-full">
                          <Star className="h-3.5 w-3.5 text-yellow-500 fill-current" />
                          <span className="text-xs font-semibold text-yellow-700">
                            {stats.rating.toFixed(1)}
                          </span>
                        </div>
                      )}
                      {stats.verified && (
                        <span className="text-xs text-green-600 font-medium bg-green-50 px-2 py-0.5 rounded-full">
                          Verified
                        </span>
                      )}
                      {!stats.verified && stats.rating === 0 && (
                        <span className="text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded-full">
                          New member
                        </span>
                      )}
                    </div>
                  )}
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  className="p-2 hover:bg-accent rounded-full transition-all"
                  onClick={() => router.push("/account/edit" as Route)}
                >
                  <Edit3 className="h-4 w-4 text-muted-foreground" />
                </Button>
              </div>

              {/* Stats Section */}
              {stats && stats.totalBookings > 0 && (
                <div className="grid grid-cols-3 gap-3 mt-5 pt-4 border-t border-border">
                  <div className="text-center bg-gradient-to-br from-blue-50 to-blue-100 rounded-xl py-3">
                    <div className="text-2xl font-bold text-blue-700">
                      {stats.totalBookings}
                    </div>
                    <div className="text-xs text-blue-600 font-medium mt-1">
                      Total Bookings
                    </div>
                  </div>
                  <div className="text-center bg-gradient-to-br from-green-50 to-green-100 rounded-xl py-3">
                    <div className="text-2xl font-bold text-green-700">
                      {stats.completedBookings}
                    </div>
                    <div className="text-xs text-green-600 font-medium mt-1">
                      Completed
                    </div>
                  </div>
                  <div className="text-center bg-gradient-to-br from-purple-50 to-purple-100 rounded-xl py-3">
                    <div className="text-2xl font-bold text-purple-700">
                      {stats.daysSinceMember}
                    </div>
                    <div className="text-xs text-purple-600 font-medium mt-1">
                      Days Active
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Quick Actions */}
        <section className="mt-4">
          <div className="grid grid-cols-4 gap-2 sm:gap-3">
            <QuickAction
              icon={<Calendar className="h-5 w-5" />}
              label="Bookings"
              onClick={() => router.push("/bookings" as Route)}
            />
            <QuickAction
              icon={<Heart className="h-5 w-5" />}
              label="Favorites"
              onClick={() => router.push("/favorites" as Route)}
            />
            <QuickAction
              icon={<Gift className="h-5 w-5" />}
              label="Offers"
              onClick={() => router.push("/offers" as Route)}
            />
            <QuickAction
              icon={<CreditCard className="h-5 w-5" />}
              label="Payments"
              onClick={() => router.push("/payment" as Route)}
            />
          </div>
        </section>

        {/* Menu Items */}
        <section className="mt-4 space-y-3">
          {/* Account & Settings */}
          <div className="bg-background rounded-2xl shadow-sm overflow-hidden">
            <div className="px-4 py-3 bg-muted border-b border-border">
              <h3 className="text-xs font-bold text-foreground uppercase tracking-wider">
                Account & Settings
              </h3>
            </div>
            <div className="divide-y divide-border">
              <MenuItem
                icon={<User className="h-5 w-5 text-teal-600" />}
                title="Personal Information"
                subtitle="Manage your account details"
                onClick={() => router.push("/account/profile" as Route)}
              />
              <MenuItem
                icon={<Bell className="h-5 w-5 text-blue-600" />}
                title="Notifications"
                subtitle="Manage your preferences"
                onClick={() => router.push("/account/notifications" as Route)}
              />
              <MenuItem
                icon={<MapPin className="h-5 w-5 text-green-600" />}
                title="Saved Addresses"
                subtitle="Home, work and other addresses"
                onClick={() => router.push("/account/addresses" as Route)}
              />
              <MenuItem
                icon={<KeyRound className="h-5 w-5 text-rose-600" />}
                title="Change Password"
                subtitle="Update your account password"
                onClick={() => router.push("/account/change-password" as Route)}
              />
            </div>
          </div>

          {/* Support & Legal */}
          <div className="bg-background rounded-2xl shadow-sm overflow-hidden">
            <div className="px-4 py-3 bg-muted border-b border-border">
              <h3 className="text-xs font-bold text-foreground uppercase tracking-wider">
                Support & Legal
              </h3>
            </div>
            <div className="divide-y divide-border">
              <MenuItem
                icon={<HelpCircle className="h-5 w-5 text-orange-600" />}
                title="Help & Support"
                subtitle="FAQs, contact us, feedback"
                onClick={() => router.push("/help" as Route)}
              />
              <MenuItem
                icon={<FileText className="h-5 w-5 text-teal-600" />}
                title="My Reports"
                subtitle="View your submitted reports"
                onClick={() => router.push("/account/reports" as Route)}
              />
              <MenuItem
                icon={<Shield className="h-5 w-5 text-purple-600" />}
                title="Privacy & Safety"
                subtitle="Privacy policy, terms of service"
                onClick={() => router.push("/privacy" as Route)}
              />
            </div>
          </div>

          {/* Become a Partner - Only show for customers */}
          {user?.userType === "customer" && (
            <div className="bg-gradient-to-r from-primary to-primary/80 rounded-2xl shadow-sm overflow-hidden">
              <MenuItem
                icon={<Store className="h-5 w-5 text-white" />}
                title="Become a Partner"
                subtitle="Convert your account to vendor and start earning"
                onClick={() => router.push("/become-partner" as Route)}
                variant="featured"
              />
            </div>
          )}

          {/* Sign Out */}
          <div className="bg-background rounded-2xl shadow-sm overflow-hidden">
            <Button
              variant="ghost"
              onClick={handleSignOut}
              className="w-full justify-start p-4 hover:bg-red-50 text-red-600 hover:text-red-700 transition-all"
            >
              <LogOut className="h-5 w-5 mr-3 flex-shrink-0" />
              <div className="text-left">
                <div className="font-semibold">Sign Out</div>
                <div className="text-xs text-red-500 font-normal">
                  Sign out of your account
                </div>
              </div>
            </Button>
          </div>
        </section>

        {/* App Version */}
        <section className="mt-6 text-center">
          <div className="text-sm text-muted-foreground font-medium">
            Zynkio v2.1.0
          </div>
          <div className="text-xs text-muted-foreground mt-1">
            Made with ❤️ for beauty enthusiasts
          </div>
        </section>
      </div>
    </div>
  );
}

function QuickAction({
  icon,
  label,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="flex flex-col items-center p-3 bg-background rounded-xl shadow-sm hover:shadow-md transition-all hover:scale-105 active:scale-95 border border-border"
    >
      <div className="w-12 h-12 bg-gradient-to-br from-primary to-primary/80 rounded-2xl flex items-center justify-center mb-2">
        <div className="text-white [&>svg]:stroke-[2.5]">{icon}</div>
      </div>
      <span className="text-xs font-semibold text-foreground text-center leading-tight">
        {label}
      </span>
    </button>
  );
}

function MenuItem({
  icon,
  title,
  subtitle,
  onClick,
  variant = "default",
}: {
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  onClick: () => void;
  variant?: "default" | "featured";
}) {
  const isFeatured = variant === "featured";

  return (
    <button
      onClick={onClick}
      className={cn(
        "w-full flex items-center gap-3 p-4 transition-all group",
        isFeatured ? "hover:bg-white/10 text-white" : "hover:bg-accent",
      )}
    >
      <div
        className={cn(
          "flex-shrink-0 w-10 h-10 rounded-xl flex items-center justify-center transition-all",
          isFeatured
            ? "bg-white/20 group-hover:bg-white/30"
            : "bg-muted group-hover:bg-accent",
        )}
      >
        {icon}
      </div>
      <div className="flex-1 text-left min-w-0">
        <div
          className={cn(
            "font-semibold truncate",
            isFeatured ? "text-white" : "text-foreground",
          )}
        >
          {title}
        </div>
        <div
          className={cn(
            "text-xs truncate mt-0.5",
            isFeatured ? "text-white/80" : "text-muted-foreground",
          )}
        >
          {subtitle}
        </div>
      </div>
      <ChevronRight
        className={cn(
          "h-5 w-5 flex-shrink-0 transition-transform group-hover:translate-x-1",
          isFeatured
            ? "text-white/70 group-hover:text-white"
            : "text-muted-foreground group-hover:text-foreground",
        )}
      />
    </button>
  );
}
