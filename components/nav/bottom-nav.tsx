"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import type { Route } from "next";
import { Search, MapPin, User, Calendar, UserCircle, Tag } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/useAuth";

interface BottomNavProps {
  className?: string;
  activeTab?: "explore" | "nearby" | "bookings" | "offers" | "profile";
}

export function BottomNav({
  className,
  activeTab = "explore",
}: BottomNavProps) {
  // Safely access useAuth with fallback
  let user = null;
  let isAuthenticated = false;
  try {
    const auth = useAuth();
    user = auth.user;
    isAuthenticated = !!auth.user;
  } catch (error) {
    // AuthProvider not available yet
  }

  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Use mounted check for user-dependent values
  const isLoggedIn = mounted && user;

  const navItems = [
    { id: "explore", icon: Search, label: "Explore", href: "/salons" },
    { id: "nearby", icon: MapPin, label: "Nearby", href: "/salons?nearby=1" },
    { id: "bookings", icon: Calendar, label: "Bookings", href: "/bookings" },
    // Offers link is always visible regardless of auth state
    { id: "offers", icon: Tag, label: "Offers", href: "/offers", isNotification: false },
    {
      id: "profile",
      icon: isLoggedIn ? UserCircle : User,
      label: isLoggedIn ? "Account" : "Sign In",
      href: isLoggedIn ? "/account" : "/signin",
      showImage: true,
      isNotification: false,
    },
  ];

  return (
    <nav
      role="navigation"
      aria-label="Mobile navigation"
      className={cn(
        "fixed bottom-0 left-0 right-0 z-50 bg-background/95 backdrop-blur-md border-t border-border lg:hidden",
        "shadow-[0_-2px_10px_rgba(0,0,0,0.06)] dark:shadow-[0_-2px_10px_rgba(0,0,0,0.3)]",
        className,
      )}
      style={{
        paddingBottom: "env(safe-area-inset-bottom, 0px)",
      }}
    >
      <div className="flex items-center justify-around h-14 max-w-lg mx-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          const isProfileTab = item.id === "profile";

          return (
            <Link
              key={item.id}
              href={item.href as Route}
              prefetch={item.id !== "profile"}
              className={cn(
                "flex flex-col items-center justify-center flex-1 h-full",
                "transition-colors duration-150 relative",
                "active:scale-95 touch-manipulation",
                isActive
                  ? "text-primary"
                  : isProfileTab && isLoggedIn
                    ? "text-primary/80 hover:text-primary"
                    : "text-muted-foreground hover:text-foreground",
              )}
              aria-current={isActive ? "page" : undefined}
            >
              {/* Online indicator for logged-in user */}
              {isProfileTab && isLoggedIn && (
                <span className="absolute top-2 right-1/4 w-2 h-2 bg-green-500 rounded-full border border-background z-10" aria-label="Online" />
              )}
              {/* Profile image or icon */}
              {isProfileTab && isLoggedIn && user?.profileImage ? (
                <div className="w-5 h-5 mb-0.5 rounded-full overflow-hidden border-2 border-coral-500">
                  <img
                    src={user.profileImage}
                    alt="Profile"
                    className="w-full h-full object-cover"
                  />
                </div>
              ) : (
                <Icon className="h-5 w-5 mb-0.5" strokeWidth={isActive ? 2.5 : 2} />
              )}
              <span
                className={cn(
                  "text-[11px] font-medium leading-tight",
                  isActive
                    ? "text-primary font-semibold"
                    : isProfileTab && isLoggedIn
                      ? "text-primary/80"
                      : "text-muted-foreground",
                )}
              >
                {item.label}
              </span>
              {/* Active indicator bar */}
              {isActive && (
                <span className="absolute -bottom-0.5 w-5 h-[3px] rounded-full bg-primary" />
              )}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
