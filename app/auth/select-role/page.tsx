"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ShoppingBag, Store, ArrowLeft, Loader2 } from "lucide-react";
import type { Route } from "next";

/**
 * Sync accessToken to a cookie for Next.js middleware.
 */
function syncTokenCookie(token: string | null) {
  if (typeof document === "undefined") return;
  const isSecure = window.location.protocol === "https:";
  const secure = isSecure ? " Secure;" : "";
  if (token) {
    document.cookie = `accessToken=${token}; path=/; max-age=${15 * 60}; SameSite=Lax;${secure}`;
  } else {
    document.cookie = `accessToken=; path=/; max-age=0; SameSite=Lax;${secure}`;
  }
}

function SelectRoleContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const provider = searchParams.get("provider"); // "google" or "facebook"
  const isPending = searchParams.get("pending") === "true"; // returning from OAuth with pending profile
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  const handleRoleSelection = async (role: "customer" | "vendor") => {
    setError(null);

    if (isPending && provider === "google") {
      // User is returning from Google OAuth without an account.
      // Complete registration via the API endpoint which reads the
      // pending_google_profile cookie.
      setIsSubmitting(true);
      try {
        const response = await fetch("/api/auth/google/complete", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include", // include cookies
          body: JSON.stringify({ userType: role }),
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message || data.error || "Registration failed");
        }

        // Store access token
        if (data.accessToken) {
          localStorage.setItem("accessToken", data.accessToken);
          syncTokenCookie(data.accessToken);
        }

        // Redirect to appropriate page
        const redirectUrl = data.redirectUrl || (role === "vendor" ? "/vendor/verify-phone" : "/");
        router.push(redirectUrl as Route);
      } catch (err: any) {
        console.error("[SelectRole] Registration error:", err);
        setError(err.message || "Registration failed. Please try again.");
        setIsSubmitting(false);
      }
      return;
    }
    
    // Standard flow: user chose role before starting OAuth
    // Store role in sessionStorage for OAuth callback to read
    sessionStorage.setItem("pendingUserType", role);
    
    if (provider === "google") {
      // Start OAuth flow with explicit role selection
      window.location.href = `/api/auth/google?userType=${role}&explicitRole=true`;
    } else if (provider === "facebook") {
      sessionStorage.setItem("facebookUserType", role);
      router.push(`/signin?oauth=facebook&userType=${role}` as Route);
    } else {
      router.push("/signin" as Route);
    }
  };
  
  return (
    <div className="flex items-center justify-center min-h-screen p-4 bg-background">
      <div className="w-full max-w-2xl">
        <Button
          variant="ghost"
          onClick={() => router.push("/signin" as Route)}
          className="mb-4"
          disabled={isSubmitting}
        >
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back to Sign In
        </Button>
        
        <Card>
          <CardHeader className="text-center">
            <CardTitle className="text-3xl">Choose Your Account Type</CardTitle>
            <CardDescription className="text-base">
              {isPending
                ? "One more step! Choose how you'd like to use Zynkio."
                : "How would you like to use Zynkio?"}
            </CardDescription>
          </CardHeader>
          
          <CardContent className="grid md:grid-cols-2 gap-6 pt-6">
            {error && (
              <div className="md:col-span-2 p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg text-sm text-red-700 dark:text-red-300">
                {error}
              </div>
            )}

            {/* Customer Card */}
            <div className="group relative p-6 border-2 border-border rounded-lg hover:border-primary hover:shadow-lg transition-all text-left">
              <div className="flex flex-col items-center text-center space-y-4">
                <div className="p-4 bg-blue-100 dark:bg-blue-900 rounded-full group-hover:bg-blue-200 dark:group-hover:bg-blue-800 transition-colors">
                  <ShoppingBag className="h-10 w-10 text-blue-600 dark:text-blue-400" />
                </div>
                
                <div>
                  <h3 className="text-xl font-bold mb-2">Customer</h3>
                  <p className="text-sm text-muted-foreground mb-4">
                    Book beauty and wellness services from top vendors
                  </p>
                  
                  <ul className="text-xs space-y-2 text-left">
                    <li className="flex items-start gap-2">
                      <span className="text-green-600 mt-0.5">✓</span>
                      <span>Browse and book services instantly</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="text-green-600 mt-0.5">✓</span>
                      <span>Access exclusive deals and offers</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="text-green-600 mt-0.5">✓</span>
                      <span>Track bookings and leave reviews</span>
                    </li>
                  </ul>
                </div>
                
                <Button
                  onClick={() => handleRoleSelection("customer")}
                  disabled={isSubmitting}
                  className="w-full mt-4 group-hover:bg-primary group-hover:text-primary-foreground"
                >
                  {isSubmitting ? (
                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                  ) : null}
                  Continue as Customer
                </Button>
              </div>
            </div>
            
            {/* Vendor Card */}
            <div className="group relative p-6 border-2 border-border rounded-lg hover:border-primary hover:shadow-lg transition-all text-left">
              <div className="flex flex-col items-center text-center space-y-4">
                <div className="p-4 bg-purple-100 dark:bg-purple-900 rounded-full group-hover:bg-purple-200 dark:group-hover:bg-purple-800 transition-colors">
                  <Store className="h-10 w-10 text-purple-600 dark:text-purple-400" />
                </div>
                
                <div>
                  <h3 className="text-xl font-bold mb-2">Business Partner</h3>
                  <p className="text-sm text-muted-foreground mb-4">
                    Offer your beauty and wellness services to customers
                  </p>
                  
                  <ul className="text-xs space-y-2 text-left">
                    <li className="flex items-start gap-2">
                      <span className="text-green-600 mt-0.5">✓</span>
                      <span>Reach thousands of local customers</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="text-green-600 mt-0.5">✓</span>
                      <span>Manage bookings and schedules</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="text-green-600 mt-0.5">✓</span>
                      <span>Grow your business with analytics</span>
                    </li>
                  </ul>
                </div>
                
                <Button
                  onClick={() => handleRoleSelection("vendor")}
                  variant="outline"
                  disabled={isSubmitting}
                  className="w-full mt-4 group-hover:bg-primary group-hover:text-primary-foreground group-hover:border-primary"
                >
                  {isSubmitting ? (
                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                  ) : null}
                  Continue as Vendor
                </Button>
              </div>
              
              <div className="absolute top-2 right-2 bg-yellow-100 dark:bg-yellow-900 text-yellow-800 dark:text-yellow-200 text-xs px-2 py-1 rounded-full">
                Verification Required
              </div>
            </div>
          </CardContent>
        </Card>
        
        <p className="text-center text-sm text-muted-foreground mt-6">
          Note: Business partner accounts require phone verification, document upload, and admin approval.
        </p>
      </div>
    </div>
  );
}

export default function SelectRolePage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-gradient-to-b from-orange-50 to-white flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-orange-500 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading...</p>
        </div>
      </div>
    }>
      <SelectRoleContent />
    </Suspense>
  );
}
