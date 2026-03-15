"use client";

import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import type { Route } from "next";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Menu, User, LogOut, UserCircle, Settings } from "lucide-react";
import { cn } from "@/lib/utils";
import { NotificationBell } from "@/components/notifications";
import { useAuth } from "@/hooks/useAuth";
import { useState } from "react";

interface AirbnbHeaderProps {
  className?: string;
  bg?: string;
}

export function AirbnbHeader({ className, bg }: AirbnbHeaderProps) {
  const router = useRouter();

  // Safely access useAuth with fallback
  let user = null;
  let signOut = async () => {};

  try {
    const auth = useAuth();
    user = auth.user;
    signOut = auth.signOut;
  } catch (error) {
    // AuthProvider not available yet
    console.warn("AuthProvider not available in AirbnbHeader");
  }

  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const handleSignOut = async () => {
    setIsLoggingOut(true);
    try {
      await signOut();
      router.push("/" as Route);
    } catch (error) {
      console.error("Sign out error:", error);
    } finally {
      setIsLoggingOut(false);
    }
  };

  // Get user initials for avatar
  const getUserInitials = () => {
    if (!user) return "";
    const firstInitial = user.firstName?.charAt(0).toUpperCase() || "";
    const lastInitial = user.lastName?.charAt(0).toUpperCase() || "";
    return (
      firstInitial + lastInitial || user.email?.charAt(0).toUpperCase() || "U"
    );
  };

  const getUserDisplayName = () => {
    if (!user) return "";
    if (user.firstName && user.lastName) {
      return `${user.firstName} ${user.lastName}`;
    }
    if (user.firstName) return user.firstName;
    return user.email?.split("@")[0] || "User";
  };

  return (
    <header
      className={cn(
        "sticky top-0 z-50 bg-background border-b border-border transition-all duration-200 shadow-sm",
        className,
      )}
      style={bg ? { backgroundColor: bg } : undefined}
    >
      <div className="w-full px-4 py-3">
        <div className="flex items-center justify-between">
          {/* Logo */}
          <Link
            href="/"
            className="flex items-center hover:opacity-80 transition-opacity"
          >
            <div className="relative h-9 w-28 overflow-hidden">
              <Image
                src="/logo/zinkyo-logo.jpeg"
                alt="Zynkio"
                fill
                className="object-cover object-center"
                priority
              />
            </div>
          </Link>

          {/* Navigation Links - Desktop */}
          <nav className="hidden lg:flex flex-1 justify-center">
            <div className="flex items-center space-x-8">
              <Link
                href="/salons"
                className="text-foreground hover:text-primary font-medium transition-colors"
              >
                Find Salons
              </Link>
              <Link
                href="/bookings"
                className="text-foreground hover:text-primary font-medium transition-colors"
              >
                My Bookings
              </Link>
              <Link
                href="/favorites"
                className="text-foreground hover:text-primary font-medium transition-colors"
              >
                Favorites
              </Link>
              <Link
                href="/about"
                className="text-foreground hover:text-primary font-medium transition-colors"
              >
                About
              </Link>
              <Link
                href="/become-partner"
                className="text-primary hover:text-primary/80 font-semibold transition-colors"
              >
                Become a Partner
              </Link>
            </div>
          </nav>

          {/* Right Menu */}
          <div className="flex items-center gap-2 relative z-50">
            {/* Become a Host - Mobile Hidden */}
            <Button
              variant="ghost"
              size="sm"
              className="hidden md:flex text-foreground hover:bg-accent rounded-lg font-semibold"
              onClick={() => router.push("/become-partner" as Route)}
            >
              Become a Partner
            </Button>

            {/* Notifications */}
            <NotificationBell />

            {/* User Menu */}
            <div className="flex items-center border border-border rounded-lg p-1 hover:shadow-sm transition-shadow">
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="w-9 h-9 rounded-md"
                    aria-label="Open menu"
                  >
                    <Menu className="h-4 w-4 text-foreground" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent
                  align="end"
                  side="bottom"
                  sideOffset={8}
                  className="w-64 p-0 rounded-lg border border-border shadow-xl z-50"
                >
                  <div className="py-2">
                    {user && (
                      <>
                        <div className="px-4 py-3 border-b border-border">
                          <p className="font-semibold text-foreground">
                            {getUserDisplayName()}
                          </p>
                          <p className="text-xs text-muted-foreground">{user.email}</p>
                          <p className="text-xs text-primary mt-1 capitalize">
                            {user.userType} Account
                          </p>
                        </div>
                        <button
                          onClick={() => router.push("/account" as Route)}
                          className="w-full text-left px-4 py-2 hover:bg-accent transition-colors text-sm text-foreground flex items-center gap-2"
                        >
                          <UserCircle className="h-4 w-4" />
                          My Account
                        </button>
                        <button
                          onClick={() => router.push("/bookings" as Route)}
                          className="w-full text-left px-4 py-2 hover:bg-accent transition-colors text-sm text-foreground"
                        >
                          My bookings
                        </button>
                        <button
                          onClick={() => router.push("/favorites" as Route)}
                          className="w-full text-left px-4 py-2 hover:bg-accent transition-colors text-sm text-foreground"
                        >
                          My Favorites
                        </button>
                        {user.userType === "vendor" && (
                          <button
                            onClick={() =>
                              router.push("/vendor-dashboard" as Route)
                            }
                            className="w-full text-left px-4 py-2 hover:bg-accent transition-colors text-sm text-primary font-medium"
                          >
                            Vendor Dashboard
                          </button>
                        )}
                        {user.userType === "admin" && (
                          <button
                            onClick={() => router.push("/admin" as Route)}
                            className="w-full text-left px-4 py-2 hover:bg-accent transition-colors text-sm text-primary font-medium"
                          >
                            Admin Panel
                          </button>
                        )}
                        <div className="my-1 border-t border-border" />
                      </>
                    )}
                    {!user && (
                      <>
                        <button
                          onClick={() => router.push("/about" as Route)}
                          className="w-full text-left px-4 py-2 hover:bg-accent transition-colors text-sm text-foreground"
                        >
                          Help Centre
                        </button>
                        <div className="my-1 border-t border-border" />
                      </>
                    )}
                    <button
                      onClick={() => router.push("/become-partner" as Route)}
                      className="w-full text-left px-4 py-2 hover:bg-accent transition-colors text-sm text-foreground"
                    >
                      Become a Partner
                      <div className="text-xs text-muted-foreground">
                        Start hosting and earn income
                      </div>
                    </button>
                    {/* <button
                      onClick={() => router.push("/membership" as Route)}
                      className="w-full text-left px-4 py-2 hover:bg-gray-50 transition-colors text-sm text-gray-700"
                    >
                      Membership
                    </button> */}
                    {/* Vendor Dashboard link removed for unauthenticated users - security fix */}
                    <div className="my-1 border-t border-border" />
                    {user ? (
                      <button
                        onClick={handleSignOut}
                        disabled={isLoggingOut}
                        className="w-full text-left px-4 py-2 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors text-sm text-red-600 font-medium flex items-center gap-2 disabled:opacity-50"
                      >
                        <LogOut className="h-4 w-4" />
                        {isLoggingOut ? "Logging out..." : "Log out"}
                      </button>
                    ) : (
                      <button
                        onClick={() => router.push("/signin" as Route)}
                        className="w-full text-left px-4 py-2 hover:bg-accent transition-colors text-sm text-foreground font-medium"
                      >
                        Log in or sign up
                      </button>
                    )}
                  </div>
                </PopoverContent>
              </Popover>
              <Button
                variant="ghost"
                size="icon"
                className={cn(
                  "w-9 h-9 rounded-md ml-1 transition-all p-0 overflow-hidden",
                  user
                    ? "bg-primary hover:bg-primary/90"
                    : "bg-muted-foreground hover:bg-muted-foreground/80",
                )}
                onClick={() =>
                  router.push(
                    user ? ("/account" as Route) : ("/signin" as Route),
                  )
                }
                title={user ? getUserDisplayName() : "Sign in"}
              >
                {user ? (
                  user.profileImage ? (
                    <img
                      src={user.profileImage}
                      alt={getUserDisplayName()}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span className="text-primary-foreground text-xs font-bold">
                      {getUserInitials()}
                    </span>
                  )
                ) : (
                  <User className="h-4 w-4 text-white" />
                )}
              </Button>
            </div>
          </div>
        </div>

        {/* Mobile Navigation Menu */}
        <div className="lg:hidden mt-3 pt-3 border-t border-border">
          <nav className="flex flex-wrap gap-4">
            <Link
              href="/salons"
              className="text-foreground hover:text-primary font-medium transition-colors text-sm"
            >
              Find Salons
            </Link>
            <Link
              href="/bookings"
              className="text-foreground hover:text-primary font-medium transition-colors text-sm"
            >
              My Bookings
            </Link>
            <Link
              href="/favorites"
              className="text-foreground hover:text-primary font-medium transition-colors text-sm"
            >
              Favorites
            </Link>
            <Link
              href="/about"
              className="text-foreground hover:text-primary font-medium transition-colors text-sm"
            >
              About
            </Link>
          </nav>
        </div>
      </div>
    </header>
  );
}
