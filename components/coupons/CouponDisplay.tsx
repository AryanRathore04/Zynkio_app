"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Copy, Check, Tag, Calendar, Users } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface Coupon {
  _id: string;
  code: string;
  title: string;
  description?: string;
  category?: string;
  type: "percentage" | "fixed_amount";
  value: number;
  minimumAmount?: number;
  maximumDiscount?: number;
  endDate: string;
  currentUses?: number;
  maxUses?: number;
}

interface CouponDisplayProps {
  vendorId: string;
  vendorName: string;
}

export function CouponDisplay({ vendorId, vendorName }: CouponDisplayProps) {
  const { toast } = useToast();
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAllModal, setShowAllModal] = useState(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  // Fetch coupons on mount
  useEffect(() => {
    const fetchCoupons = async () => {
      try {
        const response = await fetch(`/api/coupons/vendor/${vendorId}`);
        if (response.ok) {
          const data = await response.json();
          setCoupons(data.coupons || []);
        }
      } catch (error) {
        console.error("Failed to fetch coupons:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchCoupons();
  }, [vendorId]);

  const copyCouponCode = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedCode(code);
    toast({
      title: "Copied!",
      description: `Coupon code "${code}" copied to clipboard`,
    });
    setTimeout(() => setCopiedCode(null), 2000);
  };

  const isExpired = (endDate: string) => new Date(endDate) < new Date();

  const formatDiscount = (coupon: Coupon) => {
    if (coupon.type === "percentage") {
      return `${coupon.value}% off`;
    }
    return `₹${coupon.value} off`;
  };

  // Group coupons by category
  const couponsByCategory = coupons.reduce((acc, coupon) => {
    const category = (coupon.category && coupon.category.trim()) || "General";
    if (!acc[category]) acc[category] = [];
    acc[category].push(coupon);
    return acc;
  }, {} as Record<string, Coupon[]>);

  const categories = Object.keys(couponsByCategory).sort();

  if (loading) {
    return null; // Or a loading skeleton
  }

  if (coupons.length === 0) {
    return null; // Don't show anything if no coupons
  }

  // Show first 2 coupons
  const displayedCoupons = coupons.slice(0, 2);
  const hasMore = coupons.length > 2;

  return (
    <>
      {/* Coupons Section in Sidebar */}
      <div style={{ backgroundColor: "#F2EAE0" }} className="border border-emerald-200 rounded-lg p-4">
        <h3 className="text-base font-bold text-foreground mb-3 flex items-center gap-2">
          <Tag className="h-4 w-4 text-emerald-600" />
          Available Coupons
        </h3>

        <div className="space-y-3">
          {displayedCoupons.map((coupon) => (
            <div
              key={coupon._id}
              className="border border-border rounded-lg p-3"
              style={{ backgroundColor: "#F2EAE0" }}
            >
              <div className="flex items-start justify-between mb-2">
                <div className="flex-1">
                  <p className="text-sm font-semibold text-emerald-900 mb-1">
                    {coupon.title}
                  </p>
                  {coupon.description && (
                    <p className="text-xs text-emerald-700 mb-2">
                      {coupon.description}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <code className="px-2 py-1 bg-background border border-emerald-300 rounded text-xs font-mono font-bold text-emerald-900">
                    {coupon.code}
                  </code>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => copyCouponCode(coupon.code)}
                    className="h-6 w-6 p-0"
                  >
                    {copiedCode === coupon.code ? (
                      <Check className="h-3 w-3 text-emerald-600" />
                    ) : (
                      <Copy className="h-3 w-3 text-muted-foreground" />
                    )}
                  </Button>
                </div>
                <Badge
                  variant="outline"
                  className="text-xs border-emerald-600 text-emerald-600"
                >
                  {formatDiscount(coupon)}
                </Badge>
              </div>

              {coupon.category !== "First Booking" &&
                coupon.minimumAmount &&
                coupon.minimumAmount > 0 && (
                  <p className="text-xs text-muted-foreground mt-2">
                    Min order: ₹{coupon.minimumAmount}
                  </p>
                )}
            </div>
          ))}
        </div>

        {hasMore && (
          <Button
            variant="link"
            className="w-full mt-3 text-emerald-600 hover:text-emerald-700"
            onClick={() => setShowAllModal(true)}
          >
            Show {coupons.length - 2} more coupon
            {coupons.length - 2 > 1 ? "s" : ""}
          </Button>
        )}
      </div>

      {/* All Coupons Modal */}
      <Dialog open={showAllModal} onOpenChange={setShowAllModal}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-2xl">Available Coupons</DialogTitle>
            <DialogDescription>
              All active discount coupons for {vendorName}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-6 py-4">
            {categories.map((category) => (
              <div key={category}>
                <h3 className="text-lg font-semibold text-foreground mb-3 flex items-center gap-2">
                  <Tag className="h-5 w-5 text-emerald-600" />
                  {category}
                </h3>

                <div className="space-y-3">
                  {couponsByCategory[category].map((coupon) => {
                    const expired = isExpired(coupon.endDate);
                    return (
                      <div
                        key={coupon._id}
                        className={`border rounded-lg p-4 transition-all ${
                          expired
                            ? "bg-muted border-border opacity-60"
                            : "bg-gradient-to-r from-emerald-50 to-white border-emerald-200 hover:border-emerald-300"
                        }`}
                      >
                        <div className="flex items-start justify-between mb-3">
                          <div className="flex-1">
                            <div className="flex items-center gap-2 mb-1">
                              <h4 className="text-base font-semibold text-foreground">
                                {coupon.title}
                              </h4>
                              {expired && (
                                <Badge variant="secondary" className="text-xs">
                                  Expired
                                </Badge>
                              )}
                            </div>
                            {coupon.description && (
                              <p className="text-sm text-muted-foreground mb-2">
                                {coupon.description}
                              </p>
                            )}
                          </div>
                          <Badge
                            variant="outline"
                            className={`text-sm font-bold ${
                              expired
                                ? "border-border text-muted-foreground"
                                : "border-emerald-600 text-emerald-600"
                            }`}
                          >
                            {formatDiscount(coupon)}
                          </Badge>
                        </div>

                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <div className="flex items-center gap-2">
                              <code
                                className={`px-3 py-1.5 rounded-md text-sm font-mono font-bold ${
                                  expired
                                    ? "bg-muted text-muted-foreground"
                                    : "bg-background border border-emerald-300 text-emerald-900"
                                }`}
                              >
                                {coupon.code}
                              </code>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => copyCouponCode(coupon.code)}
                                disabled={expired}
                                className="h-8 w-8 p-0"
                              >
                                {copiedCode === coupon.code ? (
                                  <Check className="h-4 w-4 text-emerald-600" />
                                ) : (
                                  <Copy className="h-4 w-4" />
                                )}
                              </Button>
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-4 mt-3 text-xs text-muted-foreground">
                          {coupon.category !== "First Booking" &&
                            coupon.minimumAmount &&
                            coupon.minimumAmount > 0 && (
                              <span>Min order: ₹{coupon.minimumAmount}</span>
                            )}
                          {coupon.category !== "First Booking" &&
                            coupon.maximumDiscount &&
                            coupon.maximumDiscount > 0 && (
                              <span>
                                Max discount: ₹{coupon.maximumDiscount}
                              </span>
                            )}
                          <span className="flex items-center gap-1">
                            <Calendar className="h-3 w-3" />
                            Valid until{" "}
                            {new Date(coupon.endDate).toLocaleDateString()}
                          </span>
                          {coupon.maxUses && (
                            <span className="flex items-center gap-1">
                              <Users className="h-3 w-3" />
                              {coupon.currentUses || 0} / {coupon.maxUses} used
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
