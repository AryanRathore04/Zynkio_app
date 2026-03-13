"use client";
import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { PageLoading } from "@/components/ui/loading";
import {
  Leaf,
  ArrowLeft,
  CheckCircle,
  Crown,
  Star,
  Gift,
  Bell,
} from "lucide-react";
import { useRouter } from "next/navigation";
import type { Route } from "next";
import { useToast } from "@/hooks/use-toast";

export default function PaymentPage() {
  const [isLoading, setIsLoading] = useState(true);
  const router = useRouter();
  const { toast } = useToast();

  const params =
    typeof window !== "undefined"
      ? new URLSearchParams(window.location.search)
      : new URLSearchParams();
  const planId = (params.get("plan") || "premium") as
    | "basic"
    | "premium"
    | "vip";
  const billingCycle = (params.get("billing") || "monthly") as
    | "monthly"
    | "yearly";

  const planDetails = {
    basic: {
      name: "Essential",
      monthlyPrice: 999,
      yearlyPrice: 9990,
      features: [
        "1 Complimentary Treatment per month",
        "10% Discount on all services",
        "Priority booking",
      ],
      icon: <Gift className="h-6 w-6" />,
      color: "text-amber-600",
    },
    premium: {
      name: "Premium",
      monthlyPrice: 2499,
      yearlyPrice: 24990,
      features: [
        "2 Complimentary Treatments per month",
        "20% Discount on all services",
        "Free partner guest sessions",
        "Exclusive workshop access",
      ],
      icon: <Star className="h-6 w-6" />,
      color: "text-blue-600",
    },
    vip: {
      name: "VIP",
      monthlyPrice: 4999,
      yearlyPrice: 49990,
      features: [
        "4 Complimentary Treatments per month",
        "30% Discount on all services",
        "Unlimited guest sessions",
        "Personal wellness consultant",
        "Exclusive events access",
      ],
      icon: <Crown className="h-6 w-6" />,
      color: "text-purple-600",
    },
  } as const;

  const selectedPlan = planDetails[planId];
  const isYearly = billingCycle === "yearly";
  const price = isYearly ? selectedPlan.yearlyPrice : selectedPlan.monthlyPrice;
  const savings = isYearly
    ? selectedPlan.monthlyPrice * 12 - selectedPlan.yearlyPrice
    : 0;

  useEffect(() => {
    const t = setTimeout(() => setIsLoading(false), 400);
    return () => clearTimeout(t);
  }, []);

  const handleNotifyMe = () => {
    toast({
      title: "You're on the list!",
      description: "We'll notify you when memberships launch.",
    });
  };

  if (isLoading) return <PageLoading />;

  return (
    <div className="min-h-screen bg-background animate-fade-in">
      <nav className="bg-card/95 backdrop-blur-sm border-b border-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div
              className="flex items-center gap-3 cursor-pointer group"
              onClick={() => router.push("/" as Route)}
            >
              <div className="h-8 w-8 bg-primary rounded-full flex items-center justify-center group-hover:scale-105 transition-transform">
                <Leaf className="h-4 w-4 text-primary-foreground" />
              </div>
              <span className="text-xl font-heading text-foreground tracking-wide">
                Zynkio
              </span>
            </div>
            <Button
              variant="ghost"
              onClick={() => router.push("/membership" as Route)}
              className="flex items-center gap-2 font-body text-muted-foreground hover:text-foreground"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to Plans
            </Button>
          </div>
        </div>
      </nav>

      <div className="max-w-lg mx-auto py-16 px-4 sm:px-6 lg:px-8">
        {/* Order Summary */}
        <div className="bg-card rounded-lg p-6 sophisticated-shadow border border-border mb-8">
          <h2 className="text-2xl font-heading text-foreground mb-6">
            Order Summary
          </h2>
          <div className="space-y-4">
            <div className="flex items-center gap-4 p-4 bg-muted/50 rounded-lg">
              <div className={`${selectedPlan.color}`}>{selectedPlan.icon}</div>
              <div className="flex-1">
                <h3 className="font-heading text-foreground">
                  {selectedPlan.name} Plan
                </h3>
                <p className="text-sm text-muted-foreground font-body">
                  {isYearly ? "Yearly" : "Monthly"} subscription
                </p>
              </div>
            </div>
            <div className="space-y-2">
              {selectedPlan.features.map((feature, index) => (
                <div key={index} className="flex items-center gap-2">
                  <CheckCircle className="h-4 w-4 text-primary" />
                  <span className="text-sm text-muted-foreground font-body">
                    {feature}
                  </span>
                </div>
              ))}
            </div>
            <Separator />
            <div className="space-y-2">
              <div className="flex justify-between">
                <span className="font-body text-muted-foreground">
                  Subtotal
                </span>
                <span className="font-body text-foreground">
                  ₹{price.toLocaleString()}
                </span>
              </div>
              {isYearly && savings > 0 && (
                <div className="flex justify-between text-emerald-600">
                  <span className="font-body">Yearly Savings</span>
                  <span className="font-body">
                    -₹{savings.toLocaleString()}
                  </span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="font-body text-muted-foreground">
                  Tax (GST 18%)
                </span>
                <span className="font-body text-foreground">
                  ₹{Math.round(price * 0.18).toLocaleString()}
                </span>
              </div>
            </div>
            <Separator />
            <div className="flex justify-between text-lg">
              <span className="font-heading text-foreground">Total</span>
              <span className="font-heading text-foreground">
                ₹{(price + Math.round(price * 0.18)).toLocaleString()}
              </span>
            </div>
          </div>
        </div>

        {/* Coming Soon Notice */}
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-6 text-center">
          <Crown className="h-10 w-10 text-amber-500 mx-auto mb-3" />
          <h3 className="text-lg font-heading text-foreground mb-2">
            Memberships Launching Soon
          </h3>
          <p className="text-sm text-muted-foreground font-body mb-6">
            We&apos;re putting the finishing touches on our membership payment
            system. Get notified the moment it goes live!
          </p>
          <Button
            onClick={handleNotifyMe}
            className="w-full bg-primary hover:bg-primary/90 text-primary-foreground h-12 font-heading"
          >
            <Bell className="h-4 w-4 mr-2" />
            Notify Me When Available
          </Button>
        </div>
      </div>
    </div>
  );
}
