"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import type { Route } from "next";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
} from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { PageLoading } from "@/components/ui/loading";
import {
  Store,
  ArrowRight,
  Shield,
  Calendar,
  TrendingUp,
  Users,
  Mail,
  User2,
  Info,
} from "lucide-react";

export default function BecomeVendorPage() {
  const router = useRouter();
  const { user, refreshUserProfile } = useAuth();

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Redirect if not a customer
  useEffect(() => {
    if (!user) {
      router.push("/signin" as Route);
      return;
    }
    if (user.userType === "vendor") {
      router.push("/vendor-dashboard" as Route);
    }
  }, [user, router]);

  const handleConfirm = async () => {
    setLoading(true);
    setError("");

    try {
      const token = localStorage.getItem("accessToken");
      const response = await fetch("/api/customer/convert-to-vendor", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        credentials: "include",
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to start vendor registration");
      }

      // Store the new vendor tokens so auth state switches to vendor
      if (data.accessToken) localStorage.setItem("accessToken", data.accessToken);
      if (data.refreshToken) localStorage.setItem("refreshToken", data.refreshToken);

      // Refresh auth state to pick up vendor identity, then redirect to first onboarding step
      await refreshUserProfile();
      router.push(data.nextStep as Route);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  if (!user || user.userType !== "customer") {
    return <PageLoading />;
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-background to-muted/30 flex items-center justify-center p-4">
      <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Left Section — Benefits */}
        <div className="flex flex-col justify-center space-y-6">
          <div>
            <h1 className="text-3xl font-bold text-foreground mb-2">
              Become a Vendor Partner
            </h1>
            <p className="text-muted-foreground">
              Start your business journey with us. Convert your existing account
              and reach thousands of customers.
            </p>
          </div>

          <div className="space-y-4">
            {[
              {
                icon: Store,
                title: "Your Own Business Dashboard",
                desc: "Manage services, bookings, and customers from one place",
              },
              {
                icon: Calendar,
                title: "Easy Booking Management",
                desc: "Accept bookings online and manage your schedule",
              },
              {
                icon: TrendingUp,
                title: "Grow Your Revenue",
                desc: "Reach new customers and increase your earnings",
              },
              {
                icon: Users,
                title: "Build Your Brand",
                desc: "Showcase your services and collect customer reviews",
              },
            ].map(({ icon: Icon, title, desc }) => (
              <div key={title} className="flex gap-3">
                <div className="p-2 rounded-lg bg-primary/10 h-fit">
                  <Icon className="h-5 w-5 text-primary" />
                </div>
                <div>
                  <h3 className="font-medium text-foreground">{title}</h3>
                  <p className="text-sm text-muted-foreground">{desc}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="bg-primary/5 border border-primary/20 rounded-lg p-4">
            <div className="flex items-start gap-2">
              <Info className="h-5 w-5 text-primary mt-0.5 shrink-0" />
              <div>
                <p className="font-medium text-foreground text-sm">
                  If you leave before completing onboarding, nothing changes
                </p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Your vendor registration is only saved once you finish the
                  full onboarding process. Close or refresh at any time to stay
                  as a customer.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Right Section — Confirmation Card */}
        <Card className="w-full">
          <CardHeader className="text-center pb-4">
            <div className="mx-auto w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mb-3">
              <Store className="h-8 w-8 text-primary" />
            </div>
            <CardTitle>Ready to get started?</CardTitle>
            <CardDescription>
              We&apos;ll use your existing account details to create your vendor profile.
              You&apos;ll complete business details during onboarding.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            {/* Current account details pill */}
            <div className="bg-muted/60 rounded-lg p-4 space-y-2">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Converting account</p>
              <div className="flex items-center gap-2 text-sm">
                <User2 className="h-4 w-4 text-muted-foreground shrink-0" />
                <span className="font-medium">{user.firstName} {user.lastName}</span>
              </div>
              <div className="flex items-center gap-2 text-sm">
                <Mail className="h-4 w-4 text-muted-foreground shrink-0" />
                <span className="text-muted-foreground">{user.email}</span>
              </div>
            </div>

            {/* Onboarding steps */}
            <div className="space-y-2">
              <p className="text-sm font-medium text-foreground">After confirming, you&apos;ll complete:</p>
              <div className="space-y-2">
                {[
                  { step: "Phone verification", desc: "Secure your account" },
                  { step: "KYC documents", desc: "Government ID & business proof" },
                  { step: "Store details", desc: "Name, location & services" },
                  { step: "Admin approval", desc: "Usually within 24 hours" },
                ].map(({ step, desc }, i) => (
                  <div key={step} className="flex items-start gap-3">
                    <div className="w-6 h-6 rounded-full bg-primary/10 text-primary flex items-center justify-center text-xs font-bold shrink-0 mt-0.5">
                      {i + 1}
                    </div>
                    <div>
                      <p className="text-sm font-medium">{step}</p>
                      <p className="text-xs text-muted-foreground">{desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {error && (
              <Alert variant="destructive">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            <div className="flex items-start gap-2 text-xs text-muted-foreground bg-muted/40 rounded p-3">
              <Shield className="h-3.5 w-3.5 shrink-0 mt-0.5" />
              <span>
                Your customer account data remains intact until onboarding is
                fully complete and you get your vendor dashboard.
              </span>
            </div>
          </CardContent>

          <CardFooter className="flex flex-col gap-3">
            <Button
              className="w-full"
              size="lg"
              onClick={handleConfirm}
              disabled={loading}
            >
              {loading ? (
                "Starting your vendor journey..."
              ) : (
                <>
                  Confirm &amp; Start Vendor Journey
                  <ArrowRight className="h-4 w-4 ml-2" />
                </>
              )}
            </Button>
            <Button
              variant="ghost"
              className="w-full"
              onClick={() => router.back()}
              disabled={loading}
            >
              Cancel
            </Button>
          </CardFooter>
        </Card>
      </div>
    </div>
  );
}
