"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import type { Route } from "next";
import { useAuth } from "@/hooks/useAuth";
import { PageLoading } from "@/components/ui/loading";

/**
 * Become Partner Page
 * - If not logged in: redirects to signup with vendor type
 * - If logged in as vendor: redirects to vendor dashboard
 * - If logged in as customer: redirects to /become-vendor conversion flow
 */
export default function BecomePartnerPage() {
  const router = useRouter();
  const { user } = useAuth();

  useEffect(() => {
    // If not logged in, redirect to signup with vendor type
    if (!user) {
      router.push("/signup?type=vendor" as Route);
      return;
    }

    // If logged in, check if they're already a vendor
    if (user.userType === "vendor") {
      router.push("/vendor-dashboard" as Route);
    } else if (user.userType === "customer") {
      // If logged in as customer, redirect to conversion flow
      router.push("/become-vendor" as Route);
    } else {
      router.push("/signup?type=vendor" as Route);
    }
  }, [user, router]);

  return <PageLoading />;
}
