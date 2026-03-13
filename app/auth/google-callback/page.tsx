"use client";

import { useEffect, useState, useRef, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import type { Route } from "next";

/**
 * Read accessToken from document.cookie.
 * The OAuth callback API sets it as a non-HttpOnly cookie.
 */
function getAccessTokenFromCookie(): string | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie.match(/(?:^|;\s*)accessToken=([^;]+)/);
  return match ? match[1] : null;
}

function GoogleCallbackContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { refreshUserProfile } = useAuth();
  const [status, setStatus] = useState("Processing login...");
  const processedRef = useRef(false);

  useEffect(() => {
    // Prevent duplicate processing from React strict mode / re-renders
    if (processedRef.current) return;
    processedRef.current = true;

    const processLogin = async () => {
      const error = searchParams.get("error");

      if (error) {
        console.error("[GoogleCallback] OAuth error:", error);
        const errorMessages: Record<string, string> = {
          csrf_validation_failed: "Security validation failed. Please try again.",
          oauth_error: "Authentication was cancelled or failed.",
          missing_code: "Authentication failed. Please try again.",
          server_configuration: "Server configuration error. Please contact support.",
          token_exchange_failed: "Authentication failed. Please try again.",
          user_info_failed: "Could not retrieve your profile. Please try again.",
          server_error: "An unexpected error occurred. Please try again.",
        };
        setStatus(errorMessages[error] || "Authentication failed. Please try again.");
        setTimeout(() => router.push("/signin" as Route), 2500);
        return;
      }

      try {
        // The OAuth callback API sets the access token as a cookie (not a URL param).
        // Read it from document.cookie and store in localStorage for the auth system.
        const accessToken = getAccessTokenFromCookie();

        if (!accessToken) {
          console.error("[GoogleCallback] No access token found in cookies");
          setStatus("Authentication failed. Please try again.");
          setTimeout(() => router.push("/signin" as Route), 2000);
          return;
        }

        console.warn("[GoogleCallback] Found access token in cookie, storing in localStorage...");
        localStorage.setItem("accessToken", accessToken);

        // Verify token and fetch user profile to determine correct redirect
        const verifyResponse = await fetch("/api/auth/verify", {
          headers: { Authorization: `Bearer ${accessToken}` },
        });

        if (!verifyResponse.ok) {
          console.error("[GoogleCallback] Token verification failed:", verifyResponse.status);
          setStatus("Authentication failed. Please try again.");
          localStorage.removeItem("accessToken");
          setTimeout(() => router.push("/signin" as Route), 2000);
          return;
        }

        const { user } = await verifyResponse.json();
        console.warn("[GoogleCallback] Login successful for:", user.email, "role:", user.userType);

        // Update auth context
        await refreshUserProfile();

        setStatus("Login successful! Redirecting...");

        // Redirect based on user type
        let redirectPath: string = "/";
        if (user.userType === "admin") {
          redirectPath = "/admin";
        } else if (user.userType === "vendor") {
          // Vendor gating: check if phone verified and KYC approved
          if (!user.phoneVerified) {
            redirectPath = "/vendor/verify-phone";
          } else if (user.kycStatus !== "approved") {
            redirectPath = "/vendor-dashboard";
          } else {
            redirectPath = "/vendor-dashboard";
          }
        }

        setTimeout(() => router.push(redirectPath as Route), 500);
      } catch (err) {
        console.error("[GoogleCallback] Error setting up session:", err);
        setStatus("Authentication failed. Please try again.");
        localStorage.removeItem("accessToken");
        setTimeout(() => router.push("/signin" as Route), 2000);
      }
    };

    processLogin();
  }, [searchParams, router, refreshUserProfile]);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-secondary">
      <div className="w-full max-w-md p-8 text-center">
        <div className="mb-4 flex justify-center">
          <div className="h-12 w-12 animate-spin rounded-full border-4 border-primary border-t-transparent"></div>
        </div>
        <h2 className="text-xl font-semibold text-foreground">{status}</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Please wait while we complete your secure sign in.
        </p>
      </div>
    </div>
  );
}

export default function GoogleCallbackPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen flex-col items-center justify-center bg-secondary">
          <div className="w-full max-w-md p-8 text-center">
            <div className="mb-4 flex justify-center">
              <div className="h-12 w-12 animate-spin rounded-full border-4 border-primary border-t-transparent"></div>
            </div>
            <h2 className="text-xl font-semibold text-foreground">Loading...</h2>
          </div>
        </div>
      }
    >
      <GoogleCallbackContent />
    </Suspense>
  );
}
