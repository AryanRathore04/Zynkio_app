"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { useSiteSettings } from "@/hooks/useSiteSettings";
import { useEffect } from "react";

export default function MobileLogoHeader({ bg }: { bg?: string }) {
  const router = useRouter();
  const [mounted, setMounted] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const { settings } = useSiteSettings();

  // Only access useAuth after component mounts to avoid SSR issues
  let user = null;
  try {
    const auth = useAuth();
    user = auth.user;
  } catch (error) {
    // AuthProvider not available yet
  }

  useEffect(() => {
    setMounted(true);
  }, []);

  const getUserInitials = () => {
    if (!user) return "";
    const firstInitial = user.firstName?.charAt(0).toUpperCase() || "";
    const lastInitial = user.lastName?.charAt(0).toUpperCase() || "";
    return (
      firstInitial + lastInitial || user.email?.charAt(0).toUpperCase() || "U"
    );
  };

  return (
    <>
      <div
        className="md:hidden fixed top-0 left-0 right-0 z-50 bg-background/95 backdrop-blur-sm shadow-sm dark:shadow-md"
        style={{ paddingTop: "env(safe-area-inset-top, 0px)", backgroundColor: bg }}
      >
        <div className="container mx-auto px-4 flex items-center justify-between h-14">
          <Link href="/" className="flex items-center gap-2">
            <div className="w-7 h-7 flex items-center justify-center">
              <svg
                viewBox="0 0 24 24"
                className="w-6 h-6 text-primary"
                fill="currentColor"
              >
                <path d="M17.5 6.5C15.5 4.5 12 5 12 5s-.5 3.5 1.5 5.5c1.5 1.5 4 2 5.5.5S19.5 8.5 17.5 6.5zM6.5 17.5c2-2 5.5-1.5 5.5-1.5s.5-3.5-1.5-5.5C9 9 6.5 8.5 5 10S4.5 15.5 6.5 17.5z" />
              </svg>
            </div>
            <span className="text-lg font-bold text-foreground">
              {settings.platformName}
            </span>
          </Link>

          <div className="flex items-center gap-2">
            {!user ? (
              <Link href="/signup">
                <Button
                  size="sm"
                  className="bg-primary hover:bg-primary/90 text-primary-foreground rounded-full px-4 py-2 font-semibold text-sm shadow-sm min-h-[40px]"
                >
                  Sign Up
                </Button>
              </Link>
            ) : (
              <Button
                size="sm"
                className="bg-primary hover:bg-primary/90 text-primary-foreground rounded-full px-4 py-2 font-semibold text-sm shadow-sm min-h-[40px]"
                onClick={() => router.push("/account")}
                title="Account"
              >
                <span className="text-sm font-bold">{getUserInitials()}</span>
              </Button>
            )}

            <Button
              variant="ghost"
              size="icon"
              className="w-10 h-10 rounded-full hover:bg-accent touch-manipulation"
              onClick={() => setMenuOpen(!menuOpen)}
              aria-expanded={menuOpen}
              aria-label={menuOpen ? "Close menu" : "Open menu"}
            >
              <svg
                className="h-5 w-5 text-foreground"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                {menuOpen ? (
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M6 18L18 6M6 6l12 12"
                  />
                ) : (
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M4 6h16M4 12h16M4 18h16"
                  />
                )}
              </svg>
            </Button>
          </div>
        </div>
      </div>

      {/* Mobile menu dropdown */}
      {menuOpen && (
        <div
          className="md:hidden fixed left-0 right-0 z-40 bg-background border-b border-border shadow-lg animate-in slide-in-from-top-2 duration-200"
          style={{ top: "calc(3.5rem + env(safe-area-inset-top, 0px))", backgroundColor: bg }}
        >
          <nav className="container mx-auto px-4 py-3 space-y-1">
            <Link
              href="/salons"
              className="block px-3 py-3 text-sm font-medium text-foreground hover:bg-accent rounded-lg"
              onClick={() => setMenuOpen(false)}
            >
              Find Salons
            </Link>
            {user && (
              <>
                <Link
                  href="/bookings"
                  className="block px-3 py-3 text-sm font-medium text-foreground hover:bg-accent rounded-lg"
                  onClick={() => setMenuOpen(false)}
                >
                  My Bookings
                </Link>
                <Link
                  href="/favorites"
                  className="block px-3 py-3 text-sm font-medium text-foreground hover:bg-accent rounded-lg"
                  onClick={() => setMenuOpen(false)}
                >
                  Favorites
                </Link>
                <Link
                  href="/messages"
                  className="block px-3 py-3 text-sm font-medium text-foreground hover:bg-accent rounded-lg"
                  onClick={() => setMenuOpen(false)}
                >
                  Messages
                </Link>
              </>
            )}
            <Link
              href="/offers"
              className="block px-3 py-3 text-sm font-medium text-foreground hover:bg-accent rounded-lg"
              onClick={() => setMenuOpen(false)}
            >
              Deals & Offers
            </Link>
            <Link
              href="/help"
              className="block px-3 py-3 text-sm font-medium text-foreground hover:bg-accent rounded-lg"
              onClick={() => setMenuOpen(false)}
            >
              Help & Support
            </Link>
            {!user && (
              <Link
                href="/signin"
                className="block px-3 py-3 text-sm font-medium text-primary hover:bg-primary/10 rounded-lg"
                onClick={() => setMenuOpen(false)}
              >
                Sign In
              </Link>
            )}
          </nav>
        </div>
      )}
    </>
  );
}
