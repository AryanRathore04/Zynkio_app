"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Tag, Check, X, Loader2, AlertCircle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface CouponInputProps {
  bookingAmount: number;
  vendorId?: string;
  serviceId?: string;
  serviceCategory?: string;
  bookingDate?: Date;
  onCouponApplied: (data: {
    couponId: string;
    couponCode: string;
    discountAmount: number;
    finalAmount: number;
  }) => void;
  onCouponRemoved: () => void;
}

interface AppliedCoupon {
  _id: string;
  code: string;
  title: string;
  type: string;
  discountAmount: number;
  finalAmount: number;
}

export function CouponInput({
  bookingAmount,
  vendorId,
  serviceId,
  serviceCategory,
  bookingDate,
  onCouponApplied,
  onCouponRemoved,
}: CouponInputProps) {
  const { toast } = useToast();
  const [couponCode, setCouponCode] = useState("");
  const [isValidating, setIsValidating] = useState(false);
  const [appliedCoupon, setAppliedCoupon] = useState<AppliedCoupon | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);

  const handleApplyCoupon = async () => {
    if (!couponCode.trim()) {
      setError("Please enter a coupon code");
      return;
    }

    setIsValidating(true);
    setError(null);

    try {
      const token = localStorage.getItem("accessToken");
      const response = await fetch("/api/coupons/validate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          couponCode: couponCode.toUpperCase(),
          bookingDetails: {
            vendorId,
            serviceId,
            datetime: bookingDate,
            totalPrice: bookingAmount, // Already in rupees — no conversion needed
            service: serviceCategory
              ? { category: serviceCategory }
              : undefined,
          },
        }),
      });

      const data = await response.json();

      if (response.ok && data.success && data.data.valid) {
        const validationResult = data.data;
        const appliedData = {
          _id: validationResult.coupon._id,
          code: validationResult.coupon.code,
          title: validationResult.coupon.title,
          type: validationResult.coupon.type,
          discountAmount: validationResult.discountAmount, // Already in rupees
          // Calculate finalAmount with GST: (displayPrice - discount) + 18% GST
          finalAmount: (() => {
            const discounted = bookingAmount - validationResult.discountAmount;
            const gst = Math.round(discounted * 0.18);
            return discounted + gst;
          })(),
        };

        setAppliedCoupon(appliedData);
        onCouponApplied({
          couponId: appliedData._id,
          couponCode: appliedData.code,
          discountAmount: appliedData.discountAmount,
          finalAmount: appliedData.finalAmount,
        });

        toast({
          title: "Coupon Applied!",
          description: `You saved ₹${appliedData.discountAmount}!`,
        });
      } else {
        const errorMessage =
          data.data?.reason || data.error || "Invalid coupon code";
        setError(errorMessage);
        toast({
          title: "Coupon Invalid",
          description: errorMessage,
          variant: "destructive",
        });
      }
    } catch (error) {
      console.error("Error validating coupon:", error);
      setError("Failed to validate coupon. Please try again.");
      toast({
        title: "Error",
        description: "Failed to validate coupon",
        variant: "destructive",
      });
    } finally {
      setIsValidating(false);
    }
  };

  const handleRemoveCoupon = () => {
    setAppliedCoupon(null);
    setCouponCode("");
    setError(null);
    onCouponRemoved();
    toast({
      title: "Coupon Removed",
      description: "Discount has been removed from your booking",
    });
  };

  const formatDiscount = (amount: number) => {
    return `₹${amount.toFixed(2)}`;
  };

  if (appliedCoupon) {
    return (
      <Card className="border-2 border-green-200 bg-green-50">
        <CardContent className="p-4">
          <div className="flex items-start justify-between">
            <div className="flex items-start gap-3 flex-1">
              <div className="rounded-full bg-green-500 p-2">
                <Check className="h-4 w-4 text-white" />
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-1">
                  <code className="font-mono font-bold text-green-700">
                    {appliedCoupon.code}
                  </code>
                  <Badge variant="secondary" className="bg-green-100">
                    Applied
                  </Badge>
                </div>
                <p className="text-sm text-green-800 font-medium">
                  {appliedCoupon.title}
                </p>
                <p className="text-sm text-green-700 mt-1">
                  You saved {formatDiscount(appliedCoupon.discountAmount)}!
                </p>
              </div>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleRemoveCoupon}
              className="text-green-700 hover:text-green-900 hover:bg-green-100"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardContent className="p-4">
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <Tag className="h-4 w-4 text-muted-foreground" />
            <label className="text-sm font-medium">Have a coupon code?</label>
          </div>

          <div className="flex gap-2">
            <div className="relative flex-1">
              <Input
                type="text"
                placeholder="Enter coupon code"
                value={couponCode}
                onChange={(e) => {
                  setCouponCode(e.target.value.toUpperCase());
                  setError(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    handleApplyCoupon();
                  }
                }}
                className={`uppercase font-mono ${
                  error ? "border-red-300" : ""
                }`}
                disabled={isValidating}
              />
            </div>
            <Button
              onClick={handleApplyCoupon}
              disabled={isValidating || !couponCode.trim()}
              className="min-w-[100px]"
            >
              {isValidating ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Applying
                </>
              ) : (
                "Apply"
              )}
            </Button>
          </div>

          {error && (
            <div className="flex items-center gap-2 text-sm text-red-600">
              <AlertCircle className="h-4 w-4" />
              <span>{error}</span>
            </div>
          )}

          <p className="text-xs text-muted-foreground">
            Enter a valid coupon code to get discounts on your booking
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
