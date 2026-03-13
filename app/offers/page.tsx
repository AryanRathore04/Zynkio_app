"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import type { Route } from "next";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import {
  ArrowLeft,
  Gift,
  Tag,
  Clock,
  Percent,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { BottomNav } from "@/components/nav/bottom-nav";

interface Offer {
  id: string;
  title: string;
  description: string;
  discount: string;
  code: string;
  validUntil: string;
  category: string;
  isActive: boolean;
}

export default function OffersPage() {
  const { user } = useAuth();
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(true);
  const [offers, setOffers] = useState<Offer[]>([]);

  useEffect(() => {
    const fetchOffers = async () => {
      try {
        setIsLoading(true);
        const token = localStorage.getItem("accessToken");
        // Try to fetch real coupons from the API
        const res = await fetch("/api/coupons?active=true", {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        if (res.ok) {
          const data = await res.json();
          const coupons = data.coupons || data.data || [];
          const mapped: Offer[] = coupons.map((c: any) => ({
            id: c._id || c.id,
            title: c.title || c.code,
            description: c.description || `Save with code ${c.code}`,
            discount:
              c.discountType === "percentage"
                ? `${c.value}% OFF`
                : `₹${c.value} OFF`,
            code: c.code,
            validUntil: c.endDate
              ? new Date(c.endDate).toLocaleDateString("en-IN", {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                })
              : "Limited time",
            category: c.category || "General",
            isActive: c.isActive !== false,
          }));
          setOffers(mapped.filter((o) => o.isActive));
        } else {
          setOffers([]);
        }
      } catch {
        setOffers([]);
      } finally {
        setIsLoading(false);
      }
    };
    fetchOffers();
  }, []);

  if (!user) {
    router.push("/signin" as Route);
    return null;
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-gray-50 to-gray-100">
      {/* Header */}
      <header className="bg-gradient-to-r from-rose-500 to-pink-600 px-4 py-4 shadow-md sticky top-0 z-10">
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
            <div className="flex items-center gap-2">
              <Gift className="h-6 w-6 text-white" />
              <h1 className="text-lg font-bold text-white">Offers & Deals</h1>
            </div>
          </div>
        </div>
      </header>

      <div className="max-w-2xl mx-auto px-3 sm:px-4 py-6 pb-20">
        {/* Featured Banner */}
        <div className="bg-gradient-to-r from-amber-400 to-orange-500 rounded-2xl shadow-lg p-6 mb-6 text-white">
          <div className="flex items-center gap-3 mb-3">
            <Sparkles className="h-6 w-6" />
            <h2 className="text-xl font-bold">Special Offers Just for You!</h2>
          </div>
          <p className="text-white/90 text-sm">
            Save big on your favorite services with exclusive deals and coupons
          </p>
        </div>

        {/* Offers List */}
        {isLoading ? (
          <div className="space-y-4">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="bg-background rounded-2xl shadow-sm p-6 animate-pulse"
              >
                <div className="h-6 bg-accent rounded w-3/4 mb-3"></div>
                <div className="h-4 bg-accent rounded w-1/2 mb-2"></div>
                <div className="h-4 bg-accent rounded w-2/3"></div>
              </div>
            ))}
          </div>
        ) : offers.length > 0 ? (
          <div className="space-y-4">
            {offers.map((offer) => (
              <div
                key={offer.id}
                className="bg-background rounded-2xl shadow-sm hover:shadow-md transition-shadow overflow-hidden"
              >
                <div className="p-6">
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <Tag className="h-5 w-5 text-rose-600" />
                        <h3 className="text-lg font-bold text-foreground">
                          {offer.title}
                        </h3>
                      </div>
                      <p className="text-sm text-muted-foreground mb-3">
                        {offer.description}
                      </p>
                    </div>
                    <div className="bg-gradient-to-br from-rose-50 to-pink-100 px-4 py-2 rounded-xl ml-4">
                      <div className="text-rose-600 font-bold text-lg whitespace-nowrap">
                        {offer.discount}
                      </div>
                    </div>
                  </div>

                  {/* Coupon Code */}
                  <div className="bg-secondary rounded-xl p-4 mb-3 border-2 border-dashed border-border">
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-xs text-muted-foreground mb-1">
                          Coupon Code
                        </div>
                        <div className="text-lg font-mono font-bold text-foreground">
                          {offer.code}
                        </div>
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          navigator.clipboard.writeText(offer.code);
                          // You could add a toast notification here
                        }}
                        className="text-rose-600 border-rose-600 hover:bg-rose-50"
                      >
                        Copy Code
                      </Button>
                    </div>
                  </div>

                  {/* Footer */}
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <div className="flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" />
                      <span>Valid until {offer.validUntil}</span>
                    </div>
                    <div className="flex items-center gap-1 bg-purple-50 text-purple-600 px-2 py-1 rounded-full">
                      <TrendingUp className="h-3.5 w-3.5" />
                      <span className="font-medium">{offer.category}</span>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="bg-background rounded-2xl shadow-sm p-12 text-center">
            <Gift className="h-16 w-16 text-muted-foreground/50 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-foreground mb-2">
              No Offers Available
            </h3>
            <p className="text-sm text-muted-foreground">
              Check back later for exciting deals and discounts!
            </p>
          </div>
        )}

        {/* How to Use */}
        <div className="bg-blue-50 rounded-2xl shadow-sm p-6 mt-6">
          <h3 className="text-lg font-semibold text-blue-900 mb-3 flex items-center gap-2">
            <Percent className="h-5 w-5" />
            How to Use Offers
          </h3>
          <ul className="space-y-2 text-sm text-blue-800">
            <li className="flex items-start gap-2">
              <span className="font-bold">1.</span>
              <span>Copy the coupon code from the offer</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="font-bold">2.</span>
              <span>Browse and select your desired service</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="font-bold">3.</span>
              <span>Apply the code at checkout to get your discount</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="font-bold">4.</span>
              <span>Enjoy your savings!</span>
            </li>
          </ul>
        </div>
      </div>
      <BottomNav />
    </div>
  );
}
